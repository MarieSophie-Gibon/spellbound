-- DND 5e compendium : équipements (isolé du COF).
-- Une seule table pour les trois types : armes, armures et équipement d'aventurier.
-- Les colonnes propres à un type restent nulles pour les autres.

create table if not exists public.dnd_equipment (
  id uuid primary key default gen_random_uuid(),
  -- arme, armure, aventurier
  kind text not null,
  name text not null,
  description text,
  -- Prix d'achat en pièces de cuivre (1 pa = 10 pc, 1 po = 100 pc) ; revente = moitié
  price_cp integer,
  weight_kg numeric(8, 2),

  -- Armes
  weapon_category text,            -- courante, guerre
  weapon_range text,               -- corps_a_corps, distance
  damage text,                     -- ex. 1d8
  damage_type text,                -- contondants, perforants, tranchants
  versatile_damage text,           -- dégâts à deux mains (propriété Polyvalente)
  range text,                      -- portée normale / longue (Lancer, Munitions, Portée)
  properties text[] not null default '{}',
  mastery text,                    -- botte d'arme

  -- Armures
  armor_category text,             -- legere, intermediaire, lourde
  armor_class smallint,            -- CA de base (le modificateur de Dex dépend de la catégorie)
  strength_requirement smallint,   -- Force minimale, sinon vitesse -3 m
  stealth_disadvantage boolean not null default false,

  source_book text,
  campaign_id uuid references public.campagnes(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint dnd_equipment_kind_check check (kind in ('arme', 'armure', 'aventurier')),
  constraint dnd_equipment_price_check check (price_cp is null or price_cp >= 0),
  constraint dnd_equipment_weight_check check (weight_kg is null or weight_kg >= 0),
  constraint dnd_equipment_weapon_category_check check (weapon_category is null or weapon_category in ('courante', 'guerre')),
  constraint dnd_equipment_weapon_range_check check (weapon_range is null or weapon_range in ('corps_a_corps', 'distance')),
  constraint dnd_equipment_damage_type_check check (damage_type is null or damage_type in ('contondants', 'perforants', 'tranchants')),
  constraint dnd_equipment_properties_check check (properties <@ array[
    'allonge', 'chargement', 'deux_mains', 'finesse', 'lancer',
    'legere', 'lourde', 'munitions', 'polyvalente', 'portee'
  ]::text[]),
  constraint dnd_equipment_mastery_check check (mastery is null or mastery in (
    'coup_double', 'ecorchure', 'enchainement', 'ouverture',
    'poussee', 'ralentissement', 'renversement', 'sape'
  )),
  constraint dnd_equipment_armor_category_check check (armor_category is null or armor_category in ('legere', 'intermediaire', 'lourde')),
  constraint dnd_equipment_armor_class_check check (armor_class is null or armor_class between 0 and 30),
  constraint dnd_equipment_strength_check check (strength_requirement is null or strength_requirement between 1 and 30),
  -- Champs obligatoires selon le type
  constraint dnd_equipment_weapon_required_check check (kind <> 'arme' or (weapon_category is not null and weapon_range is not null)),
  constraint dnd_equipment_armor_required_check check (kind <> 'armure' or (armor_category is not null and armor_class is not null))
);

comment on column public.dnd_equipment.price_cp is 'Prix d''achat en pièces de cuivre ; la revente est estimée à la moitié.';
comment on column public.dnd_equipment.strength_requirement is
  'Force minimale : en dessous, la vitesse du porteur est réduite de 3 m.';
comment on column public.dnd_equipment.stealth_disadvantage is
  'Le porteur subit un désavantage à ses tests de Dextérité (Discrétion).';

create index if not exists dnd_equipment_campaign_kind_name_idx on public.dnd_equipment(campaign_id, kind, name);

alter table public.dnd_equipment enable row level security;

-- Lecture : auteur, ou membres de la campagne (équipements globaux lisibles par tous).
drop policy if exists dnd_equipment_select on public.dnd_equipment;
create policy dnd_equipment_select on public.dnd_equipment
for select to authenticated
using (
  owner_id = auth.uid()
  or public.dnd_has_campaign_read_access(campaign_id)
);

-- Écriture : auteur, ou MJ / co-MJ de la campagne.
drop policy if exists dnd_equipment_insert on public.dnd_equipment;
create policy dnd_equipment_insert on public.dnd_equipment
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (campaign_id is null or public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_equipment_update on public.dnd_equipment;
create policy dnd_equipment_update on public.dnd_equipment
for update to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
)
with check (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_equipment_delete on public.dnd_equipment;
create policy dnd_equipment_delete on public.dnd_equipment
for delete to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

grant all on public.dnd_equipment to authenticated;
grant all on public.dnd_equipment to service_role;
