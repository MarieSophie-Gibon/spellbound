-- DND 5e : suivi des emplacements de sorts sur la fiche des PJ.
-- Migration idempotente.

-- 1. Emplacements dépensés par niveau de sort (1 à 9) : [0, 1, 0, 0, 0, 0, 0, 0, 0]
alter table public.dnd_characters add column if not exists spell_slots_used jsonb not null default '[0,0,0,0,0,0,0,0,0]'::jsonb;

-- 2. Récupération des emplacements de la classe : au repos long (par défaut),
--    ou au repos court (magie de pacte de l'Occultiste).
alter table public.dnd_classes add column if not exists spell_slots_recovery text not null default 'repos_long';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'dnd_characters_spell_slots_used_array_check') then
    alter table public.dnd_characters add constraint dnd_characters_spell_slots_used_array_check check (jsonb_typeof(spell_slots_used) = 'array');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'dnd_classes_spell_slots_recovery_check') then
    alter table public.dnd_classes add constraint dnd_classes_spell_slots_recovery_check check (spell_slots_recovery in ('repos_long', 'repos_court'));
  end if;
end $$;

comment on column public.dnd_characters.spell_slots_used is 'Emplacements de sorts dépensés, niveaux 1 à 9.';
comment on column public.dnd_classes.spell_slots_recovery is 'Récupération des emplacements de sorts : repos_long, ou repos_court (magie de pacte).';
