-- ============================================================
-- Migration : rôle « rédacteur » et règles d'écriture harmonisées
--
-- 1. Nouveau rôle utilisateurs.role = 'redacteur' ; seul un super admin
--    peut changer un rôle (trigger anti-escalade + RPC set_user_role).
-- 2. Demandes de rôle (« Participer à l'aventure Spellbound »).
-- 3. Règles d'écriture communes COF / D&D (COF est la référence) :
--      contenu général    : créer / modifier = super admin ou rédacteur ;
--                           supprimer = super admin, ou le rédacteur auteur.
--      contenu de campagne (compendium) : créer / modifier = MJ, co-MJ et joueurs ;
--                           supprimer = MJ / co-MJ, ou le joueur auteur.
--      bestiaire, grimoire et catégories de campagne : MJ / co-MJ seulement.
-- 4. Fermeture des anciennes politiques « accès total » (USING true),
--    dont celle des scénarios : un rédacteur ne voit jamais les scénarios
--    d'une campagne dont il n'est pas MJ.
--
-- Idempotente : peut être rejouée sans erreur.
-- ============================================================


-- ─── 1. Rôle rédacteur ──────────────────────────────────────────────────────
alter table public.utilisateurs drop constraint if exists utilisateurs_role_check;
alter table public.utilisateurs
  add constraint utilisateurs_role_check
  check (role is null or role in ('super_admin', 'redacteur'));

-- Un utilisateur ne peut jamais changer son propre rôle : seul un super admin le peut
-- (directement ou via set_user_role). Le service_role / postgres (auth.uid() nul) passe.
create or replace function public.guard_utilisateurs_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_super_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' and new.role is not null then
    raise exception 'Seul un super admin peut attribuer un rôle.' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    raise exception 'Seul un super admin peut modifier un rôle.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists utilisateurs_guard_role on public.utilisateurs;
create trigger utilisateurs_guard_role
  before insert or update of role on public.utilisateurs
  for each row execute function public.guard_utilisateurs_role();

-- Super admin ou rédacteur : peut écrire le contenu général.
create or replace function public.is_global_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.utilisateurs
    where id = auth.uid() and role in ('super_admin', 'redacteur')
  );
$$;

-- is_campaign_participant(campaign_id) existe déjà (20261204000000_campaign_album) :
-- MJ / co-MJ, membre ou joueur ayant un PJ ; faux pour une campagne nulle.

-- Compendium : création / modification d'un élément général ou de campagne.
create or replace function public.can_write_compendium(target_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when target_campaign_id is null then public.is_global_editor()
    else public.is_campaign_participant(target_campaign_id)
  end;
$$;

-- Compendium : suppression. Chacun ne supprime que ses ajouts, sauf le super admin
-- (contenu général) et le MJ / co-MJ (contenu de sa campagne).
create or replace function public.can_delete_compendium(target_campaign_id uuid, author_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when target_campaign_id is null then
      public.is_super_admin() or (author_id = auth.uid() and public.is_global_editor())
    else
      public.is_campaign_manager(target_campaign_id)
      or (author_id = auth.uid() and public.is_campaign_participant(target_campaign_id))
  end;
$$;

-- Bestiaire, grimoire, catégories : le contenu de campagne reste réservé au MJ / co-MJ.
create or replace function public.can_write_mj_content(target_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when target_campaign_id is null then public.is_global_editor()
    else public.is_campaign_manager(target_campaign_id)
  end;
$$;

create or replace function public.can_delete_mj_content(target_campaign_id uuid, author_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when target_campaign_id is null then
      public.is_super_admin() or (author_id = auth.uid() and public.is_global_editor())
    else public.is_campaign_manager(target_campaign_id)
  end;
$$;

grant execute on function public.is_global_editor() to authenticated;
grant execute on function public.can_write_compendium(uuid) to authenticated;
grant execute on function public.can_delete_compendium(uuid, uuid) to authenticated;
grant execute on function public.can_write_mj_content(uuid) to authenticated;
grant execute on function public.can_delete_mj_content(uuid, uuid) to authenticated;

-- L'auteur d'un élément est fixé à la création et ne change plus ensuite.
create or replace function public.stamp_created_by()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
  else
    new.created_by := old.created_by;
  end if;
  return new;
end;
$$;

create or replace function public.keep_owner_id()
returns trigger
language plpgsql
as $$
begin
  new.owner_id := old.owner_id;
  return new;
end;
$$;


-- ─── 2. Demandes de rôle ────────────────────────────────────────────────────
create table if not exists public.role_requests (
  user_id    uuid primary key default auth.uid() references public.utilisateurs(id) on delete cascade,
  message    text check (message is null or char_length(message) <= 500),
  created_at timestamptz not null default now()
);

alter table public.role_requests enable row level security;

drop policy if exists role_requests_select on public.role_requests;
create policy role_requests_select on public.role_requests
for select to authenticated
using (user_id = auth.uid() or public.is_super_admin());

drop policy if exists role_requests_insert on public.role_requests;
create policy role_requests_insert on public.role_requests
for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.utilisateurs u where u.id = auth.uid() and u.role is null)
);

drop policy if exists role_requests_delete on public.role_requests;
create policy role_requests_delete on public.role_requests
for delete to authenticated
using (user_id = auth.uid() or public.is_super_admin());

-- Attribution / retrait du rôle rédacteur (super admin uniquement).
create or replace function public.set_user_role(target_user_id uuid, new_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Réservé au super admin.' using errcode = '42501';
  end if;
  if new_role is not null and new_role <> 'redacteur' then
    raise exception 'Rôle non autorisé : %', new_role using errcode = '22023';
  end if;
  if exists (select 1 from public.utilisateurs where id = target_user_id and role = 'super_admin') then
    raise exception 'Le rôle d''un super admin ne se modifie pas ici.' using errcode = '42501';
  end if;

  update public.utilisateurs set role = new_role where id = target_user_id;
  if not found then
    raise exception 'Utilisateur introuvable.' using errcode = 'P0002';
  end if;
  delete from public.role_requests where user_id = target_user_id;
end;
$$;

-- Liste des utilisateurs pour l'écran d'administration (super admin uniquement).
drop function if exists public.admin_list_users();
create or replace function public.admin_list_users()
returns table (
  id              uuid,
  pseudo          text,
  email           text,
  role            text,
  image_url       text,
  created_at      timestamptz,
  requested_at    timestamptz,
  request_message text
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
    select u.id, u.pseudo, au.email::text, u.role, u.image_url, u.created_at, r.created_at, r.message
    from public.utilisateurs u
    left join auth.users au on au.id = u.id
    left join public.role_requests r on r.user_id = u.id
    order by (r.user_id is null), r.created_at, lower(coalesce(u.pseudo, au.email::text));
end;
$$;

revoke all on function public.set_user_role(uuid, text) from public, anon;
revoke all on function public.admin_list_users() from public, anon;
grant execute on function public.set_user_role(uuid, text) to authenticated;
grant execute on function public.admin_list_users() to authenticated;


-- ─── 3. Compendium COF ──────────────────────────────────────────────────────
-- Colonne auteur, puis politiques insert / update / delete distinctes.
-- Les éléments existants n'ont pas d'auteur : seuls le super admin (général)
-- et le MJ / co-MJ (campagne) peuvent les supprimer.

do $$
declare
  t text;
begin
  foreach t in array array[
    'armes_contact', 'armes_distance', 'armures', 'equipements', 'familles', 'peuples', 'profils', 'voies',
    'bestiaire', 'wiki_pages', 'categories'
  ] loop
    execute format('alter table public.%I add column if not exists created_by uuid default auth.uid() references auth.users(id) on delete set null', t);
    execute format('drop trigger if exists %I on public.%I', t || '_stamp_created_by', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.stamp_created_by()', t || '_stamp_created_by', t);
  end loop;
end;
$$;

-- Anciennes politiques permissives (USING true / WITH CHECK true).
drop policy if exists "Allow all for authenticated users" on public.armes_contact;
drop policy if exists "Allow all for authenticated users" on public.armes_distance;
drop policy if exists "Allow all for authenticated users" on public.armures;
drop policy if exists "Allow all for authenticated users" on public.equipements;
drop policy if exists "Allow delete familles" on public.familles;
drop policy if exists "Allow insert familles" on public.familles;
drop policy if exists "Allow read familles" on public.familles;
drop policy if exists "Autoriser accès total aux peuples pour utilisateurs connectés" on public.peuples;
drop policy if exists "Autoriser accès total aux voies pour utilisateurs connectés" on public.voies;
drop policy if exists voies_authenticated_all on public.voies;

-- voies n'avait que des politiques permissives : lecture alignée sur les autres tables.
drop policy if exists voies_select on public.voies;
create policy voies_select on public.voies
for select to authenticated
using (public.dnd_has_campaign_read_access(campaign_id));

-- Compendium (ouvert aux joueurs de la campagne).
do $$
declare
  t text;
begin
  foreach t in array array['armes_contact', 'armes_distance', 'armures', 'equipements', 'familles', 'peuples', 'profils', 'voies'] loop
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.can_write_compendium(campaign_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.can_write_compendium(campaign_id)) with check (public.can_write_compendium(campaign_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.can_delete_compendium(campaign_id, created_by))', t || '_delete', t);
  end loop;
end;
$$;

-- Bestiaire, grimoire et catégories (contenu de campagne réservé au MJ / co-MJ).
do $$
declare
  t text;
begin
  foreach t in array array['bestiaire', 'wiki_pages', 'categories'] loop
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.can_write_mj_content(campaign_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.can_write_mj_content(campaign_id)) with check (public.can_write_mj_content(campaign_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.can_delete_mj_content(campaign_id, created_by))', t || '_delete', t);
  end loop;
end;
$$;


-- ─── 4. Compendium D&D (mêmes règles, l'auteur est owner_id) ─────────────────

create or replace function public.dnd_can_write_spell(target_spell_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dnd_spells s
    where s.id = target_spell_id and public.can_write_compendium(s.campaign_id)
  );
$$;

create or replace function public.dnd_can_write_class(target_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.dnd_classes dc
    where dc.id = target_class_id and public.can_write_compendium(dc.campaign_id)
  );
$$;

do $$
declare
  t text;
begin
  foreach t in array array['dnd_spells', 'dnd_feats', 'dnd_backgrounds', 'dnd_equipment', 'dnd_species', 'dnd_classes'] loop
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (owner_id = auth.uid() and public.can_write_compendium(campaign_id))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.can_write_compendium(campaign_id)) with check (public.can_write_compendium(campaign_id))', t || '_update', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.can_delete_compendium(campaign_id, owner_id))', t || '_delete', t);
  end loop;

  foreach t in array array['dnd_spells', 'dnd_feats', 'dnd_backgrounds', 'dnd_equipment', 'dnd_species', 'dnd_classes', 'dnd_subclasses'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_keep_owner', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.keep_owner_id()', t || '_keep_owner', t);
  end loop;
end;
$$;

drop policy if exists dnd_subclasses_insert on public.dnd_subclasses;
create policy dnd_subclasses_insert on public.dnd_subclasses
for insert to authenticated
with check (
  owner_id = auth.uid()
  and public.dnd_can_read_class(class_id)
  and public.dnd_subclass_scope_ok(class_id, campaign_id)
  and public.can_write_compendium(campaign_id)
);

drop policy if exists dnd_subclasses_update on public.dnd_subclasses;
create policy dnd_subclasses_update on public.dnd_subclasses
for update to authenticated
using (public.can_write_compendium(campaign_id))
with check (
  public.dnd_subclass_scope_ok(class_id, campaign_id)
  and public.can_write_compendium(campaign_id)
);

drop policy if exists dnd_subclasses_delete on public.dnd_subclasses;
create policy dnd_subclasses_delete on public.dnd_subclasses
for delete to authenticated
using (public.can_delete_compendium(campaign_id, owner_id));


-- ─── 5. Scénarios : jamais d'accès hors campagne ────────────────────────────
-- Lecture : participants de la campagne (nécessaire aux politiques des chapitres).
-- Écriture : MJ / co-MJ.
drop policy if exists "Autoriser l'accès total aux scénarios pour les utilisateurs c" on public.scenarios;
drop policy if exists scenarios_select_campaign_access on public.scenarios;
drop policy if exists scenarios_select on public.scenarios;
drop policy if exists scenarios_insert on public.scenarios;
drop policy if exists scenarios_update on public.scenarios;
drop policy if exists scenarios_delete on public.scenarios;

create policy scenarios_select on public.scenarios
for select to authenticated
using (public.is_campaign_participant(campaign_id));

create policy scenarios_insert on public.scenarios
for insert to authenticated
with check (public.is_campaign_manager(campaign_id));

create policy scenarios_update on public.scenarios
for update to authenticated
using (public.is_campaign_manager(campaign_id))
with check (public.is_campaign_manager(campaign_id));

create policy scenarios_delete on public.scenarios
for delete to authenticated
using (public.is_campaign_manager(campaign_id));
