-- PJ D&D : bonus (libres ou apportés par un objet), maîtrises supplémentaires, inventaire, bourse et personnalité.
-- La CA n'est plus fixée à la main : elle vient de l'armure équipée et des bonus.
alter table public.dnd_characters
  add column if not exists bonuses jsonb not null default '[]'::jsonb,
  add column if not exists extra_proficiencies jsonb not null default '{}'::jsonb,
  -- null tant que l'inventaire n'a pas été modifié : la fiche affiche l'équipement de départ.
  add column if not exists inventory jsonb,
  -- null tant que la bourse n'a pas été modifiée : la fiche affiche l'or de départ.
  add column if not exists purse_cp integer,
  -- Personnalité (onglet Histoire).
  add column if not exists personality_traits text,
  add column if not exists ideals text,
  add column if not exists bonds text,
  add column if not exists flaws text,
  add column if not exists allies text,
  add column if not exists appearance text;

alter table public.dnd_characters
  add constraint dnd_characters_bonuses_array check (jsonb_typeof(bonuses) = 'array'),
  add constraint dnd_characters_extra_proficiencies_object check (jsonb_typeof(extra_proficiencies) = 'object'),
  add constraint dnd_characters_inventory_array check (inventory is null or jsonb_typeof(inventory) = 'array'),
  add constraint dnd_characters_purse_check check (purse_cp is null or purse_cp >= 0);

alter table public.dnd_characters
  drop constraint if exists dnd_characters_armor_class_check,
  drop column if exists armor_class_override;
