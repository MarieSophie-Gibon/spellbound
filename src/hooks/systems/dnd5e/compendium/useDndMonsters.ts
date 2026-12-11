import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { assertDeleted } from "@/lib/deleteGuard";
import { uploadDndCompendiumImage } from "@/hooks/systems/dnd5e/compendium/dndCompendiumImage";
import type { DndMonster, DndMonsterDraft } from "@/types/dnd/monsters";
import { parseFrame } from "@/types/dnd/imageFrame";
import {
  abilityModifier,
  challengeRatingInfo,
  isAlignment,
  isCreatureType,
  isSize,
  monsterDraftToPayload,
  parseAbilities,
  parseMonsterBlocks,
  parseSavingThrows,
  parseSkills,
  validateMonsterDraft,
} from "@/types/dnd/monsters";

export interface DbMonsterRow {
  id: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  creature_type: string | null;
  size: string | null;
  alignment: string | null;
  armor_class: number | null;
  card_frame: unknown;
  token_frame: unknown;
  initiative: number | null;
  hit_points: number | null;
  hit_dice: string | null;
  speed: string | null;
  abilities: unknown;
  saving_throws: unknown;
  skills: unknown;
  senses: string | null;
  languages: string | null;
  challenge_rating: string | null;
  vulnerabilities: string | null;
  resistances: string | null;
  immunities: string | null;
  traits: unknown;
  actions: unknown;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean | null;
  updated_at: string;
}

export const dndMonstersKey = (campaignId?: string) => ["dndMonsters", campaignId ?? "global"] as const;

export function toMonster(row: DbMonsterRow): DndMonster {
  const cr = row.challenge_rating && challengeRatingInfo(row.challenge_rating) ? row.challenge_rating : "1";
  const abilities = parseAbilities(row.abilities);
  return {
    id: row.id,
    name: row.name ?? "",
    description: row.description,
    image_url: row.image_url,
    creature_type: isCreatureType(row.creature_type) ? row.creature_type : "bete",
    size: isSize(row.size) ? row.size : "M",
    alignment: isAlignment(row.alignment) ? row.alignment : null,
    armor_class: row.armor_class ?? 10,
    card_frame: parseFrame(row.card_frame, "card"),
    token_frame: parseFrame(row.token_frame, "token"),
    initiative: row.initiative ?? abilityModifier(abilities.DEX),
    hit_points: row.hit_points ?? 1,
    hit_dice: row.hit_dice,
    speed: row.speed,
    abilities,
    saving_throws: parseSavingThrows(row.saving_throws),
    skills: parseSkills(row.skills),
    senses: row.senses,
    languages: row.languages,
    challenge_rating: cr,
    vulnerabilities: row.vulnerabilities ?? null,
    resistances: row.resistances,
    immunities: row.immunities,
    traits: parseMonsterBlocks(row.traits),
    actions: parseMonsterBlocks(row.actions),
    source_book: row.source_book,
    campaign_id: row.campaign_id,
    is_custom: !!row.is_custom,
    updated_at: row.updated_at,
  };
}

/** Filtre PostgREST : monstres globaux (campaign_id null) + ceux de la campagne si fournie. */
function campaignScope(campaignId?: string): string {
  return campaignId ? `campaign_id.eq.${campaignId},campaign_id.is.null` : "campaign_id.is.null";
}

export function useDndMonsters(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndMonstersKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndMonster[]> => {
      const { data, error } = await supabase.from("dnd_monsters").select("*").or(campaignScope(campaignId)).order("name");
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbMonsterRow[]).map(toMonster);
    },
  });
}

export interface SaveDndMonsterInput {
  draft: DndMonsterDraft;
  /** Nouvelle illustration à téléverser ; remplace `draft.image_url`. */
  imageFile?: File | null;
}

/** Création / mise à jour d'un monstre (et de son illustration). Renvoie son id. */
export function useSaveDndMonster(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, imageFile }: SaveDndMonsterInput): Promise<string> => {
      const validationError = validateMonsterDraft(draft);
      if (validationError) throw new Error(validationError);
      const image_url = imageFile ? await uploadDndCompendiumImage(imageFile, "bestiaire") : draft.image_url;
      const payload = { ...monsterDraftToPayload(draft), image_url, updated_at: new Date().toISOString() };

      if (draft.id) {
        const { error } = await supabase.from("dnd_monsters").update(payload).eq("id", draft.id);
        if (error) throw new Error(error.message);
        return draft.id;
      }

      const { data, error } = await supabase
        .from("dnd_monsters")
        .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndMonsters"] }),
  });
}

export function useDeleteDndMonster() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      assertDeleted(await supabase.from("dnd_monsters").delete().eq("id", id).select("id"));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndMonsters"] }),
  });
}
