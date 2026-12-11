-- DND 5e : ressources des PJ et sorts ajoutés par les joueurs.

-- 1. Ressources personnalisées d'un PJ :
--    [{ "id": "...", "name": "Inspiration bardique", "ability": "CHA" | null, "proficiency": false,
--       "fixed": 0, "recovery": "repos_long" | "repos_court", "used": 1 }]
--    Maximum = fixe + modificateur de la caractéristique liée + bonus de maîtrise (si coché).
alter table public.dnd_characters add column if not exists resources jsonb not null default '[]'::jsonb;
-- Points dépensés de la ressource de classe (Rages, points de sorcellerie…)
alter table public.dnd_characters add column if not exists class_resource_used integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'dnd_characters_resources_array_check') then
    alter table public.dnd_characters add constraint dnd_characters_resources_array_check check (jsonb_typeof(resources) = 'array');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'dnd_characters_class_resource_used_check') then
    alter table public.dnd_characters add constraint dnd_characters_class_resource_used_check check (class_resource_used >= 0);
  end if;
end $$;

-- 2. Un joueur peut ajouter un sort au compendium de sa campagne (pour le grimoire de son PJ).
--    Il en devient l'auteur : il peut le modifier, le MJ / co-MJ aussi.
drop policy if exists dnd_spells_insert on public.dnd_spells;
create policy dnd_spells_insert on public.dnd_spells
for insert to authenticated
with check (
  owner_id = auth.uid()
  and (
    campaign_id is null
    or public.is_campaign_manager(campaign_id)
    or public.is_campaign_participant(campaign_id)
  )
);
