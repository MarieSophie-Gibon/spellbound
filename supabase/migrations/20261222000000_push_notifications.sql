-- ============================================================
-- Migration : notifications push et pastille de l'icône
--
-- Les notifications arrivent sur le téléphone même app fermée (Android, et
-- iPhone avec iOS 16.4+ quand l'app est ajoutée à l'écran d'accueil). Chaque
-- push porte aussi le nombre à afficher sur l'icône de l'app.
--
--   1. Table push_subscriptions : un abonnement par appareil (navigateur).
--   2. Compteur de la pastille (même règle que la cloche et le menu admin) :
--      notifications de campagne + pour le super admin, messages non lus et
--      demandes de rôle en attente.
--   3. Triggers : chaque nouvelle notification / message / demande appelle la
--      fonction Edge « send-push » via pg_net. L'URL et le secret partagé sont
--      lus dans Supabase Vault (push_function_url, push_webhook_secret) ; tant
--      qu'ils ne sont pas renseignés, rien n'est envoyé. Une erreur n'empêche
--      jamais l'écriture d'origine (simple WARNING).
--
-- Mise en place : docs/push-notifications.md
-- ============================================================

create extension if not exists pg_net with schema extensions;


-- ─── 1. Abonnements ─────────────────────────────────────────────────────────

create table if not exists public.push_subscriptions (
  id           uuid        primary key default gen_random_uuid(),
  user_id      uuid        not null references auth.users(id) on delete cascade,
  endpoint     text        not null unique,
  p256dh       text        not null,
  auth         text        not null,
  user_agent   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

-- Lecture de ses propres appareils ; l'écriture passe par les fonctions
-- ci-dessous (un appareil partagé change de propriétaire à la connexion).
drop policy if exists push_subscriptions_select on public.push_subscriptions;
create policy push_subscriptions_select on public.push_subscriptions
for select to authenticated
using (user_id = auth.uid());

revoke all on public.push_subscriptions from anon, authenticated;
grant select on public.push_subscriptions to authenticated;

create or replace function public.register_push_subscription(
  p_endpoint   text,
  p_p256dh     text,
  p_auth       text,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 2000 then
    raise exception 'Abonnement invalide.' using errcode = '22023';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id    = excluded.user_id,
        p256dh     = excluded.p256dh,
        auth       = excluded.auth,
        user_agent = excluded.user_agent,
        updated_at = now();
end;
$$;

create or replace function public.unregister_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions
   where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke all on function public.register_push_subscription(text, text, text, text) from public, anon;
revoke all on function public.unregister_push_subscription(text) from public, anon;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;
grant execute on function public.unregister_push_subscription(text) to authenticated;


-- ─── 2. Pastille ────────────────────────────────────────────────────────────

create or replace function public.badge_count_for(p_user_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select
    (select count(*) from public.campaign_notifications n where n.recipient_id = p_user_id)::integer
    + case
        when exists (select 1 from public.utilisateurs u where u.id = p_user_id and u.role = 'super_admin')
        then (select count(*) from public.admin_messages m where m.read_at is null)::integer
           + (select count(*) from public.role_requests r)::integer
        else 0
      end;
$$;

create or replace function public.my_badge_count()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select case when auth.uid() is null then 0 else public.badge_count_for(auth.uid()) end;
$$;

revoke all on function public.badge_count_for(uuid) from public, anon, authenticated;
grant execute on function public.badge_count_for(uuid) to service_role;
revoke all on function public.my_badge_count() from public, anon;
grant execute on function public.my_badge_count() to authenticated;


-- ─── 3. Envoi ───────────────────────────────────────────────────────────────

create or replace function public.push_dispatch()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url    text;
  v_secret text;
begin
  select decrypted_secret into v_url    from vault.decrypted_secrets where name = 'push_function_url'   limit 1;
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret' limit 1;
  if v_url is null or v_secret is null then
    return NEW; -- push pas encore configuré
  end if;

  perform net.http_post(
    url     := v_url,
    body    := jsonb_build_object('table', TG_TABLE_NAME, 'type', TG_OP, 'record', to_jsonb(NEW)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 5000
  );
  return NEW;
exception when others then
  raise warning 'push_dispatch (%): %', TG_TABLE_NAME, SQLERRM;
  return NEW;
end;
$$;

revoke all on function public.push_dispatch() from public, anon, authenticated;

-- UPDATE : l'album regroupe plusieurs photos dans la même notification.
drop trigger if exists trg_push_campaign_notifications on public.campaign_notifications;
create trigger trg_push_campaign_notifications
  after insert or update of title, body on public.campaign_notifications
  for each row execute function public.push_dispatch();

drop trigger if exists trg_push_admin_messages on public.admin_messages;
create trigger trg_push_admin_messages
  after insert on public.admin_messages
  for each row execute function public.push_dispatch();

drop trigger if exists trg_push_role_requests on public.role_requests;
create trigger trg_push_role_requests
  after insert on public.role_requests
  for each row execute function public.push_dispatch();
