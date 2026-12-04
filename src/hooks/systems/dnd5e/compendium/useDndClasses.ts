import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { uploadDndCompendiumImage } from "@/hooks/systems/dnd5e/compendium/dndCompendiumImage";
import type { DbClassRow, DbSubclassRow, DndClass, DndClassDraft, DndSubclass, DndSubclassDraft } from "@/types/dnd/classes";
import { classDraftToPayload, rowToClass, rowToSubclass, subclassDraftToPayload, validateClassDraft, validateSubclassDraft } from "@/types/dnd/classes";

export const dndClassesKey = (campaignId?: string) => ["dndClasses", campaignId ?? "global"] as const;
export const dndSubclassesKey = (classId: string | null) => ["dndSubclasses", classId ?? "none"] as const;

/** Filtre PostgREST : éléments globaux (campaign_id null) + ceux de la campagne si fournie. */
function campaignScope(campaignId?: string): string {
  return campaignId ? `campaign_id.eq.${campaignId},campaign_id.is.null` : "campaign_id.is.null";
}

export function useDndClasses(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndClassesKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndClass[]> => {
      const { data, error } = await supabase.from("dnd_classes").select("*").or(campaignScope(campaignId)).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbClassRow[]).map(rowToClass);
    },
  });
}

/** Rafraîchit tout ce qui affiche des classes : le compendium et les sorts (classes liées). */
function invalidateClasses(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["dndClasses"] }),
    queryClient.invalidateQueries({ queryKey: ["dndClassOptions"] }),
    queryClient.invalidateQueries({ queryKey: ["dndSpells"] }),
  ]);
}

export interface SaveDndClassInput {
  draft: DndClassDraft;
  /** Nouvelle illustration à téléverser ; remplace `draft.image_url`. */
  imageFile?: File | null;
}

/** Création / mise à jour d'une classe (et de son illustration). Renvoie son id. */
export function useSaveDndClass(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, imageFile }: SaveDndClassInput): Promise<string> => {
      const validationError = validateClassDraft(draft);
      if (validationError) throw new Error(validationError);
      const image_url = imageFile ? await uploadDndCompendiumImage(imageFile, "classes") : draft.image_url;
      const payload = { ...classDraftToPayload(draft), image_url, updated_at: new Date().toISOString() };

      if (draft.id) {
        const { error } = await supabase.from("dnd_classes").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase
        .from("dnd_classes")
        .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => invalidateClasses(queryClient),
  });
}

/** Supprime la classe ; ses sous-classes et ses liens aux sorts partent avec (cascade). */
export function useDeleteDndClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dnd_classes").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => Promise.all([invalidateClasses(queryClient), queryClient.invalidateQueries({ queryKey: ["dndSubclasses"] })]),
  });
}

// ── Sous-classes ───────────────────────────────────────────────────────

/** Sous-classes d'une classe : les générales, plus celles de la campagne si fournie. */
export function useDndSubclasses(classId: string | null, campaignId?: string) {
  return useQuery({
    queryKey: [...dndSubclassesKey(classId), campaignId ?? "global"],
    enabled: !!classId,
    queryFn: async (): Promise<DndSubclass[]> => {
      const { data, error } = await supabase
        .from("dnd_subclasses")
        .select("id,class_id,name,description,entry_level,source_book,features,campaign_id,is_custom,updated_at")
        .eq("class_id", classId as string)
        .or(campaignScope(campaignId))
        .order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbSubclassRow[]).map(rowToSubclass);
    },
  });
}

/**
 * Création / mise à jour d'une sous-classe. Renvoie son id.
 * Créée depuis une campagne, elle est réservée à cette campagne, même si sa classe est générale.
 */
export function useSaveDndSubclass(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draft: DndSubclassDraft): Promise<string> => {
      const validationError = validateSubclassDraft(draft);
      if (validationError) throw new Error(validationError);
      const payload = { ...subclassDraftToPayload(draft), updated_at: new Date().toISOString() };

      if (draft.id) {
        const { error } = await supabase.from("dnd_subclasses").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase
        .from("dnd_subclasses")
        .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndSubclasses"] }),
  });
}

export function useDeleteDndSubclass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dnd_subclasses").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndSubclasses"] }),
  });
}
