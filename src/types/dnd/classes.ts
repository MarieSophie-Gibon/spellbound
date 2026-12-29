import type { DndAbility } from "@/types/dnd/compendium";
import { DND_ABILITIES, DND_SKILLS, skillLabel, sortAbilities, sortSkills, type DndSkill } from "@/types/dnd/backgrounds";
import { formatPrice, parseDecimal } from "@/types/dnd/equipment";
import type { DndFeature, DndFeatureDraft, DndFeatureRecovery, DndUsesColumn } from "@/types/dnd/features";
import { cleanFeatures, createEmptyFeature, featureToDraft, parseFeatures, validateFeatures } from "@/types/dnd/features";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

// ── Listes de valeurs ──────────────────────────────────────────────────

export type DndHitDie = "d6" | "d8" | "d10" | "d12";
export const DND_HIT_DICE: DndHitDie[] = ["d6", "d8", "d10", "d12"];

export type DndWeaponTraining = "courante" | "guerre";
export const DND_WEAPON_TRAININGS: { value: DndWeaponTraining; label: string }[] = [
  { value: "courante", label: "Armes courantes" },
  { value: "guerre", label: "Armes de guerre" },
];

export type DndArmorTraining = "legere" | "intermediaire" | "lourde" | "boucliers";
export const DND_ARMOR_TRAININGS: { value: DndArmorTraining; label: string }[] = [
  { value: "legere", label: "Armures légères" },
  { value: "intermediaire", label: "Armures intermédiaires" },
  { value: "lourde", label: "Armures lourdes" },
  { value: "boucliers", label: "Boucliers" },
];

export const CLASS_SAVING_THROW_COUNT = 2;
export const CLASS_MAX_PRIMARY_ABILITIES = 2;
export const SPELL_SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export type DndSpellSlotsRecovery = "repos_long" | "repos_court";

export const DND_SPELL_SLOTS_RECOVERIES: { value: DndSpellSlotsRecovery; label: string }[] = [
  { value: "repos_long", label: "Au repos long" },
  { value: "repos_court", label: "Au repos court ou long (magie de pacte)" },
];
export const CLASS_LEVELS = Array.from({ length: 20 }, (_, i) => i + 1);

/** Bonus de maîtrise standard : +2 aux niveaux 1-4, +3 aux niveaux 5-8… +6 aux niveaux 17-20. */
export function defaultProficiencyBonus(level: number): number {
  return 2 + Math.floor((level - 1) / 4);
}

// ── Équipement de départ ───────────────────────────────────────────────

/** Un objet du compendium des équipements, en quantité. */
export interface DndStartingItem {
  equipment_id: string;
  quantity: number;
}

/** Un choix d'équipement de départ (A, B, …) : des objets et/ou de l'or. */
export interface DndStartingEquipmentOption {
  items: DndStartingItem[];
  /** Or inclus dans ce choix, en pièces de cuivre ; null si aucun. */
  gold_cp: number | null;
}

export interface DndStartingItemDraft {
  key: string;
  equipment_id: string | null;
  quantity: string;
}

export interface DndStartingEquipmentOptionDraft {
  key: string;
  items: DndStartingItemDraft[];
  /** Saisie libre en pièces d'or, virgule acceptée. */
  gold: string;
}

/** Lettre d'un choix d'équipement : A, B, C… */
export function startingOptionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

// ── Tableau d'évolution ────────────────────────────────────────────────

/** Colonne « autre bonus » du tableau d'évolution (ex. « Dégâts de rage »). */
export interface DndProgressionColumn {
  key: string;
  label: string;
}

export interface DndProgressionRow {
  level: number;
  proficiency_bonus: number;
  /** Points de la ressource de classe à ce niveau ; null si non renseigné. */
  resources: number | null;
  /** Valeur de chaque colonne « autre bonus », par clé de colonne (ex. « +2 », « 1d6 »). */
  extras: Record<string, string>;
  cantrips: number | null;
  prepared: number | null;
  /** Emplacements de sorts des niveaux 1 à 9. */
  slots: number[];
}

export interface DndProgressionRowDraft {
  level: number;
  proficiency_bonus: string;
  resources: string;
  extras: Record<string, string>;
  cantrips: string;
  prepared: string;
  slots: string[];
}

/** Colonnes de magie d'un niveau : communes au tableau de la classe et à celui d'une sous-classe. */
export type DndSpellRow = Pick<DndProgressionRow, "level" | "cantrips" | "prepared" | "slots">;
export type DndSpellRowDraft = Pick<DndProgressionRowDraft, "level" | "cantrips" | "prepared" | "slots">;

// ── Classe ─────────────────────────────────────────────────────────────

export interface DndClass {
  id: string;
  name: string;
  description: string | null;
  /** Illustration facultative (URL publique). */
  image_url: string | null;
  source_book: string | null;
  primary_abilities: DndAbility[];
  hit_die: DndHitDie;
  saving_throws: DndAbility[];
  skill_choice_count: number;
  skill_options: DndSkill[];
  weapon_trainings: DndWeaponTraining[];
  weapon_note: string | null;
  armor_training: DndArmorTraining[];
  starting_equipment: DndStartingEquipmentOption[];
  features: DndFeature[];
  resource_name: string | null;
  /** Récupération de la ressource (null sans ressource) : tout au repos court, ou tout au repos long. */
  resource_recovery: DndFeatureRecovery | null;
  /** Avec « repos long » : points récupérés à chaque repos court (ex. 1 Rage) ; null si aucun. */
  resource_short_rest_regain: number | null;
  is_spellcaster: boolean;
  spellcasting_ability: DndAbility | null;
  /** Récupération des emplacements de sorts : repos long, ou repos court (magie de pacte de l'Occultiste). */
  spell_slots_recovery: DndSpellSlotsRecovery;
  progression_columns: DndProgressionColumn[];
  /** Toujours 20 lignes, niveaux 1 à 20. */
  progression: DndProgressionRow[];
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

export interface DndClassDraft {
  id?: string;
  name: string;
  description: string;
  /** Illustration déjà enregistrée ; une nouvelle image passe par le hook d'enregistrement. */
  image_url: string | null;
  source_book: string;
  primary_abilities: DndAbility[];
  hit_die: DndHitDie;
  saving_throws: DndAbility[];
  skill_choice_count: string;
  skill_options: DndSkill[];
  weapon_trainings: DndWeaponTraining[];
  weapon_note: string;
  armor_training: DndArmorTraining[];
  starting_equipment: DndStartingEquipmentOptionDraft[];
  features: DndFeatureDraft[];
  has_resource: boolean;
  resource_name: string;
  resource_recovery: DndFeatureRecovery;
  /** Saisie libre ; vide = rien n'est récupéré au repos court. */
  resource_short_rest_regain: string;
  is_spellcaster: boolean;
  spellcasting_ability: DndAbility | null;
  spell_slots_recovery: DndSpellSlotsRecovery;
  progression_columns: DndProgressionColumn[];
  progression: DndProgressionRowDraft[];
}

// ── Sous-classe ────────────────────────────────────────────────────────

/** Magie apportée par une sous-classe à une classe qui n'en a pas (ex. Chevalier occulte du Guerrier). */
export interface DndSubclassSpellcasting {
  ability: DndAbility;
  slots_recovery: DndSpellSlotsRecovery;
  /** Classe dont la liste de sorts est utilisée (ex. Magicien). */
  spell_list_class_id: string | null;
  /** Toujours 20 lignes, niveaux 1 à 20 ; vides avant le niveau d'accès. */
  progression: DndSpellRow[];
}

export interface DndSubclass {
  id: string;
  class_id: string;
  name: string;
  description: string | null;
  /** Niveau auquel la sous-classe est choisie. */
  entry_level: number;
  source_book: string | null;
  features: DndFeature[];
  /** null : la sous-classe n'ajoute pas de magie. */
  spellcasting: DndSubclassSpellcasting | null;
  /** Campagne à laquelle la sous-classe est réservée ; null = compendium général. */
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

export interface DndSubclassDraft {
  id?: string;
  class_id: string;
  name: string;
  description: string;
  entry_level: string;
  source_book: string;
  features: DndFeatureDraft[];
  has_spellcasting: boolean;
  spellcasting_ability: DndAbility | null;
  spell_slots_recovery: DndSpellSlotsRecovery;
  spell_list_class_id: string | null;
  /** Plus haut niveau de sort du tableau (1 à 9) : les colonnes au-delà ne sont ni affichées ni enregistrées. */
  max_slot_level: number;
  spell_progression: DndSpellRowDraft[];
}

export const SUBCLASS_DEFAULT_ENTRY_LEVEL = 3;
/** Une sous-classe magique va en général jusqu'aux sorts de niveau 4 (Chevalier occulte, Escroc arcanique). */
export const SUBCLASS_DEFAULT_MAX_SLOT_LEVEL = 4;

// ── Lecture depuis la base ─────────────────────────────────────────────

const isRecord = (item: unknown): item is Record<string, unknown> => !!item && typeof item === "object";
const asText = (value: unknown): string => (typeof value === "string" ? value : "");
const asCount = (value: unknown, max: number): number | null =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max ? value : null;

function filterValues<T extends string>(values: unknown, allowed: readonly T[]): T[] {
  if (!Array.isArray(values)) return [];
  return allowed.filter((v) => values.includes(v));
}

export const sortWeaponTrainings = (values: unknown) => filterValues(values, DND_WEAPON_TRAININGS.map((w) => w.value));
export const sortArmorTrainings = (values: unknown) => filterValues(values, DND_ARMOR_TRAININGS.map((a) => a.value));
export const sortClassAbilities = (values: unknown) => filterValues(values, DND_ABILITIES);
export const sortClassSkills = (values: unknown) => filterValues(values, DND_SKILLS.map((s) => s.value));

/** Choix d'équipement lus depuis le jsonb ; les objets sans équipement sont ignorés. */
export function parseStartingEquipment(value: unknown): DndStartingEquipmentOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((option) => ({
      items: (Array.isArray(option.items) ? option.items : [])
        .filter(isRecord)
        .filter((item) => typeof item.equipment_id === "string" && item.equipment_id)
        .map((item) => ({ equipment_id: item.equipment_id as string, quantity: asCount(item.quantity, 999) || 1 })),
      gold_cp: asCount(option.gold_cp, 10_000_000),
    }))
    .filter((o) => o.items.length > 0 || o.gold_cp !== null);
}

export function parseProgressionColumns(value: unknown): DndProgressionColumn[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((c) => ({ key: asText(c.key), label: asText(c.label) }))
    .filter((c) => c.key && c.label.trim());
}

/** Une ligne vide (bonus de maîtrise standard) pour chaque niveau. */
export function createDefaultProgression(): DndProgressionRow[] {
  return CLASS_LEVELS.map((level) => ({
    level,
    proficiency_bonus: defaultProficiencyBonus(level),
    resources: null,
    extras: {},
    cantrips: null,
    prepared: null,
    slots: Array(9).fill(0),
  }));
}

/** Toujours 20 lignes : les niveaux absents ou invalides prennent les valeurs par défaut. */
export function parseProgression(value: unknown): DndProgressionRow[] {
  const rows = Array.isArray(value) ? value.filter(isRecord) : [];
  return createDefaultProgression().map((fallback) => {
    const row = rows.find((r) => r.level === fallback.level);
    if (!row) return fallback;
    const extras: Record<string, string> = {};
    if (isRecord(row.extras)) for (const [k, v] of Object.entries(row.extras)) if (typeof v === "string" && v.trim()) extras[k] = v;
    const slots = Array.isArray(row.slots) ? row.slots : [];
    return {
      level: fallback.level,
      proficiency_bonus: asCount(row.proficiency_bonus, 20) ?? fallback.proficiency_bonus,
      resources: asCount(row.resources, 999),
      extras,
      cantrips: asCount(row.cantrips, 99),
      prepared: asCount(row.prepared, 99),
      slots: SPELL_SLOT_LEVELS.map((_, i) => asCount(slots[i], 9) ?? 0),
    };
  });
}

/** Ligne de la table dnd_classes (colonnes utilisées par le compendium). */
export interface DbClassRow {
  id: string;
  name: string | null;
  description: string | null;
  image_url: string | null;
  source_book: string | null;
  primary_abilities: string[] | null;
  primary_ability: string | null;
  hit_die: string | null;
  saving_throw_proficiencies: string[] | null;
  skill_choices_count: number | null;
  skill_options: string[] | null;
  weapon_proficiencies: string[] | null;
  weapon_proficiency_note: string | null;
  armor_training: string[] | null;
  starting_equipment_options: unknown;
  features: unknown;
  resource_name: string | null;
  resource_recovery: string | null;
  resource_short_rest_regain: number | null;
  is_spellcaster: boolean | null;
  spellcasting_ability: string | null;
  spell_slots_recovery?: string | null;
  progression_columns: unknown;
  progression: unknown;
  campaign_id: string | null;
  is_custom: boolean | null;
  updated_at: string;
}

export function rowToClass(row: DbClassRow): DndClass {
  const primary = row.primary_abilities?.length ? row.primary_abilities : row.primary_ability ? [row.primary_ability] : [];
  const spellAbility = sortClassAbilities([row.spellcasting_ability])[0] ?? null;
  const resourceName = row.resource_name?.trim() || null;
  return {
    id: row.id,
    name: row.name ?? "",
    description: row.description,
    image_url: row.image_url ?? null,
    source_book: row.source_book,
    primary_abilities: sortClassAbilities(primary),
    hit_die: DND_HIT_DICE.includes(row.hit_die as DndHitDie) ? (row.hit_die as DndHitDie) : "d8",
    saving_throws: sortClassAbilities(row.saving_throw_proficiencies),
    skill_choice_count: Math.max(0, Number(row.skill_choices_count ?? 0)),
    skill_options: sortClassSkills(row.skill_options),
    weapon_trainings: sortWeaponTrainings(row.weapon_proficiencies),
    weapon_note: row.weapon_proficiency_note,
    armor_training: sortArmorTrainings(row.armor_training),
    starting_equipment: parseStartingEquipment(row.starting_equipment_options),
    features: parseFeatures(row.features),
    resource_name: resourceName,
    resource_recovery: resourceName ? (row.resource_recovery === "repos_court" ? "repos_court" : "repos_long") : null,
    resource_short_rest_regain: resourceName && row.resource_recovery !== "repos_court" ? asCount(row.resource_short_rest_regain, 999) || null : null,
    is_spellcaster: !!row.is_spellcaster,
    spellcasting_ability: spellAbility,
    spell_slots_recovery: row.spell_slots_recovery === "repos_court" ? "repos_court" : "repos_long",
    progression_columns: parseProgressionColumns(row.progression_columns),
    progression: parseProgression(row.progression),
    campaign_id: row.campaign_id,
    is_custom: !!row.is_custom,
    updated_at: row.updated_at,
  };
}

export interface DbSubclassRow {
  id: string;
  class_id: string;
  name: string | null;
  description: string | null;
  entry_level: number | null;
  source_book: string | null;
  features: unknown;
  spellcasting?: unknown;
  campaign_id: string | null;
  is_custom: boolean | null;
  updated_at: string;
}

const toSpellRow = ({ level, cantrips, prepared, slots }: DndProgressionRow): DndSpellRow => ({ level, cantrips, prepared, slots });

/** Magie d'une sous-classe lue depuis le jsonb ; null sans caractéristique d'incantation valide. */
export function parseSubclassSpellcasting(value: unknown): DndSubclassSpellcasting | null {
  if (!isRecord(value)) return null;
  const ability = sortClassAbilities([value.ability])[0];
  if (!ability) return null;
  return {
    ability,
    slots_recovery: value.slots_recovery === "repos_court" ? "repos_court" : "repos_long",
    spell_list_class_id: asText(value.spell_list_class_id) || null,
    progression: parseProgression(value.progression).map(toSpellRow),
  };
}

export function rowToSubclass(row: DbSubclassRow): DndSubclass {
  return {
    id: row.id,
    class_id: row.class_id,
    name: row.name ?? "",
    description: row.description,
    entry_level: asCount(row.entry_level, 20) || SUBCLASS_DEFAULT_ENTRY_LEVEL,
    source_book: row.source_book,
    features: parseFeatures(row.features),
    spellcasting: parseSubclassSpellcasting(row.spellcasting),
    campaign_id: row.campaign_id ?? null,
    is_custom: !!row.is_custom,
    updated_at: row.updated_at,
  };
}

// ── Brouillons ─────────────────────────────────────────────────────────

let draftKeySeq = 0;
const nextKey = (prefix: string) => `${prefix}-${++draftKeySeq}`;

export function createEmptyStartingItem(): DndStartingItemDraft {
  return { key: nextKey("item"), equipment_id: null, quantity: "1" };
}

export function createEmptyStartingOption(): DndStartingEquipmentOptionDraft {
  return { key: nextKey("start"), items: [createEmptyStartingItem()], gold: "" };
}

/** Clé de colonne « autre bonus » : stable, indépendante du libellé. */
export function createProgressionColumn(label = ""): DndProgressionColumn {
  return { key: nextKey("col"), label };
}

const countToInput = (value: number | null) => (value === null ? "" : String(value));

const spellRowToDraft = (row: DndSpellRow): DndSpellRowDraft => ({
  level: row.level,
  cantrips: countToInput(row.cantrips),
  prepared: countToInput(row.prepared),
  slots: row.slots.map((s) => (s ? String(s) : "")),
});

function progressionToDraft(rows: DndProgressionRow[]): DndProgressionRowDraft[] {
  return rows.map((row) => ({
    ...spellRowToDraft(row),
    proficiency_bonus: String(row.proficiency_bonus),
    resources: countToInput(row.resources),
    extras: { ...row.extras },
  }));
}

const goldToInput = (cp: number | null) =>
  cp === null ? "" : (cp / 100).toLocaleString("fr-FR", { maximumFractionDigits: 2, useGrouping: false });

export function createEmptyClassDraft(): DndClassDraft {
  return {
    name: "",
    description: "",
    image_url: null,
    source_book: "",
    primary_abilities: [],
    hit_die: "d8",
    saving_throws: [],
    skill_choice_count: "2",
    skill_options: [],
    weapon_trainings: ["courante"],
    weapon_note: "",
    armor_training: [],
    starting_equipment: [createEmptyStartingOption(), { ...createEmptyStartingOption(), items: [], gold: "" }],
    features: [createEmptyFeature()],
    has_resource: false,
    resource_name: "",
    resource_recovery: "repos_long",
    resource_short_rest_regain: "",
    is_spellcaster: false,
    spellcasting_ability: null,
    spell_slots_recovery: "repos_long",
    progression_columns: [],
    progression: progressionToDraft(createDefaultProgression()),
  };
}

export function classToDraft(cls: DndClass): DndClassDraft {
  return {
    id: cls.id,
    name: cls.name,
    description: cls.description ?? "",
    image_url: cls.image_url,
    source_book: cls.source_book ?? "",
    primary_abilities: cls.primary_abilities,
    hit_die: cls.hit_die,
    saving_throws: cls.saving_throws,
    skill_choice_count: String(cls.skill_choice_count),
    skill_options: cls.skill_options,
    weapon_trainings: cls.weapon_trainings,
    weapon_note: cls.weapon_note ?? "",
    armor_training: cls.armor_training,
    starting_equipment: cls.starting_equipment.map((option) => ({
      key: nextKey("start"),
      items: option.items.map((item) => ({ key: nextKey("item"), equipment_id: item.equipment_id, quantity: String(item.quantity) })),
      gold: goldToInput(option.gold_cp),
    })),
    features: cls.features.length ? cls.features.map(featureToDraft) : [createEmptyFeature()],
    has_resource: !!cls.resource_name,
    resource_name: cls.resource_name ?? "",
    resource_recovery: cls.resource_recovery ?? "repos_long",
    resource_short_rest_regain: cls.resource_short_rest_regain ? String(cls.resource_short_rest_regain) : "",
    is_spellcaster: cls.is_spellcaster,
    spellcasting_ability: cls.spellcasting_ability,
    spell_slots_recovery: cls.spell_slots_recovery,
    progression_columns: cls.progression_columns.map((c) => ({ ...c })),
    progression: progressionToDraft(cls.progression),
  };
}

export function createEmptySubclassDraft(classId: string): DndSubclassDraft {
  return {
    class_id: classId,
    name: "",
    description: "",
    entry_level: String(SUBCLASS_DEFAULT_ENTRY_LEVEL),
    source_book: "",
    features: [createEmptyFeature()],
    has_spellcasting: false,
    spellcasting_ability: null,
    spell_slots_recovery: "repos_long",
    spell_list_class_id: null,
    max_slot_level: SUBCLASS_DEFAULT_MAX_SLOT_LEVEL,
    spell_progression: createDefaultProgression().map(spellRowToDraft),
  };
}

export function subclassToDraft(subclass: DndSubclass): DndSubclassDraft {
  const magic = subclass.spellcasting;
  return {
    ...createEmptySubclassDraft(subclass.class_id),
    id: subclass.id,
    class_id: subclass.class_id,
    name: subclass.name,
    description: subclass.description ?? "",
    entry_level: String(subclass.entry_level),
    source_book: subclass.source_book ?? "",
    features: subclass.features.length ? subclass.features.map(featureToDraft) : [createEmptyFeature()],
    ...(magic && {
      has_spellcasting: true,
      spellcasting_ability: magic.ability,
      spell_slots_recovery: magic.slots_recovery,
      spell_list_class_id: magic.spell_list_class_id,
      max_slot_level: highestSlotLevel(magic.progression) || SUBCLASS_DEFAULT_MAX_SLOT_LEVEL,
      spell_progression: magic.progression.map(spellRowToDraft),
    }),
  };
}

// ── Brouillon → valeurs enregistrées ───────────────────────────────────

/** Entier entre `min` et `max`, null si vide, NaN si invalide. */
function parseInteger(raw: string, min: number, max: number): number | null {
  const value = raw.trim();
  if (!value) return null;
  return /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max ? Number(value) : NaN;
}

/** Or saisi en po → pièces de cuivre ; null si vide, NaN si invalide. */
function goldToCopper(raw: string): number | null {
  const po = parseDecimal(raw);
  if (po === null || Number.isNaN(po)) return po;
  return Math.round(po * 100);
}

/** Choix d'équipement à enregistrer : lignes sans équipement et choix vides retirés. */
export function cleanStartingEquipment(options: DndStartingEquipmentOptionDraft[]): DndStartingEquipmentOption[] {
  return options
    .map((option) => ({
      items: option.items
        .filter((item) => item.equipment_id)
        .map((item) => ({ equipment_id: item.equipment_id as string, quantity: parseInteger(item.quantity, 1, 999) ?? 1 })),
      gold_cp: goldToCopper(option.gold),
    }))
    .filter((o) => o.items.length > 0 || o.gold_cp !== null);
}

/** Colonnes « autres bonus » à enregistrer : sans libellé, elles sont retirées. */
export function cleanProgressionColumns(columns: DndProgressionColumn[]): DndProgressionColumn[] {
  return columns.map((c) => ({ key: c.key, label: c.label.trim() })).filter((c) => c.label);
}

/** Colonnes de magie à enregistrer ; les emplacements au-delà de `maxSlotLevel` sont retirés. */
function cleanSpellRow(row: DndSpellRowDraft, maxSlotLevel = 9): DndSpellRow {
  return {
    level: row.level,
    cantrips: parseInteger(row.cantrips, 0, 99),
    prepared: parseInteger(row.prepared, 0, 99),
    slots: SPELL_SLOT_LEVELS.map((l, i) => (l <= maxSlotLevel ? (parseInteger(row.slots[i] ?? "", 0, 9) ?? 0) : 0)),
  };
}

const emptySpellRow = (level: number): DndSpellRow => ({ level, cantrips: null, prepared: null, slots: Array(9).fill(0) });

export function cleanProgression(draft: DndClassDraft): DndProgressionRow[] {
  const columnKeys = cleanProgressionColumns(draft.progression_columns).map((c) => c.key);
  return draft.progression.map((row) => {
    const extras: Record<string, string> = {};
    for (const key of columnKeys) if (row.extras[key]?.trim()) extras[key] = row.extras[key].trim();
    return {
      ...(draft.is_spellcaster ? cleanSpellRow(row) : emptySpellRow(row.level)),
      proficiency_bonus: parseInteger(row.proficiency_bonus, 1, 20) ?? defaultProficiencyBonus(row.level),
      resources: draft.has_resource ? parseInteger(row.resources, 0, 999) : null,
      extras,
    };
  });
}

/** Clé de la colonne de ressource quand une aptitude y lit ses utilisations (ex. colonne Rages). */
export const RESOURCE_COLUMN_KEY = "ressource";

/** Colonnes du tableau d'évolution qui peuvent donner les utilisations d'une aptitude : ressource, puis autres bonus. */
export function classUsesColumns(cls: Pick<DndClass, "resource_name" | "progression_columns">): DndUsesColumn[] {
  return [...(cls.resource_name ? [{ key: RESOURCE_COLUMN_KEY, label: cls.resource_name }] : []), ...cls.progression_columns];
}

/** Mêmes colonnes, depuis le brouillon du wizard. */
export function draftUsesColumns(draft: DndClassDraft): DndUsesColumn[] {
  const resourceName = draft.has_resource ? draft.resource_name.trim() : "";
  return classUsesColumns({ resource_name: resourceName || null, progression_columns: cleanProgressionColumns(draft.progression_columns) });
}

/** Sans ressource de classe, une aptitude saisie en coût de points compte en utilisations. */
export function classFeatureDrafts(draft: DndClassDraft): DndFeatureDraft[] {
  if (draft.has_resource) return draft.features;
  return draft.features.map((f) => (f.usesMode === "ressource" ? { ...f, usesMode: "nombre" as const } : f));
}

/** Colonnes de dnd_classes à enregistrer (sans campagne ni horodatage). Le brouillon doit être valide. */
export function classDraftToPayload(draft: DndClassDraft) {
  const trimOrNull = (value: string) => value.trim() || null;
  const primary = sortAbilities(draft.primary_abilities);
  return {
    name: draft.name.trim(),
    description: trimOrNull(draft.description),
    image_url: draft.image_url,
    source_book: trimOrNull(draft.source_book),
    primary_abilities: primary,
    // Ancienne colonne à valeur unique, gardée en phase.
    primary_ability: primary[0] ?? null,
    hit_die: draft.hit_die,
    saving_throw_proficiencies: sortAbilities(draft.saving_throws),
    skill_choices_count: parseInteger(draft.skill_choice_count, 0, DND_SKILLS.length) ?? 0,
    skill_options: sortSkills(draft.skill_options),
    weapon_proficiencies: sortWeaponTrainings(draft.weapon_trainings),
    weapon_proficiency_note: trimOrNull(draft.weapon_note),
    armor_training: sortArmorTrainings(draft.armor_training),
    starting_equipment_options: cleanStartingEquipment(draft.starting_equipment),
    features: cleanFeatures(classFeatureDrafts(draft)),
    resource_name: draft.has_resource ? trimOrNull(draft.resource_name) : null,
    resource_recovery: draft.has_resource ? draft.resource_recovery : null,
    resource_short_rest_regain:
      draft.has_resource && draft.resource_recovery === "repos_long" ? parseInteger(draft.resource_short_rest_regain, 1, 999) : null,
    is_spellcaster: draft.is_spellcaster,
    spellcasting_ability: draft.is_spellcaster ? draft.spellcasting_ability : null,
    spell_slots_recovery: draft.is_spellcaster ? draft.spell_slots_recovery : "repos_long",
    progression_columns: cleanProgressionColumns(draft.progression_columns),
    progression: cleanProgression(draft),
  };
}

export function subclassDraftToPayload(draft: DndSubclassDraft) {
  const trimOrNull = (value: string) => value.trim() || null;
  const entryLevel = parseInteger(draft.entry_level, 1, 20) ?? SUBCLASS_DEFAULT_ENTRY_LEVEL;
  const spellcasting: DndSubclassSpellcasting | null =
    draft.has_spellcasting && draft.spellcasting_ability
      ? {
          ability: draft.spellcasting_ability,
          slots_recovery: draft.spell_slots_recovery,
          spell_list_class_id: draft.spell_list_class_id,
          progression: draft.spell_progression.map((row) => (row.level >= entryLevel ? cleanSpellRow(row, draft.max_slot_level) : emptySpellRow(row.level))),
        }
      : null;
  return {
    class_id: draft.class_id,
    name: draft.name.trim(),
    description: trimOrNull(draft.description),
    entry_level: entryLevel,
    source_book: trimOrNull(draft.source_book),
    features: cleanFeatures(draft.features),
    spellcasting,
  };
}

// ── Validation ─────────────────────────────────────────────────────────

/** Étape « Classe ». */
export function validateClassIdentity(draft: DndClassDraft): string | null {
  if (!draft.name.trim()) return "Le nom de la classe est obligatoire.";
  return null;
}

/** Étape « Traits de base ». */
export function validateClassBasics(draft: DndClassDraft): string | null {
  const primary = sortAbilities(draft.primary_abilities);
  if (primary.length === 0) return "Choisissez la caractéristique principale.";
  if (primary.length > CLASS_MAX_PRIMARY_ABILITIES) return `Choisissez au plus ${CLASS_MAX_PRIMARY_ABILITIES} caractéristiques principales.`;
  if (!DND_HIT_DICE.includes(draft.hit_die)) return "Choisissez le dé de vie.";
  if (sortAbilities(draft.saving_throws).length !== CLASS_SAVING_THROW_COUNT) {
    return `Choisissez exactement ${CLASS_SAVING_THROW_COUNT} maîtrises de jets de sauvegarde.`;
  }
  const skillCount = parseInteger(draft.skill_choice_count, 0, DND_SKILLS.length);
  if (skillCount === null || Number.isNaN(skillCount)) return `Le nombre de compétences au choix doit être un entier entre 0 et ${DND_SKILLS.length}.`;
  if (skillCount > 0 && sortSkills(draft.skill_options).length < skillCount) {
    return `Proposez au moins ${skillCount} compétence${skillCount > 1 ? "s" : ""} parmi lesquelles choisir.`;
  }
  for (const [i, option] of draft.starting_equipment.entries()) {
    const letter = startingOptionLetter(i);
    if (option.items.some((item) => item.equipment_id && Number.isNaN(parseInteger(item.quantity, 1, 999)))) {
      return `Équipement de départ (${letter}) : chaque quantité doit être un entier entre 1 et 999.`;
    }
    if (Number.isNaN(goldToCopper(option.gold))) return `Équipement de départ (${letter}) : l'or doit être un nombre positif (ex : 15 ou 0,5).`;
  }
  if (draft.is_spellcaster && !draft.spellcasting_ability) return "Choisissez la caractéristique d'incantation.";
  return null;
}

/** Étape « Aptitudes ». */
export function validateClassFeatures(draft: DndClassDraft): string | null {
  const error = validateFeatures(classFeatureDrafts(draft), "aptitude");
  if (error) return error;
  const columnKeys = draftUsesColumns(draft).map((c) => c.key);
  const lostColumn = draft.features.find(
    (f) => f.activation === "actif" && f.usesMode === "tableau" && f.usesColumn && !columnKeys.includes(f.usesColumn) && f.title.trim(),
  );
  if (lostColumn) return `« ${lostColumn.title.trim()} » : la colonne du tableau choisie pour les utilisations n'existe plus ; choisissez-en une autre.`;
  return null;
}

function validateSpellRow(row: DndSpellRowDraft, maxSlotLevel = 9): string | null {
  const at = `Niveau ${row.level}`;
  if (Number.isNaN(parseInteger(row.cantrips, 0, 99))) return `${at} : le nombre de sorts mineurs doit être un entier.`;
  if (Number.isNaN(parseInteger(row.prepared, 0, 99))) return `${at} : le nombre de sorts préparés doit être un entier.`;
  if (row.slots.slice(0, maxSlotLevel).some((s) => Number.isNaN(parseInteger(s, 0, 9)))) return `${at} : les emplacements de sorts doivent être des entiers entre 0 et 9.`;
  return null;
}

/** Étape « Évolution ». */
export function validateClassProgression(draft: DndClassDraft): string | null {
  if (draft.has_resource && !draft.resource_name.trim()) return "Donnez un nom à la ressource de classe (ex : Points de sorcellerie).";
  if (draft.has_resource && draft.resource_recovery === "repos_long" && Number.isNaN(parseInteger(draft.resource_short_rest_regain, 1, 999))) {
    return "Les points récupérés au repos court doivent être un entier entre 1 et 999 (ou vide).";
  }
  for (const row of draft.progression) {
    const at = `Niveau ${row.level}`;
    if (Number.isNaN(parseInteger(row.proficiency_bonus, 1, 20)) || !row.proficiency_bonus.trim()) {
      return `${at} : le bonus de maîtrise doit être un entier entre 1 et 20.`;
    }
    if (draft.has_resource && Number.isNaN(parseInteger(row.resources, 0, 999))) return `${at} : la ressource doit être un entier entre 0 et 999.`;
    const spellError = draft.is_spellcaster ? validateSpellRow(row) : null;
    if (spellError) return spellError;
  }
  return null;
}

export function validateClassDraft(draft: DndClassDraft): string | null {
  return validateClassIdentity(draft) ?? validateClassBasics(draft) ?? validateClassProgression(draft) ?? validateClassFeatures(draft);
}

export function validateSubclassIdentity(draft: DndSubclassDraft): string | null {
  if (!draft.name.trim()) return "Le nom de la sous-classe est obligatoire.";
  const level = parseInteger(draft.entry_level, 1, 20);
  if (level === null || Number.isNaN(level)) return "Le niveau d'accès doit être un entier entre 1 et 20.";
  return null;
}

export function validateSubclassFeatures(draft: DndSubclassDraft): string | null {
  return validateFeatures(draft.features, "aptitude");
}

/** Étape « Magie » d'une sous-classe (classe sans magie uniquement). */
export function validateSubclassSpellcasting(draft: DndSubclassDraft): string | null {
  if (!draft.has_spellcasting) return null;
  if (!draft.spellcasting_ability) return "Choisissez la caractéristique d'incantation.";
  if (!draft.spell_list_class_id) return "Choisissez la classe dont la sous-classe utilise la liste de sorts.";
  const entryLevel = parseInteger(draft.entry_level, 1, 20) ?? SUBCLASS_DEFAULT_ENTRY_LEVEL;
  for (const row of draft.spell_progression) {
    const error = row.level >= entryLevel ? validateSpellRow(row, draft.max_slot_level) : null;
    if (error) return error;
  }
  return null;
}

export function validateSubclassDraft(draft: DndSubclassDraft): string | null {
  return validateSubclassIdentity(draft) ?? validateSubclassSpellcasting(draft) ?? validateSubclassFeatures(draft);
}

// ── Magie apportée par la sous-classe ──────────────────────────────────

/**
 * Classe telle que le personnage la pratique : si elle est sans magie et que la sous-classe en apporte,
 * la caractéristique, la récupération et les colonnes de magie du tableau viennent de la sous-classe.
 */
export function withSubclassMagic(cls: DndClass | null, subclass: Pick<DndSubclass, "spellcasting"> | null): DndClass | null {
  const magic = subclass?.spellcasting;
  if (!cls || cls.is_spellcaster || !magic) return cls;
  const rows = new Map(magic.progression.map((r) => [r.level, r]));
  return {
    ...cls,
    is_spellcaster: true,
    spellcasting_ability: magic.ability,
    spell_slots_recovery: magic.slots_recovery,
    progression: cls.progression.map((row) => ({ ...row, ...rows.get(row.level) })),
  };
}

/** Classe dont le personnage utilise la liste de sorts : la sienne, ou celle désignée par sa sous-classe. */
export function spellListClassId(cls: DndClass | null, subclass: Pick<DndSubclass, "spellcasting"> | null): string | null {
  if (!cls || cls.is_spellcaster) return cls?.id ?? null;
  return subclass?.spellcasting?.spell_list_class_id ?? cls.id;
}

// ── Affichage ──────────────────────────────────────────────────────────

const joinOr = (labels: string[]) => (labels.length <= 1 ? (labels[0] ?? "") : `${labels.slice(0, -1).join(", ")} ou ${labels[labels.length - 1]}`);
const joinAnd = (labels: string[]) => (labels.length <= 1 ? (labels[0] ?? "") : `${labels.slice(0, -1).join(", ")} et ${labels[labels.length - 1]}`);

/** « Force ou Dextérité ». */
export function formatPrimaryAbilities(abilities: DndAbility[]): string {
  return joinOr(abilities.map((a) => DND_ABILITY_LABELS[a]));
}

/** « Force et Constitution ». */
export function formatSavingThrows(abilities: DndAbility[]): string {
  return joinAnd(abilities.map((a) => DND_ABILITY_LABELS[a]));
}

/** « x2 : Athlétisme, Intimidation ou Survie » (nombre de compétences à choisir parmi la liste). */
export function formatSkillChoices(count: number, skills: DndSkill[]): string {
  if (count === 0) return "";
  const choose = `x${count}`;
  return skills.length ? `${choose} : ${joinOr(skills.map(skillLabel))}` : `${choose} au choix`;
}

/** « Armes courantes et armes de guerre (précision) ». */
export function formatWeaponTrainings(trainings: DndWeaponTraining[], note?: string | null): string {
  const labels = trainings.map((t) => DND_WEAPON_TRAININGS.find((w) => w.value === t)?.label ?? t);
  const text = joinAnd(labels.map((l, i) => (i === 0 ? l : l.toLowerCase())));
  const extra = note?.trim();
  if (!text) return extra ?? "";
  return extra ? `${text} (${extra})` : text;
}

/** « Armures légères, armures intermédiaires et boucliers ». */
export function formatArmorTrainings(trainings: DndArmorTraining[]): string {
  const labels = trainings.map((t) => DND_ARMOR_TRAININGS.find((a) => a.value === t)?.label ?? t);
  return joinAnd(labels.map((l, i) => (i === 0 ? l : l.toLowerCase())));
}

/** « (A) 4 × Hachette, Paquetage d'explorateur et 15 po ; ou (B) 75 po ». */
export function formatStartingEquipment(options: DndStartingEquipmentOption[], equipmentNames: Map<string, string>): string {
  const describe = (option: DndStartingEquipmentOption) => {
    const parts = option.items.map((item) => {
      const name = equipmentNames.get(item.equipment_id) ?? "Équipement introuvable";
      return item.quantity > 1 ? `${item.quantity} × ${name}` : name;
    });
    if (option.gold_cp !== null) parts.push(formatPrice(option.gold_cp));
    return joinAnd(parts);
  };
  if (options.length === 1) return describe(options[0]);
  return options.map((option, i) => `(${startingOptionLetter(i)}) ${describe(option)}`).join(" ; ou ");
}

/** Titres des aptitudes obtenues à chaque niveau, puis de celles qui y évoluent, elles, un de leurs effets ou une de leurs options (« Rage (amélioration) »), pour la colonne « Aptitudes » du tableau. */
export function featuresByLevel(features: DndFeature[]): Map<number, string[]> {
  const map = new Map<number, string[]>();
  const add = (level: number, title: string) => map.set(level, [...(map.get(level) ?? []), title]);
  for (const feature of features) add(feature.level, feature.title);
  for (const feature of features) {
    const upgrades = [...feature.upgrades, ...[...feature.effects, ...feature.options].flatMap((b) => b.upgrades)];
    for (const level of new Set(upgrades.map((u) => u.level))) add(level, `${feature.title} (amélioration)`);
  }
  return map;
}

/** Plus haut niveau de sort ayant au moins un emplacement (0 si aucun) : nombre de colonnes à afficher. */
export function highestSlotLevel(rows: Pick<DndProgressionRow, "slots">[]): number {
  let max = 0;
  for (const row of rows) row.slots.forEach((count, i) => count > 0 && (max = Math.max(max, i + 1)));
  return max;
}

/**
 * Récupération de la ressource : « Toutes au repos court ou long », « Toutes au repos long »,
 * « 1 au repos court, toutes au repos long ». Chaîne vide sans ressource.
 */
export function formatResourceRecovery(cls: Pick<DndClass, "resource_name" | "resource_recovery" | "resource_short_rest_regain">): string {
  if (!cls.resource_name || !cls.resource_recovery) return "";
  if (cls.resource_recovery === "repos_court") return "Toutes au repos court ou long";
  if (cls.resource_short_rest_regain) return `${cls.resource_short_rest_regain} au repos court, toutes au repos long`;
  return "Toutes au repos long";
}

/** « +2 ». */
export function formatBonus(value: number): string {
  return `+${value}`;
}
