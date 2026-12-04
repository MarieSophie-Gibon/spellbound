import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { DndEquipment, DndEquipmentDraft } from "@/types/dnd/equipment";
import { DND_WEAPON_PROPERTIES, equipmentDraftToPayload, validateEquipmentDraft } from "@/types/dnd/equipment";

type DbEquipmentRow = Omit<DndEquipment, "weight_kg" | "properties" | "stealth_disadvantage" | "is_custom" | "name"> & {
  name: string | null;
  weight_kg: number | string | null;
  properties: string[] | null;
  stealth_disadvantage: boolean | null;
  is_custom: boolean | null;
};

export const dndEquipmentKey = (campaignId?: string) => ["dndEquipment", campaignId ?? "global"] as const;

const KNOWN_PROPERTIES = new Set<string>(DND_WEAPON_PROPERTIES.map((p) => p.value));

function toEquipment(row: DbEquipmentRow): DndEquipment {
  return {
    ...row,
    name: row.name ?? "",
    // numeric arrive en texte depuis PostgREST
    weight_kg: row.weight_kg === null ? null : Number(row.weight_kg),
    properties: (row.properties ?? []).filter((p) => KNOWN_PROPERTIES.has(p)) as DndEquipment["properties"],
    stealth_disadvantage: !!row.stealth_disadvantage,
    is_custom: !!row.is_custom,
  };
}

/** Filtre PostgREST : éléments globaux (campaign_id null) + ceux de la campagne si fournie. */
function campaignScope(campaignId?: string): string {
  return campaignId ? `campaign_id.eq.${campaignId},campaign_id.is.null` : "campaign_id.is.null";
}

export function useDndEquipment(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndEquipmentKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndEquipment[]> => {
      const { data, error } = await supabase.from("dnd_equipment").select("*").or(campaignScope(campaignId)).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbEquipmentRow[]).map(toEquipment);
    },
  });
}

const IMAGE_BUCKET = "compendium";

/** Téléverse l'illustration dans le bucket du compendium et renvoie son URL publique. */
async function uploadEquipmentImage(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const path = `dnd/equipements/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, file, { contentType: file.type });
  if (error) throw new Error(`Téléversement de l'image impossible : ${error.message}`);
  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

export interface SaveDndEquipmentInput {
  draft: DndEquipmentDraft;
  /** Nouvelle illustration à téléverser ; remplace `draft.image_url`. */
  imageFile?: File | null;
}

/** Création / mise à jour d'un équipement (et de son illustration). Renvoie son id. */
export function useSaveDndEquipment(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, imageFile }: SaveDndEquipmentInput): Promise<string> => {
      const validationError = validateEquipmentDraft(draft);
      if (validationError) throw new Error(validationError);
      const image_url = imageFile ? await uploadEquipmentImage(imageFile) : draft.image_url;
      const payload = { ...equipmentDraftToPayload(draft), image_url, updated_at: new Date().toISOString() };

      if (draft.id) {
        const { error } = await supabase.from("dnd_equipment").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase
        .from("dnd_equipment")
        .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndEquipment"] }),
  });
}

export function useDeleteDndEquipment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dnd_equipment").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndEquipment"] }),
  });
}
