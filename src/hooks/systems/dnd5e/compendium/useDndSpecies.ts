import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { assertDeleted } from "@/lib/deleteGuard";
import { uploadDndCompendiumImage } from "@/hooks/systems/dnd5e/compendium/dndCompendiumImage";
import type { DndCreatureType, DndSpecies, DndSpeciesDraft } from "@/types/dnd/species";
import { parseSpeciesTraits, sortSizes, speciesDraftToPayload, validateSpeciesDraft } from "@/types/dnd/species";

interface DbSpeciesRow {
  id: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  creature_type: string | null;
  sizes: string[] | null;
  speed_m: number | string | null;
  traits: unknown;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean | null;
  updated_at: string;
}

export const dndSpeciesKey = (campaignId?: string) => ["dndSpecies", campaignId ?? "global"] as const;

function toSpecies(row: DbSpeciesRow): DndSpecies {
  return {
    id: row.id,
    name: row.name ?? "",
    description: row.description,
    image_url: row.image_url,
    creature_type: (row.creature_type ?? "humanoide") as DndCreatureType,
    sizes: sortSizes(row.sizes ?? []),
    // numeric arrive en texte depuis PostgREST
    speed_m: row.speed_m === null ? 0 : Number(row.speed_m),
    traits: parseSpeciesTraits(row.traits),
    source_book: row.source_book,
    campaign_id: row.campaign_id,
    is_custom: !!row.is_custom,
    updated_at: row.updated_at,
  };
}

/** Filtre PostgREST : éléments globaux (campaign_id null) + ceux de la campagne si fournie. */
function campaignScope(campaignId?: string): string {
  return campaignId ? `campaign_id.eq.${campaignId},campaign_id.is.null` : "campaign_id.is.null";
}

export function useDndSpecies(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndSpeciesKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndSpecies[]> => {
      const { data, error } = await supabase.from("dnd_species").select("*").or(campaignScope(campaignId)).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbSpeciesRow[]).map(toSpecies);
    },
  });
}

export interface SaveDndSpeciesInput {
  draft: DndSpeciesDraft;
  /** Nouvelle illustration à téléverser ; remplace `draft.image_url`. */
  imageFile?: File | null;
}

/** Création / mise à jour d'une espèce (et de son illustration). Renvoie son id. */
export function useSaveDndSpecies(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, imageFile }: SaveDndSpeciesInput): Promise<string> => {
      const validationError = validateSpeciesDraft(draft);
      if (validationError) throw new Error(validationError);
      const image_url = imageFile ? await uploadDndCompendiumImage(imageFile, "especes") : draft.image_url;
      const payload = { ...speciesDraftToPayload(draft), image_url, updated_at: new Date().toISOString() };

      if (draft.id) {
        const { error } = await supabase.from("dnd_species").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase
        .from("dnd_species")
        .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndSpecies"] }),
  });
}

export function useDeleteDndSpecies() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      assertDeleted(await supabase.from("dnd_species").delete().eq("id", id).select("id"));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndSpecies"] }),
  });
}
