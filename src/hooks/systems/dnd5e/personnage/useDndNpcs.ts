import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { assertDeleted } from "@/lib/deleteGuard";
import { uploadDndCompendiumImage } from "@/hooks/systems/dnd5e/compendium/dndCompendiumImage";
import { toMonster, type DbMonsterRow, type SaveDndMonsterInput } from "@/hooks/systems/dnd5e/compendium/useDndMonsters";
import type { DndMonster } from "@/types/dnd/monsters";
import { monsterDraftToPayload, validateMonsterDraft } from "@/types/dnd/monsters";

/**
 * Un PNJ D&D a le même bloc de statistiques qu'un monstre, plus une espèce et un historique ;
 * il appartient toujours à une campagne.
 */
export type DndNpc = DndMonster & {
  /** Espèce du compendium. */
  species_id: string | null;
  /** Espèce saisie librement, quand elle n'est pas dans le compendium. */
  species_name: string | null;
  backstory: string | null;
};

type DbNpcRow = DbMonsterRow & { species_id?: string | null; species_name?: string | null; backstory?: string | null };

export const dndNpcsKey = (campaignId: string) => ["dndNpcs", campaignId] as const;

function toNpc(row: DbNpcRow): DndNpc {
  // Pas de colonne is_custom pour un PNJ : elle est lue comme false.
  return { ...toMonster(row), species_id: row.species_id ?? null, species_name: row.species_name ?? null, backstory: row.backstory ?? null };
}

/** Nom d'espèce à afficher : celui du compendium s'il est choisi, sinon la saisie libre. */
export function npcSpeciesName(npc: Pick<DndNpc, "species_id" | "species_name">, species: { id: string; name: string }[]): string | null {
  if (npc.species_id) return species.find((s) => s.id === npc.species_id)?.name ?? npc.species_name ?? null;
  return npc.species_name?.trim() || null;
}

export function useDndNpcs(campaignId: string, enabled = true) {
  return useQuery({
    queryKey: dndNpcsKey(campaignId),
    enabled: enabled && !!campaignId,
    queryFn: async (): Promise<DndNpc[]> => {
      const { data, error } = await supabase.from("dnd_npcs").select("*").eq("campaign_id", campaignId).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbNpcRow[]).map(toNpc);
    },
  });
}

/** Création / mise à jour d'un PNJ (et de son illustration). Renvoie son id. */
export function useSaveDndNpc(campaignId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, imageFile }: SaveDndMonsterInput): Promise<string> => {
      const validationError = validateMonsterDraft(draft, "npc");
      if (validationError) throw new Error(validationError);
      const image_url = imageFile ? await uploadDndCompendiumImage(imageFile, "pnj") : draft.image_url;
      const payload = {
        ...monsterDraftToPayload(draft),
        species_id: draft.species_id,
        // Une espèce du compendium prime sur la saisie libre.
        species_name: draft.species_id ? null : draft.species_name.trim() || null,
        backstory: draft.backstory.trim() || null,
        image_url,
        updated_at: new Date().toISOString(),
      };

      if (draft.id) {
        const { error } = await supabase.from("dnd_npcs").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase.from("dnd_npcs").insert({ ...payload, campaign_id: campaignId }).select("id").single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndNpcs"] }),
  });
}

export function useDeleteDndNpc() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      assertDeleted(await supabase.from("dnd_npcs").delete().eq("id", id).select("id"));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndNpcs"] }),
  });
}
