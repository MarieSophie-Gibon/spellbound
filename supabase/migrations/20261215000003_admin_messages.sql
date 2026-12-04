-- ============================================================
-- Migration : messages au super admin
--
-- Tout utilisateur peut écrire au super admin (suppression bloquée,
-- question sur le rôle rédacteur…). Il ne voit que ses propres messages ;
-- le super admin les lit tous, les marque lus et les supprime.
-- ============================================================

create table if not exists public.admin_messages (
  id         uuid primary key default gen_random_uuid(),
  sender_id  uuid not null default auth.uid() references public.utilisateurs(id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  -- Contexte facultatif (ex. « Suppression de « Guerrier » »), rempli par l'app.
  context    text check (context is null or char_length(context) <= 500),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);

create index if not exists admin_messages_created_idx on public.admin_messages(created_at desc);

alter table public.admin_messages enable row level security;

drop policy if exists admin_messages_select on public.admin_messages;
create policy admin_messages_select on public.admin_messages
for select to authenticated
using (sender_id = auth.uid() or public.is_super_admin());

drop policy if exists admin_messages_insert on public.admin_messages;
create policy admin_messages_insert on public.admin_messages
for insert to authenticated
with check (sender_id = auth.uid() and read_at is null);

drop policy if exists admin_messages_update on public.admin_messages;
create policy admin_messages_update on public.admin_messages
for update to authenticated
using (public.is_super_admin())
with check (public.is_super_admin());

drop policy if exists admin_messages_delete on public.admin_messages;
create policy admin_messages_delete on public.admin_messages
for delete to authenticated
using (public.is_super_admin());

-- Liste pour l'écran d'administration, avec l'expéditeur (non lus d'abord).
drop function if exists public.admin_list_messages();
create or replace function public.admin_list_messages()
returns table (
  id           uuid,
  sender_id    uuid,
  sender_name  text,
  sender_email text,
  body         text,
  context      text,
  created_at   timestamptz,
  read_at      timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Réservé au super admin.' using errcode = '42501';
  end if;
  return query
    select m.id, m.sender_id, u.pseudo, au.email::text, m.body, m.context, m.created_at, m.read_at
    from public.admin_messages m
    left join public.utilisateurs u on u.id = m.sender_id
    left join auth.users au on au.id = m.sender_id
    order by (m.read_at is not null), m.created_at desc;
end;
$$;

revoke all on function public.admin_list_messages() from public, anon;
grant execute on function public.admin_list_messages() to authenticated;
