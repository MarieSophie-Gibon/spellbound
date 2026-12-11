-- Monstres et PNJ D&D : cadrage de l'illustration (carte) et du jeton de battlemap,
-- retrait de la précision de CA, espèce en texte libre pour les PNJ. Idempotent.
-- Cadrage : { "zoom": 1, "offsetX": 0, "offsetY": 0 } (décalages en %, même convention que le jeton COF).

alter table public.dnd_monsters add column if not exists card_frame jsonb;
alter table public.dnd_monsters add column if not exists token_frame jsonb;
alter table public.dnd_monsters drop column if exists armor_class_note;

alter table public.dnd_npcs add column if not exists card_frame jsonb;
alter table public.dnd_npcs add column if not exists token_frame jsonb;
alter table public.dnd_npcs drop column if exists armor_class_note;
-- Espèce absente du compendium : saisie libre (ignorée si species_id est renseigné).
alter table public.dnd_npcs add column if not exists species_name text;

comment on column public.dnd_monsters.card_frame is 'Cadrage de l''illustration dans la carte : { zoom, offsetX, offsetY }.';
comment on column public.dnd_monsters.token_frame is 'Cadrage du jeton de battlemap : { zoom, offsetX, offsetY }.';
comment on column public.dnd_npcs.card_frame is 'Cadrage de l''illustration dans la carte : { zoom, offsetX, offsetY }.';
comment on column public.dnd_npcs.token_frame is 'Cadrage du jeton de battlemap : { zoom, offsetX, offsetY }.';
comment on column public.dnd_npcs.species_name is 'Espèce en texte libre, quand elle n''est pas dans le compendium.';
