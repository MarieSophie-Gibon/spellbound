-- DND 5e : personnages joueurs (PJ) d'une campagne, isolés des PJ COF (table pj).
-- Semi-automatisation : la fiche enregistre les CHOIX du joueur (classe, historique, espèce,
-- valeurs de caractéristique, compétences, options d'aptitudes, sorts, PV gagnés par niveau…) ;
-- les valeurs dérivées (modificateurs, bonus de maîtrise, PV max, CA, DD des sorts, aptitudes
-- acquises au niveau du personnage) sont calculées par l'application à partir du compendium.

create table if not exists public.dnd_characters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campagnes(id) on delete cascade,
  -- Joueur à qui appartient le PJ ; null = PJ non attribué (géré par le MJ)
  user_id uuid references auth.users(id) on delete set null,
  owner_id uuid not null default auth.uid(),

  name text not null,
  -- Illustration facultative (URL publique, bucket compendium, dossier dnd/pj) et cadrages
  image_url text,
  card_frame jsonb,
  token_frame jsonb,

  -- Origines et classe (compendium D&D). Pas de multiclasse.
  class_id uuid references public.dnd_classes(id) on delete set null,
  subclass_id uuid references public.dnd_subclasses(id) on delete set null,
  species_id uuid references public.dnd_species(id) on delete set null,
  background_id uuid references public.dnd_backgrounds(id) on delete set null,

  level integer not null default 1,
  xp integer not null default 0,
  size text not null default 'M',
  alignment text,

  -- Caractéristiques : méthode de génération, valeurs attribuées (avant ajustements),
  -- ajustements de l'historique ({"FOR":2,"DEX":1}).
  ability_method text not null default 'standard',
  base_abilities jsonb not null default '{"FOR":10,"DEX":10,"CON":10,"INT":10,"SAG":10,"CHA":10}'::jsonb,
  background_bonuses jsonb not null default '{}'::jsonb,

  -- Compétences choisies parmi celles de la classe (celles de l'historique sont acquises d'office)
  class_skills jsonb not null default '[]'::jsonb,
  -- Langues en plus du commun
  languages jsonb not null default '[]'::jsonb,
  -- Équipement de départ : choix de classe (A = 0, B = 1…) et ensemble d'historique ou 50 po
  class_equipment_option integer not null default 0,
  background_equipment_set boolean not null default true,

  -- Option retenue pour chaque aptitude à options, par clé d'aptitude
  feature_choices jsonb not null default '{}'::jsonb,
  -- Montées de niveau : [{ "level": 2, "hp_gain": 5, "feat_id": null, "ability_bonuses": {} }]
  level_choices jsonb not null default '[]'::jsonb,

  -- Sorts mineurs et sorts préparés (ids dnd_spells)
  cantrip_ids jsonb not null default '[]'::jsonb,
  spell_ids jsonb not null default '[]'::jsonb,

  -- Suivi en jeu
  hp_current integer,
  hp_temp integer not null default 0,
  armor_class_override integer,

  description text,
  backstory text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint dnd_characters_level_check check (level between 1 and 20),
  constraint dnd_characters_xp_check check (xp >= 0),
  constraint dnd_characters_size_check check (size in ('TP', 'P', 'M', 'G', 'TG', 'Gig')),
  constraint dnd_characters_alignment_check check (alignment is null or alignment in (
    'loyal_bon', 'neutre_bon', 'chaotique_bon', 'loyal_neutre', 'neutre', 'chaotique_neutre',
    'loyal_mauvais', 'neutre_mauvais', 'chaotique_mauvais'
  )),
  constraint dnd_characters_ability_method_check check (ability_method in ('standard', 'aleatoire', 'achat', 'libre')),
  constraint dnd_characters_hp_temp_check check (hp_temp >= 0),
  constraint dnd_characters_armor_class_check check (armor_class_override is null or armor_class_override between 0 and 40),
  constraint dnd_characters_base_abilities_object_check check (jsonb_typeof(base_abilities) = 'object'),
  constraint dnd_characters_background_bonuses_object_check check (jsonb_typeof(background_bonuses) = 'object'),
  constraint dnd_characters_feature_choices_object_check check (jsonb_typeof(feature_choices) = 'object'),
  constraint dnd_characters_class_skills_array_check check (jsonb_typeof(class_skills) = 'array'),
  constraint dnd_characters_languages_array_check check (jsonb_typeof(languages) = 'array'),
  constraint dnd_characters_level_choices_array_check check (jsonb_typeof(level_choices) = 'array'),
  constraint dnd_characters_cantrip_ids_array_check check (jsonb_typeof(cantrip_ids) = 'array'),
  constraint dnd_characters_spell_ids_array_check check (jsonb_typeof(spell_ids) = 'array')
);

comment on table public.dnd_characters is 'PJ D&D 5e d''une campagne : choix de création et de montée de niveau ; valeurs dérivées calculées par l''application.';

create index if not exists dnd_characters_campaign_name_idx on public.dnd_characters(campaign_id, name);
create index if not exists dnd_characters_user_idx on public.dnd_characters(user_id);

alter table public.dnd_characters enable row level security;

-- Lecture : tous les participants de la campagne (comme les PJ COF).
drop policy if exists dnd_characters_select on public.dnd_characters;
create policy dnd_characters_select on public.dnd_characters
for select to authenticated
using (public.is_campaign_participant(campaign_id));

-- Création : le MJ / co-MJ (pour n'importe quel joueur), ou un participant pour lui-même.
drop policy if exists dnd_characters_insert on public.dnd_characters;
create policy dnd_characters_insert on public.dnd_characters
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (
    public.is_campaign_manager(campaign_id)
    or (user_id = auth.uid() and public.is_campaign_participant(campaign_id))
  )
);

-- Modification : le MJ / co-MJ, ou le joueur sur son propre PJ (sans pouvoir le céder).
drop policy if exists dnd_characters_update on public.dnd_characters;
create policy dnd_characters_update on public.dnd_characters
for update to authenticated
using (public.is_campaign_manager(campaign_id) or user_id = auth.uid())
with check (public.is_campaign_manager(campaign_id) or user_id = auth.uid());

drop policy if exists dnd_characters_delete on public.dnd_characters;
create policy dnd_characters_delete on public.dnd_characters
for delete to authenticated
using (public.is_campaign_manager(campaign_id) or user_id = auth.uid());

-- L'auteur est fixé à la création.
drop trigger if exists dnd_characters_keep_owner on public.dnd_characters;
create trigger dnd_characters_keep_owner before update on public.dnd_characters
for each row execute function public.keep_owner_id();

grant all on public.dnd_characters to authenticated;
grant all on public.dnd_characters to service_role;
