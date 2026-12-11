-- PJ D&D : rattrapage de 20261219000002, appliquée avant ses derniers ajouts.
-- Tout est idempotent : sans effet sur ce qui existe déjà.
alter table public.dnd_characters
  add column if not exists bonuses jsonb not null default '[]'::jsonb,
  add column if not exists extra_proficiencies jsonb not null default '{}'::jsonb,
  add column if not exists inventory jsonb,
  add column if not exists purse_cp integer,
  -- Personnalité (onglet Histoire et étape Détails du wizard).
  add column if not exists personality_traits text,
  add column if not exists ideals text,
  add column if not exists bonds text,
  add column if not exists flaws text,
  add column if not exists allies text,
  add column if not exists appearance text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'dnd_characters_bonuses_array') then
    alter table public.dnd_characters add constraint dnd_characters_bonuses_array check (jsonb_typeof(bonuses) = 'array');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'dnd_characters_extra_proficiencies_object') then
    alter table public.dnd_characters add constraint dnd_characters_extra_proficiencies_object check (jsonb_typeof(extra_proficiencies) = 'object');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'dnd_characters_inventory_array') then
    alter table public.dnd_characters add constraint dnd_characters_inventory_array check (inventory is null or jsonb_typeof(inventory) = 'array');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'dnd_characters_purse_check') then
    alter table public.dnd_characters add constraint dnd_characters_purse_check check (purse_cp is null or purse_cp >= 0);
  end if;
end $$;

-- La CA vient de l'armure équipée et des bonus.
alter table public.dnd_characters
  drop constraint if exists dnd_characters_armor_class_check,
  drop column if exists armor_class_override;
