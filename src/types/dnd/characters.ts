/**
 * Personnages joueurs D&D 5e (2024), sans multiclasse.
 *
 * La fiche enregistre les CHOIX du joueur ; tout le reste est calculé à partir du compendium
 * (semi-automatisation) : valeurs et modificateurs de caractéristique, bonus de maîtrise,
 * jets de sauvegarde, compétences, PV max, CA, incantation, ressource de classe, et les
 * aptitudes de classe, de sous-classe et d'espèce acquises au niveau du personnage.
 */
import type { DndAbility } from "@/types/dnd/compendium";
import type { DndBackground, DndSkill } from "@/types/dnd/backgrounds";
import { DND_ABILITIES, DND_SKILLS, sortSkills } from "@/types/dnd/backgrounds";
import type { DndClass, DndHitDie, DndProgressionRow, DndSubclass } from "@/types/dnd/classes";
import { DND_ARMOR_TRAININGS, DND_WEAPON_TRAININGS, defaultProficiencyBonus } from "@/types/dnd/classes";
import type { DndEquipment } from "@/types/dnd/equipment";
import type { DndFeature } from "@/types/dnd/features";
import { DND_MAX_CHARACTER_LEVEL } from "@/types/dnd/features";
import type { DndImageFrame } from "@/types/dnd/imageFrame";
import { DEFAULT_FRAMES, parseFrame } from "@/types/dnd/imageFrame";
import { abilityModifier } from "@/types/dnd/monsters";
import type { DndSize, DndSpecies } from "@/types/dnd/species";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";
import { DND_SIZES } from "@/types/dnd/species";

// ── Référentiels ───────────────────────────────────────────────────────

export type DndPcAlignment =
  | "loyal_bon"
  | "neutre_bon"
  | "chaotique_bon"
  | "loyal_neutre"
  | "neutre"
  | "chaotique_neutre"
  | "loyal_mauvais"
  | "neutre_mauvais"
  | "chaotique_mauvais";

/** Les neuf alignements, dans l'ordre de la grille (loi → chaos, bien → mal). */
export const DND_PC_ALIGNMENTS: { value: DndPcAlignment; label: string; short: string; description: string; evil?: boolean }[] = [
  { value: "loyal_bon", label: "Loyal Bon", short: "LB", description: "Fait le bien selon les attentes de la société." },
  { value: "neutre_bon", label: "Neutre Bon", short: "NB", description: "Fait de son mieux en s'adaptant aux règles, sans s'y contraindre." },
  { value: "chaotique_bon", label: "Chaotique Bon", short: "CB", description: "Agit selon sa conscience, sans se soucier des attentes de la société." },
  { value: "loyal_neutre", label: "Loyal Neutre", short: "LN", description: "Se conduit selon la loi, la tradition ou un code personnel." },
  { value: "neutre", label: "Neutre", short: "N", description: "Évite les questions morales et agit au cas par cas." },
  { value: "chaotique_neutre", label: "Chaotique Neutre", short: "CN", description: "Agit comme bon lui semble, sa liberté avant tout." },
  { value: "loyal_mauvais", label: "Loyal Mauvais", short: "LM", description: "S'approprie méthodiquement ce qu'il désire, dans le cadre de l'ordre.", evil: true },
  { value: "neutre_mauvais", label: "Neutre Mauvais", short: "NM", description: "N'a cure du mal causé pour assouvir ses désirs.", evil: true },
  { value: "chaotique_mauvais", label: "Chaotique Mauvais", short: "CM", description: "Violence gratuite, motivée par la haine ou la soif de sang.", evil: true },
];

export function pcAlignmentLabel(value: string | null | undefined): string {
  if (!value) return "";
  return DND_PC_ALIGNMENTS.find((a) => a.value === value)?.label ?? value;
}

export type DndAbilityMethod = "standard" | "aleatoire" | "achat" | "libre";

export const DND_ABILITY_METHODS: { value: DndAbilityMethod; label: string; hint: string }[] = [
  { value: "standard", label: "Valeurs standard", hint: "Répartissez 15, 14, 13, 12, 10 et 8." },
  { value: "aleatoire", label: "Génération aléatoire", hint: "4d6 en gardant les trois meilleurs, six fois." },
  { value: "achat", label: "Acquisition par points", hint: "27 points à dépenser, valeurs de 8 à 15." },
  { value: "libre", label: "Saisie libre", hint: "Valeurs fixées par le MD (ex. personnage importé)." },
];

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_MIN = 8;
export const POINT_BUY_MAX = 15;
const POINT_BUY_COSTS: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const ABILITY_SCORE_MAX = 20;
/** Bornes d'une valeur saisie librement. */
export const FREE_ABILITY_MIN = 1;
export const FREE_ABILITY_MAX = 30;

export const COMMON_LANGUAGE = "Commun";
export const CHARACTER_LANGUAGE_CHOICES = 2;
export const DND_STANDARD_LANGUAGES = ["Draconique", "Elfique", "Géant", "Gnome", "Gobelin", "Halfelin", "Langue des signes", "Nain", "Orc"];
export const DND_RARE_LANGUAGES = ["Abyssal", "Argot des voleurs", "Céleste", "Commun des profondeurs", "Druidique", "Infernal", "Primordial", "Profond", "Sylvestre"];

/** PX à atteindre pour chaque niveau (index 0 = niveau 1). */
export const DND_XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
];

/** Or de l'alternative à l'ensemble d'équipement de l'historique, en pièces de cuivre. */
export const BACKGROUND_GOLD_ALTERNATIVE_CP = 5000;

export const HIT_DIE_SIZES: Record<DndHitDie, number> = { d6: 6, d8: 8, d10: 10, d12: 12 };

// ── Modèle ─────────────────────────────────────────────────────────────

export type DndAbilityScores = Record<DndAbility, number>;
export type DndAbilityBonuses = Partial<Record<DndAbility, number>>;

/** Choix faits à une montée de niveau. */
export interface DndLevelChoice {
  level: number;
  /** PV gagnés par le dé de vie (sans le modificateur de Constitution, recalculé à part). */
  hp_gain: number;
  /** Don choisi à ce niveau (ex. aptitude « Amélioration de caractéristique »), ou null. */
  feat_id: string | null;
  /** Augmentations de caractéristique prises à ce niveau. */
  ability_bonuses: DndAbilityBonuses;
}

export interface DndCharacter {
  id: string;
  campaign_id: string;
  user_id: string | null;
  name: string;
  image_url: string | null;
  card_frame: DndImageFrame;
  token_frame: DndImageFrame;
  class_id: string | null;
  subclass_id: string | null;
  species_id: string | null;
  background_id: string | null;
  level: number;
  xp: number;
  size: DndSize;
  alignment: DndPcAlignment | null;
  ability_method: DndAbilityMethod;
  base_abilities: DndAbilityScores;
  background_bonuses: DndAbilityBonuses;
  class_skills: DndSkill[];
  languages: string[];
  class_equipment_option: number;
  background_equipment_set: boolean;
  feature_choices: Record<string, string>;
  level_choices: DndLevelChoice[];
  cantrip_ids: string[];
  spell_ids: string[];
  hp_current: number | null;
  hp_temp: number;
  armor_class_override: number | null;
  /** Ressources ajoutées sur la fiche. */
  resources: DndCustomResource[];
  /** Points dépensés de la ressource de classe. */
  class_resource_used: number;
  description: string | null;
  backstory: string | null;
  updated_at: string;
}

/** Compendium nécessaire au calcul de la fiche. */
export interface DndCharacterContext {
  cls: DndClass | null;
  subclass: DndSubclass | null;
  species: DndSpecies | null;
  background: DndBackground | null;
  /** Équipements du compendium, pour l'équipement de départ et la CA. */
  equipment: DndEquipment[];
}

// ── Lecture depuis la base ─────────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const stringArray = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x) : []);

export function parseAbilityScores(value: unknown, fallback = 10): DndAbilityScores {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(DND_ABILITIES.map((a) => [a, isInt(source[a]) ? source[a] : fallback])) as DndAbilityScores;
}

export function parseAbilityBonuses(value: unknown): DndAbilityBonuses {
  if (!isRecord(value)) return {};
  const bonuses: DndAbilityBonuses = {};
  for (const a of DND_ABILITIES) if (isInt(value[a]) && value[a] > 0) bonuses[a] = value[a];
  return bonuses;
}

export function parseLevelChoices(value: unknown): DndLevelChoice[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((c) => isInt(c.level) && c.level >= 2 && c.level <= DND_MAX_CHARACTER_LEVEL)
    .map((c) => ({
      level: c.level as number,
      hp_gain: isInt(c.hp_gain) && c.hp_gain >= 1 ? c.hp_gain : 1,
      feat_id: typeof c.feat_id === "string" && c.feat_id ? c.feat_id : null,
      ability_bonuses: parseAbilityBonuses(c.ability_bonuses),
    }))
    .sort((a, b) => a.level - b.level);
}

function parseChoices(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === "string" && v) out[k] = v;
  return out;
}

/** Ligne de la table dnd_characters. */
export interface DbCharacterRow {
  id: string;
  campaign_id: string;
  user_id: string | null;
  name: string | null;
  image_url: string | null;
  card_frame: unknown;
  token_frame: unknown;
  class_id: string | null;
  subclass_id: string | null;
  species_id: string | null;
  background_id: string | null;
  level: number | null;
  xp: number | null;
  size: string | null;
  alignment: string | null;
  ability_method: string | null;
  base_abilities: unknown;
  background_bonuses: unknown;
  class_skills: unknown;
  languages: unknown;
  class_equipment_option: number | null;
  background_equipment_set: boolean | null;
  feature_choices: unknown;
  level_choices: unknown;
  cantrip_ids: unknown;
  spell_ids: unknown;
  hp_current: number | null;
  hp_temp: number | null;
  armor_class_override: number | null;
  resources?: unknown;
  class_resource_used?: number | null;
  description: string | null;
  backstory: string | null;
  updated_at: string;
}

export function rowToCharacter(row: DbCharacterRow): DndCharacter {
  const level = isInt(row.level) ? Math.min(Math.max(row.level, 1), DND_MAX_CHARACTER_LEVEL) : 1;
  return {
    id: row.id,
    campaign_id: row.campaign_id,
    user_id: row.user_id,
    name: row.name ?? "",
    image_url: row.image_url,
    card_frame: parseFrame(row.card_frame, "card"),
    token_frame: parseFrame(row.token_frame, "token"),
    class_id: row.class_id,
    subclass_id: row.subclass_id,
    species_id: row.species_id,
    background_id: row.background_id,
    level,
    xp: isInt(row.xp) && row.xp >= 0 ? row.xp : 0,
    size: (DND_SIZES.some((s) => s.value === row.size) ? row.size : "M") as DndSize,
    alignment: DND_PC_ALIGNMENTS.some((a) => a.value === row.alignment) ? (row.alignment as DndPcAlignment) : null,
    ability_method: DND_ABILITY_METHODS.some((m) => m.value === row.ability_method) ? (row.ability_method as DndAbilityMethod) : "libre",
    base_abilities: parseAbilityScores(row.base_abilities),
    background_bonuses: parseAbilityBonuses(row.background_bonuses),
    class_skills: sortSkills(stringArray(row.class_skills) as DndSkill[]),
    languages: stringArray(row.languages),
    class_equipment_option: isInt(row.class_equipment_option) && row.class_equipment_option >= 0 ? row.class_equipment_option : 0,
    background_equipment_set: row.background_equipment_set ?? true,
    feature_choices: parseChoices(row.feature_choices),
    level_choices: parseLevelChoices(row.level_choices).filter((c) => c.level <= level),
    cantrip_ids: stringArray(row.cantrip_ids),
    spell_ids: stringArray(row.spell_ids),
    hp_current: isInt(row.hp_current) ? row.hp_current : null,
    hp_temp: isInt(row.hp_temp) && row.hp_temp > 0 ? row.hp_temp : 0,
    armor_class_override: isInt(row.armor_class_override) ? row.armor_class_override : null,
    resources: parseResources(row.resources),
    class_resource_used: isInt(row.class_resource_used) && row.class_resource_used > 0 ? row.class_resource_used : 0,
    description: row.description,
    backstory: row.backstory,
    updated_at: row.updated_at,
  };
}

// ── Caractéristiques ───────────────────────────────────────────────────

export function pointBuyCost(score: number): number {
  return POINT_BUY_COSTS[score] ?? NaN;
}

/** Points dépensés en acquisition par points (NaN si une valeur sort de 8-15). */
export function pointBuySpent(scores: Partial<Record<DndAbility, number | null>>): number {
  return DND_ABILITIES.reduce((sum, a) => sum + pointBuyCost(scores[a] ?? POINT_BUY_MIN), 0);
}

/** Lance 4d6 et garde les trois meilleurs. `random` renvoie un nombre dans [0, 1[. */
export function rollAbilityScore(random: () => number = Math.random): number {
  const dice = Array.from({ length: 4 }, () => 1 + Math.floor(random() * 6)).sort((a, b) => b - a);
  return dice[0] + dice[1] + dice[2];
}

export function rollAbilityPool(random: () => number = Math.random): number[] {
  return Array.from({ length: 6 }, () => rollAbilityScore(random)).sort((a, b) => b - a);
}

/** Répartition des valeurs standard conseillée par les règles, pour chaque classe (FOR, DEX, CON, INT, SAG, CHA). */
const CLASS_STANDARD_ARRAYS: Record<string, [number, number, number, number, number, number]> = {
  barbare: [15, 13, 14, 10, 12, 8],
  barde: [8, 14, 12, 13, 10, 15],
  clerc: [14, 8, 13, 10, 15, 12],
  druide: [8, 12, 14, 13, 15, 10],
  ensorceleur: [10, 13, 14, 8, 12, 15],
  guerrier: [15, 14, 13, 8, 10, 12],
  magicien: [8, 12, 13, 15, 14, 10],
  moine: [12, 15, 13, 10, 14, 8],
  occultiste: [8, 14, 13, 12, 10, 15],
  paladin: [15, 10, 13, 8, 12, 14],
  rodeur: [12, 15, 13, 8, 14, 10],
  roublard: [12, 15, 13, 14, 10, 8],
};

const normalizeClassName = (name: string) => name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Répartition conseillée des valeurs standard pour une classe des règles (par son nom), ou null. */
export function classStandardArray(cls: Pick<DndClass, "name"> | null): DndAbilityScores | null {
  const values = cls ? CLASS_STANDARD_ARRAYS[normalizeClassName(cls.name)] : undefined;
  return values ? (Object.fromEntries(DND_ABILITIES.map((a, i) => [a, values[i]])) as DndAbilityScores) : null;
}

/**
 * Répartition suggérée des valeurs : selon la table des règles pour les 12 classes (les plus hautes valeurs
 * vont aux caractéristiques qu'elle privilégie, dans le même ordre) ; pour une autre classe, les plus hautes
 * aux caractéristiques principales, puis Constitution et Dextérité, puis le reste.
 */
export function suggestAbilityAssignment(values: readonly number[], cls: Pick<DndClass, "name" | "primary_abilities"> | null): DndAbilityScores {
  const table = classStandardArray(cls);
  let order: DndAbility[];
  if (table) {
    order = [...DND_ABILITIES].sort((a, b) => table[b] - table[a]);
  } else {
    order = [...(cls?.primary_abilities ?? [])];
    for (const a of ["CON", "DEX", "SAG", "CHA", "INT", "FOR"] as DndAbility[]) if (!order.includes(a)) order.push(a);
  }
  const sorted = [...values].sort((a, b) => b - a);
  return Object.fromEntries(order.map((a, i) => [a, sorted[i] ?? 10])) as DndAbilityScores;
}

/** Valeurs à répartir pour la méthode, ou null si chaque valeur se saisit librement. */
export function abilityPool(method: DndAbilityMethod, rolled: number[]): number[] | null {
  if (method === "standard") return [...STANDARD_ARRAY];
  if (method === "aleatoire") return rolled;
  return null;
}

/** Ajustements d'historique valides : +2/+1 ou +1/+1/+1, sur les caractéristiques de l'historique. */
export function validateBackgroundBonuses(bonuses: DndAbilityBonuses, allowed: DndAbility[]): string | null {
  const entries = Object.entries(bonuses).filter(([, v]) => (v ?? 0) > 0) as [DndAbility, number][];
  if (entries.some(([a]) => !allowed.includes(a))) return "Les ajustements portent uniquement sur les caractéristiques de l'historique.";
  const values = entries.map(([, v]) => v).sort((a, b) => b - a);
  const isTwoOne = values.length === 2 && values[0] === 2 && values[1] === 1;
  const isOneOneOne = values.length === 3 && values.every((v) => v === 1);
  if (!isTwoOne && !isOneOneOne) return "Ajustez les caractéristiques de l'historique : +2 à l'une et +1 à une autre, ou +1 aux trois.";
  return null;
}

/** Valeurs finales : attribuées + historique + augmentations de niveau, plafonnées à 20. */
export function finalAbilities(
  character: Pick<DndCharacter, "base_abilities" | "background_bonuses" | "level_choices" | "level">,
): DndAbilityScores {
  return Object.fromEntries(
    DND_ABILITIES.map((a) => {
      const fromLevels = character.level_choices.filter((c) => c.level <= character.level).reduce((sum, c) => sum + (c.ability_bonuses[a] ?? 0), 0);
      const total = character.base_abilities[a] + (character.background_bonuses[a] ?? 0) + fromLevels;
      return [a, Math.min(total, Math.max(ABILITY_SCORE_MAX, character.base_abilities[a]))];
    }),
  ) as DndAbilityScores;
}

// ── Classe, niveau et aptitudes ────────────────────────────────────────

export function progressionRow(cls: DndClass | null, level: number): DndProgressionRow | null {
  return cls?.progression.find((r) => r.level === level) ?? null;
}

export function proficiencyBonusAt(cls: DndClass | null, level: number): number {
  return progressionRow(cls, level)?.proficiency_bonus ?? defaultProficiencyBonus(level);
}

export function hitDieSize(cls: Pick<DndClass, "hit_die"> | null): number {
  return cls ? HIT_DIE_SIZES[cls.hit_die] : 8;
}

/** PV moyens gagnés par niveau après le premier : moitié du dé + 1 (d8 → 5). */
export function averageHitPointGain(cls: Pick<DndClass, "hit_die"> | null): number {
  return hitDieSize(cls) / 2 + 1;
}

/** Niveau correspondant aux PX (sans dépasser 20). */
export function levelForXp(xp: number): number {
  let level = 1;
  DND_XP_THRESHOLDS.forEach((threshold, i) => xp >= threshold && (level = i + 1));
  return level;
}

/** Une entrée par niveau de 2 à `level` : les choix existants sont gardés, les manquants prennent les PV moyens. */
export function normalizeLevelChoices(choices: DndLevelChoice[], level: number, cls: Pick<DndClass, "hit_die"> | null): DndLevelChoice[] {
  const out: DndLevelChoice[] = [];
  for (let l = 2; l <= level; l++) {
    out.push(choices.find((c) => c.level === l) ?? { level: l, hp_gain: averageHitPointGain(cls), feat_id: null, ability_bonuses: {} });
  }
  return out;
}

export type DndFeatureSource = "classe" | "sous-classe" | "espece";

export const FEATURE_SOURCE_LABELS: Record<DndFeatureSource, string> = {
  classe: "Classe",
  "sous-classe": "Sous-classe",
  espece: "Espèce",
};

/** Aptitude acquise par le personnage, avec l'option qu'il a retenue. */
export interface DndGrantedFeature {
  /** Clé stable de l'aptitude, pour enregistrer l'option retenue. */
  key: string;
  source: DndFeatureSource;
  sourceName: string;
  feature: DndFeature;
  /** Titre de l'option retenue ; null si l'aptitude n'en propose pas ou si le choix reste à faire. */
  choice: string | null;
}

export function featureKey(source: DndFeatureSource, feature: Pick<DndFeature, "level" | "title">): string {
  return `${source}:${feature.level}:${feature.title.trim().toLowerCase()}`;
}

function grant(source: DndFeatureSource, sourceName: string, features: DndFeature[], choices: Record<string, string>): DndGrantedFeature[] {
  return features.map((feature) => {
    const key = featureKey(source, feature);
    const choice = choices[key];
    return { key, source, sourceName, feature, choice: choice && feature.options.some((o) => o.title === choice) ? choice : null };
  });
}

/**
 * Aptitudes acquises jusqu'au niveau donné : classe, sous-classe, puis traits d'espèce,
 * triées par niveau (ordre de saisie gardé à niveau égal).
 */
export function grantedFeatures(
  ctx: Pick<DndCharacterContext, "cls" | "subclass" | "species">,
  level: number,
  choices: Record<string, string> = {},
): DndGrantedFeature[] {
  const upTo = (features: DndFeature[]) => features.filter((f) => f.level <= level);
  const all = [
    ...grant("espece", ctx.species?.name ?? "", upTo(ctx.species?.traits ?? []), choices),
    ...grant("classe", ctx.cls?.name ?? "", upTo(ctx.cls?.features ?? []), choices),
    ...grant("sous-classe", ctx.subclass?.name ?? "", upTo(ctx.subclass?.features ?? []), choices),
  ];
  return all.map((g, i) => ({ g, i })).sort((a, b) => a.g.feature.level - b.g.feature.level || a.i - b.i).map(({ g }) => g);
}

/**
 * Aptitudes débloquées en passant au niveau `level` : celles de ce niveau ; si la sous-classe vient
 * d'être choisie, toutes ses aptitudes jusqu'à ce niveau.
 */
export function featuresUnlockedAt(
  ctx: Pick<DndCharacterContext, "cls" | "subclass" | "species">,
  level: number,
  choices: Record<string, string> = {},
  subclassJustChosen = false,
): DndGrantedFeature[] {
  return grantedFeatures(ctx, level, choices).filter(
    (g) => g.feature.level === level || (subclassJustChosen && g.source === "sous-classe"),
  );
}

/** Aptitudes à options dont le choix reste à faire. */
export function pendingFeatureChoices(features: DndGrantedFeature[]): DndGrantedFeature[] {
  return features.filter((g) => g.feature.options.length > 0 && !g.choice);
}

/** Sous-classes accessibles au niveau donné. */
export function availableSubclasses(subclasses: DndSubclass[], level: number): DndSubclass[] {
  return subclasses.filter((s) => s.entry_level <= level);
}

/** Une sous-classe doit être choisie dès qu'une sous-classe de la classe est accessible. */
export function requiresSubclass(subclasses: DndSubclass[], level: number): boolean {
  return availableSubclasses(subclasses, level).length > 0;
}

/** Une aptitude de don ou d'amélioration de caractéristique (déclenche le choix d'un don à la montée de niveau). */
export function isFeatFeature(feature: Pick<DndFeature, "title">): boolean {
  return /am[ée]lioration de caract[ée]ristique|\bdons?\b/i.test(feature.title);
}

// ── Sorts ──────────────────────────────────────────────────────────────

export interface DndSpellLimits {
  cantrips: number;
  prepared: number;
  /** Plus haut niveau de sort pour lequel le personnage a un emplacement (0 si aucun). */
  maxSpellLevel: number;
  /** Emplacements des niveaux 1 à 9. */
  slots: number[];
}

export function spellLimits(cls: DndClass | null, level: number): DndSpellLimits | null {
  if (!cls?.is_spellcaster) return null;
  const row = progressionRow(cls, level);
  const slots = row?.slots ?? Array(9).fill(0);
  let maxSpellLevel = 0;
  slots.forEach((count, i) => count > 0 && (maxSpellLevel = i + 1));
  return { cantrips: row?.cantrips ?? 0, prepared: row?.prepared ?? 0, maxSpellLevel, slots };
}

/** Sorts de la liste de la classe (ceux qui la citent). */
export function classSpellList<S extends { classes: { id: string }[] }>(spells: S[], classId: string | null): S[] {
  if (!classId) return [];
  return spells.filter((s) => s.classes.some((c) => c.id === classId));
}

// ── Équipement ─────────────────────────────────────────────────────────

export interface DndInventoryLine {
  name: string;
  quantity: number;
  /** Objet du compendium ; null pour l'ensemble d'équipement de l'historique (texte libre). */
  equipment: DndEquipment | null;
}

/** Équipement de départ : choix de classe + ensemble de l'historique (ou 50 po). */
export function startingInventory(
  character: Pick<DndCharacter, "class_equipment_option" | "background_equipment_set">,
  ctx: Pick<DndCharacterContext, "cls" | "background" | "equipment">,
): { items: DndInventoryLine[]; goldCp: number } {
  const byId = new Map(ctx.equipment.map((e) => [e.id, e]));
  const option = ctx.cls?.starting_equipment[character.class_equipment_option] ?? ctx.cls?.starting_equipment[0] ?? null;
  const items: DndInventoryLine[] = (option?.items ?? []).map((item) => {
    const equipment = byId.get(item.equipment_id) ?? null;
    return { name: equipment?.name ?? "Équipement introuvable", quantity: item.quantity, equipment };
  });
  let goldCp = option?.gold_cp ?? 0;
  const set = ctx.background?.equipment?.trim();
  if (ctx.background) {
    if (character.background_equipment_set && set) items.push({ name: set, quantity: 1, equipment: null });
    else goldCp += BACKGROUND_GOLD_ALTERNATIVE_CP;
  }
  return { items, goldCp };
}

export interface DndArmorClassResult {
  value: number;
  /** « Cotte de mailles + Bouclier », « Sans armure (10 + Dex) ». */
  detail: string;
  overridden: boolean;
}

/**
 * CA calculée : la meilleure armure de l'équipement (légère : + Dex ; intermédiaire : + Dex max 2 ;
 * lourde : sans Dex), sinon 10 + Dex ; + le meilleur bouclier (armure sans catégorie).
 */
export function computeArmorClass(items: DndInventoryLine[], dexMod: number, override: number | null): DndArmorClassResult {
  if (override !== null) return { value: override, detail: "Valeur fixée manuellement", overridden: true };
  const armors = items.map((i) => i.equipment).filter((e): e is DndEquipment => !!e && e.kind === "armure" && e.armor_class !== null);
  const bodyValue = (e: DndEquipment) =>
    (e.armor_class ?? 0) + (e.armor_category === "legere" ? dexMod : e.armor_category === "intermediaire" ? Math.min(dexMod, 2) : 0);
  const body = armors.filter((e) => e.armor_category).sort((a, b) => bodyValue(b) - bodyValue(a))[0] ?? null;
  const shield = armors.filter((e) => !e.armor_category).sort((a, b) => (b.armor_class ?? 0) - (a.armor_class ?? 0))[0] ?? null;
  const base = body ? bodyValue(body) : 10 + dexMod;
  const parts = [body ? body.name : "Sans armure (10 + Dex)", ...(shield ? [shield.name] : [])];
  return { value: base + (shield?.armor_class ?? 0), detail: parts.join(" + "), overridden: false };
}

// ── Fiche calculée ─────────────────────────────────────────────────────

export interface DndSkillLine {
  skill: DndSkill;
  label: string;
  ability: DndAbility;
  bonus: number;
  proficient: boolean;
  /** Maîtrise venant de l'historique (sinon de la classe). */
  fromBackground: boolean;
}

export interface DndCharacterSheet {
  abilities: DndAbilityScores;
  modifiers: DndAbilityScores;
  proficiencyBonus: number;
  saves: Record<DndAbility, { bonus: number; proficient: boolean }>;
  skills: DndSkillLine[];
  passivePerception: number;
  hpMax: number;
  hpCurrent: number;
  hitDice: { count: number; die: DndHitDie };
  initiative: number;
  armorClass: DndArmorClassResult;
  speedM: number | null;
  spellcasting: (DndSpellLimits & { ability: DndAbility; saveDc: number; attackBonus: number }) | null;
  resource: { name: string; max: number | null } | null;
  /** Ressource de classe puis ressources de la fiche, avec leur maximum calculé. */
  resources: DndResourceLine[];
  /** Colonnes « autres bonus » du tableau d'évolution au niveau du personnage. */
  extras: { label: string; value: string }[];
  weaponTrainings: string[];
  armorTrainings: string[];
  languages: string[];
  inventory: DndInventoryLine[];
  goldCp: number;
  features: DndGrantedFeature[];
  /** Le niveau suivant est atteint par les PX. */
  canLevelUp: boolean;
  nextLevelXp: number | null;
}

export function deriveCharacter(character: DndCharacter, ctx: DndCharacterContext): DndCharacterSheet {
  const { cls, background, species } = ctx;
  const level = character.level;
  const abilities = finalAbilities(character);
  const modifiers = Object.fromEntries(DND_ABILITIES.map((a) => [a, abilityModifier(abilities[a])])) as DndAbilityScores;
  const pb = proficiencyBonusAt(cls, level);

  const saves = Object.fromEntries(
    DND_ABILITIES.map((a) => {
      const proficient = !!cls?.saving_throws.includes(a);
      return [a, { bonus: modifiers[a] + (proficient ? pb : 0), proficient }];
    }),
  ) as DndCharacterSheet["saves"];

  const backgroundSkills = background?.skill_proficiencies ?? [];
  const skills: DndSkillLine[] = DND_SKILLS.map((s) => {
    const fromBackground = backgroundSkills.includes(s.value);
    const proficient = fromBackground || character.class_skills.includes(s.value);
    return { skill: s.value, label: s.label, ability: s.ability, bonus: modifiers[s.ability] + (proficient ? pb : 0), proficient, fromBackground };
  });
  const perception = skills.find((s) => s.skill === "perception")?.bonus ?? modifiers.SAG;

  const choices = normalizeLevelChoices(character.level_choices, level, cls);
  const hpMax = Math.max(level, hitDieSize(cls) + choices.reduce((sum, c) => sum + c.hp_gain, 0) + level * modifiers.CON);
  const hpCurrent = Math.min(character.hp_current ?? hpMax, hpMax);

  const { items, goldCp } = startingInventory(character, ctx);
  const limits = spellLimits(cls, level);
  const spellAbility = cls?.spellcasting_ability ?? null;
  const row = progressionRow(cls, level);

  return {
    abilities,
    modifiers,
    proficiencyBonus: pb,
    saves,
    skills,
    passivePerception: 10 + perception,
    hpMax,
    hpCurrent,
    hitDice: { count: level, die: cls?.hit_die ?? "d8" },
    initiative: modifiers.DEX,
    armorClass: computeArmorClass(items, modifiers.DEX, character.armor_class_override),
    speedM: species?.speed_m ?? null,
    spellcasting:
      limits && spellAbility
        ? { ...limits, ability: spellAbility, saveDc: 8 + modifiers[spellAbility] + pb, attackBonus: modifiers[spellAbility] + pb }
        : null,
    resource: cls?.resource_name ? { name: cls.resource_name, max: row?.resources ?? null } : null,
    resources: resourceLines(character, cls, modifiers, pb),
    extras: (cls?.progression_columns ?? []).map((c) => ({ label: c.label, value: row?.extras[c.key] ?? "" })).filter((e) => e.value),
    weaponTrainings: (cls?.weapon_trainings ?? []).map((t) => DND_WEAPON_TRAININGS.find((w) => w.value === t)?.label ?? t),
    armorTrainings: (cls?.armor_training ?? []).map((t) => DND_ARMOR_TRAININGS.find((a) => a.value === t)?.label ?? t),
    languages: [COMMON_LANGUAGE, ...character.languages.filter((l) => l !== COMMON_LANGUAGE)],
    inventory: items,
    goldCp,
    features: grantedFeatures(ctx, level, character.feature_choices),
    canLevelUp: level < DND_MAX_CHARACTER_LEVEL && character.xp >= DND_XP_THRESHOLDS[level],
    nextLevelXp: level < DND_MAX_CHARACTER_LEVEL ? DND_XP_THRESHOLDS[level] : null,
  };
}

/** « Elfe · Magicien (École d'évocation) 5 ». */
export function formatCharacterSubtitle(ctx: Pick<DndCharacterContext, "cls" | "subclass" | "species">, level: number): string {
  const cls = ctx.cls ? `${ctx.cls.name}${ctx.subclass ? ` (${ctx.subclass.name})` : ""} niveau ${level}` : `Niveau ${level}`;
  return [ctx.species?.name, cls].filter(Boolean).join(" · ");
}

// ── Brouillon (wizard de création / modification) ─────────────────────

export interface DndCharacterDraft {
  id?: string;
  user_id: string | null;
  name: string;
  image_url: string | null;
  card_frame: DndImageFrame;
  token_frame: DndImageFrame;
  class_id: string | null;
  subclass_id: string | null;
  species_id: string | null;
  background_id: string | null;
  level: number;
  /** Saisie libre. */
  xp: string;
  size: DndSize;
  alignment: DndPcAlignment | null;
  ability_method: DndAbilityMethod;
  /** Valeurs tirées (méthode aléatoire), à répartir. */
  rolled: number[];
  /** Valeur attribuée à chaque caractéristique ; null tant qu'elle n'est pas répartie. */
  base_abilities: Record<DndAbility, number | null>;
  background_bonuses: DndAbilityBonuses;
  class_skills: DndSkill[];
  languages: string[];
  /** Autres langues (accordées par une aptitude), séparées par des virgules. */
  extra_languages: string;
  class_equipment_option: number;
  background_equipment_set: boolean;
  feature_choices: Record<string, string>;
  level_choices: DndLevelChoice[];
  cantrip_ids: string[];
  spell_ids: string[];
  hp_current: number | null;
  hp_temp: number;
  /** Saisie libre ; vide = CA calculée. */
  armor_class_override: string;
  description: string;
  backstory: string;
}

const emptyScores = (): Record<DndAbility, number | null> => Object.fromEntries(DND_ABILITIES.map((a) => [a, null])) as Record<DndAbility, number | null>;

export function createEmptyCharacterDraft(userId: string | null = null): DndCharacterDraft {
  return {
    user_id: userId,
    name: "",
    image_url: null,
    card_frame: { ...DEFAULT_FRAMES.card },
    token_frame: { ...DEFAULT_FRAMES.token },
    class_id: null,
    subclass_id: null,
    species_id: null,
    background_id: null,
    level: 1,
    xp: "0",
    size: "M",
    alignment: null,
    ability_method: "standard",
    rolled: [],
    base_abilities: emptyScores(),
    background_bonuses: {},
    class_skills: [],
    languages: [],
    extra_languages: "",
    class_equipment_option: 0,
    background_equipment_set: true,
    feature_choices: {},
    level_choices: [],
    cantrip_ids: [],
    spell_ids: [],
    hp_current: null,
    hp_temp: 0,
    armor_class_override: "",
    description: "",
    backstory: "",
  };
}

export function characterToDraft(character: DndCharacter): DndCharacterDraft {
  const known = [...DND_STANDARD_LANGUAGES, ...DND_RARE_LANGUAGES];
  return {
    id: character.id,
    user_id: character.user_id,
    name: character.name,
    image_url: character.image_url,
    card_frame: character.card_frame,
    token_frame: character.token_frame,
    class_id: character.class_id,
    subclass_id: character.subclass_id,
    species_id: character.species_id,
    background_id: character.background_id,
    level: character.level,
    xp: String(character.xp),
    size: character.size,
    alignment: character.alignment,
    ability_method: character.ability_method,
    rolled: character.ability_method === "aleatoire" ? DND_ABILITIES.map((a) => character.base_abilities[a]).sort((a, b) => b - a) : [],
    base_abilities: { ...character.base_abilities },
    background_bonuses: { ...character.background_bonuses },
    class_skills: character.class_skills,
    languages: character.languages.filter((l) => known.includes(l)),
    extra_languages: character.languages.filter((l) => !known.includes(l) && l !== COMMON_LANGUAGE).join(", "),
    class_equipment_option: character.class_equipment_option,
    background_equipment_set: character.background_equipment_set,
    feature_choices: { ...character.feature_choices },
    level_choices: character.level_choices,
    cantrip_ids: character.cantrip_ids,
    spell_ids: character.spell_ids,
    hp_current: character.hp_current,
    hp_temp: character.hp_temp,
    armor_class_override: character.armor_class_override === null ? "" : String(character.armor_class_override),
    description: character.description ?? "",
    backstory: character.backstory ?? "",
  };
}

/** Liste « Orc, Primordial » → ["Orc", "Primordial"], sans doublon. */
function splitList(value: string): string[] {
  return [...new Set(value.split(",").map((s) => s.trim()).filter(Boolean))];
}

function parseOptionalInt(raw: string, min: number, max: number): number | null {
  const value = raw.trim();
  if (!value) return null;
  return /^-?\d+$/.test(value) && Number(value) >= min && Number(value) <= max ? Number(value) : NaN;
}

/** Le brouillon, vu comme une fiche (pour calculer les valeurs dérivées pendant la saisie). */
export function draftAsCharacter(draft: DndCharacterDraft, cls: Pick<DndClass, "hit_die"> | null = null): DndCharacter {
  const override = parseOptionalInt(draft.armor_class_override, 0, 40);
  return {
    id: draft.id ?? "",
    campaign_id: "",
    user_id: draft.user_id,
    name: draft.name.trim(),
    image_url: draft.image_url,
    card_frame: draft.card_frame,
    token_frame: draft.token_frame,
    class_id: draft.class_id,
    subclass_id: draft.subclass_id,
    species_id: draft.species_id,
    background_id: draft.background_id,
    level: draft.level,
    xp: Math.max(0, parseOptionalInt(draft.xp, 0, 10_000_000) || 0),
    size: draft.size,
    alignment: draft.alignment,
    ability_method: draft.ability_method,
    base_abilities: Object.fromEntries(DND_ABILITIES.map((a) => [a, draft.base_abilities[a] ?? 10])) as DndAbilityScores,
    background_bonuses: draft.background_bonuses,
    class_skills: sortSkills(draft.class_skills),
    languages: [...new Set([...draft.languages, ...splitList(draft.extra_languages)])],
    class_equipment_option: draft.class_equipment_option,
    background_equipment_set: draft.background_equipment_set,
    feature_choices: draft.feature_choices,
    level_choices: normalizeLevelChoices(draft.level_choices, draft.level, cls),
    cantrip_ids: draft.cantrip_ids,
    spell_ids: draft.spell_ids,
    hp_current: draft.hp_current,
    hp_temp: draft.hp_temp,
    armor_class_override: override === null || Number.isNaN(override) ? null : override,
    // Suivis sur la fiche, hors du wizard : jamais enregistrés depuis le brouillon.
    resources: [],
    class_resource_used: 0,
    description: draft.description.trim() || null,
    backstory: draft.backstory.trim() || null,
    updated_at: "",
  };
}

/** Colonnes de dnd_characters à enregistrer (sans campagne). Le brouillon doit être valide. */
export function characterDraftToPayload(draft: DndCharacterDraft, ctx: Pick<DndCharacterContext, "cls" | "subclass" | "species">) {
  const c = draftAsCharacter(draft, ctx.cls);
  // On n'enregistre que les options des aptitudes réellement acquises.
  const granted = grantedFeatures(ctx, c.level, c.feature_choices);
  const feature_choices: Record<string, string> = {};
  for (const g of granted) if (g.choice) feature_choices[g.key] = g.choice;
  return {
    user_id: c.user_id,
    name: c.name,
    image_url: c.image_url,
    card_frame: c.card_frame,
    token_frame: c.token_frame,
    class_id: c.class_id,
    subclass_id: c.subclass_id,
    species_id: c.species_id,
    background_id: c.background_id,
    level: c.level,
    xp: c.xp,
    size: c.size,
    alignment: c.alignment,
    ability_method: c.ability_method,
    base_abilities: c.base_abilities,
    background_bonuses: c.background_bonuses,
    class_skills: c.class_skills,
    languages: c.languages,
    class_equipment_option: c.class_equipment_option,
    background_equipment_set: c.background_equipment_set,
    feature_choices,
    level_choices: c.level_choices,
    cantrip_ids: c.cantrip_ids,
    spell_ids: c.spell_ids,
    armor_class_override: c.armor_class_override,
    description: c.description,
    backstory: c.backstory,
  };
}

// ── Validation des étapes ──────────────────────────────────────────────

export interface DndCharacterValidationContext {
  cls: DndClass | null;
  /** Sous-classes de la classe choisie. */
  subclasses: DndSubclass[];
  subclass: DndSubclass | null;
  species: DndSpecies | null;
  background: DndBackground | null;
}

/** Étape 1 : classe, niveau, sous-classe. */
export function validateCharacterClass(draft: DndCharacterDraft, ctx: DndCharacterValidationContext): string | null {
  if (!draft.class_id || !ctx.cls) return "Choisissez une classe.";
  if (!Number.isInteger(draft.level) || draft.level < 1 || draft.level > DND_MAX_CHARACTER_LEVEL) return "Le niveau doit être compris entre 1 et 20.";
  if (requiresSubclass(ctx.subclasses, draft.level) && !draft.subclass_id) return `Au niveau ${draft.level}, choisissez une sous-classe.`;
  if (draft.subclass_id && ctx.subclass && ctx.subclass.entry_level > draft.level) {
    return `La sous-classe « ${ctx.subclass.name} » n'est accessible qu'à partir du niveau ${ctx.subclass.entry_level}.`;
  }
  return null;
}

/** Compétences de classe proposées, hors celles déjà acquises par l'historique. */
export function classSkillChoices(cls: DndClass | null, background: DndBackground | null): DndSkill[] {
  const taken = background?.skill_proficiencies ?? [];
  return (cls?.skill_options ?? []).filter((s) => !taken.includes(s));
}

/** Nombre de compétences de classe à choisir (limité au nombre de compétences proposées). */
export function classSkillCount(cls: DndClass | null, background: DndBackground | null): number {
  return Math.min(cls?.skill_choice_count ?? 0, classSkillChoices(cls, background).length);
}

/** Étape 2 : historique, espèce, compétences, langues, équipement. */
export function validateCharacterOrigins(draft: DndCharacterDraft, ctx: DndCharacterValidationContext): string | null {
  if (!draft.background_id || !ctx.background) return "Choisissez un historique.";
  if (!draft.species_id || !ctx.species) return "Choisissez une espèce.";
  if (!ctx.species.sizes.includes(draft.size)) return "Choisissez la taille du personnage parmi celles de son espèce.";
  const count = classSkillCount(ctx.cls, ctx.background);
  const allowed = classSkillChoices(ctx.cls, ctx.background);
  const chosen = draft.class_skills.filter((s) => allowed.includes(s));
  if (chosen.length !== count) return `Choisissez ${count} compétence${count > 1 ? "s" : ""} de classe.`;
  if (draft.languages.length !== CHARACTER_LANGUAGE_CHOICES) return `Choisissez ${CHARACTER_LANGUAGE_CHOICES} langues en plus du commun.`;
  return null;
}

/** Étape 3 : valeurs de caractéristique et ajustements de l'historique. */
export function validateCharacterAbilities(draft: DndCharacterDraft, ctx: DndCharacterValidationContext): string | null {
  const values = DND_ABILITIES.map((a) => draft.base_abilities[a]);
  if (values.some((v) => v === null)) return "Attribuez une valeur à chaque caractéristique.";
  const scores = values as number[];
  const pool = abilityPool(draft.ability_method, draft.rolled);
  if (draft.ability_method === "aleatoire" && draft.rolled.length !== 6) return "Lancez les dés pour obtenir vos six valeurs.";
  if (pool) {
    const sameValues = [...scores].sort((a, b) => b - a).join(",") === [...pool].sort((a, b) => b - a).join(",");
    if (!sameValues) return "Utilisez chaque valeur une seule fois.";
  }
  if (draft.ability_method === "achat") {
    if (scores.some((s) => s < POINT_BUY_MIN || s > POINT_BUY_MAX)) return `En acquisition par points, les valeurs vont de ${POINT_BUY_MIN} à ${POINT_BUY_MAX}.`;
    if (pointBuySpent(draft.base_abilities) > POINT_BUY_BUDGET) return `Vous avez dépassé les ${POINT_BUY_BUDGET} points.`;
  }
  if (draft.ability_method === "libre" && scores.some((s) => s < FREE_ABILITY_MIN || s > FREE_ABILITY_MAX)) {
    return `Les valeurs doivent être comprises entre ${FREE_ABILITY_MIN} et ${FREE_ABILITY_MAX}.`;
  }
  if (ctx.background) return validateBackgroundBonuses(draft.background_bonuses, ctx.background.ability_scores);
  return null;
}

/** Étape 4 : alignement. */
export function validateCharacterAlignment(draft: DndCharacterDraft): string | null {
  if (!draft.alignment) return "Choisissez un alignement.";
  return null;
}

/** Étape 5 : options d'aptitudes et sorts. */
export function validateCharacterCapacities(draft: DndCharacterDraft, ctx: DndCharacterValidationContext): string | null {
  const pending = pendingFeatureChoices(grantedFeatures(ctx, draft.level, draft.feature_choices));
  if (pending.length) return `« ${pending[0].feature.title} » : choisissez une option.`;
  const limits = spellLimits(ctx.cls, draft.level);
  if (limits) {
    if (draft.cantrip_ids.length > limits.cantrips) return `Vous ne pouvez connaître que ${limits.cantrips} sort${limits.cantrips > 1 ? "s" : ""} mineur${limits.cantrips > 1 ? "s" : ""}.`;
    if (draft.spell_ids.length > limits.prepared) return `Vous ne pouvez préparer que ${limits.prepared} sort${limits.prepared > 1 ? "s" : ""}.`;
  }
  return null;
}

/** Étape 6 : identité. */
export function validateCharacterDetails(draft: DndCharacterDraft): string | null {
  if (!draft.name.trim()) return "Le nom du personnage est obligatoire.";
  if (Number.isNaN(parseOptionalInt(draft.xp, 0, 10_000_000))) return "Les PX doivent être un entier positif.";
  if (Number.isNaN(parseOptionalInt(draft.armor_class_override, 0, 40))) return "La CA fixée doit être un entier entre 0 et 40 (ou vide pour la calculer).";
  return null;
}

export function validateCharacterDraft(draft: DndCharacterDraft, ctx: DndCharacterValidationContext): string | null {
  return (
    validateCharacterClass(draft, ctx) ??
    validateCharacterOrigins(draft, ctx) ??
    validateCharacterAbilities(draft, ctx) ??
    validateCharacterAlignment(draft) ??
    validateCharacterCapacities(draft, ctx) ??
    validateCharacterDetails(draft)
  );
}

// ── Montée de niveau ───────────────────────────────────────────────────

export interface DndLevelUpInput {
  hp_gain: number;
  subclass_id: string | null;
  feature_choices: Record<string, string>;
  feat_id: string | null;
  ability_bonuses: DndAbilityBonuses;
  cantrip_ids: string[];
  spell_ids: string[];
}

/** Augmentations de caractéristique d'une montée de niveau : +2 à une, ou +1 à deux (rien n'est aussi valide). */
export function validateLevelUpBonuses(bonuses: DndAbilityBonuses): string | null {
  const values = Object.values(bonuses).filter((v) => (v ?? 0) > 0) as number[];
  const total = values.reduce((s, v) => s + v, 0);
  if (values.length === 0) return null;
  if (total !== 2 || values.some((v) => v > 2)) return "Augmentez une caractéristique de 2, ou deux caractéristiques de 1.";
  return null;
}

/** Colonnes à mettre à jour pour passer au niveau suivant. */
export function levelUpPayload(character: DndCharacter, input: DndLevelUpInput, conModAfter: number) {
  const level = character.level + 1;
  const choice: DndLevelChoice = { level, hp_gain: input.hp_gain, feat_id: input.feat_id, ability_bonuses: input.ability_bonuses };
  const gained = Math.max(1, input.hp_gain + conModAfter);
  return {
    level,
    subclass_id: input.subclass_id,
    feature_choices: { ...character.feature_choices, ...input.feature_choices },
    level_choices: [...character.level_choices.filter((c) => c.level < level), choice],
    cantrip_ids: input.cantrip_ids,
    spell_ids: input.spell_ids,
    // Les PV actuels gagnent aussi les PV du niveau (pleins si non suivis).
    hp_current: character.hp_current === null ? null : character.hp_current + gained,
    updated_at: new Date().toISOString(),
  };
}

// ── Ressources ─────────────────────────────────────────────────────────

export type DndResourceRecovery = "repos_court" | "repos_long";

export const DND_RESOURCE_RECOVERIES: { value: DndResourceRecovery; label: string }[] = [
  { value: "repos_court", label: "Repos court ou long" },
  { value: "repos_long", label: "Repos long" },
];

/** Ressource ajoutée sur la fiche : maximum = fixe + modificateur lié + bonus de maîtrise (si coché). */
export interface DndCustomResource {
  id: string;
  name: string;
  ability: DndAbility | null;
  proficiency: boolean;
  fixed: number;
  recovery: DndResourceRecovery;
  /** Points dépensés depuis la dernière récupération. */
  used: number;
}

export const RESOURCE_FIXED_MIN = -20;
export const RESOURCE_FIXED_MAX = 99;
/** Clé de la ressource de classe dans la liste des ressources de la fiche. */
export const CLASS_RESOURCE_KEY = "classe";

export function parseResources(value: unknown): DndCustomResource[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((r) => typeof r.id === "string" && r.id && typeof r.name === "string" && r.name.trim())
    .map((r) => ({
      id: r.id as string,
      name: (r.name as string).trim(),
      ability: DND_ABILITIES.includes(r.ability as DndAbility) ? (r.ability as DndAbility) : null,
      proficiency: r.proficiency === true,
      fixed: isInt(r.fixed) ? Math.min(Math.max(r.fixed, RESOURCE_FIXED_MIN), RESOURCE_FIXED_MAX) : 0,
      recovery: r.recovery === "repos_court" ? "repos_court" : "repos_long",
      used: isInt(r.used) && r.used > 0 ? r.used : 0,
    }));
}

export function resourceMax(resource: Pick<DndCustomResource, "ability" | "proficiency" | "fixed">, modifiers: DndAbilityScores, proficiencyBonus: number): number {
  return Math.max(0, resource.fixed + (resource.ability ? modifiers[resource.ability] : 0) + (resource.proficiency ? proficiencyBonus : 0));
}

/** « Mod. Charisme + maîtrise + 1 », « 3 ». */
export function formatResourceFormula(resource: Pick<DndCustomResource, "ability" | "proficiency" | "fixed">): string {
  const parts: string[] = [];
  if (resource.ability) parts.push(`Mod. ${DND_ABILITY_LABELS[resource.ability]}`);
  if (resource.proficiency) parts.push("maîtrise");
  const text = parts.join(" + ");
  if (!text) return String(resource.fixed);
  if (resource.fixed > 0) return `${text} + ${resource.fixed}`;
  if (resource.fixed < 0) return `${text} − ${Math.abs(resource.fixed)}`;
  return text;
}

export interface DndResourceLine {
  /** CLASS_RESOURCE_KEY pour la ressource de classe, sinon l'id de la ressource. */
  key: string;
  name: string;
  max: number;
  used: number;
  remaining: number;
  /** « Toutes au repos long », « Mod. Sagesse + maîtrise ». */
  formula: string;
  recoveryLabel: string;
  /** null pour la ressource de classe (non modifiable sur la fiche). */
  custom: DndCustomResource | null;
}

function resourceLines(character: Pick<DndCharacter, "level" | "resources" | "class_resource_used">, cls: DndClass | null, modifiers: DndAbilityScores, pb: number): DndResourceLine[] {
  const lines: DndResourceLine[] = [];
  const classMax = progressionRow(cls, character.level)?.resources ?? null;
  if (cls?.resource_name && classMax !== null) {
    const used = Math.min(character.class_resource_used, classMax);
    const recoveryLabel =
      cls.resource_recovery === "repos_court"
        ? "Toutes au repos court ou long"
        : cls.resource_short_rest_regain
          ? `${cls.resource_short_rest_regain} au repos court, toutes au repos long`
          : "Toutes au repos long";
    lines.push({ key: CLASS_RESOURCE_KEY, name: cls.resource_name, max: classMax, used, remaining: classMax - used, formula: `Tableau de ${cls.name}`, recoveryLabel, custom: null });
  }
  for (const r of character.resources) {
    const max = resourceMax(r, modifiers, pb);
    const used = Math.min(r.used, max);
    lines.push({
      key: r.id,
      name: r.name,
      max,
      used,
      remaining: max - used,
      formula: formatResourceFormula(r),
      recoveryLabel: DND_RESOURCE_RECOVERIES.find((x) => x.value === r.recovery)?.label ?? "",
      custom: r,
    });
  }
  return lines;
}

/** Ressource en cours d'édition (saisie libre de la valeur fixe). */
export interface DndResourceDraft {
  id?: string;
  name: string;
  ability: DndAbility | null;
  proficiency: boolean;
  fixed: string;
  recovery: DndResourceRecovery;
}

export function createEmptyResourceDraft(): DndResourceDraft {
  return { name: "", ability: null, proficiency: false, fixed: "", recovery: "repos_long" };
}

export function resourceToDraft(resource: DndCustomResource): DndResourceDraft {
  return { id: resource.id, name: resource.name, ability: resource.ability, proficiency: resource.proficiency, fixed: resource.fixed ? String(resource.fixed) : "", recovery: resource.recovery };
}

export function validateResourceDraft(draft: DndResourceDraft): string | null {
  if (!draft.name.trim()) return "Le nom de la ressource est obligatoire.";
  const fixed = parseOptionalInt(draft.fixed, RESOURCE_FIXED_MIN, RESOURCE_FIXED_MAX);
  if (Number.isNaN(fixed)) return `La valeur fixe doit être un entier entre ${RESOURCE_FIXED_MIN} et ${RESOURCE_FIXED_MAX}.`;
  if (!draft.ability && !draft.proficiency && !fixed) return "Liez la ressource à une caractéristique, au bonus de maîtrise ou à une valeur fixe.";
  return null;
}

/** Ajoute ou remplace la ressource du brouillon (le décompte des points dépensés est gardé). */
export function upsertResource(resources: DndCustomResource[], draft: DndResourceDraft, newId: () => string = () => crypto.randomUUID()): DndCustomResource[] {
  const base = {
    name: draft.name.trim(),
    ability: draft.ability,
    proficiency: draft.proficiency,
    fixed: parseOptionalInt(draft.fixed, RESOURCE_FIXED_MIN, RESOURCE_FIXED_MAX) || 0,
    recovery: draft.recovery,
  };
  if (draft.id && resources.some((r) => r.id === draft.id)) return resources.map((r) => (r.id === draft.id ? { ...r, ...base } : r));
  return [...resources, { id: newId(), ...base, used: 0 }];
}

/** Repos court : les ressources « repos court » reviennent ; la ressource de classe selon sa règle. */
export function shortRestPatch(character: Pick<DndCharacter, "resources" | "class_resource_used">, cls: DndClass | null) {
  const regain = cls?.resource_recovery === "repos_court" ? Infinity : (cls?.resource_short_rest_regain ?? 0);
  return {
    resources: character.resources.map((r) => (r.recovery === "repos_court" ? { ...r, used: 0 } : r)),
    class_resource_used: Math.max(0, character.class_resource_used - regain),
  };
}

/** Repos long : PV au maximum, PV temporaires perdus, toutes les ressources reviennent. */
export function longRestPatch(character: Pick<DndCharacter, "resources">) {
  return { hp_current: null, hp_temp: 0, resources: character.resources.map((r) => ({ ...r, used: 0 })), class_resource_used: 0 };
}
