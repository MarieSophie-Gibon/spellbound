import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { assertDeleted } from "@/lib/deleteGuard";
import type { DndFeat, DndFeatCategory, DndFeatDraft } from "@/types/dnd/feats";
import { cleanFeatBenefits, parseFeatBenefits, validateFeatDraft } from "@/types/dnd/feats";

interface DbFeatRow {
  id: string;
  name: string | null;
  category: string | null;
  prerequisites: string | null;
  benefits: unknown;
  repeatable: boolean | null;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean | null;
  updated_at: string;
}

export const dndFeatsKey = (campaignId?: string) => ["dndFeats", campaignId ?? "global"] as const;

function toFeat(row: DbFeatRow): DndFeat {
  return {
    id: row.id,
    name: row.name ?? "",
    category: (row.category ?? "general") as DndFeatCategory,
    prerequisites: row.prerequisites,
    benefits: parseFeatBenefits(row.benefits),
    repeatable: !!row.repeatable,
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

export function useDndFeats(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndFeatsKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndFeat[]> => {
      const { data, error } = await supabase.from("dnd_feats").select("*").or(campaignScope(campaignId)).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbFeatRow[]).map(toFeat);
    },
  });
}

/** Création / mise à jour d'un don. Renvoie son id. */
export function useSaveDndFeat(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draft: DndFeatDraft): Promise<string> => {
      const validationError = validateFeatDraft(draft);
      if (validationError) throw new Error(validationError);

      const trimOrNull = (value: string) => value.trim() || null;
      const payload = {
        name: draft.name.trim(),
        category: draft.category,
        prerequisites: trimOrNull(draft.prerequisites),
        benefits: cleanFeatBenefits(draft.benefits),
        repeatable: draft.repeatable,
        source_book: trimOrNull(draft.source_book),
        updated_at: new Date().toISOString(),
      };

      if (draft.id) {
        const { error } = await supabase.from("dnd_feats").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase
        .from("dnd_feats")
        .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    // Les historiques affichent le nom de leur don d'origine.
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dndFeats"] }),
      queryClient.invalidateQueries({ queryKey: ["dndBackgrounds"] }),
    ]),
  });
}

export function useDeleteDndFeat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (featId: string) => {
      assertDeleted(await supabase.from("dnd_feats").delete().eq("id", featId).select("id"));
    },
    // Les historiques affichent le nom de leur don d'origine.
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["dndFeats"] }),
      queryClient.invalidateQueries({ queryKey: ["dndBackgrounds"] }),
    ]),
  });
}
