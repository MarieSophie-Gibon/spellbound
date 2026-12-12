// Battle map en D&D 5e : sources des combattants (PJ, monstres, PNJ D&D) et
// construction des combattants du dashboard.
//
// Les fiches D&D ne sont pas recopiées dans l'état du combat (sauvegardé et partagé
// avec le co-MJ) : seuls les champs communs (PV, CA, initiative, image) y sont. La
// carte relit la fiche source par son identifiant (`entityId`).

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useDndCharacters } from "@/hooks/systems/dnd5e/personnage/useDndCharacters";
import { useDndNpcs, type DndNpc } from "@/hooks/systems/dnd5e/personnage/useDndNpcs";
import { useDndMonsters } from "@/hooks/systems/dnd5e/compendium/useDndMonsters";
import { useDndClasses } from "@/hooks/systems/dnd5e/compendium/useDndClasses";
import { useDndSpecies } from "@/hooks/systems/dnd5e/compendium/useDndSpecies";
import { useDndBackgrounds } from "@/hooks/systems/dnd5e/compendium/useDndBackgrounds";
import { useDndEquipment } from "@/hooks/systems/dnd5e/compendium/useDndEquipment";
import { useDndSpells } from "@/hooks/systems/dnd5e/compendium/useDndSpells";
import { rowToSubclass, type DbSubclassRow, type DndSubclass } from "@/types/dnd/classes";
import { deriveCharacter, type DndCharacter, type DndCharacterContext, type DndCharacterSheet } from "@/types/dnd/characters";
import type { DndMonster } from "@/types/dnd/monsters";
import type { DndSpell } from "@/types/dnd/spells";
import type { DndImageFrame } from "@/types/dnd/imageFrame";
import { clampTokenFace, type Combatant, type CombatantType } from "../types";

/** Fiche source d'un combattant D&D, telle qu'affichée sur sa carte. */
export type DndCombatantSource =
  | { kind: "pj"; character: DndCharacter; ctx: DndCharacterContext; sheet: DndCharacterSheet }
  | { kind: "monster"; monster: DndMonster }
  | { kind: "npc"; npc: DndNpc; speciesName: string | null };

export interface DndCombatSources {
  ready: boolean;
  characters: DndCharacter[];
  monsters: DndMonster[];
  npcs: DndNpc[];
  spells: DndSpell[];
  /** Fiche source d'un combattant (PJ, monstre, PNJ), ou null si introuvable. */
  sourceOf: (combatant: Pick<Combatant, "type" | "entityId">) => DndCombatantSource | null;
  /** Source par type et identifiant de fiche. */
  sourceById: (type: CombatantType, entityId: string) => DndCombatantSource | null;
}

/** Sous-classes des classes des PJ (une seule requête pour toute la campagne). */
function useSubclassesOf(classIds: string[], campaignId: string, enabled: boolean) {
  const key = [...new Set(classIds)].sort();
  return useQuery({
    queryKey: ["dndCombatSubclasses", campaignId, key.join(",")],
    enabled: enabled && key.length > 0,
    queryFn: async (): Promise<DndSubclass[]> => {
      const { data, error } = await supabase
        .from("dnd_subclasses")
        .select("id,class_id,name,description,entry_level,source_book,features,campaign_id,is_custom,updated_at")
        .in("class_id", key)
        .or(`campaign_id.eq.${campaignId},campaign_id.is.null`);
      if (error) throw new Error(error.message);
      return ((data ?? []) as DbSubclassRow[]).map(rowToSubclass);
    },
  });
}

export function useDndCombatSources(campaignId: string, enabled: boolean): DndCombatSources {
  const charactersQuery = useDndCharacters(campaignId, enabled);
  const monstersQuery = useDndMonsters(campaignId, enabled);
  const npcsQuery = useDndNpcs(campaignId, enabled);
  const classesQuery = useDndClasses(campaignId, enabled);
  const speciesQuery = useDndSpecies(campaignId, enabled);
  const backgroundsQuery = useDndBackgrounds(campaignId, enabled);
  const equipmentQuery = useDndEquipment(campaignId, enabled);
  const spellsQuery = useDndSpells(campaignId, enabled);

  const characters = charactersQuery.data ?? [];
  const subclassesQuery = useSubclassesOf(
    characters.map((c) => c.class_id).filter((id): id is string => !!id),
    campaignId,
    enabled,
  );

  const monsters = monstersQuery.data ?? [];
  const npcs = npcsQuery.data ?? [];
  const classes = classesQuery.data ?? [];
  const species = speciesQuery.data ?? [];
  const backgrounds = backgroundsQuery.data ?? [];
  const equipment = equipmentQuery.data ?? [];
  const subclasses = subclassesQuery.data ?? [];

  const contextFor = (c: DndCharacter): DndCharacterContext => ({
    cls: classes.find((x) => x.id === c.class_id) ?? null,
    subclass: subclasses.find((s) => s.id === c.subclass_id) ?? null,
    species: species.find((s) => s.id === c.species_id) ?? null,
    background: backgrounds.find((b) => b.id === c.background_id) ?? null,
    equipment,
  });

  const sourceById = (type: CombatantType, entityId: string): DndCombatantSource | null => {
    if (type === "pj") {
      const character = characters.find((c) => c.id === entityId);
      if (!character) return null;
      const ctx = contextFor(character);
      return { kind: "pj", character, ctx, sheet: deriveCharacter(character, ctx) };
    }
    if (type === "monster") {
      const monster = monsters.find((m) => m.id === entityId);
      return monster ? { kind: "monster", monster } : null;
    }
    if (type === "npc") {
      const npc = npcs.find((n) => n.id === entityId);
      if (!npc) return null;
      const speciesName = npc.species_id ? (species.find((s) => s.id === npc.species_id)?.name ?? npc.species_name) : npc.species_name?.trim() || null;
      return { kind: "npc", npc, speciesName };
    }
    return null;
  };

  const ready =
    enabled &&
    [charactersQuery, monstersQuery, npcsQuery, classesQuery, speciesQuery, backgroundsQuery, equipmentQuery].every((q) => !q.isLoading) &&
    !subclassesQuery.isLoading;

  return {
    ready,
    characters,
    monsters,
    npcs,
    spells: spellsQuery.data ?? [],
    sourceById,
    sourceOf: (c) => (c.entityId ? sourceById(c.type, c.entityId) : null),
  };
}

function tokenFaceOf(frame: DndImageFrame | null | undefined) {
  const face = clampTokenFace(frame ?? undefined);
  return { tokenFaceZoom: face.zoom, tokenFaceOffsetX: face.offsetX, tokenFaceOffsetY: face.offsetY };
}

/**
 * Champs communs d'un combattant tirés de sa fiche D&D : nom, image, cadrage du jeton,
 * CA (`defense`), bonus d'initiative, PV max. Les PV courants d'un PJ sont ceux de sa fiche.
 */
export function dndCombatantFields(source: DndCombatantSource) {
  if (source.kind === "pj") {
    const { character, sheet } = source;
    return {
      name: character.name,
      imageUrl: character.image_url ?? undefined,
      initiative: sheet.initiative.value,
      pvMax: sheet.hpMax,
      pv: sheet.hpCurrent,
      defense: sheet.armorClass.value,
      ...tokenFaceOf(character.token_frame),
    };
  }
  const m = source.kind === "monster" ? source.monster : source.npc;
  return {
    name: m.name,
    imageUrl: m.image_url ?? undefined,
    initiative: m.initiative,
    pvMax: m.hit_points,
    pv: m.hit_points,
    defense: m.armor_class,
    ...tokenFaceOf(m.token_frame),
  };
}

/** Nouveau combattant D&D (PV au maximum, sauf un PJ qui garde ceux de sa fiche). */
export function buildDndCombatant(source: DndCombatantSource, id: string, extra?: Partial<Combatant>): Combatant {
  const type: CombatantType = source.kind;
  const entityId = source.kind === "pj" ? source.character.id : source.kind === "monster" ? source.monster.id : source.npc.id;
  return { id, entityId, type, conditions: [], ...dndCombatantFields(source), ...extra };
}

/**
 * Remet à jour un combattant déjà présent depuis sa fiche (après modification de la fiche) :
 * PV courants, initiative choisie et retouches du combat sont conservés.
 */
export function refreshDndCombatant(combatant: Combatant, source: DndCombatantSource): Combatant {
  const fields = dndCombatantFields(source);
  const instanceSuffix = combatant.name.match(/ #\d+$/)?.[0] ?? "";
  const next: Combatant = {
    ...combatant,
    name: `${fields.name}${instanceSuffix}`,
    imageUrl: fields.imageUrl ?? combatant.imageUrl,
    pvMax: fields.pvMax,
    defense: fields.defense,
    initiative: fields.initiative,
    tokenFaceZoom: fields.tokenFaceZoom,
    tokenFaceOffsetX: fields.tokenFaceOffsetX,
    tokenFaceOffsetY: fields.tokenFaceOffsetY,
  };
  const changed = (Object.keys(next) as (keyof Combatant)[]).some((k) => next[k] !== combatant[k]);
  return changed ? next : combatant;
}
