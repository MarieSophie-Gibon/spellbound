-- DND 5e équipements : illustration facultative (URL publique du bucket « compendium »).
-- Idempotent : peut être rejoué sans erreur.

alter table public.dnd_equipment
  add column if not exists image_url text;

comment on column public.dnd_equipment.image_url is
  'Illustration facultative de l''objet (URL publique, bucket compendium, dossier dnd/equipements).';
