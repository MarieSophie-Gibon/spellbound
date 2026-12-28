// Fonction Edge « send-push » : appelée par les triggers de la migration
// 20261222000000_push_notifications.sql (pg_net), elle envoie la notification
// push aux appareils abonnés, avec le nombre à afficher sur l'icône de l'app.
//
// Secrets (supabase secrets set …) :
//   PUSH_WEBHOOK_SECRET  même valeur que le secret Vault « push_webhook_secret »
//   VAPID_PUBLIC_KEY     clé publique VAPID (aussi dans VITE_VAPID_PUBLIC_KEY côté app)
//   VAPID_PRIVATE_KEY    clé privée VAPID
//   VAPID_SUBJECT        contact, ex. « mailto:vous@exemple.fr »
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.
//
// Déploiement : supabase functions deploy send-push --no-verify-jwt
// (l'appel est authentifié par le secret partagé, pas par un jeton utilisateur).

import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const WEBHOOK_SECRET = Deno.env.get("PUSH_WEBHOOK_SECRET") ?? "";
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@example.com";

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

type Row = Record<string, unknown>;

interface Payload {
  table: string;
  type: "INSERT" | "UPDATE";
  record: Row;
}

interface PushMessage {
  recipients: string[];
  title: string;
  body: string;
  url: string;
  tag: string;
}

const str = (value: unknown) => (typeof value === "string" ? value : "");

function truncate(text: string, max = 140) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

async function pseudoOf(userId: string) {
  const { data } = await supabase.from("utilisateurs").select("pseudo").eq("id", userId).maybeSingle();
  return str(data?.pseudo).trim() || "Un aventurier";
}

async function superAdminIds(): Promise<string[]> {
  const { data } = await supabase.from("utilisateurs").select("id").eq("role", "super_admin");
  return (data ?? []).map((row) => row.id as string);
}

async function buildMessage({ table, record }: Payload): Promise<PushMessage | null> {
  if (table === "campaign_notifications") {
    const { data: campaign } = await supabase.from("campagnes").select("nom").eq("id", record.campaign_id).maybeSingle();
    const detail = str(record.body);
    return {
      recipients: [str(record.recipient_id)],
      title: str(campaign?.nom) || "Spellbound",
      body: truncate(detail ? `${str(record.title)} · ${detail}` : str(record.title)),
      url: "/",
      // Même id = même notification (photos regroupées) : elle remplace la précédente.
      tag: `campaign-${str(record.id)}`,
    };
  }

  if (table === "admin_messages") {
    const sender = str(record.sender_id);
    const admins = (await superAdminIds()).filter((id) => id !== sender);
    return {
      recipients: admins,
      title: "Nouveau message",
      body: truncate(`${await pseudoOf(sender)} : ${str(record.body)}`),
      url: "/admin",
      tag: `admin-message-${str(record.id)}`,
    };
  }

  if (table === "role_requests") {
    const requester = str(record.user_id);
    const message = str(record.message);
    return {
      recipients: await superAdminIds(),
      title: "Demande de rôle rédacteur",
      body: truncate(`${await pseudoOf(requester)} souhaite participer à l'aventure${message ? ` : ${message}` : ""}`),
      url: "/admin",
      tag: `role-request-${requester}`,
    };
  }

  return null;
}

function safeEqual(a: string, b: string) {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  if (!safeEqual(WEBHOOK_SECRET, req.headers.get("x-push-secret") ?? "")) return json({ error: "Non autorisé" }, 401);
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return json({ error: "Clés VAPID manquantes" }, 500);

  const payload = (await req.json()) as Payload;
  const message = await buildMessage(payload);
  const recipients = [...new Set(message?.recipients.filter(Boolean) ?? [])];
  if (!message || recipients.length === 0) return json({ sent: 0 });

  const { data: subscriptions, error } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", recipients);
  if (error) return json({ error: error.message }, 500);
  if (!subscriptions?.length) return json({ sent: 0 });

  const badges = new Map<string, number>();
  await Promise.all(
    recipients.map(async (userId) => {
      const { data } = await supabase.rpc("badge_count_for", { p_user_id: userId });
      badges.set(userId, typeof data === "number" ? data : 0);
    }),
  );

  const expired: string[] = [];
  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      webpush
        .sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: message.title,
            body: message.body,
            url: message.url,
            tag: message.tag,
            badge: badges.get(sub.user_id) ?? 0,
          }),
          { TTL: 60 * 60 * 24, urgency: "normal" },
        )
        .catch((err: { statusCode?: number }) => {
          // 404 / 410 : l'appareil s'est désabonné, on oublie l'abonnement.
          if (err.statusCode === 404 || err.statusCode === 410) expired.push(sub.id);
          throw err;
        }),
    ),
  );

  if (expired.length) await supabase.from("push_subscriptions").delete().in("id", expired);

  const sent = results.filter((r) => r.status === "fulfilled").length;
  return json({ sent, failed: results.length - sent, removed: expired.length });
});
