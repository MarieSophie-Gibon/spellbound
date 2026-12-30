import type { DndAbility } from "@/types/dnd/compendium";
import type { DndFeatBenefit } from "@/types/dnd/feats";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

export type DndSkill =
  | "acrobaties"
  | "arcanes"
  | "athletisme"
  | "discretion"
  | "dressage"
  | "escamotage"
  | "histoire"
  | "intimidation"
  | "intuition"
  | "investigation"
  | "medecine"
  | "nature"
  | "perception"
  | "persuasion"
  | "religion"
  | "representation"
  | "survie"
  | "tromperie";

/** Les 18 compétences, triées par libellé, avec leur caractéristique associée. */
export const DND_SKILLS: { value: DndSkill; label: string; ability: DndAbility }[] = [
  { value: "acrobaties", label: "Acrobaties", ability: "DEX" },
  { value: "arcanes", label: "Arcanes", ability: "INT" },
  { value: "athletisme", label: "Athlétisme", ability: "FOR" },
  { value: "discretion", label: "Discrétion", ability: "DEX" },
  { value: "dressage", label: "Dressage", ability: "SAG" },
  { value: "escamotage", label: "Escamotage", ability: "DEX" },
  { value: "histoire", label: "Histoire", ability: "INT" },
  { value: "intimidation", label: "Intimidation", ability: "CHA" },
  { value: "intuition", label: "Intuition", ability: "SAG" },
  { value: "investigation", label: "Investigation", ability: "INT" },
  { value: "medecine", label: "Médecine", ability: "SAG" },
  { value: "nature", label: "Nature", ability: "INT" },
  { value: "perception", label: "Perception", ability: "SAG" },
  { value: "persuasion", label: "Persuasion", ability: "CHA" },
  { value: "religion", label: "Religion", ability: "INT" },
  { value: "representation", label: "Représentation", ability: "CHA" },
  { value: "survie", label: "Survie", ability: "SAG" },
  { value: "tromperie", label: "Tromperie", ability: "CHA" },
];

/** Les caractéristiques dans l'ordre de la feuille de personnage. */
export const DND_ABILITIES = Object.keys(DND_ABILITY_LABELS) as DndAbility[];

export const BACKGROUND_ABILITY_COUNT = 3;
export const BACKGROUND_SKILL_COUNT = 2;
/** Alternative à l'ensemble d'équipement, identique pour tous les historiques. */
export const BACKGROUND_GOLD_ALTERNATIVE = 50;
export const BACKGROUND_ABILITY_RULE = "Augmentez l'une de ces valeurs de 2 et une autre de 1, ou augmentez les trois de 1.";

export interface DndBackgroundFeatRef {
  id: string;
  name: string;
}

/** Don accordé par un historique, avec ses bénéfices pour l'affichage. */
export interface DndBackgroundFeat extends DndBackgroundFeatRef {
  benefits: DndFeatBenefit[];
}

export interface DndBackground {
  id: string;
  name: string;
  description: string | null;
  ability_scores: DndAbility[];
  feat: DndBackgroundFeat | null;
  skill_proficiencies: DndSkill[];
  tool_proficiency: string | null;
  equipment: string | null;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

/** État du formulaire (wizard) de création / édition d'un historique. */
export interface DndBackgroundDraft {
  id?: string;
  name: string;
  description: string;
  ability_scores: DndAbility[];
  feat_id: string | null;
  skill_proficiencies: DndSkill[];
  tool_proficiency: string;
  equipment: string;
  source_book: string;
}

export function skillLabel(skill: string): string {
  return DND_SKILLS.find((s) => s.value === skill)?.label ?? skill;
}

/** Caractéristiques dans l'ordre FOR → CHA, quel que soit l'ordre de sélection. */
export function sortAbilities(abilities: DndAbility[]): DndAbility[] {
  return DND_ABILITIES.filter((a) => abilities.includes(a));
}

/** Compétences dans l'ordre alphabétique des libellés. */
export function sortSkills(skills: DndSkill[]): DndSkill[] {
  return DND_SKILLS.map((s) => s.value).filter((s) => skills.includes(s));
}

/** « Ensemble A ; ou 50 po » — l'alternative en or est toujours proposée. */
export function formatBackgroundEquipment(equipment: string | null | undefined): string {
  const set = equipment?.trim();
  return set ? `${set} ; ou ${BACKGROUND_GOLD_ALTERNATIVE} po` : `${BACKGROUND_GOLD_ALTERNATIVE} po`;
}

export function createEmptyBackgroundDraft(): DndBackgroundDraft {
  return {
    name: "",
    description: "",
    ability_scores: [],
    feat_id: null,
    skill_proficiencies: [],
    tool_proficiency: "",
    equipment: "",
    source_book: "",
  };
}

export function backgroundToDraft(background: DndBackground): DndBackgroundDraft {
  return {
    id: background.id,
    name: background.name,
    description: background.description ?? "",
    ability_scores: sortAbilities(background.ability_scores),
    feat_id: background.feat?.id ?? null,
    skill_proficiencies: sortSkills(background.skill_proficiencies),
    tool_proficiency: background.tool_proficiency ?? "",
    equipment: background.equipment ?? "",
    source_book: background.source_book ?? "",
  };
}

/**
 * Ajoute ou retire une valeur d'une sélection limitée. Quand la limite est atteinte,
 * la plus ancienne sélection est remplacée (pour pouvoir changer d'avis en un clic).
 */
export function toggleLimited<T>(selected: T[], value: T, max: number): T[] {
  if (selected.includes(value)) return selected.filter((v) => v !== value);
  const next = [...selected, value];
  return next.length > max ? next.slice(next.length - max) : next;
}

/** Message d'erreur bloquant pour l'étape « Historique ». */
export function validateBackgroundIdentity(draft: DndBackgroundDraft): string | null {
  if (!draft.name.trim()) return "Le nom de l'historique est obligatoire.";
  return null;
}

/** Message d'erreur bloquant pour l'étape « Caractéristiques et don ». */
export function validateBackgroundAbilities(draft: DndBackgroundDraft): string | null {
  if (new Set(draft.ability_scores).size !== BACKGROUND_ABILITY_COUNT) {
    return `Choisissez exactement ${BACKGROUND_ABILITY_COUNT} caractéristiques.`;
  }
  return null;
}

/** Message d'erreur bloquant pour l'étape « Maîtrises et équipement ». */
export function validateBackgroundProficiencies(draft: DndBackgroundDraft): string | null {
  if (new Set(draft.skill_proficiencies).size !== BACKGROUND_SKILL_COUNT) {
    return `Choisissez exactement ${BACKGROUND_SKILL_COUNT} compétences.`;
  }
  return null;
}

/** Message d'erreur bloquant pour l'enregistrement, ou null si le brouillon est valide. */
export function validateBackgroundDraft(draft: DndBackgroundDraft): string | null {
  return validateBackgroundIdentity(draft) ?? validateBackgroundAbilities(draft) ?? validateBackgroundProficiencies(draft);
}

// ── Filtres d'affichage ────────────────────────────────────────────────

export interface DndBackgroundFilters {
  search: string;
  abilities: DndAbility[];
  skills: DndSkill[];
  sources: string[];
}

export function createEmptyBackgroundFilters(): DndBackgroundFilters {
  return { search: "", abilities: [], skills: [], sources: [] };
}

export function countActiveBackgroundFilters(filters: DndBackgroundFilters): number {
  return (filters.search.trim() ? 1 : 0) + filters.abilities.length + filters.skills.length + filters.sources.length;
}

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/**
 * Filtre les historiques. Dans un même filtre, les valeurs cochées sont combinées en « OU » ;
 * entre filtres, en « ET ». La recherche porte sur le nom de l'historique et celui de son don.
 * Résultat trié par nom.
 */
export function filterBackgrounds(backgrounds: DndBackground[], filters: DndBackgroundFilters): DndBackground[] {
  const search = normalizeText(filters.search);
  return backgrounds
    .filter((bg) => {
      if (search && !normalizeText(bg.name).includes(search) && !normalizeText(bg.feat?.name ?? "").includes(search)) return false;
      if (filters.abilities.length && !bg.ability_scores.some((a) => filters.abilities.includes(a))) return false;
      if (filters.skills.length && !bg.skill_proficiencies.some((s) => filters.skills.includes(s))) return false;
      if (filters.sources.length && !filters.sources.includes(bg.source_book?.trim() ?? "")) return false;
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

/** Sources distinctes présentes dans la liste, triées. */
export function listBackgroundSources(backgrounds: DndBackground[]): string[] {
  const set = new Set<string>();
  for (const bg of backgrounds) {
    const source = bg.source_book?.trim();
    if (source) set.add(source);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "fr"));
}
