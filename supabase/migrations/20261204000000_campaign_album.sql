-- ============================================================
-- Migration: album photo partagé de la campagne
--
-- Depuis le dashboard de campagne, le MJ, les co-MJ et les joueurs ajoutent
-- des images, avec une description facultative.
--
--   1. is_campaign_participant() : MJ / co-MJ, membre, ou joueur ayant un PJ.
--   2. campaign_album_photos, avec RLS.
--   3. Bucket Storage « campaign-album » : fichiers rangés par campagne
--      (<campaign_id>/<uuid>.<ext>), envoi réservé aux participants.
-- ============================================================


-- ─── 1. Participant d'une campagne ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.is_campaign_participant(p_campaign_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
    SELECT public.is_campaign_manager(p_campaign_id)
      OR EXISTS (
        SELECT 1 FROM public.campaign_members m
        WHERE m.campaign_id = p_campaign_id AND m.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.pj p
        WHERE p.campaign_id = p_campaign_id AND p.user_id = auth.uid()
      );
  $$;

REVOKE ALL ON FUNCTION public.is_campaign_participant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_campaign_participant(uuid) TO authenticated;


-- ─── 2. Images de l'album ────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.campaign_album_photos (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  uuid        NOT NULL REFERENCES public.campagnes(id) ON DELETE CASCADE,
  uploaded_by  uuid        REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  storage_path text        NOT NULL,
  image_url    text        NOT NULL,
  description  text        CHECK (description IS NULL OR char_length(description) <= 2000),
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS campaign_album_photos_campaign_idx
  ON public.campaign_album_photos (campaign_id, created_at DESC);

ALTER TABLE public.campaign_album_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS campaign_album_photos_select ON public.campaign_album_photos;
CREATE POLICY campaign_album_photos_select ON public.campaign_album_photos
  FOR SELECT TO authenticated
  USING (public.is_campaign_participant(campaign_id));

DROP POLICY IF EXISTS campaign_album_photos_insert ON public.campaign_album_photos;
CREATE POLICY campaign_album_photos_insert ON public.campaign_album_photos
  FOR INSERT TO authenticated
  WITH CHECK (uploaded_by = auth.uid() AND public.is_campaign_participant(campaign_id));

-- Description : modifiable par l'auteur ou le MJ.
DROP POLICY IF EXISTS campaign_album_photos_update ON public.campaign_album_photos;
CREATE POLICY campaign_album_photos_update ON public.campaign_album_photos
  FOR UPDATE TO authenticated
  USING (uploaded_by = auth.uid() OR public.is_campaign_manager(campaign_id))
  WITH CHECK (public.is_campaign_participant(campaign_id));

DROP POLICY IF EXISTS campaign_album_photos_delete ON public.campaign_album_photos;
CREATE POLICY campaign_album_photos_delete ON public.campaign_album_photos
  FOR DELETE TO authenticated
  USING (uploaded_by = auth.uid() OR public.is_campaign_manager(campaign_id));


-- ─── 3. Stockage des images ──────────────────────────────────────────────────
-- Bucket public, comme les autres images de l'app (URL non devinable :
-- <campaign_id>/<uuid>.<ext>). Envoi limité aux participants de la campagne,
-- 10 Mo et formats d'image courants.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'campaign-album', 'campaign-album', true, 10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.album_path_campaign(p_name text)
  RETURNS uuid
  LANGUAGE sql
  IMMUTABLE
  AS $$
    SELECT CASE
      WHEN split_part(p_name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN split_part(p_name, '/', 1)::uuid
    END;
  $$;

DROP POLICY IF EXISTS campaign_album_storage_insert ON storage.objects;
CREATE POLICY campaign_album_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'campaign-album'
    AND public.is_campaign_participant(public.album_path_campaign(name))
  );

DROP POLICY IF EXISTS campaign_album_storage_delete ON storage.objects;
CREATE POLICY campaign_album_storage_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'campaign-album'
    AND (owner = auth.uid() OR public.is_campaign_manager(public.album_path_campaign(name)))
  );
