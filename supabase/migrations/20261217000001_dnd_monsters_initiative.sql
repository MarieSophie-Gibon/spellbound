-- Bestiaire D&D, règles 2024 : ajoute l'initiative et retire le bonus de maîtrise.
-- Idempotent : fonctionne que la table ait été créée avec ou sans ces colonnes.

-- Le bonus de maîtrise n'apparaît plus dans les blocs de statistiques 2024.
alter table public.dnd_monsters drop constraint if exists dnd_monsters_proficiency_bonus_check;
alter table public.dnd_monsters drop column if exists proficiency_bonus;

-- Initiative : bonus (en général le modificateur de DEX) ; score affiché = 10 + bonus.
alter table public.dnd_monsters add column if not exists initiative integer;

-- Monstres existants : initiative = modificateur de DEX.
update public.dnd_monsters
set initiative = floor((coalesce((abilities ->> 'DEX')::numeric, 10) - 10) / 2)::integer
where initiative is null;

alter table public.dnd_monsters alter column initiative set default 0;
alter table public.dnd_monsters alter column initiative set not null;

alter table public.dnd_monsters drop constraint if exists dnd_monsters_initiative_check;
alter table public.dnd_monsters add constraint dnd_monsters_initiative_check check (initiative between -30 and 30);

comment on column public.dnd_monsters.initiative is 'Bonus d''initiative ; score = 10 + bonus.';
comment on column public.dnd_monsters.traits is 'Traits du monstre : tableau JSON de { title, description }.';
