-- PNJ D&D : historique (passé, motivations), en plus de la description. Idempotent.

alter table public.dnd_npcs add column if not exists backstory text;

comment on column public.dnd_npcs.backstory is 'Historique du PNJ : son passé et ses motivations (texte libre).';
