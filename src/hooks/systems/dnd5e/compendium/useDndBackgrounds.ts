import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { assertDeleted } from "@/lib/deleteGuard";
import type { DndAbility } from "@/types/dnd/compendium";
import type { DndBackground, DndBackgroundDraft, DndSkill } from "@/types/dnd/backgrounds";
import { parseFeatBenefits } from "@/types/dnd/feats";
import { DND_ABILITIES, DND_SKILLS, sortAbilities, sortSkills, validateBackgroundDraft } from "@/types/dnd/backgrounds";

interface DbBackgroundRow {
  id: string;
  name: string | null;
  description: string | null;
  ability_scores: string[] | null;
  feat_id: string | null;
  skill_proficiencies: string[] | null;
  tool_proficiency: string | null;
  equipment: string | null;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean | null;
  updated_at: string;
  feat: { id: string; name: string | null; benefits: unknown } | null;
}

const BACKGROUND_SELECT = "*, feat:dnd_feats(id,name,benefits)";

export const dndBackgroundsKey = (campaignId?: string) => ["dndBackgrounds", campaignId ?? "global"] as const;

const isAbility = (value: string): value is DndAbility => (DND_ABILITIES as string[]).includes(value);
const isSkill = (value: string): value is DndSkill => DND_SKILLS.some((s) => s.value === value);

function toBackground(row: DbBackgroundRow): DndBackground {
  return {
    id: row.id,
    name: row.name ?? "",
    description: row.description,
    ability_scores: sortAbilities((row.ability_scores ?? []).filter(isAbility)),
    // Don supprimé ou non lisible : on garde au moins l'id pour ne pas perdre le lien à l'édition.
    feat: row.feat
      ? { id: row.feat.id, name: row.feat.name ?? "", benefits: parseFeatBenefits(row.feat.benefits) }
      : row.feat_id
        ? { id: row.feat_id, name: "", benefits: [] }
        : null,
    skill_proficiencies: sortSkills((row.skill_proficiencies ?? []).filter(isSkill)),
    tool_proficiency: row.tool_proficiency,
    equipment: row.equipment,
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

export function useDndBackgrounds(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndBackgroundsKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndBackground[]> => {
      const { data, error } = await supabase.from("dnd_backgrounds").select(BACKGROUND_SELECT).or(campaignScope(campaignId)).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as DbBackgroundRow[]).map(toBackground);
    },
  });
}

/** Création / mise à jour d'un historique. Renvoie son id. */
export function useSaveDndBackground(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draft: DndBackgroundDraft): Promise<string> => {
      const validationError = validateBackgroundDraft(draft);
      if (validationError) throw new Error(validationError);

      const trimOrNull = (value: string) => value.trim() || null;
      const payload = {
        name: draft.name.trim(),
        description: trimOrNull(draft.description),
        ability_scores: sortAbilities(draft.ability_scores),
        feat_id: draft.feat_id,
        skill_proficiencies: sortSkills(draft.skill_proficiencies),
        tool_proficiency: trimOrNull(draft.tool_proficiency),
        equipment: trimOrNull(draft.equipment),
        source_book: trimOrNull(draft.source_book),
        updated_at: new Date().toISOString(),
      };

      if (draft.id) {
        const { error } = await supabase.from("dnd_backgrounds").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase
        .from("dnd_backgrounds")
        .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndBackgrounds"] }),
  });
}

export function useDeleteDndBackground() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (backgroundId: string) => {
      assertDeleted(await supabase.from("dnd_backgrounds").delete().eq("id", backgroundId).select("id"));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndBackgrounds"] }),
  });
}
