import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { assertDeleted } from "@/lib/deleteGuard";
import { uploadDndCompendiumImage } from "@/hooks/systems/dnd5e/compendium/dndCompendiumImage";
import type { DbCharacterRow, DndCharacter, DndCharacterDraft, DndCharacterValidationContext, DndLevelUpInput } from "@/types/dnd/characters";
import { characterDraftToPayload, levelUpPayload, rowToCharacter, validateCharacterDraft } from "@/types/dnd/characters";

export const dndCharactersKey = (campaignId: string) => ["dndCharacters", campaignId] as const;

/** PJ D&D d'une campagne, triés par nom. */
export function useDndCharacters(campaignId: string, enabled = true) {
  return useQuery({
    queryKey: dndCharactersKey(campaignId),
    enabled: enabled && !!campaignId,
    queryFn: async (): Promise<DndCharacter[]> => {
      const { data, error } = await supabase.from("dnd_characters").select("*").eq("campaign_id", campaignId).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbCharacterRow[]).map(rowToCharacter);
    },
  });
}

export interface SaveDndCharacterInput {
  draft: DndCharacterDraft;
  /** Compendium résolu pour le brouillon (classe, sous-classe, espèce, historique). */
  ctx: DndCharacterValidationContext;
  imageFile?: File | null;
}

/** Création / modification d'un PJ (et de son illustration). Renvoie son id. */
export function useSaveDndCharacter(campaignId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, ctx, imageFile }: SaveDndCharacterInput): Promise<string> => {
      const validationError = validateCharacterDraft(draft, ctx);
      if (validationError) throw new Error(validationError);
      const image_url = imageFile ? await uploadDndCompendiumImage(imageFile, "pj") : draft.image_url;
      const payload = { ...characterDraftToPayload(draft, ctx), image_url, updated_at: new Date().toISOString() };

      if (draft.id) {
        const { error } = await supabase.from("dnd_characters").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase.from("dnd_characters").insert({ ...payload, campaign_id: campaignId }).select("id").single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndCharacters"] }),
  });
}

/** Passage au niveau suivant. */
export function useLevelUpDndCharacter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ character, input, conModAfter }: { character: DndCharacter; input: DndLevelUpInput; conModAfter: number }) => {
      const { error } = await supabase.from("dnd_characters").update(levelUpPayload(character, input, conModAfter)).eq("id", character.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndCharacters"] }),
  });
}

/** Ce qui se modifie directement depuis la fiche, sans passer par le wizard. */
export type DndCharacterSheetPatch = Partial<
  Pick<
    DndCharacter,
    | "hp_current"
    | "hp_temp"
    | "xp"
    | "cantrip_ids"
    | "spell_ids"
    | "resources"
    | "class_resource_used"
    | "spell_slots_used"
    | "name"
    | "description"
    | "backstory"
    | "appearance"
    | "alignment"
    | "base_abilities"
    | "ability_method"
    | "inventory"
    | "purse_cp"
    | "languages"
    | "bonuses"
    | "extra_proficiencies"
  >
>;

/** Suivi en jeu et modification directe depuis la fiche : PV, PX, sorts préparés, ressources, valeurs, bonus et maîtrises. */
export function useUpdateDndCharacterTracking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: DndCharacterSheetPatch }) => {
      const { error } = await supabase.from("dnd_characters").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    // Affichage immédiat (cases à cocher en pleine partie) ; la fiche est relue ensuite, y compris en cas d'erreur.
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ["dndCharacters"] });
      queryClient.setQueriesData<DndCharacter[]>({ queryKey: ["dndCharacters"] }, (list) => list?.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["dndCharacters"] }),
  });
}

export function useDeleteDndCharacter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      assertDeleted(await supabase.from("dnd_characters").delete().eq("id", id).select("id"));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndCharacters"] }),
  });
}
