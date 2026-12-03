import type { DndAbility } from "@/types/dnd/compendium";

export type DndSpellSchool =
  | "abjuration"
  | "divination"
  | "enchantement"
  | "evocation"
  | "illusion"
  | "invocation"
  | "necromancie"
  | "transmutation";

export type DndCastingTime =
  | "action"
  | "bonus_action"
  | "reaction"
  | "minute_1"
  | "minutes_10"
  | "hour_1"
  | "hours_8"
  | "hours_12"
  | "hours_24";

export type DndSpellComponent = "V" | "S" | "M";

export interface DndSpellClassRef {
  id: string;
  name: string;
}

export interface DndSpell {
  id: string;
  name: string;
  /** 0 = sort mineur, 1 à 9 = niveau du sort. */
  level: number;
  school: DndSpellSchool;
  casting_time: DndCastingTime;
  range: string | null;
  components: DndSpellComponent[];
  material: string | null;
  duration: string | null;
  concentration: boolean;
  ritual: boolean;
  saving_throw: DndAbility | null;
  damage: string | null;
  higher_levels: string | null;
  description: string | null;
  source_book: string | null;
  classes: DndSpellClassRef[];
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

/** État du formulaire (wizard) de création / édition d'un sort. */
export interface DndSpellDraft {
  id?: string;
  name: string;
  level: number;
  school: DndSpellSchool;
  casting_time: DndCastingTime;
  range: string;
  components: DndSpellComponent[];
  material: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  saving_throw: DndAbility | null;
  damage: string;
  higher_levels: string;
  description: string;
  source_book: string;
  class_ids: string[];
}

export const DND_SPELL_SCHOOLS: { value: DndSpellSchool; label: string; color: string }[] = [
  { value: "abjuration", label: "Abjuration", color: "text-sky-300 border-sky-300/30" },
  { value: "divination", label: "Divination", color: "text-slate-200 border-slate-200/30" },
  { value: "enchantement", label: "Enchantement", color: "text-pink-300 border-pink-300/30" },
  { value: "evocation", label: "Évocation", color: "text-orange-300 border-orange-300/30" },
  { value: "illusion", label: "Illusion", color: "text-violet-300 border-violet-300/30" },
  { value: "invocation", label: "Invocation", color: "text-amber-300 border-amber-300/30" },
  { value: "necromancie", label: "Nécromancie", color: "text-emerald-300 border-emerald-300/30" },
  { value: "transmutation", label: "Transmutation", color: "text-teal-300 border-teal-300/30" },
];

export const DND_CASTING_TIMES: { value: DndCastingTime; label: string }[] = [
  { value: "action", label: "Action" },
  { value: "bonus_action", label: "Action bonus" },
  { value: "reaction", label: "Réaction" },
  { value: "minute_1", label: "1 minute" },
  { value: "minutes_10", label: "10 minutes" },
  { value: "hour_1", label: "1 heure" },
  { value: "hours_8", label: "8 heures" },
  { value: "hours_12", label: "12 heures" },
  { value: "hours_24", label: "24 heures" },
];

export const DND_SPELL_COMPONENTS: { value: DndSpellComponent; label: string }[] = [
  { value: "V", label: "Verbale" },
  { value: "S", label: "Somatique" },
  { value: "M", label: "Matérielle" },
];

export const DND_SPELL_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const DND_ABILITY_LABELS: Record<DndAbility, string> = {
  FOR: "Force",
  DEX: "Dextérité",
  CON: "Constitution",
  INT: "Intelligence",
  SAG: "Sagesse",
  CHA: "Charisme",
};

export function spellSchoolInfo(school: string) {
  return DND_SPELL_SCHOOLS.find((s) => s.value === school) ?? { value: school, label: school, color: "text-white/60 border-white/20" };
}

export function castingTimeLabel(value: string): string {
  return DND_CASTING_TIMES.find((c) => c.value === value)?.label ?? value;
}

export function spellLevelLabel(level: number): string {
  return level === 0 ? "Sort mineur" : `Niveau ${level}`;
}

/** « V, S, M (une pincée de soufre) » */
export function formatSpellComponents(components: DndSpellComponent[], material?: string | null): string {
  const ordered = DND_SPELL_COMPONENTS.map((c) => c.value).filter((c) => components.includes(c));
  if (ordered.length === 0) return "";
  const base = ordered.join(", ");
  return ordered.includes("M") && material?.trim() ? `${base} (${material.trim()})` : base;
}

export function createEmptySpellDraft(): DndSpellDraft {
  return {
    name: "",
    level: 0,
    school: "evocation",
    casting_time: "action",
    range: "",
    components: [],
    material: "",
    duration: "",
    concentration: false,
    ritual: false,
    saving_throw: null,
    damage: "",
    higher_levels: "",
    description: "",
    source_book: "",
    class_ids: [],
  };
}

export function spellToDraft(spell: DndSpell): DndSpellDraft {
  return {
    id: spell.id,
    name: spell.name,
    level: spell.level,
    school: spell.school,
    casting_time: spell.casting_time,
    range: spell.range ?? "",
    components: spell.components,
    material: spell.material ?? "",
    duration: spell.duration ?? "",
    concentration: spell.concentration,
    ritual: spell.ritual,
    saving_throw: spell.saving_throw,
    damage: spell.damage ?? "",
    higher_levels: spell.higher_levels ?? "",
    description: spell.description ?? "",
    source_book: spell.source_book ?? "",
    class_ids: spell.classes.map((c) => c.id),
  };
}

/** Message d'erreur bloquant pour l'enregistrement, ou null si le brouillon est valide. */
export function validateSpellDraft(draft: DndSpellDraft): string | null {
  if (!draft.name.trim()) return "Le titre du sort est obligatoire.";
  if (!Number.isInteger(draft.level) || draft.level < 0 || draft.level > 9) return "Le niveau doit être compris entre 0 et 9.";
  if (!DND_SPELL_SCHOOLS.some((s) => s.value === draft.school)) return "Choisissez une école de magie.";
  if (!DND_CASTING_TIMES.some((c) => c.value === draft.casting_time)) return "Choisissez un temps d'incantation.";
  return null;
}

// ── Filtres d'affichage ────────────────────────────────────────────────

export interface DndSpellFilters {
  search: string;
  levels: number[];
  schools: DndSpellSchool[];
  classIds: string[];
  castingTimes: DndCastingTime[];
  concentration: "all" | "yes" | "no";
  ritual: "all" | "yes" | "no";
  sources: string[];
}

export function createEmptySpellFilters(): DndSpellFilters {
  return { search: "", levels: [], schools: [], classIds: [], castingTimes: [], concentration: "all", ritual: "all", sources: [] };
}

export function countActiveSpellFilters(filters: DndSpellFilters): number {
  return (
    (filters.search.trim() ? 1 : 0) +
    filters.levels.length +
    filters.schools.length +
    filters.classIds.length +
    filters.castingTimes.length +
    (filters.concentration !== "all" ? 1 : 0) +
    (filters.ritual !== "all" ? 1 : 0) +
    filters.sources.length
  );
}

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/**
 * Filtre les sorts. Dans une même catégorie, les valeurs cochées sont combinées en « OU » ;
 * entre catégories, en « ET ». Résultat trié par niveau puis par titre.
 */
export function filterSpells(spells: DndSpell[], filters: DndSpellFilters): DndSpell[] {
  const search = normalizeText(filters.search);
  return spells
    .filter((spell) => {
      if (search && !normalizeText(spell.name).includes(search)) return false;
      if (filters.levels.length && !filters.levels.includes(spell.level)) return false;
      if (filters.schools.length && !filters.schools.includes(spell.school)) return false;
      if (filters.castingTimes.length && !filters.castingTimes.includes(spell.casting_time)) return false;
      if (filters.classIds.length && !spell.classes.some((c) => filters.classIds.includes(c.id))) return false;
      if (filters.concentration === "yes" && !spell.concentration) return false;
      if (filters.concentration === "no" && spell.concentration) return false;
      if (filters.ritual === "yes" && !spell.ritual) return false;
      if (filters.ritual === "no" && spell.ritual) return false;
      if (filters.sources.length && !filters.sources.includes(spell.source_book?.trim() ?? "")) return false;
      return true;
    })
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, "fr"));
}

/** Sources distinctes présentes dans la liste, triées. */
export function listSpellSources(spells: DndSpell[]): string[] {
  const set = new Set<string>();
  for (const spell of spells) {
    const source = spell.source_book?.trim();
    if (source) set.add(source);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "fr"));
}
