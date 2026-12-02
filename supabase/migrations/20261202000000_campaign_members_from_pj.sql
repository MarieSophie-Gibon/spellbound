-- ============================================================
-- Migration: joueurs reliés à une campagne par leur seul PJ
--
-- Problème : un joueur qui possède un PJ dans une campagne sans ligne dans
-- campaign_members (ancien format, ou co-MJ retiré : son PJ est gardé) ne
-- voit plus que sa propre fiche. pj_select_campaign_access n'accorde la
-- lecture des autres PJ qu'aux membres.
--
--   1. Back-fill : tout propriétaire d'un PJ devient membre PLAYER de la
--      campagne de ce PJ (s'il n'y est pas déjà, quel que soit son rôle).
--   2. pj_select_campaign_access : posséder un PJ de la campagne suffit pour
--      lire les autres PJ, comme c'est déjà le cas pour les PNJ.
-- ============================================================


-- ─── 1. Back-fill campaign_members depuis pj ────────────────────────────────
-- Le propriétaire principal a déjà sa ligne OWNER ; ON CONFLICT ne touche pas
-- aux lignes existantes (un co-MJ reste OWNER).

INSERT INTO public.campaign_members (campaign_id, user_id, role)
SELECT DISTINCT p.campaign_id, p.user_id, 'PLAYER'
FROM   public.pj p
JOIN   public.campagnes c ON c.id = p.campaign_id
WHERE  p.user_id IS NOT NULL
  AND  c.owner_id IS DISTINCT FROM p.user_id
  AND  EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p.user_id)
ON CONFLICT (campaign_id, user_id) DO NOTHING;


-- ─── 2. L'utilisateur possède-t-il un PJ dans la campagne ? ─────────────────
-- SECURITY DEFINER : appelée depuis une policy de pj, une sous-requête directe
-- sur pj ferait boucler la RLS (« infinite recursion detected in policy »).

CREATE OR REPLACE FUNCTION public.owns_pj_in_campaign(p_campaign_id uuid)
  RETURNS boolean
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
    SELECT EXISTS (
      SELECT 1 FROM public.pj
      WHERE campaign_id = p_campaign_id
        AND user_id     = auth.uid()
    );
  $$;

REVOKE ALL ON FUNCTION public.owns_pj_in_campaign(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.owns_pj_in_campaign(uuid) TO authenticated;


-- ─── 3. pj_select_campaign_access ───────────────────────────────────────────
-- Avant : MJ propriétaire, propriétaire du PJ, ou membre de la campagne.
-- Après : idem + co-MJ (is_campaign_manager) + tout joueur ayant un PJ dans la campagne.

DROP POLICY IF EXISTS pj_select_campaign_access ON public.pj;
CREATE POLICY pj_select_campaign_access ON public.pj
  FOR SELECT
  TO authenticated
  USING (
    public.is_campaign_manager(campaign_id)
    OR user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.campaign_members m
      WHERE m.campaign_id = pj.campaign_id
        AND m.user_id     = auth.uid()
    )
    OR public.owns_pj_in_campaign(campaign_id)
  );
