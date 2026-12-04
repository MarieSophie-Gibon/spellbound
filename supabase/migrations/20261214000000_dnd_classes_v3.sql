-- DND 5e compendium : compléments des classes et sous-classes (suite de 20261213000000_dnd_classes_v2.sql).
-- Illustration des classes, récupération de la ressource de classe, sous-classes propres à une campagne.
-- Idempotent : peut être rejoué sans erreur.

-- ── Classes ────────────────────────────────────────────────────────────

alter table public.dnd_classes
  -- Illustration facultative (URL publique, bucket compendium, dossier dnd/classes)
  add column if not exists image_url text,
  -- Récupération de la ressource : repos_court (tout, à chaque repos) ou repos_long (tout au repos long)
  add column if not exists resource_recovery text,
  -- Avec repos_long : points récupérés à chaque repos court (ex. 1 Rage) ; null si aucun
  add column if not exists resource_short_rest_regain integer;

-- Classes qui avaient déjà une ressource : récupération au repos long par défaut.
update public.dnd_classes
set resource_recovery = 'repos_long'
where resource_name is not null
  and resource_recovery is null;

alter table public.dnd_classes drop constraint if exists dnd_classes_resource_recovery_check;
alter table public.dnd_classes add constraint dnd_classes_resource_recovery_check check (
  (resource_recovery is null or resource_recovery in ('repos_court', 'repos_long'))
  and (resource_short_rest_regain is null or resource_short_rest_regain between 1 and 999)
);

-- ── Sous-classes propres à une campagne ────────────────────────────────
-- Une sous-classe a sa propre portée : générale (campaign_id null) ou privée à une campagne,
-- y compris quand sa classe est générale (ex. une sous-classe maison du Barbare).
-- Une sous-classe ne peut pas viser une autre campagne que celle de sa classe.

alter table public.dnd_subclasses
  add column if not exists campaign_id uuid references public.campagnes(id) on delete cascade,
  add column if not exists owner_id uuid,
  add column if not exists is_custom boolean not null default false;

-- Sous-classes existantes : même auteur et même portée que leur classe.
update public.dnd_subclasses ds
set owner_id = dc.owner_id,
    campaign_id = coalesce(ds.campaign_id, dc.campaign_id),
    is_custom = dc.is_custom
from public.dnd_classes dc
where dc.id = ds.class_id
  and ds.owner_id is null;

alter table public.dnd_subclasses alter column owner_id set default auth.uid();
alter table public.dnd_subclasses alter column owner_id set not null;

create index if not exists dnd_subclasses_campaign_idx on public.dnd_subclasses(campaign_id);

-- Vrai si la sous-classe peut appartenir à cette campagne : classe générale, ou classe de la même campagne.
create or replace function public.dnd_subclass_scope_ok(target_class_id uuid, target_campaign_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.dnd_classes dc
    where dc.id = target_class_id
      and (dc.campaign_id is null or dc.campaign_id = target_campaign_id)
  );
$$;

drop policy if exists dnd_subclasses_write on public.dnd_subclasses;
drop policy if exists dnd_subclasses_select on public.dnd_subclasses;
create policy dnd_subclasses_select on public.dnd_subclasses
for select to authenticated
using (
  public.dnd_can_read_class(class_id)
  and (owner_id = auth.uid() or public.dnd_has_campaign_read_access(campaign_id))
);

drop policy if exists dnd_subclasses_insert on public.dnd_subclasses;
create policy dnd_subclasses_insert on public.dnd_subclasses
for insert to authenticated
with check (
  owner_id = auth.uid()
  and public.dnd_can_read_class(class_id)
  and public.dnd_subclass_scope_ok(class_id, campaign_id)
  and (campaign_id is null or public.is_campaign_manager(campaign_id))
);

-- Modification / suppression : auteur, MJ / co-MJ de la campagne, ou auteur de la classe
-- pour les sous-classes générales.
drop policy if exists dnd_subclasses_update on public.dnd_subclasses;
create policy dnd_subclasses_update on public.dnd_subclasses
for update to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
  or (campaign_id is null and public.dnd_can_write_class(class_id))
)
with check (
  public.dnd_subclass_scope_ok(class_id, campaign_id)
  and (
    owner_id = auth.uid()
    or (campaign_id is not null and public.is_campaign_manager(campaign_id))
    or (campaign_id is null and public.dnd_can_write_class(class_id))
  )
);

drop policy if exists dnd_subclasses_delete on public.dnd_subclasses;
create policy dnd_subclasses_delete on public.dnd_subclasses
for delete to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
  or (campaign_id is null and public.dnd_can_write_class(class_id))
);
