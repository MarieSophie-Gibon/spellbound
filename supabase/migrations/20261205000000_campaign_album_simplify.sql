-- ============================================================
-- Migration: album photo simplifié (image + description facultative)
--
-- La première version de 20261204000000_campaign_album a pu être appliquée
-- (titre, catégorie, table de commentaires). L'album n'en garde qu'une
-- description facultative. Idempotente : sans effet si la base a déjà reçu
-- la version simplifiée.
-- ============================================================

ALTER TABLE public.campaign_album_photos
  ADD COLUMN IF NOT EXISTS description text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'campaign_album_photos_description_length'
      AND conrelid = 'public.campaign_album_photos'::regclass
  ) THEN
    ALTER TABLE public.campaign_album_photos
      ADD CONSTRAINT campaign_album_photos_description_length
      CHECK (description IS NULL OR char_length(description) <= 2000);
  END IF;

  -- Ancienne version : le titre devient la description, puis titre et catégorie disparaissent.
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'campaign_album_photos' AND column_name = 'title'
  ) THEN
    UPDATE public.campaign_album_photos
      SET description = COALESCE(description, title)
      WHERE title IS NOT NULL;
    ALTER TABLE public.campaign_album_photos DROP COLUMN title;
  END IF;
END
$$;

ALTER TABLE public.campaign_album_photos DROP COLUMN IF EXISTS category;

-- Les commentaires ne font plus partie de l'album.
DROP TABLE IF EXISTS public.campaign_album_comments;
