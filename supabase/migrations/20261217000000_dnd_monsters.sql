-- DND 5e bestiaire : monstres (isolé du bestiaire COF).
-- Bloc de statistiques (règles 2024) : identité, profil (type, taille, alignement, CA, initiative, PV,
-- vitesse, FP), caractéristiques, jets de sauvegarde, compétences, sens, langues,
-- résistances / immunités, traits et actions.

create table if not exists public.dnd_monsters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  -- Illustration facultative (URL publique, bucket compendium, dossier dnd/bestiaire)
  image_url text,
  -- Mêmes valeurs que dnd_species.creature_type
  creature_type text not null default 'humanoide',
  -- Une catégorie de taille : TP, P, M, G, TG, Gig
  size text not null default 'M',
  -- loyal_bon, neutre_bon, chaotique_bon, loyal_neutre, neutre, chaotique_neutre,
  -- loyal_mauvais, neutre_mauvais, chaotique_mauvais, non_aligne, tout_alignement ; null = non renseigné
  alignment text,
  armor_class integer not null default 10,
  -- Précision libre : « armure naturelle », « cotte de mailles, bouclier »
  armor_class_note text,
  -- Bonus d'initiative (en général le modificateur de DEX) ; score affiché = 10 + bonus
  initiative integer not null default 0,
  hit_points integer not null default 1,
  -- Dés de vie : « 6d10 + 12 »
  hit_dice text,
  -- Saisie libre : « 9 m, vol 18 m, nage 9 m »
  speed text,
  -- { "FOR": 10, "DEX": 10, "CON": 10, "INT": 10, "SAG": 10, "CHA": 10 }
  abilities jsonb not null default '{"FOR":10,"DEX":10,"CON":10,"INT":10,"SAG":10,"CHA":10}'::jsonb,
  -- Bonus des jets de sauvegarde maîtrisés : { "DEX": 5, "SAG": 3 }
  saving_throws jsonb not null default '{}'::jsonb,
  -- Bonus des compétences maîtrisées : { "perception": 4, "discretion": 6 }
  skills jsonb not null default '{}'::jsonb,
  senses text,
  languages text,
  -- Facteur de puissance : « 0 », « 1/8 », « 1/4 », « 1/2 », « 1 » … « 30 »
  challenge_rating text not null default '1',
  -- Saisie libre : « contondant, perforant et tranchant d'attaques non magiques »
  resistances text,
  -- Immunités aux dégâts et aux états
  immunities text,
  -- Traits et actions : [{ "title", "description" }]
  traits jsonb not null default '[]'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  source_book text,
  campaign_id uuid references public.campagnes(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint dnd_monsters_creature_type_check check (creature_type in (
    'aberration', 'bete', 'celeste', 'artificiel', 'dragon', 'elementaire', 'fee',
    'fielon', 'geant', 'humanoide', 'monstruosite', 'mort_vivant', 'plante', 'vase'
  )),
  constraint dnd_monsters_size_check check (size in ('TP', 'P', 'M', 'G', 'TG', 'Gig')),
  constraint dnd_monsters_alignment_check check (alignment is null or alignment in (
    'loyal_bon', 'neutre_bon', 'chaotique_bon', 'loyal_neutre', 'neutre', 'chaotique_neutre',
    'loyal_mauvais', 'neutre_mauvais', 'chaotique_mauvais', 'non_aligne', 'tout_alignement'
  )),
  constraint dnd_monsters_armor_class_check check (armor_class between 0 and 40),
  constraint dnd_monsters_initiative_check check (initiative between -30 and 30),
  constraint dnd_monsters_hit_points_check check (hit_points between 1 and 9999),
  constraint dnd_monsters_challenge_rating_check check (
    challenge_rating in ('0', '1/8', '1/4', '1/2')
    or (challenge_rating ~ '^[0-9]{1,2}$' and challenge_rating::integer between 1 and 30)
  ),
  constraint dnd_monsters_abilities_object_check check (jsonb_typeof(abilities) = 'object'),
  constraint dnd_monsters_saving_throws_object_check check (jsonb_typeof(saving_throws) = 'object'),
  constraint dnd_monsters_skills_object_check check (jsonb_typeof(skills) = 'object'),
  constraint dnd_monsters_traits_array_check check (jsonb_typeof(traits) = 'array'),
  constraint dnd_monsters_actions_array_check check (jsonb_typeof(actions) = 'array')
);

comment on column public.dnd_monsters.abilities is 'Valeurs de caractéristiques : { FOR, DEX, CON, INT, SAG, CHA } (1 à 30).';
comment on column public.dnd_monsters.saving_throws is 'Jets de sauvegarde maîtrisés et leur bonus total : { "DEX": 5 }.';
comment on column public.dnd_monsters.skills is 'Compétences maîtrisées et leur bonus total : { "perception": 4 }.';
comment on column public.dnd_monsters.traits is 'Traits du monstre : tableau JSON de { title, description }.';
comment on column public.dnd_monsters.actions is 'Actions du monstre : tableau JSON de { title, description }.';

create index if not exists dnd_monsters_campaign_name_idx on public.dnd_monsters(campaign_id, name);

alter table public.dnd_monsters enable row level security;

-- Lecture : auteur, ou membres de la campagne (monstres globaux lisibles par tous).
drop policy if exists dnd_monsters_select on public.dnd_monsters;
create policy dnd_monsters_select on public.dnd_monsters
for select to authenticated
using (
  owner_id = auth.uid()
  or public.dnd_has_campaign_read_access(campaign_id)
);

-- Écriture : mêmes règles que le bestiaire COF (contenu MJ).
-- Bestiaire général : éditeurs globaux ; bestiaire de campagne : MJ / co-MJ.
drop policy if exists dnd_monsters_insert on public.dnd_monsters;
create policy dnd_monsters_insert on public.dnd_monsters
for insert to authenticated
with check (owner_id = auth.uid() and public.can_write_mj_content(campaign_id));

drop policy if exists dnd_monsters_update on public.dnd_monsters;
create policy dnd_monsters_update on public.dnd_monsters
for update to authenticated
using (public.can_write_mj_content(campaign_id))
with check (public.can_write_mj_content(campaign_id));

drop policy if exists dnd_monsters_delete on public.dnd_monsters;
create policy dnd_monsters_delete on public.dnd_monsters
for delete to authenticated
using (public.can_delete_mj_content(campaign_id, owner_id));

-- L'auteur est fixé à la création.
drop trigger if exists dnd_monsters_keep_owner on public.dnd_monsters;
create trigger dnd_monsters_keep_owner before update on public.dnd_monsters
for each row execute function public.keep_owner_id();

grant all on public.dnd_monsters to authenticated;
grant all on public.dnd_monsters to service_role;
