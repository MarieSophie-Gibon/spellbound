-- DND 5e compendium : magie apportée par une sous-classe d'une classe sans magie
-- (ex. Chevalier occulte du Guerrier, Escroc arcanique du Roublard).
-- Idempotent : peut être rejoué sans erreur.

alter table public.dnd_subclasses
  -- null : la sous-classe n'ajoute pas de magie. Sinon :
  -- { "ability": FOR|DEX|CON|INT|SAG|CHA, "slots_recovery": repos_long|repos_court,
  --   "spell_list_class_id": id de la classe dont la liste de sorts est utilisée,
  --   "progression": [{ "level": 1-20, "cantrips", "prepared", "slots": [9 entiers] }] }
  add column if not exists spellcasting jsonb;

alter table public.dnd_subclasses drop constraint if exists dnd_subclasses_spellcasting_object_check;
alter table public.dnd_subclasses add constraint dnd_subclasses_spellcasting_object_check
  check (spellcasting is null or jsonb_typeof(spellcasting) = 'object');

comment on column public.dnd_subclasses.spellcasting is
  'Magie ajoutée par la sous-classe à une classe sans magie : caractéristique, récupération, liste de sorts et tableau par niveau ; null si aucune.';
