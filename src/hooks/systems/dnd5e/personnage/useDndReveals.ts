import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

/**
 * Monstres et PNJ D&D rencontrés : révélés aux joueurs par le MJ (comme en COF).
 * Les joueurs ne voient que les monstres de campagne et les PNJ révélés.
 */

type RevealKind = "monster" | "npc";

const TABLES: Record<RevealKind, { table: string; column: string }> = {
  monster: { table: "campaign_revealed_dnd_monsters", column: "monster_id" },
  npc: { table: "campaign_revealed_dnd_npcs", column: "npc_id" },
};

export const dndRevealedKey = (kind: RevealKind, campaignId: string) => ["dndRevealed", kind, campaignId] as const;

function useRevealedIds(kind: RevealKind, campaignId: string | null | undefined, enabled: boolean) {
  const { table, column } = TABLES[kind];
  return useQuery({
    queryKey: dndRevealedKey(kind, campaignId ?? ""),
    enabled: enabled && !!campaignId,
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase.from(table).select(column).eq("campaign_id", campaignId!).order("revealed_at");
      if (error) throw new Error(error.message);
      return new Set((data ?? []).map((row) => (row as unknown as Record<string, string>)[column]));
    },
  });
}

/** Identifiants des monstres D&D révélés aux joueurs. */
export const useRevealedDndMonsterIds = (campaignId: string | null | undefined, enabled = true) => useRevealedIds("monster", campaignId, enabled);

/** Identifiants des PNJ D&D révélés aux joueurs. */
export const useRevealedDndNpcIds = (campaignId: string | null | undefined, enabled = true) => useRevealedIds("npc", campaignId, enabled);

/** Révèle des entités (sans doublon) ; utilisé aussi quand un chapitre est marqué réalisé. */
export async function revealDndEntities(kind: RevealKind, campaignId: string, ids: string[]) {
  if (!ids.length) return;
  const { table, column } = TABLES[kind];
  const { error } = await supabase
    .from(table)
    .upsert(ids.map((id) => ({ campaign_id: campaignId, [column]: id })), { onConflict: `campaign_id,${column}`, ignoreDuplicates: true });
  if (error) throw new Error(error.message);
}

/** Révèle ou masque un monstre / PNJ D&D (MJ et co-MJ). */
export function useToggleDndReveal(kind: RevealKind) {
  const queryClient = useQueryClient();
  const { table, column } = TABLES[kind];
  return useMutation({
    mutationFn: async ({ campaignId, id, isRevealed }: { campaignId: string; id: string; isRevealed: boolean }) => {
      if (isRevealed) {
        const { error } = await supabase.from(table).delete().eq("campaign_id", campaignId).eq(column, id);
        if (error) throw new Error(error.message);
      } else {
        await revealDndEntities(kind, campaignId, [id]);
      }
    },
    onSuccess: (_data, { campaignId }) => queryClient.invalidateQueries({ queryKey: dndRevealedKey(kind, campaignId) }),
  });
}

/**
 * Monstres du bestiaire visibles : tous pour le MJ ; pour un joueur, le bestiaire général
 * et les monstres de la campagne qu'il a rencontrés (révélés).
 */
export function visibleDndMonsters<M extends { id: string; campaign_id: string | null }>(
  monsters: M[] | undefined,
  hideCampaignMonsters: boolean | undefined,
  revealedIds: Set<string> | undefined,
): M[] {
  const list = monsters ?? [];
  return hideCampaignMonsters ? list.filter((m) => m.campaign_id === null || !!revealedIds?.has(m.id)) : list;
}
