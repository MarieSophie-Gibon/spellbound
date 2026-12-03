-- ============================================================
-- Migration: notifications de campagne persistantes
--
-- Remplace les « logs de connexion » (présence temps réel, en mémoire, MJ
-- seulement) par des notifications enregistrées, une ligne par destinataire :
-- chacun peut supprimer les siennes ou vider sa liste sans toucher celles des
-- autres.
--
-- Événements notifiés (par triggers, jamais par le client) :
--   • compendium  : nouvel élément rattaché à la campagne (peuple, famille,
--                   profil, voie de prestige, objet, arme, armure) → tous les
--                   participants ; nouveau monstre au bestiaire → MJ / co-MJ
--                   seulement (les joueurs ne le découvrent qu'à la révélation).
--   • album       : nouvelle(s) photo(s) → tous les participants. Les envois
--                   successifs d'un même auteur (15 min) sont regroupés.
--   • new_player  : un joueur rejoint la campagne → tous les participants.
--   • monstre/pnj : le MJ révèle un monstre / un PNJ → les joueurs.
--
-- L'auteur d'un événement n'est jamais notifié. Une erreur de notification ne
-- fait jamais échouer l'écriture d'origine (simple WARNING).
--
--   1. Table campaign_notifications + RLS (lecture / suppression des siennes).
--   2. Destinataires d'une campagne et insertion des notifications.
--   3. Triggers.
--   4. Publication temps réel.
-- ============================================================


-- ─── 1. Table ────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.campaign_notifications (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id  uuid        NOT NULL REFERENCES public.campagnes(id) ON DELETE CASCADE,
  recipient_id uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id     uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  type         text        NOT NULL CHECK (type IN ('compendium', 'album', 'new_player', 'monstre', 'pnj')),
  title        text        NOT NULL,
  body         text,
  data         jsonb       NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS campaign_notifications_recipient_idx
  ON public.campaign_notifications (recipient_id, campaign_id, created_at DESC);

ALTER TABLE public.campaign_notifications ENABLE ROW LEVEL SECURITY;

-- Pas de policy INSERT / UPDATE : seules les fonctions ci-dessous écrivent.
DROP POLICY IF EXISTS campaign_notifications_select ON public.campaign_notifications;
CREATE POLICY campaign_notifications_select ON public.campaign_notifications
  FOR SELECT TO authenticated
  USING (recipient_id = auth.uid());

DROP POLICY IF EXISTS campaign_notifications_delete ON public.campaign_notifications;
CREATE POLICY campaign_notifications_delete ON public.campaign_notifications
  FOR DELETE TO authenticated
  USING (recipient_id = auth.uid());

REVOKE ALL ON public.campaign_notifications FROM anon;
GRANT SELECT, DELETE ON public.campaign_notifications TO authenticated;


-- ─── 2. Destinataires et insertion ──────────────────────────────────────────

-- Participants d'une campagne : propriétaire, membres (OWNER = co-MJ) et
-- propriétaires de PJ. p_audience : 'all', 'managers' ou 'players'.
CREATE OR REPLACE FUNCTION public.campaign_notification_recipients(p_campaign_id uuid, p_audience text)
  RETURNS TABLE (user_id uuid)
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
    WITH participants AS (
      SELECT c.owner_id AS uid, true AS is_manager
        FROM public.campagnes c
       WHERE c.id = p_campaign_id AND c.owner_id IS NOT NULL
      UNION ALL
      SELECT m.user_id, m.role = 'OWNER'
        FROM public.campaign_members m
       WHERE m.campaign_id = p_campaign_id
      UNION ALL
      SELECT p.user_id, false
        FROM public.pj p
       WHERE p.campaign_id = p_campaign_id AND p.user_id IS NOT NULL
    ),
    grouped AS (
      SELECT uid, bool_or(is_manager) AS is_manager
        FROM participants
       GROUP BY uid
    )
    SELECT g.uid
      FROM grouped g
     WHERE EXISTS (SELECT 1 FROM auth.users u WHERE u.id = g.uid)
       AND (p_audience = 'all'
            OR (p_audience = 'managers' AND g.is_manager)
            OR (p_audience = 'players' AND NOT g.is_manager));
  $$;

CREATE OR REPLACE FUNCTION public.notification_actor_pseudo(p_user_id uuid)
  RETURNS text
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public
  AS $$
    SELECT COALESCE(
      (SELECT NULLIF(btrim(u.pseudo), '') FROM public.utilisateurs u WHERE u.id = p_user_id),
      'Un aventurier'
    );
  $$;

-- Une notification par destinataire, sauf pour l'auteur.
CREATE OR REPLACE FUNCTION public.notify_campaign(
  p_campaign_id uuid,
  p_audience    text,
  p_type        text,
  p_title       text,
  p_body        text,
  p_data        jsonb,
  p_actor_id    uuid
)
  RETURNS void
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path = public
  AS $$
    INSERT INTO public.campaign_notifications (campaign_id, recipient_id, actor_id, type, title, body, data)
    SELECT p_campaign_id, r.user_id, p_actor_id, p_type, p_title, p_body, COALESCE(p_data, '{}'::jsonb)
      FROM public.campaign_notification_recipients(p_campaign_id, p_audience) r
     WHERE r.user_id IS DISTINCT FROM p_actor_id;
  $$;

REVOKE ALL ON FUNCTION public.campaign_notification_recipients(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notification_actor_pseudo(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_campaign(uuid, text, text, text, text, jsonb, uuid) FROM PUBLIC, anon, authenticated;


-- ─── 3. Triggers ────────────────────────────────────────────────────────────

-- 3a. Compendium. TG_ARGV[0] : libellé (« Nouveau peuple »),
--     TG_ARGV[1] : section du compendium, TG_ARGV[2] : audience.
CREATE OR REPLACE FUNCTION public.notify_compendium_insert()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  v_row         jsonb := to_jsonb(NEW);
  v_campaign_id uuid;
  v_nom         text;
  v_actor       uuid := auth.uid();
BEGIN
  v_campaign_id := NULLIF(v_row->>'campaign_id', '')::uuid;
  IF v_campaign_id IS NULL THEN
    RETURN NEW; -- élément du compendium général : pas de campagne à notifier
  END IF;
  -- Seules les voies de prestige sont des éléments à part entière ; les voies
  -- de peuple / de profil arrivent avec leur peuple / profil.
  IF TG_TABLE_NAME = 'voies' AND v_row->>'type' IS DISTINCT FROM 'prestige' THEN
    RETURN NEW;
  END IF;

  v_nom := COALESCE(NULLIF(btrim(v_row->>'nom'), ''), 'Sans nom');

  PERFORM public.notify_campaign(
    v_campaign_id,
    TG_ARGV[2],
    'compendium',
    format('%s : %s', TG_ARGV[0], v_nom),
    format('Ajouté au compendium par %s', public.notification_actor_pseudo(v_actor)),
    jsonb_build_object('section', TG_ARGV[1], 'table', TG_TABLE_NAME, 'entity_id', v_row->>'id', 'nom', v_nom),
    v_actor
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_compendium_insert (%): %', TG_TABLE_NAME, SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_peuples ON public.peuples;
CREATE TRIGGER trg_notify_peuples AFTER INSERT ON public.peuples
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouveau peuple', 'peuples', 'all');

DROP TRIGGER IF EXISTS trg_notify_familles ON public.familles;
CREATE TRIGGER trg_notify_familles AFTER INSERT ON public.familles
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouvelle famille', 'familles', 'all');

DROP TRIGGER IF EXISTS trg_notify_profils ON public.profils;
CREATE TRIGGER trg_notify_profils AFTER INSERT ON public.profils
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouveau profil', 'profils', 'all');

DROP TRIGGER IF EXISTS trg_notify_voies ON public.voies;
CREATE TRIGGER trg_notify_voies AFTER INSERT ON public.voies
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouvelle voie de prestige', 'voies_prestige', 'all');

DROP TRIGGER IF EXISTS trg_notify_equipements ON public.equipements;
CREATE TRIGGER trg_notify_equipements AFTER INSERT ON public.equipements
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouvel objet', 'objets', 'all');

DROP TRIGGER IF EXISTS trg_notify_armes_contact ON public.armes_contact;
CREATE TRIGGER trg_notify_armes_contact AFTER INSERT ON public.armes_contact
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouvelle arme de contact', 'objets', 'all');

DROP TRIGGER IF EXISTS trg_notify_armes_distance ON public.armes_distance;
CREATE TRIGGER trg_notify_armes_distance AFTER INSERT ON public.armes_distance
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouvelle arme à distance', 'objets', 'all');

DROP TRIGGER IF EXISTS trg_notify_armures ON public.armures;
CREATE TRIGGER trg_notify_armures AFTER INSERT ON public.armures
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouvelle armure', 'objets', 'all');

DROP TRIGGER IF EXISTS trg_notify_bestiaire ON public.bestiaire;
CREATE TRIGGER trg_notify_bestiaire AFTER INSERT ON public.bestiaire
  FOR EACH ROW EXECUTE FUNCTION public.notify_compendium_insert('Nouveau monstre au bestiaire', 'bestiaire', 'managers');


-- 3b. Album : regroupe les envois successifs d'un même auteur.
CREATE OR REPLACE FUNCTION public.notify_album_photo_insert()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  v_actor  uuid := COALESCE(NEW.uploaded_by, auth.uid());
  v_pseudo text := public.notification_actor_pseudo(v_actor);
  v_body   text := format('Ajoutée par %s', v_pseudo);
  r        record;
  v_id     uuid;
  v_count  integer;
BEGIN
  FOR r IN
    SELECT user_id FROM public.campaign_notification_recipients(NEW.campaign_id, 'all')
     WHERE user_id IS DISTINCT FROM v_actor
  LOOP
    SELECT n.id, COALESCE((n.data->>'count')::integer, 1)
      INTO v_id, v_count
      FROM public.campaign_notifications n
     WHERE n.recipient_id = r.user_id
       AND n.campaign_id  = NEW.campaign_id
       AND n.type         = 'album'
       AND n.actor_id IS NOT DISTINCT FROM v_actor
       AND n.created_at   > now() - interval '15 minutes'
     ORDER BY n.created_at DESC
     LIMIT 1;

    IF v_id IS NOT NULL THEN
      UPDATE public.campaign_notifications
         SET title      = format('%s nouvelles photos dans l''album', v_count + 1),
             body       = format('Ajoutées par %s', v_pseudo),
             data       = data || jsonb_build_object('count', v_count + 1, 'photo_id', NEW.id),
             created_at = now()
       WHERE id = v_id;
    ELSE
      INSERT INTO public.campaign_notifications (campaign_id, recipient_id, actor_id, type, title, body, data)
      VALUES (NEW.campaign_id, r.user_id, v_actor, 'album', 'Nouvelle photo dans l''album', v_body,
              jsonb_build_object('count', 1, 'photo_id', NEW.id));
    END IF;
    v_id := NULL;
  END LOOP;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_album_photo_insert: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_album_photo ON public.campaign_album_photos;
CREATE TRIGGER trg_notify_album_photo AFTER INSERT ON public.campaign_album_photos
  FOR EACH ROW EXECUTE FUNCTION public.notify_album_photo_insert();


-- 3c. Nouveau joueur (les co-MJ et le propriétaire ne déclenchent rien).
-- AFTER INSERT ne se déclenche pas sur l'UPDATE d'un upsert : rejoindre une
-- campagne dont on est déjà membre ne notifie pas.
CREATE OR REPLACE FUNCTION public.notify_campaign_member_insert()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM 'PLAYER' THEN
    RETURN NEW;
  END IF;
  PERFORM public.notify_campaign(
    NEW.campaign_id,
    'all',
    'new_player',
    format('%s a rejoint la campagne', public.notification_actor_pseudo(NEW.user_id)),
    'Nouveau joueur',
    jsonb_build_object('user_id', NEW.user_id),
    NEW.user_id
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_campaign_member_insert: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_campaign_member ON public.campaign_members;
CREATE TRIGGER trg_notify_campaign_member AFTER INSERT ON public.campaign_members
  FOR EACH ROW EXECUTE FUNCTION public.notify_campaign_member_insert();


-- 3d. Monstre / PNJ révélé aux joueurs.
CREATE OR REPLACE FUNCTION public.notify_monstre_revealed()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  v_nom text;
BEGIN
  SELECT b.nom INTO v_nom FROM public.bestiaire b WHERE b.id = NEW.monstre_id;
  PERFORM public.notify_campaign(
    NEW.campaign_id,
    'players',
    'monstre',
    format('Nouveau monstre rencontré : %s', COALESCE(v_nom, 'Inconnu')),
    'Ajouté à votre bestiaire',
    jsonb_build_object('entity_id', NEW.monstre_id, 'nom', v_nom),
    auth.uid()
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_monstre_revealed: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_monstre_revealed ON public.campaign_revealed_monstres;
CREATE TRIGGER trg_notify_monstre_revealed AFTER INSERT ON public.campaign_revealed_monstres
  FOR EACH ROW EXECUTE FUNCTION public.notify_monstre_revealed();

CREATE OR REPLACE FUNCTION public.notify_pnj_revealed()
  RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $$
DECLARE
  v_nom text;
BEGIN
  SELECT p.name INTO v_nom FROM public.pnj p WHERE p.id = NEW.pnj_id;
  PERFORM public.notify_campaign(
    NEW.campaign_id,
    'players',
    'pnj',
    format('Nouveau PNJ rencontré : %s', COALESCE(v_nom, 'Inconnu')),
    'Visible sur l''accueil de la campagne',
    jsonb_build_object('entity_id', NEW.pnj_id, 'nom', v_nom),
    auth.uid()
  );
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'notify_pnj_revealed: %', SQLERRM;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_pnj_revealed ON public.campaign_revealed_pnjs;
CREATE TRIGGER trg_notify_pnj_revealed AFTER INSERT ON public.campaign_revealed_pnjs
  FOR EACH ROW EXECUTE FUNCTION public.notify_pnj_revealed();

REVOKE ALL ON FUNCTION public.notify_compendium_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_album_photo_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_campaign_member_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_monstre_revealed() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_pnj_revealed() FROM PUBLIC, anon, authenticated;


-- ─── 4. Temps réel ──────────────────────────────────────────────────────────
-- Les abonnements filtrent sur recipient_id ; la RLS SELECT s'applique aussi.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'campaign_notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.campaign_notifications;
  END IF;
END
$$;
