-- DND 5e compendium : classes et sous-classes (wizard du compendium).
-- Complète les tables créées par 20260817153000_dnd_compendium_classes.sql, sans les recréer :
-- dnd_spell_classes y fait référence. Idempotent : peut être rejoué sans erreur.
--
-- Les aptitudes et le tableau d'évolution sont stockés en jsonb sur la classe (et sur la
-- sous-classe pour ses aptitudes), comme les traits d'espèce : un enregistrement = une écriture.
-- Les anciennes tables dnd_class_progression, dnd_class_features et dnd_subclass_features
-- ne sont plus utilisées par l'application ; elles sont conservées (aucune donnée supprimée).

-- ── Classes ────────────────────────────────────────────────────────────

alter table public.dnd_classes
  -- Une ou deux caractéristiques principales (ex. Force ou Dextérité) : FOR, DEX, CON, INT, SAG, CHA
  add column if not exists primary_abilities text[] not null default '{}',
  -- Compétences parmi lesquelles le joueur en choisit skill_choices_count
  add column if not exists skill_options text[] not null default '{}',
  -- Précision sur les maîtrises d'armes (ex. « armes de guerre dotées de la propriété Légère »)
  add column if not exists weapon_proficiency_note text,
  -- Ressource de classe (ex. « Points de sorcellerie »), null si la classe n'en a pas
  add column if not exists resource_name text,
  -- La classe lance des sorts : colonnes de sorts dans le tableau d'évolution
  add column if not exists is_spellcaster boolean not null default false,
  -- Colonnes « autres bonus » du tableau d'évolution : [{ "key", "label" }]
  add column if not exists progression_columns jsonb not null default '[]'::jsonb,
  -- Tableau d'évolution, une entrée par niveau : [{ "level", "proficiency_bonus", "resources",
  --   "extras": { key: texte }, "cantrips", "prepared", "slots": [9 entiers] }]
  add column if not exists progression jsonb not null default '[]'::jsonb,
  -- Aptitudes de classe (même format que les traits d'espèce, plus effects et resource_cost)
  add column if not exists features jsonb not null default '[]'::jsonb;

-- Reprise de l'ancienne caractéristique principale unique.
update public.dnd_classes
set primary_abilities = array[primary_ability]
where primary_ability is not null
  and cardinality(primary_abilities) = 0;

alter table public.dnd_classes drop constraint if exists dnd_classes_jsonb_arrays_check;
alter table public.dnd_classes add constraint dnd_classes_jsonb_arrays_check check (
  jsonb_typeof(progression_columns) = 'array'
  and jsonb_typeof(progression) = 'array'
  and jsonb_typeof(features) = 'array'
  and jsonb_typeof(starting_equipment_options) = 'array'
);

comment on column public.dnd_classes.starting_equipment_options is
  'Équipement de départ au choix : [{ "items": [{ "equipment_id", "quantity" }], "gold_cp" }] (A, B, …).';
comment on column public.dnd_classes.weapon_proficiencies is 'Maîtrises d''armes : courante, guerre.';
comment on column public.dnd_classes.armor_training is 'Formation aux armures : legere, intermediaire, lourde, boucliers.';

-- ── Sous-classes ───────────────────────────────────────────────────────

alter table public.dnd_subclasses
  add column if not exists source_book text,
  -- Aptitudes de sous-classe (même format que les aptitudes de classe)
  add column if not exists features jsonb not null default '[]'::jsonb;

alter table public.dnd_subclasses drop constraint if exists dnd_subclasses_features_array_check;
alter table public.dnd_subclasses add constraint dnd_subclasses_features_array_check check (jsonb_typeof(features) = 'array');

create index if not exists dnd_subclasses_class_name_idx on public.dnd_subclasses(class_id, name);

-- ── Droits : mêmes règles que les autres tables du compendium D&D ──────
-- Écriture : auteur, ou MJ / co-MJ de la campagne (is_campaign_manager).
-- Les sous-classes héritent des droits de leur classe.

create or replace function public.dnd_can_write_class(target_class_id uuid)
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
      and (
        dc.owner_id = auth.uid()
        or (dc.campaign_id is not null and public.is_campaign_manager(dc.campaign_id))
      )
  );
$$;

drop policy if exists dnd_classes_insert on public.dnd_classes;
create policy dnd_classes_insert on public.dnd_classes
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (campaign_id is null or public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_classes_update on public.dnd_classes;
create policy dnd_classes_update on public.dnd_classes
for update to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
)
with check (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_classes_delete on public.dnd_classes;
create policy dnd_classes_delete on public.dnd_classes
for delete to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);
