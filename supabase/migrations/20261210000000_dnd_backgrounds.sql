-- DND 5e compendium : historiques (isolé du COF).
-- Un historique : 3 valeurs de caractéristiques, un don d'origine, 2 compétences,
-- une maîtrise d'outils et un ensemble d'équipement (ou 50 po).

create table if not exists public.dnd_backgrounds (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  -- Les 3 caractéristiques que l'historique permet d'augmenter (+2/+1 ou +1/+1/+1)
  ability_scores text[] not null default '{}',
  -- Don d'origine accordé
  feat_id uuid references public.dnd_feats(id) on delete set null,
  -- 2 compétences maîtrisées (clés : acrobaties, arcanes, athletisme, ...)
  skill_proficiencies text[] not null default '{}',
  tool_proficiency text,
  -- Ensemble d'équipement proposé (l'alternative est toujours 50 po)
  equipment text,
  source_book text,
  campaign_id uuid references public.campagnes(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dnd_backgrounds_ability_scores_check check (
    cardinality(ability_scores) <= 3
    and ability_scores <@ array['FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA']::text[]
  ),
  constraint dnd_backgrounds_skills_check check (
    cardinality(skill_proficiencies) <= 2
    and skill_proficiencies <@ array[
      'acrobaties', 'arcanes', 'athletisme', 'discretion', 'dressage', 'escamotage',
      'histoire', 'intimidation', 'intuition', 'investigation', 'medecine', 'nature',
      'perception', 'persuasion', 'religion', 'representation', 'survie', 'tromperie'
    ]::text[]
  )
);

comment on column public.dnd_backgrounds.ability_scores is
  'Les 3 caractéristiques de l''historique : +2 à l''une et +1 à une autre, ou +1 aux trois.';
comment on column public.dnd_backgrounds.equipment is
  'Ensemble d''équipement proposé ; le personnage peut prendre 50 po à la place.';

create index if not exists dnd_backgrounds_campaign_name_idx on public.dnd_backgrounds(campaign_id, name);
create index if not exists dnd_backgrounds_feat_idx on public.dnd_backgrounds(feat_id);

alter table public.dnd_backgrounds enable row level security;

-- Lecture : auteur, ou membres de la campagne de l'historique (historiques globaux lisibles par tous).
drop policy if exists dnd_backgrounds_select on public.dnd_backgrounds;
create policy dnd_backgrounds_select on public.dnd_backgrounds
for select to authenticated
using (
  owner_id = auth.uid()
  or public.dnd_has_campaign_read_access(campaign_id)
);

-- Écriture : auteur, ou MJ / co-MJ de la campagne de l'historique.
drop policy if exists dnd_backgrounds_insert on public.dnd_backgrounds;
create policy dnd_backgrounds_insert on public.dnd_backgrounds
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (campaign_id is null or public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_backgrounds_update on public.dnd_backgrounds;
create policy dnd_backgrounds_update on public.dnd_backgrounds
for update to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
)
with check (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_backgrounds_delete on public.dnd_backgrounds;
create policy dnd_backgrounds_delete on public.dnd_backgrounds
for delete to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

grant all on public.dnd_backgrounds to authenticated;
grant all on public.dnd_backgrounds to service_role;
