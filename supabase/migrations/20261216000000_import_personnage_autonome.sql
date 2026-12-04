-- ============================================================
-- Migration : import de PJ / PNJ indépendant de la campagne d'origine
--
-- Importer un personnage depuis une autre campagne en faisait une copie
-- qui gardait des liens vers le compendium de la campagne d'origine
-- (peuple, profil, famille, voies, armes et armures, monstre familier).
-- Si cette campagne était supprimée, ces éléments disparaissaient
-- avec elle et la copie se retrouvait incomplète.
--
-- import_character() fait désormais toute la copie côté serveur, dans
-- une seule transaction :
--   - les éléments propres à la campagne d'origine sont recopiés dans la
--     campagne cible (un profil ou un peuple avec toutes ses voies) ;
--   - les éléments généraux restent partagés ;
--   - un élément déjà recopié lors d'un import précédent est réutilisé
--     (colonne copied_from), pour ne pas créer de doublons ;
--   - l'inventaire et les familiers suivent le personnage.
-- ============================================================


-- ─── 1. Trace des copies ────────────────────────────────────────────────────
do $$
declare
  t text;
begin
  foreach t in array array[
    'familles', 'profils', 'peuples', 'voies',
    'armes_contact', 'armes_distance', 'armures', 'equipements', 'bestiaire'
  ] loop
    execute format('alter table public.%I add column if not exists copied_from text', t);
    execute format('create index if not exists %I on public.%I (campaign_id, copied_from) where copied_from is not null', t || '_copied_from_idx', t);
  end loop;
end;
$$;


-- ─── 2. Outils de copie (internes, non exposés) ─────────────────────────────

-- Insère une copie de la ligne décrite par p_row (id, created_at et created_by
-- sont laissés à leurs valeurs par défaut) et renvoie son id.
create or replace function public._import_copy_row(p_table text, p_row jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cols text;
  v_new  text;
begin
  select string_agg(quote_ident(c.column_name), ', ' order by c.ordinal_position)
    into v_cols
  from information_schema.columns c
  where c.table_schema = 'public'
    and c.table_name = p_table
    and c.column_name not in ('id', 'created_at', 'created_by')
    and c.is_generated = 'NEVER';

  execute format(
    'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning id::text',
    p_table, v_cols, v_cols, p_table
  ) into v_new using p_row;
  return v_new;
end;
$$;

-- Copie déjà faite de p_id dans la campagne p_dst, s'il y en a une.
create or replace function public._import_find_copy(p_table text, p_id text, p_dst uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_id text;
begin
  execute format('select x.id::text from public.%I x where x.campaign_id = $1 and x.copied_from = $2 limit 1', p_table)
    into v_id using p_dst, p_id;
  return v_id;
end;
$$;

-- Renvoie l'id à utiliser dans la campagne p_dst pour l'élément p_id :
--   - lui-même s'il est général (ou d'une autre campagne que p_src) ;
--   - sa copie dans p_dst sinon, créée au besoin avec ses dépendances.
create or replace function public._import_ensure(p_table text, p_id text, p_src uuid, p_dst uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row      jsonb;
  v_existing text;
  v_override jsonb;
  v_new      text;
  v_child    text;
begin
  if p_id is null or p_src is null or p_src = p_dst then
    return p_id;
  end if;

  execute format('select to_jsonb(x) from public.%I x where x.id::text = $1', p_table) into v_row using p_id;
  if v_row is null or (v_row ->> 'campaign_id') is distinct from p_src::text then
    return p_id;
  end if;

  v_existing := public._import_find_copy(p_table, p_id, p_dst);
  if v_existing is not null then
    return v_existing;
  end if;

  v_override := jsonb_build_object('campaign_id', p_dst, 'copied_from', p_id);

  if p_table = 'profils' then
    v_override := v_override || jsonb_build_object(
      'famille_id', public._import_ensure('familles', v_row ->> 'famille_id', p_src, p_dst));
  elsif p_table = 'voies' then
    v_override := v_override || jsonb_build_object(
      'peuple_id',  public._import_ensure('peuples',  v_row ->> 'peuple_id',  p_src, p_dst),
      'profil_id',  public._import_ensure('profils',  v_row ->> 'profil_id',  p_src, p_dst),
      'famille_id', public._import_ensure('familles', v_row ->> 'famille_id', p_src, p_dst));
    -- Copier le peuple ou le profil parent copie aussi ses voies, dont celle-ci.
    v_existing := public._import_find_copy(p_table, p_id, p_dst);
    if v_existing is not null then
      return v_existing;
    end if;
  end if;

  v_new := public._import_copy_row(p_table, v_row || v_override);

  -- Un peuple ou un profil n'a de sens qu'avec ses voies.
  if p_table = 'peuples' then
    for v_child in select v.id::text from public.voies v where v.peuple_id::text = p_id loop
      perform public._import_ensure('voies', v_child, p_src, p_dst);
    end loop;
  elsif p_table = 'profils' then
    for v_child in select v.id::text from public.voies v where v.profil_id::text = p_id loop
      perform public._import_ensure('voies', v_child, p_src, p_dst);
    end loop;
  end if;

  return v_new;
end;
$$;

-- Table du compendium désignée par un type d'objet d'inventaire.
create or replace function public._import_item_table(p_type text)
returns text
language sql
immutable
as $$
  select case p_type
    when 'arme_contact'  then 'armes_contact'
    when 'arme_distance' then 'armes_distance'
    when 'armure'        then 'armures'
    when 'equipement'    then 'equipements'
  end;
$$;

-- Remplace, dans une liste d'objets JSON, les références au compendium de la
-- campagne d'origine. Deux formes : { item_type, item_id } (inventaire des PNJ)
-- et { source, id } (équipement de départ choisi à la création d'un PJ).
create or replace function public._import_remap_items(p_items jsonb, p_src uuid, p_dst uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_out   jsonb := '[]'::jsonb;
  v_elem  jsonb;
  v_table text;
  v_key   text;
  v_new   text;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return p_items;
  end if;

  for v_elem in select e from jsonb_array_elements(p_items) e loop
    if jsonb_typeof(v_elem) = 'object' then
      if v_elem ? 'item_type' then
        v_table := public._import_item_table(coalesce(nullif(v_elem ->> 'item_type', ''), 'equipement'));
        v_key := 'item_id';
      elsif v_elem ? 'source' then
        v_table := public._import_item_table(v_elem ->> 'source');
        v_key := 'id';
      else
        v_table := null;
      end if;

      if v_table is not null and nullif(v_elem ->> v_key, '') is not null then
        v_new := public._import_ensure(v_table, v_elem ->> v_key, p_src, p_dst);
        if v_new is distinct from v_elem ->> v_key then
          v_elem := jsonb_set(v_elem, array[v_key],
            case when jsonb_typeof(v_elem -> v_key) = 'number' then to_jsonb(v_new::numeric) else to_jsonb(v_new) end);
        end if;
      end if;
    end if;
    v_out := v_out || jsonb_build_array(v_elem);
  end loop;
  return v_out;
end;
$$;

revoke all on function public._import_copy_row(text, jsonb) from public, anon, authenticated;
revoke all on function public._import_find_copy(text, text, uuid) from public, anon, authenticated;
revoke all on function public._import_ensure(text, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public._import_remap_items(jsonb, uuid, uuid) from public, anon, authenticated;


-- ─── 3. Import d'un PJ ou d'un PNJ ──────────────────────────────────────────
-- Droits :
--   PJ  : source = son propre personnage, ou un PJ d'une campagne dont on est MJ / co-MJ ;
--         cible  = campagne dont on est MJ / co-MJ, ou campagne où l'on joue (pour soi-même).
--   PNJ : MJ / co-MJ de la campagne d'origine et de la campagne cible.
create or replace function public.import_character(
  p_kind            text,
  p_source_id       uuid,
  p_target_campaign uuid,
  p_name            text default null,
  p_user_id         uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source   jsonb;
  v_src      uuid;
  v_name     text;
  v_peuple   text;
  v_pathways jsonb := '[]'::jsonb;
  v_path     jsonb;
  v_inv      jsonb;
  v_override jsonb;
  v_new      uuid;
  v_item     record;
  v_fam      jsonb;
begin
  -- Toutes les conditions de droits sont écrites pour ne jamais valoir NULL (un IF NULL laisserait passer).
  if auth.uid() is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;
  if p_kind not in ('pj', 'pnj') then
    raise exception 'Type de personnage inconnu : %', p_kind using errcode = '22023';
  end if;

  execute format('select to_jsonb(x) from public.%I x where x.id = $1', p_kind) into v_source using p_source_id;
  if v_source is null then
    raise exception 'Personnage introuvable.' using errcode = 'P0002';
  end if;
  v_src := nullif(v_source ->> 'campaign_id', '')::uuid;

  if p_kind = 'pj' then
    if not (coalesce((v_source ->> 'user_id') = auth.uid()::text, false) or public.is_campaign_manager(v_src)) then
      raise exception 'Vous ne pouvez importer que vos propres personnages.' using errcode = '42501';
    end if;
    if not (public.is_campaign_manager(p_target_campaign)
            or (coalesce(p_user_id = auth.uid(), false) and public.is_campaign_participant(p_target_campaign))) then
      raise exception 'Vous ne pouvez pas ajouter ce personnage à cette campagne.' using errcode = '42501';
    end if;
  else
    if not (public.is_campaign_manager(v_src) and public.is_campaign_manager(p_target_campaign)) then
      raise exception 'Seul le MJ peut importer un PNJ.' using errcode = '42501';
    end if;
  end if;

  -- Rien à recopier si le personnage vient déjà de la campagne cible.
  if v_src = p_target_campaign then
    v_src := null;
  end if;

  v_name := coalesce(nullif(btrim(p_name), ''), v_source ->> 'name');

  -- peuple_id désigne un peuple, ou la voie d'héritage pour les demi-elfes.
  v_peuple := v_source ->> 'peuple_id';
  if v_peuple is not null then
    if exists (select 1 from public.peuples p where p.id::text = v_peuple) then
      v_peuple := public._import_ensure('peuples', v_peuple, v_src, p_target_campaign);
    else
      v_peuple := public._import_ensure('voies', v_peuple, v_src, p_target_campaign);
    end if;
  end if;

  if jsonb_typeof(v_source -> 'pathways') = 'array' then
    for v_path in select e from jsonb_array_elements(v_source -> 'pathways') e loop
      if jsonb_typeof(v_path) = 'object' and nullif(v_path ->> 'voie_id', '') is not null then
        v_path := jsonb_set(v_path, '{voie_id}',
          to_jsonb(public._import_ensure('voies', v_path ->> 'voie_id', v_src, p_target_campaign)));
      end if;
      v_pathways := v_pathways || jsonb_build_array(v_path);
    end loop;
  end if;

  -- Inventaire JSON : { items: [...] } (PNJ) ou { selected_equipements: [...] } (PJ).
  v_inv := v_source -> 'inventory';
  if jsonb_typeof(v_inv) = 'object' then
    if v_inv ? 'items' then
      v_inv := jsonb_set(v_inv, '{items}', public._import_remap_items(v_inv -> 'items', v_src, p_target_campaign));
    end if;
    if v_inv ? 'selected_equipements' then
      v_inv := jsonb_set(v_inv, '{selected_equipements}',
        public._import_remap_items(v_inv -> 'selected_equipements', v_src, p_target_campaign));
    end if;
  end if;

  v_override := jsonb_build_object(
    'campaign_id', p_target_campaign,
    'name',        v_name,
    'peuple_id',   v_peuple,
    'profils_id',  public._import_ensure('profils', v_source ->> 'profils_id', v_src, p_target_campaign),
    'pathways',    v_pathways,
    'inventory',   v_inv
  );
  if p_kind = 'pj' then
    v_override := v_override || jsonb_build_object('user_id', p_user_id, 'player_id', null);
  end if;

  v_new := public._import_copy_row(p_kind, v_source || v_override)::uuid;

  -- Inventaire des PJ (une ligne par objet).
  if p_kind = 'pj' then
    for v_item in select * from public.pj_inventaire i where i.pj_id = p_source_id order by i.created_at loop
      insert into public.pj_inventaire (pj_id, item_type, item_id, nom_custom, description_custom, qte, is_equipped)
      values (
        v_new,
        v_item.item_type,
        case
          -- Équipements divers (id uuid, jamais dans item_id) et types inconnus : inchangés.
          when v_item.item_id is null
            or coalesce(public._import_item_table(v_item.item_type), 'equipements') = 'equipements' then v_item.item_id
          else public._import_ensure(public._import_item_table(v_item.item_type), v_item.item_id::text, v_src, p_target_campaign)::bigint
        end,
        v_item.nom_custom,
        v_item.description_custom,
        v_item.qte,
        v_item.is_equipped
      );
    end loop;
  end if;

  -- Familiers et compagnons : le monstre suit, l'allié PNJ de l'ancienne campagne est détaché.
  for v_fam in
    select to_jsonb(f) from public.pj_familiers f
    where (p_kind = 'pj' and f.pj_id = p_source_id) or (p_kind = 'pnj' and f.pnj_id = p_source_id)
  loop
    perform public._import_copy_row('pj_familiers', v_fam || jsonb_build_object(
      'pj_id',       case when p_kind = 'pj'  then v_new end,
      'pnj_id',      case when p_kind = 'pnj' then v_new end,
      'monster_id',  public._import_ensure('bestiaire', v_fam ->> 'monster_id', v_src, p_target_campaign),
      'ally_pnj_id', case when v_src is null then v_fam -> 'ally_pnj_id' end
    ));
  end loop;

  return v_new;
end;
$$;

revoke all on function public.import_character(text, uuid, uuid, text, uuid) from public, anon;
grant execute on function public.import_character(text, uuid, uuid, text, uuid) to authenticated;
