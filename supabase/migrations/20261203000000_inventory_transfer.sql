-- ============================================================
-- Migration: transfert d'objets entre inventaires (PJ ↔ PJ / PNJ)
--
-- Les inventaires vivent à deux endroits : pj_inventaire (une ligne par objet)
-- et pnj.inventory (JSON { items: [...] }, ou [] par défaut). Seuls les MJ
-- peuvent écrire dans pnj : un joueur ne pourrait pas donner un objet à un PNJ
-- depuis le client. Le transfert passe donc par une fonction SECURITY DEFINER
-- qui vérifie les droits et fait le retrait et l'ajout dans la même transaction.
--
-- Droits :
--   - source PJ  : son propriétaire, ou un MJ / co-MJ de la campagne ;
--   - source PNJ : un MJ / co-MJ ;
--   - destination : un PJ de la même campagne, ou un PNJ de la campagne
--     (déjà rencontré, c.-à-d. révélé, pour un joueur ; n'importe lequel pour le MJ).
-- ============================================================


-- ─── Contexte commun : campagne de la source et droits de l'appelant ────────

CREATE OR REPLACE FUNCTION public._inventory_source_campaign(p_from_kind text, p_from_id uuid)
  RETURNS TABLE (campaign_id uuid, is_manager boolean)
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  #variable_conflict use_column
  DECLARE
    v_campaign uuid;
    v_owner uuid;
    v_is_manager boolean;
  BEGIN
    IF auth.uid() IS NULL THEN
      RAISE EXCEPTION 'Connexion requise';
    END IF;

    IF p_from_kind = 'pj' THEN
      SELECT x.campaign_id, x.user_id INTO v_campaign, v_owner FROM public.pj x WHERE x.id = p_from_id;
    ELSIF p_from_kind = 'pnj' THEN
      SELECT x.campaign_id INTO v_campaign FROM public.pnj x WHERE x.id = p_from_id;
    ELSE
      RAISE EXCEPTION 'Type de personnage inconnu : %', p_from_kind;
    END IF;

    IF v_campaign IS NULL THEN
      RAISE EXCEPTION 'Personnage introuvable ou hors campagne';
    END IF;

    v_is_manager := public.is_campaign_manager(v_campaign);
    IF NOT v_is_manager THEN
      IF p_from_kind = 'pnj' THEN
        RAISE EXCEPTION 'Seul le MJ peut donner les objets d''un PNJ';
      ELSIF v_owner IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Vous ne pouvez donner que les objets de votre personnage';
      END IF;
    END IF;

    RETURN QUERY SELECT v_campaign, v_is_manager;
  END;
  $$;

REVOKE ALL ON FUNCTION public._inventory_source_campaign(text, uuid) FROM PUBLIC;


-- ─── Destinataires possibles ─────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.inventory_transfer_targets(p_from_kind text, p_from_id uuid)
  RETURNS TABLE (kind text, id uuid, name text, image_url text)
  LANGUAGE plpgsql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
  #variable_conflict use_column
  DECLARE
    v_campaign uuid;
    v_is_manager boolean;
  BEGIN
    SELECT s.campaign_id, s.is_manager INTO v_campaign, v_is_manager
    FROM public._inventory_source_campaign(p_from_kind, p_from_id) s;

    RETURN QUERY
      SELECT t.kind, t.id, t.name, t.image_url
      FROM (
        SELECT 'pj'::text AS kind, p.id, p.name, p.image_url
        FROM public.pj p
        WHERE p.campaign_id = v_campaign
          AND NOT (p_from_kind = 'pj' AND p.id = p_from_id)
        UNION ALL
        SELECT 'pnj'::text, n.id, n.name, n.image_url
        FROM public.pnj n
        WHERE n.campaign_id = v_campaign
          AND NOT (p_from_kind = 'pnj' AND n.id = p_from_id)
          AND (
            v_is_manager
            OR EXISTS (
              SELECT 1 FROM public.campaign_revealed_pnjs r
              WHERE r.campaign_id = v_campaign AND r.pnj_id = n.id
            )
          )
      ) t
      ORDER BY t.kind, t.name;
  END;
  $$;

REVOKE ALL ON FUNCTION public.inventory_transfer_targets(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.inventory_transfer_targets(text, uuid) TO authenticated;


-- ─── Transfert ───────────────────────────────────────────────────────────────
-- p_qte : quantité donnée (bornée à la quantité possédée). Le reste éventuel
-- reste chez la source. Chez le destinataire, l'objet rejoint une pile
-- identique non équipée s'il en a une, sinon il est ajouté (non équipé).

CREATE OR REPLACE FUNCTION public.transfer_inventory_item(
  p_from_kind text,
  p_from_id   uuid,
  p_item_id   text,
  p_qte       integer,
  p_to_kind   text,
  p_to_id     uuid
)
  RETURNS void
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
  #variable_conflict use_column
  DECLARE
    v_campaign uuid;
    v_is_manager boolean;
    v_to_campaign uuid;
    v_items jsonb;
    v_inventory jsonb;
    v_idx integer;
    v_elem jsonb;
    v_type text;
    v_item_id bigint;
    v_nom text;
    v_desc text;
    v_owned integer;
    v_moved integer;
    v_existing uuid;
  BEGIN
    IF p_to_kind NOT IN ('pj', 'pnj') THEN
      RAISE EXCEPTION 'Type de destinataire inconnu : %', p_to_kind;
    END IF;
    IF p_from_kind = p_to_kind AND p_from_id = p_to_id THEN
      RAISE EXCEPTION 'Le destinataire est le personnage lui-même';
    END IF;

    SELECT s.campaign_id, s.is_manager INTO v_campaign, v_is_manager
    FROM public._inventory_source_campaign(p_from_kind, p_from_id) s;

    -- Destinataire : même campagne ; PNJ déjà rencontré pour un joueur.
    IF p_to_kind = 'pj' THEN
      SELECT x.campaign_id INTO v_to_campaign FROM public.pj x WHERE x.id = p_to_id;
    ELSE
      SELECT x.campaign_id INTO v_to_campaign FROM public.pnj x WHERE x.id = p_to_id;
    END IF;
    IF v_to_campaign IS DISTINCT FROM v_campaign THEN
      RAISE EXCEPTION 'Le destinataire n''est pas dans cette campagne';
    END IF;
    IF p_to_kind = 'pnj' AND NOT v_is_manager AND NOT EXISTS (
      SELECT 1 FROM public.campaign_revealed_pnjs r
      WHERE r.campaign_id = v_campaign AND r.pnj_id = p_to_id
    ) THEN
      RAISE EXCEPTION 'Ce PNJ n''a pas encore été rencontré';
    END IF;

    -- ── Retrait chez la source ──
    IF p_from_kind = 'pj' THEN
      SELECT i.item_type, i.item_id, i.nom_custom, i.description_custom, i.qte
        INTO v_type, v_item_id, v_nom, v_desc, v_owned
      FROM public.pj_inventaire i
      WHERE i.id = p_item_id::uuid AND i.pj_id = p_from_id
      FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Objet introuvable dans l''inventaire';
      END IF;
      v_owned := GREATEST(COALESCE(v_owned, 1), 1);
      v_moved := LEAST(GREATEST(COALESCE(p_qte, v_owned), 1), v_owned);
      IF v_moved >= v_owned THEN
        DELETE FROM public.pj_inventaire i WHERE i.id = p_item_id::uuid;
      ELSE
        UPDATE public.pj_inventaire i SET qte = i.qte - v_moved WHERE i.id = p_item_id::uuid;
      END IF;
    ELSE
      SELECT x.inventory INTO v_inventory FROM public.pnj x WHERE x.id = p_from_id FOR UPDATE;
      v_items := CASE WHEN jsonb_typeof(v_inventory -> 'items') = 'array' THEN v_inventory -> 'items' ELSE '[]'::jsonb END;
      SELECT t.ord - 1, t.elem INTO v_idx, v_elem
      FROM jsonb_array_elements(v_items) WITH ORDINALITY AS t(elem, ord)
      WHERE t.elem ->> 'id' = p_item_id
      LIMIT 1;
      IF v_elem IS NULL THEN
        RAISE EXCEPTION 'Objet introuvable dans l''inventaire';
      END IF;
      v_type := COALESCE(NULLIF(v_elem ->> 'item_type', ''), 'equipement');
      v_item_id := CASE WHEN (v_elem ->> 'item_id') ~ '^\d+$' THEN (v_elem ->> 'item_id')::bigint END;
      v_nom := v_elem ->> 'nom_custom';
      v_desc := v_elem ->> 'description_custom';
      v_owned := CASE WHEN (v_elem ->> 'qte') ~ '^\d+$' THEN GREATEST((v_elem ->> 'qte')::integer, 1) ELSE 1 END;
      v_moved := LEAST(GREATEST(COALESCE(p_qte, v_owned), 1), v_owned);
      IF v_moved >= v_owned THEN
        v_items := v_items - v_idx;
      ELSE
        v_items := jsonb_set(v_items, ARRAY[v_idx::text, 'qte'], to_jsonb(v_owned - v_moved));
      END IF;
      UPDATE public.pnj x
      SET inventory = (CASE WHEN jsonb_typeof(x.inventory) = 'object' THEN x.inventory ELSE '{}'::jsonb END)
                      || jsonb_build_object('items', v_items)
      WHERE x.id = p_from_id;
    END IF;

    -- ── Ajout chez le destinataire ──
    IF p_to_kind = 'pj' THEN
      SELECT i.id INTO v_existing
      FROM public.pj_inventaire i
      WHERE i.pj_id = p_to_id
        AND i.item_type = v_type
        AND i.item_id IS NOT DISTINCT FROM v_item_id
        AND i.nom_custom IS NOT DISTINCT FROM v_nom
        AND i.description_custom IS NOT DISTINCT FROM v_desc
        AND NOT i.is_equipped
      LIMIT 1
      FOR UPDATE;
      IF v_existing IS NOT NULL THEN
        UPDATE public.pj_inventaire i SET qte = i.qte + v_moved WHERE i.id = v_existing;
      ELSE
        INSERT INTO public.pj_inventaire (pj_id, item_type, item_id, nom_custom, description_custom, qte, is_equipped)
        VALUES (p_to_id, v_type, v_item_id, v_nom, v_desc, v_moved, false);
      END IF;
    ELSE
      SELECT x.inventory INTO v_inventory FROM public.pnj x WHERE x.id = p_to_id FOR UPDATE;
      v_items := CASE WHEN jsonb_typeof(v_inventory -> 'items') = 'array' THEN v_inventory -> 'items' ELSE '[]'::jsonb END;
      v_idx := NULL;
      SELECT t.ord - 1 INTO v_idx
      FROM jsonb_array_elements(v_items) WITH ORDINALITY AS t(elem, ord)
      WHERE COALESCE(NULLIF(t.elem ->> 'item_type', ''), 'equipement') = v_type
        AND (t.elem ->> 'item_id') IS NOT DISTINCT FROM v_item_id::text
        AND (t.elem ->> 'nom_custom') IS NOT DISTINCT FROM v_nom
        AND (t.elem ->> 'description_custom') IS NOT DISTINCT FROM v_desc
        AND COALESCE((t.elem ->> 'is_equipped')::boolean, false) = false
      LIMIT 1;
      IF v_idx IS NOT NULL THEN
        v_elem := v_items -> v_idx;
        v_items := jsonb_set(
          v_items, ARRAY[v_idx::text, 'qte'],
          to_jsonb(CASE WHEN (v_elem ->> 'qte') ~ '^\d+$' THEN (v_elem ->> 'qte')::integer ELSE 1 END + v_moved)
        );
      ELSE
        v_items := v_items || jsonb_build_array(jsonb_build_object(
          'id', gen_random_uuid()::text,
          'item_type', v_type,
          'item_id', v_item_id,
          'nom_custom', v_nom,
          'description_custom', v_desc,
          'qte', v_moved,
          'is_equipped', false
        ));
      END IF;
      UPDATE public.pnj x
      SET inventory = (CASE WHEN jsonb_typeof(x.inventory) = 'object' THEN x.inventory ELSE '{}'::jsonb END)
                      || jsonb_build_object('items', v_items)
      WHERE x.id = p_to_id;
    END IF;
  END;
  $$;

REVOKE ALL ON FUNCTION public.transfer_inventory_item(text, uuid, text, integer, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_inventory_item(text, uuid, text, integer, text, uuid) TO authenticated;
