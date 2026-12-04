-- DND 5e compendium : dons (isolé du COF).
-- Un don : catégorie, prérequis, bénéfices, répétable ou non.

create table if not exists public.dnd_feats (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- origine, general, style_combat, faveur_epique
  category text not null default 'general',
  prerequisites text,
  -- Liste ordonnée de bénéfices : [{ "title": text, "description": text }]
  benefits jsonb not null default '[]'::jsonb,
  repeatable boolean not null default false,
  source_book text,
  campaign_id uuid references public.campagnes(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dnd_feats_category_check check (category in ('origine', 'general', 'style_combat', 'faveur_epique')),
  constraint dnd_feats_benefits_array_check check (jsonb_typeof(benefits) = 'array')
);

comment on column public.dnd_feats.prerequisites is 'Prérequis du don (texte libre), null si aucun.';
comment on column public.dnd_feats.benefits is 'Bénéfices accordés par le don : tableau JSON de { title, description }.';
comment on column public.dnd_feats.repeatable is 'Le don peut être choisi plusieurs fois.';

create index if not exists dnd_feats_campaign_category_name_idx on public.dnd_feats(campaign_id, category, name);

alter table public.dnd_feats enable row level security;

-- Lecture : auteur, ou membres de la campagne du don (dons globaux lisibles par tous).
drop policy if exists dnd_feats_select on public.dnd_feats;
create policy dnd_feats_select on public.dnd_feats
for select to authenticated
using (
  owner_id = auth.uid()
  or public.dnd_has_campaign_read_access(campaign_id)
);

-- Écriture : auteur du don, ou MJ / co-MJ de la campagne du don.
drop policy if exists dnd_feats_insert on public.dnd_feats;
create policy dnd_feats_insert on public.dnd_feats
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (campaign_id is null or public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_feats_update on public.dnd_feats;
create policy dnd_feats_update on public.dnd_feats
for update to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
)
with check (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_feats_delete on public.dnd_feats;
create policy dnd_feats_delete on public.dnd_feats
for delete to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

grant all on public.dnd_feats to authenticated;
grant all on public.dnd_feats to service_role;
