-- DND 5e compendium : espèces (remplacent les races, isolé du COF).
-- Une espèce : description, illustration, traits d'espèce (type de créature, taille, vitesse)
-- et traits spéciaux.

create table if not exists public.dnd_species (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  -- Illustration facultative (URL publique, bucket compendium, dossier dnd/especes)
  image_url text,
  -- aberration, bete, celeste, artificiel, dragon, elementaire, fee, fielon, geant,
  -- humanoide, monstruosite, mort_vivant, plante, vase
  creature_type text not null default 'humanoide',
  -- Une ou plusieurs catégories de taille (plusieurs = au choix du joueur) : TP, P, M, G, TG, Gig
  sizes text[] not null default '{M}',
  -- Vitesse au sol, en mètres
  speed_m numeric(5, 1) not null default 9,
  -- Liste ordonnée de traits spéciaux : [{ "title", "description", "level": 1-20, "activation": passif|actif,
  --   "uses": entier|"maitrise"|null, "recovery": repos_court|repos_long|null,
  --   "spell_id": id d'un sort de dnd_spells|null, "options": [{ "title", "description" }] }]
  traits jsonb not null default '[]'::jsonb,
  source_book text,
  campaign_id uuid references public.campagnes(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint dnd_species_creature_type_check check (creature_type in (
    'aberration', 'bete', 'celeste', 'artificiel', 'dragon', 'elementaire', 'fee',
    'fielon', 'geant', 'humanoide', 'monstruosite', 'mort_vivant', 'plante', 'vase'
  )),
  constraint dnd_species_sizes_check check (
    cardinality(sizes) between 1 and 6
    and sizes <@ array['TP', 'P', 'M', 'G', 'TG', 'Gig']::text[]
  ),
  constraint dnd_species_speed_check check (speed_m >= 0 and speed_m <= 100),
  constraint dnd_species_traits_array_check check (jsonb_typeof(traits) = 'array')
);

comment on column public.dnd_species.sizes is
  'Catégories de taille possibles ; plusieurs valeurs = le joueur choisit à la création du personnage.';
comment on column public.dnd_species.speed_m is 'Vitesse au sol, en mètres.';
comment on column public.dnd_species.traits is 'Traits spéciaux de l''espèce : tableau JSON de { title, description, level, activation, uses, recovery, spell_id, options }.';

create index if not exists dnd_species_campaign_name_idx on public.dnd_species(campaign_id, name);

alter table public.dnd_species enable row level security;

-- Lecture : auteur, ou membres de la campagne (espèces globales lisibles par tous).
drop policy if exists dnd_species_select on public.dnd_species;
create policy dnd_species_select on public.dnd_species
for select to authenticated
using (
  owner_id = auth.uid()
  or public.dnd_has_campaign_read_access(campaign_id)
);

-- Écriture : auteur, ou MJ / co-MJ de la campagne.
drop policy if exists dnd_species_insert on public.dnd_species;
create policy dnd_species_insert on public.dnd_species
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (campaign_id is null or public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_species_update on public.dnd_species;
create policy dnd_species_update on public.dnd_species
for update to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
)
with check (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_species_delete on public.dnd_species;
create policy dnd_species_delete on public.dnd_species
for delete to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

grant all on public.dnd_species to authenticated;
grant all on public.dnd_species to service_role;
