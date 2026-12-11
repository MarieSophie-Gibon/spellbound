-- DND 5e : PNJ d'une campagne (isolés des PNJ COF).
-- Même bloc de statistiques que les monstres (dnd_monsters) ; un PNJ appartient toujours à une campagne.

create table if not exists public.dnd_npcs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  -- Illustration facultative (URL publique, bucket compendium, dossier dnd/pnj)
  image_url text,
  creature_type text not null default 'humanoide',
  -- Espèce du compendium D&D (elfe, nain…), en plus du type de créature ; facultative
  species_id uuid references public.dnd_species(id) on delete set null,
  size text not null default 'M',
  alignment text,
  armor_class integer not null default 10,
  armor_class_note text,
  -- Bonus d'initiative ; score affiché = 10 + bonus
  initiative integer not null default 0,
  hit_points integer not null default 1,
  hit_dice text,
  speed text,
  abilities jsonb not null default '{"FOR":10,"DEX":10,"CON":10,"INT":10,"SAG":10,"CHA":10}'::jsonb,
  saving_throws jsonb not null default '{}'::jsonb,
  skills jsonb not null default '{}'::jsonb,
  senses text,
  languages text,
  challenge_rating text not null default '1',
  vulnerabilities text,
  resistances text,
  immunities text,
  traits jsonb not null default '[]'::jsonb,
  actions jsonb not null default '[]'::jsonb,
  source_book text,
  campaign_id uuid not null references public.campagnes(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint dnd_npcs_creature_type_check check (creature_type in (
    'aberration', 'bete', 'celeste', 'artificiel', 'dragon', 'elementaire', 'fee',
    'fielon', 'geant', 'humanoide', 'monstruosite', 'mort_vivant', 'plante', 'vase'
  )),
  constraint dnd_npcs_size_check check (size in ('TP', 'P', 'M', 'G', 'TG', 'Gig')),
  constraint dnd_npcs_alignment_check check (alignment is null or alignment in (
    'loyal_bon', 'neutre_bon', 'chaotique_bon', 'loyal_neutre', 'neutre', 'chaotique_neutre',
    'loyal_mauvais', 'neutre_mauvais', 'chaotique_mauvais', 'non_aligne', 'tout_alignement'
  )),
  constraint dnd_npcs_armor_class_check check (armor_class between 0 and 40),
  constraint dnd_npcs_initiative_check check (initiative between -30 and 30),
  constraint dnd_npcs_hit_points_check check (hit_points between 1 and 9999),
  constraint dnd_npcs_challenge_rating_check check (
    challenge_rating in ('0', '1/8', '1/4', '1/2')
    or (challenge_rating ~ '^[0-9]{1,2}$' and challenge_rating::integer between 1 and 30)
  ),
  constraint dnd_npcs_abilities_object_check check (jsonb_typeof(abilities) = 'object'),
  constraint dnd_npcs_saving_throws_object_check check (jsonb_typeof(saving_throws) = 'object'),
  constraint dnd_npcs_skills_object_check check (jsonb_typeof(skills) = 'object'),
  constraint dnd_npcs_traits_array_check check (jsonb_typeof(traits) = 'array'),
  constraint dnd_npcs_actions_array_check check (jsonb_typeof(actions) = 'array')
);

comment on table public.dnd_npcs is 'PNJ D&D 5e d''une campagne : même bloc de statistiques que dnd_monsters.';

create index if not exists dnd_npcs_campaign_name_idx on public.dnd_npcs(campaign_id, name);

alter table public.dnd_npcs enable row level security;

-- Mêmes règles que les PNJ COF : lecture par les participants de la campagne
-- (l'appli ne montre les PNJ qu'au MJ / co-MJ), écriture par le MJ / co-MJ.
drop policy if exists dnd_npcs_select on public.dnd_npcs;
create policy dnd_npcs_select on public.dnd_npcs
for select to authenticated
using (public.is_campaign_participant(campaign_id));

drop policy if exists dnd_npcs_insert on public.dnd_npcs;
create policy dnd_npcs_insert on public.dnd_npcs
for insert to authenticated
with check (owner_id = auth.uid() and public.is_campaign_manager(campaign_id));

drop policy if exists dnd_npcs_update on public.dnd_npcs;
create policy dnd_npcs_update on public.dnd_npcs
for update to authenticated
using (public.is_campaign_manager(campaign_id))
with check (public.is_campaign_manager(campaign_id));

drop policy if exists dnd_npcs_delete on public.dnd_npcs;
create policy dnd_npcs_delete on public.dnd_npcs
for delete to authenticated
using (public.is_campaign_manager(campaign_id));

-- L'auteur est fixé à la création.
drop trigger if exists dnd_npcs_keep_owner on public.dnd_npcs;
create trigger dnd_npcs_keep_owner before update on public.dnd_npcs
for each row execute function public.keep_owner_id();

grant all on public.dnd_npcs to authenticated;
grant all on public.dnd_npcs to service_role;
