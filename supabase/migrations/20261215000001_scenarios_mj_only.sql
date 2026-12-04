-- ============================================================
-- Migration : scénarios et chapitres réservés au MJ et aux co-MJ
--
-- Les joueurs (et les rédacteurs non MJ) n'ont plus aucun accès aux
-- scénarios ni aux chapitres, même en lecture. Remplace les droits de
-- lecture/modification « participants » des chapitres et la lecture
-- « participants » des scénarios de 20261215000000.
--
-- La barre de progression de la campagne, visible des joueurs, passe
-- par campaign_progress(), qui ne renvoie que des compteurs.
-- ============================================================

-- ─── Scénarios ──────────────────────────────────────────────────────────────
drop policy if exists "Autoriser l'accès total aux scénarios pour les utilisateurs c" on public.scenarios;
drop policy if exists scenarios_select_campaign_access on public.scenarios;
drop policy if exists scenarios_select on public.scenarios;

create policy scenarios_select on public.scenarios
for select to authenticated
using (public.is_campaign_manager(campaign_id));

-- (insert / update / delete : déjà réservés au MJ / co-MJ par 20261215000000)

-- ─── Chapitres ──────────────────────────────────────────────────────────────
drop policy if exists chapitres_select_campaign_access on public.chapitres;
drop policy if exists chapitres_update_campaign_access on public.chapitres;
drop policy if exists chapitres_select_campaign_manager on public.chapitres;
drop policy if exists chapitres_update_campaign_manager on public.chapitres;

create policy chapitres_select_campaign_manager on public.chapitres
for select to authenticated
using (
  exists (
    select 1 from public.scenarios s
    where s.id = chapitres.scenario_id
      and public.is_campaign_manager(s.campaign_id)
  )
);

create policy chapitres_update_campaign_manager on public.chapitres
for update to authenticated
using (
  exists (
    select 1 from public.scenarios s
    where s.id = chapitres.scenario_id
      and public.is_campaign_manager(s.campaign_id)
  )
)
with check (
  exists (
    select 1 from public.scenarios s
    where s.id = chapitres.scenario_id
      and public.is_campaign_manager(s.campaign_id)
  )
);

-- (insert / delete : déjà réservés au MJ / co-MJ)

-- ─── Progression de la campagne (compteurs seulement) ───────────────────────
create or replace function public.campaign_progress(target_campaign_id uuid)
returns table (total_scenarios integer, total_chapitres integer, completed_chapitres integer)
language sql
stable
security definer
set search_path = public
as $$
  -- Aucune ligne si l'utilisateur ne participe pas à la campagne.
  select
    (select count(*)::int from public.scenarios s where s.campaign_id = target_campaign_id),
    (select count(*)::int from public.chapitres c join public.scenarios s on s.id = c.scenario_id
      where s.campaign_id = target_campaign_id),
    (select count(*)::int from public.chapitres c join public.scenarios s on s.id = c.scenario_id
      where s.campaign_id = target_campaign_id and c.completed)
  where public.is_campaign_participant(target_campaign_id);
$$;

revoke all on function public.campaign_progress(uuid) from public, anon;
grant execute on function public.campaign_progress(uuid) to authenticated;
