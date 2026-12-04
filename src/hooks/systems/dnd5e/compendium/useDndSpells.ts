import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { assertDeleted } from "@/lib/deleteGuard";
import type { DndAbility } from "@/types/dnd/compendium";
import type {
  DndCastingTime,
  DndSpell,
  DndSpellClassRef,
  DndSpellComponent,
  DndSpellDraft,
  DndSpellSchool,
} from "@/types/dnd/spells";
import { validateSpellDraft } from "@/types/dnd/spells";

interface DbSpellRow {
  id: string;
  name: string | null;
  level: number | null;
  school: string | null;
  casting_time: string | null;
  range: string | null;
  components: string[] | null;
  material: string | null;
  duration: string | null;
  concentration: boolean | null;
  ritual: boolean | null;
  saving_throw: string | null;
  damage: string | null;
  higher_levels: string | null;
  description: string | null;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean | null;
  updated_at: string;
  dnd_spell_classes: { dnd_classes: { id: string; name: string | null } | null }[] | null;
}

const SPELL_SELECT = "*, dnd_spell_classes(dnd_classes(id,name))";

export const dndSpellsKey = (campaignId?: string) => ["dndSpells", campaignId ?? "global"] as const;
export const dndClassOptionsKey = (campaignId?: string) => ["dndClassOptions", campaignId ?? "global"] as const;

function toSpell(row: DbSpellRow): DndSpell {
  const classes: DndSpellClassRef[] = (row.dnd_spell_classes ?? [])
    .map((link) => link.dnd_classes)
    .filter((c): c is { id: string; name: string | null } => !!c)
    .map((c) => ({ id: c.id, name: c.name ?? "" }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return {
    id: row.id,
    name: row.name ?? "",
    level: Number(row.level ?? 0),
    school: (row.school ?? "evocation") as DndSpellSchool,
    casting_time: (row.casting_time ?? "action") as DndCastingTime,
    range: row.range,
    components: (row.components ?? []) as DndSpellComponent[],
    material: row.material,
    duration: row.duration,
    concentration: !!row.concentration,
    ritual: !!row.ritual,
    saving_throw: (row.saving_throw ?? null) as DndAbility | null,
    damage: row.damage,
    higher_levels: row.higher_levels,
    description: row.description,
    source_book: row.source_book,
    classes,
    campaign_id: row.campaign_id,
    is_custom: !!row.is_custom,
    updated_at: row.updated_at,
  };
}

/** Filtre PostgREST : éléments globaux (campaign_id null) + ceux de la campagne si fournie. */
function campaignScope(campaignId?: string): string {
  return campaignId ? `campaign_id.eq.${campaignId},campaign_id.is.null` : "campaign_id.is.null";
}

export function useDndSpells(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndSpellsKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndSpell[]> => {
      const query = supabase.from("dnd_spells").select(SPELL_SELECT).or(campaignScope(campaignId)).order("level").order("name");
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as DbSpellRow[]).map(toSpell);
    },
  });
}

/** Classes D&D proposées pour le champ « Classe(s) » et le filtre. */
export function useDndClassOptions(campaignId?: string, enabled = true) {
  return useQuery({
    queryKey: dndClassOptionsKey(campaignId),
    enabled,
    queryFn: async (): Promise<DndSpellClassRef[]> => {
      const query = supabase.from("dnd_classes").select("id,name").or(campaignScope(campaignId)).order("name");
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return ((data ?? []) as { id: string; name: string | null }[]).map((c) => ({ id: c.id, name: c.name ?? "" }));
    },
  });
}

/** Création / mise à jour d'un sort et de ses classes. Renvoie l'id du sort. */
export function useSaveDndSpell(campaignId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draft: DndSpellDraft): Promise<string> => {
      const validationError = validateSpellDraft(draft);
      if (validationError) throw new Error(validationError);

      const trimOrNull = (value: string) => value.trim() || null;
      const payload = {
        name: draft.name.trim(),
        level: draft.level,
        school: draft.school,
        casting_time: draft.casting_time,
        range: trimOrNull(draft.range),
        components: draft.components,
        material: draft.components.includes("M") ? trimOrNull(draft.material) : null,
        duration: trimOrNull(draft.duration),
        concentration: draft.concentration,
        ritual: draft.ritual,
        saving_throw: draft.saving_throw,
        damage: trimOrNull(draft.damage),
        higher_levels: trimOrNull(draft.higher_levels),
        description: trimOrNull(draft.description),
        source_book: trimOrNull(draft.source_book),
        updated_at: new Date().toISOString(),
      };

      let spellId = draft.id;
      if (spellId) {
        const { error } = await supabase.from("dnd_spells").update(payload).eq("id", spellId);
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await supabase
          .from("dnd_spells")
          .insert({ ...payload, campaign_id: campaignId ?? null, is_custom: !!campaignId })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        spellId = data.id as string;
      }

      const { error: deleteError } = await supabase.from("dnd_spell_classes").delete().eq("spell_id", spellId);
      if (deleteError) throw new Error(deleteError.message);

      const classIds = [...new Set(draft.class_ids)];
      if (classIds.length > 0) {
        const { error } = await supabase
          .from("dnd_spell_classes")
          .insert(classIds.map((class_id) => ({ spell_id: spellId, class_id })));
        if (error) throw new Error(error.message);
      }

      return spellId;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndSpells"] }),
  });
}

export function useDeleteDndSpell() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (spellId: string) => {
      assertDeleted(await supabase.from("dnd_spells").delete().eq("id", spellId).select("id"));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dndSpells"] }),
  });
}
