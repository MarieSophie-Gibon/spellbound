-- DND 5e compendium : sorts (isolé du COF).
-- Tables : dnd_spells (le sort) et dnd_spell_classes (classes ayant accès au sort,
-- liées à dnd_classes).

create table if not exists public.dnd_spells (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- 0 = sort mineur (cantrip), 1 à 9 = niveau du sort
  level smallint not null default 0,
  school text not null,
  casting_time text not null default 'action',
  range text,
  -- V (verbale), S (somatique), M (matérielle)
  components text[] not null default '{}',
  material text,
  duration text,
  concentration boolean not null default false,
  -- caractéristique du jet de sauvegarde (FOR, DEX, CON, INT, SAG, CHA), null si aucun
  saving_throw text,
  damage text,
  higher_levels text,
  description text,
  source_book text,
  campaign_id uuid references public.campagnes(id) on delete cascade,
  owner_id uuid not null default auth.uid(),
  is_custom boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dnd_spells_level_check check (level between 0 and 9),
  constraint dnd_spells_school_check check (school in (
    'abjuration', 'divination', 'enchantement', 'evocation',
    'illusion', 'invocation', 'necromancie', 'transmutation'
  )),
  constraint dnd_spells_casting_time_check check (casting_time in ('action', 'bonus_action', 'reaction')),
  constraint dnd_spells_components_check check (components <@ array['V', 'S', 'M']::text[]),
  constraint dnd_spells_saving_throw_check check (
    saving_throw is null or saving_throw in ('FOR', 'DEX', 'CON', 'INT', 'SAG', 'CHA')
  )
);

create table if not exists public.dnd_spell_classes (
  spell_id uuid not null references public.dnd_spells(id) on delete cascade,
  class_id uuid not null references public.dnd_classes(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (spell_id, class_id)
);

create index if not exists dnd_spells_campaign_level_name_idx on public.dnd_spells(campaign_id, level, name);
create index if not exists dnd_spell_classes_class_idx on public.dnd_spell_classes(class_id);

-- Écriture : auteur du sort, ou MJ / co-MJ de la campagne du sort.
create or replace function public.dnd_can_write_spell(target_spell_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.dnd_spells s
    where s.id = target_spell_id
      and (
        s.owner_id = auth.uid()
        or (s.campaign_id is not null and public.is_campaign_manager(s.campaign_id))
      )
  );
$$;

create or replace function public.dnd_can_read_spell(target_spell_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.dnd_spells s
    where s.id = target_spell_id
      and (
        s.owner_id = auth.uid()
        or public.dnd_has_campaign_read_access(s.campaign_id)
      )
  );
$$;

grant execute on function public.dnd_can_write_spell(uuid) to authenticated;
grant execute on function public.dnd_can_read_spell(uuid) to authenticated;

alter table public.dnd_spells enable row level security;
alter table public.dnd_spell_classes enable row level security;

-- dnd_spells policies
drop policy if exists dnd_spells_select on public.dnd_spells;
create policy dnd_spells_select on public.dnd_spells
for select to authenticated
using (
  owner_id = auth.uid()
  or public.dnd_has_campaign_read_access(campaign_id)
);

drop policy if exists dnd_spells_insert on public.dnd_spells;
create policy dnd_spells_insert on public.dnd_spells
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (campaign_id is null or public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_spells_update on public.dnd_spells;
create policy dnd_spells_update on public.dnd_spells
for update to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
)
with check (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

drop policy if exists dnd_spells_delete on public.dnd_spells;
create policy dnd_spells_delete on public.dnd_spells
for delete to authenticated
using (
  owner_id = auth.uid()
  or (campaign_id is not null and public.is_campaign_manager(campaign_id))
);

-- dnd_spell_classes policies
drop policy if exists dnd_spell_classes_select on public.dnd_spell_classes;
create policy dnd_spell_classes_select on public.dnd_spell_classes
for select to authenticated
using (public.dnd_can_read_spell(spell_id));

drop policy if exists dnd_spell_classes_write on public.dnd_spell_classes;
create policy dnd_spell_classes_write on public.dnd_spell_classes
for all to authenticated
using (public.dnd_can_write_spell(spell_id))
with check (public.dnd_can_write_spell(spell_id) and public.dnd_can_read_class(class_id));

grant all on public.dnd_spells to authenticated;
grant all on public.dnd_spell_classes to authenticated;
grant all on public.dnd_spells to service_role;
grant all on public.dnd_spell_classes to service_role;
