-- DND 5e sorts : temps d'incantation longs et sorts rituels.
-- Idempotent : peut être rejoué sans erreur.

alter table public.dnd_spells
  add column if not exists ritual boolean not null default false;

comment on column public.dnd_spells.ritual is
  'Le sort peut être lancé comme rituel (+10 minutes, sans emplacement de sort).';

alter table public.dnd_spells drop constraint if exists dnd_spells_casting_time_check;
alter table public.dnd_spells
  add constraint dnd_spells_casting_time_check check (casting_time in (
    'action', 'bonus_action', 'reaction',
    'minute_1', 'minutes_10', 'hour_1', 'hours_8', 'hours_12', 'hours_24'
  ));
