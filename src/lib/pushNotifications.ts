// Abonnement de l'appareil aux notifications push (voir docs/push-notifications.md).
// Le service worker (public/sw.js) affiche les notifications reçues.

import { supabase } from "@/lib/supabase";

export type PushStatus =
  /** Clé VAPID absente du build : la fonctionnalité est masquée. */
  | "unconfigured"
  /** Navigateur sans Web Push. */
  | "unsupported"
  /** iPhone / iPad dans Safari : il faut d'abord ajouter l'app à l'écran d'accueil. */
  | "needs-install"
  /** Notifications refusées dans les réglages. */
  | "denied"
  | "off"
  | "on";

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;

/** Clé VAPID (base64 URL) → octets attendus par pushManager.subscribe. */
export function urlBase64ToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function isIosDevice(nav: Pick<Navigator, "userAgent" | "maxTouchPoints"> = navigator) {
  // Les iPad récents se présentent comme un Mac : on les reconnaît à l'écran tactile.
  return /iPad|iPhone|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
}

function isStandalone() {
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isPushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!VAPID_PUBLIC_KEY) return "unconfigured";
  if (typeof window === "undefined") return "unsupported";
  if (!isPushSupported()) return isIosDevice() && !isStandalone() ? "needs-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  return (await currentSubscription()) ? "on" : "off";
}

async function saveSubscription(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  if (!endpoint || !keys?.p256dh || !keys?.auth) throw new Error("Abonnement aux notifications incomplet.");
  const { error } = await supabase.rpc("register_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
    p_user_agent: navigator.userAgent,
  });
  if (error) throw new Error(error.message);
}

/** Demande la permission puis abonne l'appareil (à appeler depuis un clic). */
export async function enablePush() {
  if (!VAPID_PUBLIC_KEY || !isPushSupported()) throw new Error("Notifications non disponibles sur cet appareil.");
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) throw new Error("Notifications disponibles dans la version en ligne de l'app.");

  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notifications refusées.");

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }));
  await saveSubscription(subscription);
}

/** Désabonne l'appareil (aussi appelé à la déconnexion : un appareil partagé ne reçoit plus rien). */
export async function disablePush() {
  if (!isPushSupported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  await supabase.rpc("unregister_push_subscription", { p_endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}

/** Au démarrage : réenregistre l'abonnement existant (clés renouvelées par le navigateur). */
export async function syncPushSubscription() {
  if (!VAPID_PUBLIC_KEY || !isPushSupported() || Notification.permission !== "granted") return;
  const subscription = await currentSubscription();
  if (subscription) await saveSubscription(subscription);
}
