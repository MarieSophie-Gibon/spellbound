-- ============================================================
-- Migration: bibliothèque de battlemaps de la campagne
--
-- Le MJ (et les co-MJ) préparent leurs cartes de combat à l'avance, puis en
-- choisissent une au lancement d'un combat. Les joueurs n'y ont pas accès :
-- ils ne voient que la carte affichée (chapitres.battlemap_url).
--
--   1. campaign_battlemaps, avec RLS réservée aux gestionnaires.
--      grid : réglages de grille enregistrés avec la carte (facultatif),
--      réappliqués quand on la choisit.
--      storage_path : null si la carte vient d'un combat (image déjà
--      stockée ailleurs) plutôt que d'un envoi dans la bibliothèque.
--   2. Bucket Storage « campaign-battlemaps » : <campaign_id>/<uuid>.<ext>.
-- ============================================================


-- ─── 1. Cartes de la bibliothèque ────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.campaign_battlemaps (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  uuid        NOT NULL REFERENCES public.campagnes(id) ON DELETE CASCADE,
  created_by   uuid        REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  name         text        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  image_url    text        NOT NULL,
  storage_path text,
  grid         jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS campaign_battlemaps_campaign_idx
  ON public.campaign_battlemaps (campaign_id, created_at DESC);

ALTER TABLE public.campaign_battlemaps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS campaign_battlemaps_select ON public.campaign_battlemaps;
CREATE POLICY campaign_battlemaps_select ON public.campaign_battlemaps
  FOR SELECT TO authenticated
  USING (public.is_campaign_manager(campaign_id));

DROP POLICY IF EXISTS campaign_battlemaps_insert ON public.campaign_battlemaps;
CREATE POLICY campaign_battlemaps_insert ON public.campaign_battlemaps
  FOR INSERT TO authenticated
  WITH CHECK (public.is_campaign_manager(campaign_id));

DROP POLICY IF EXISTS campaign_battlemaps_update ON public.campaign_battlemaps;
CREATE POLICY campaign_battlemaps_update ON public.campaign_battlemaps
  FOR UPDATE TO authenticated
  USING (public.is_campaign_manager(campaign_id))
  WITH CHECK (public.is_campaign_manager(campaign_id));

DROP POLICY IF EXISTS campaign_battlemaps_delete ON public.campaign_battlemaps;
CREATE POLICY campaign_battlemaps_delete ON public.campaign_battlemaps
  FOR DELETE TO authenticated
  USING (public.is_campaign_manager(campaign_id));


-- ─── 2. Stockage des images ──────────────────────────────────────────────────
-- Bucket public (l'écran des joueurs doit pouvoir charger la carte affichée),
-- URL non devinable. Envoi et suppression réservés aux gestionnaires ;
-- 25 Mo, les battlemaps étant souvent de grandes images.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campaign-battlemaps', 'campaign-battlemaps', true, 26214400,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
ON CONFLICT (id) DO NOTHING;

-- album_path_campaign() (migration de l'album) lit l'id de campagne en tête du chemin.
DROP POLICY IF EXISTS campaign_battlemaps_storage_insert ON storage.objects;
CREATE POLICY campaign_battlemaps_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'campaign-battlemaps'
    AND public.is_campaign_manager(public.album_path_campaign(name))
  );

DROP POLICY IF EXISTS campaign_battlemaps_storage_delete ON storage.objects;
CREATE POLICY campaign_battlemaps_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'campaign-battlemaps'
    AND public.is_campaign_manager(public.album_path_campaign(name))
  );
