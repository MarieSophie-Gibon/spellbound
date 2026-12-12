-- DND 5e : monstres et PNJ rencontrés (révélés aux joueurs), comme campaign_revealed_monstres / campaign_revealed_pnjs en COF.
-- Les joueurs voient dans le bestiaire les monstres de la campagne révélés, et dans les personnages les PNJ révélés.
-- Migration idempotente.

-- ─── Monstres ───────────────────────────────────────────────────────────────
create table if not exists public.campaign_revealed_dnd_monsters (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campagnes(id) on delete cascade,
  monster_id uuid not null references public.dnd_monsters(id) on delete cascade,
  revealed_at timestamptz not null default now(),
  constraint campaign_revealed_dnd_monsters_unique unique (campaign_id, monster_id)
);

comment on table public.campaign_revealed_dnd_monsters is 'Monstres D&D de la campagne révélés aux joueurs (bestiaire).';

alter table public.campaign_revealed_dnd_monsters enable row level security;

drop policy if exists campaign_revealed_dnd_monsters_select on public.campaign_revealed_dnd_monsters;
create policy campaign_revealed_dnd_monsters_select on public.campaign_revealed_dnd_monsters
for select to authenticated
using (public.is_campaign_participant(campaign_id));

drop policy if exists campaign_revealed_dnd_monsters_write on public.campaign_revealed_dnd_monsters;
create policy campaign_revealed_dnd_monsters_write on public.campaign_revealed_dnd_monsters
for all to authenticated
using (public.is_campaign_manager(campaign_id))
with check (public.is_campaign_manager(campaign_id));

-- ─── PNJ ────────────────────────────────────────────────────────────────────
create table if not exists public.campaign_revealed_dnd_npcs (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campagnes(id) on delete cascade,
  npc_id uuid not null references public.dnd_npcs(id) on delete cascade,
  revealed_at timestamptz not null default now(),
  constraint campaign_revealed_dnd_npcs_unique unique (campaign_id, npc_id)
);

comment on table public.campaign_revealed_dnd_npcs is 'PNJ D&D de la campagne révélés aux joueurs (personnages, accueil de la campagne).';

alter table public.campaign_revealed_dnd_npcs enable row level security;

drop policy if exists campaign_revealed_dnd_npcs_select on public.campaign_revealed_dnd_npcs;
create policy campaign_revealed_dnd_npcs_select on public.campaign_revealed_dnd_npcs
for select to authenticated
using (public.is_campaign_participant(campaign_id));

drop policy if exists campaign_revealed_dnd_npcs_write on public.campaign_revealed_dnd_npcs;
create policy campaign_revealed_dnd_npcs_write on public.campaign_revealed_dnd_npcs
for all to authenticated
using (public.is_campaign_manager(campaign_id))
with check (public.is_campaign_manager(campaign_id));

-- ─── Notifications (mêmes types que COF : « monstre », « pnj ») ─────────────
create or replace function public.notify_dnd_monster_revealed()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  v_nom text;
begin
  select m.name into v_nom from public.dnd_monsters m where m.id = new.monster_id;
  perform public.notify_campaign(
    new.campaign_id,
    'players',
    'monstre',
    format('Nouveau monstre rencontré : %s', coalesce(v_nom, 'Inconnu')),
    'Ajouté à votre bestiaire',
    jsonb_build_object('entity_id', new.monster_id, 'nom', v_nom),
    auth.uid()
  );
  return new;
exception when others then
  raise warning 'notify_dnd_monster_revealed: %', sqlerrm;
  return new;
end;
$$;

drop trigger if exists trg_notify_dnd_monster_revealed on public.campaign_revealed_dnd_monsters;
create trigger trg_notify_dnd_monster_revealed after insert on public.campaign_revealed_dnd_monsters
  for each row execute function public.notify_dnd_monster_revealed();

create or replace function public.notify_dnd_npc_revealed()
  returns trigger
  language plpgsql
  security definer
  set search_path = public
  as $$
declare
  v_nom text;
begin
  select n.name into v_nom from public.dnd_npcs n where n.id = new.npc_id;
  perform public.notify_campaign(
    new.campaign_id,
    'players',
    'pnj',
    format('Nouveau PNJ rencontré : %s', coalesce(v_nom, 'Inconnu')),
    'Visible sur l''accueil de la campagne',
    jsonb_build_object('entity_id', new.npc_id, 'nom', v_nom),
    auth.uid()
  );
  return new;
exception when others then
  raise warning 'notify_dnd_npc_revealed: %', sqlerrm;
  return new;
end;
$$;

drop trigger if exists trg_notify_dnd_npc_revealed on public.campaign_revealed_dnd_npcs;
create trigger trg_notify_dnd_npc_revealed after insert on public.campaign_revealed_dnd_npcs
  for each row execute function public.notify_dnd_npc_revealed();

revoke all on function public.notify_dnd_monster_revealed() from public, anon, authenticated;
revoke all on function public.notify_dnd_npc_revealed() from public, anon, authenticated;
