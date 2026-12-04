-- ============================================================
-- Migration : pas de suppression en cascade du travail des autres
--
-- Supprimer un profil ou un peuple supprime ses voies (cascade), et
-- supprimer une famille supprime ses profils. Pour qu'un rédacteur ou
-- un joueur ne supprime jamais, par ce biais, ce qu'un autre a ajouté :
-- la suppression est refusée si un élément rattaché ne pourrait pas
-- être supprimé directement par cet utilisateur (can_delete_compendium).
-- Le super admin (contenu général) et le MJ / co-MJ (contenu de
-- campagne) ne sont donc jamais bloqués.
-- ============================================================

create or replace function public.block_delete_with_others_content()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Suppressions techniques (service_role, suppression de campagne…) : pas de contrôle.
  if auth.uid() is null then
    return old;
  end if;

  if tg_table_name = 'profils' and exists (
    select 1 from public.voies v
    where v.profil_id = old.id and not public.can_delete_compendium(v.campaign_id, v.created_by)
  ) then
    raise exception 'Suppression impossible : ce profil contient des voies ajoutées par d''autres. Demandez au super admin.'
      using errcode = '42501';
  end if;

  if tg_table_name = 'peuples' and exists (
    select 1 from public.voies v
    where v.peuple_id = old.id and not public.can_delete_compendium(v.campaign_id, v.created_by)
  ) then
    raise exception 'Suppression impossible : ce peuple contient des voies ajoutées par d''autres. Demandez au super admin.'
      using errcode = '42501';
  end if;

  if tg_table_name = 'familles' and exists (
    select 1 from public.profils p
    where p.famille_id = old.id and not public.can_delete_compendium(p.campaign_id, p.created_by)
  ) then
    raise exception 'Suppression impossible : cette famille contient des profils ajoutés par d''autres. Demandez au super admin.'
      using errcode = '42501';
  end if;

  return old;
end;
$$;

drop trigger if exists profils_block_delete_with_others_content on public.profils;
create trigger profils_block_delete_with_others_content
  before delete on public.profils
  for each row execute function public.block_delete_with_others_content();

drop trigger if exists peuples_block_delete_with_others_content on public.peuples;
create trigger peuples_block_delete_with_others_content
  before delete on public.peuples
  for each row execute function public.block_delete_with_others_content();

drop trigger if exists familles_block_delete_with_others_content on public.familles;
create trigger familles_block_delete_with_others_content
  before delete on public.familles
  for each row execute function public.block_delete_with_others_content();
