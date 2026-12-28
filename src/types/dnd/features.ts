/**
 * Aptitudes du compendium D&D, communes aux traits d'espèce, aux aptitudes de classe
 * et aux aptitudes de sous-classe : niveau, passif / actif, utilisations ou coût en
 * points de ressource, récupération, sorts liés, effets, options au choix et évolutions
 * aux niveaux supérieurs.
 * Stockées en jsonb : [{ title, description, level, activation, uses, resource_cost,
 * recovery, spell_ids, effects, options, upgrades }]. L'ancien champ `spell_id` (un seul sort)
 * est encore lu.
 */

import type { DndAbility } from "@/types/dnd/compendium";
import { DND_ABILITY_LABELS } from "@/types/dnd/spells";

export type DndFeatureActivation = "passif" | "actif";
/** « repos_long_partiel » : une utilisation revient à chaque repos court, toutes au repos long. */
export type DndFeatureRecovery = "repos_court" | "repos_long" | "repos_long_partiel";
/**
 * Nombre d'utilisations d'une aptitude active : fixe, égal au bonus de maîtrise, au modificateur
 * d'une caractéristique (minimum 1), ou lu dans une colonne du tableau d'évolution de la classe au niveau du personnage (ex. colonne Rages).
 */
export type DndFeatureUses = number | "maitrise" | { ability: DndAbility } | { column: string };
/** Comment se mesure l'usage d'une aptitude active. */
export type DndFeatureUsesMode = "nombre" | "maitrise" | "caracteristique" | "tableau" | "ressource";

/** Colonne du tableau d'évolution qui peut donner le nombre d'utilisations d'une aptitude. */
export interface DndUsesColumn {
  key: string;
  label: string;
}

export const DND_FEATURE_ACTIVATIONS: { value: DndFeatureActivation; label: string }[] = [
  { value: "passif", label: "Passif" },
  { value: "actif", label: "Actif" },
];

export const DND_FEATURE_RECOVERIES: { value: DndFeatureRecovery; label: string }[] = [
  { value: "repos_court", label: "Repos court ou long" },
  { value: "repos_long", label: "Repos long" },
  { value: "repos_long_partiel", label: "1 au repos court, toutes au repos long" },
];

export const FEATURE_MAX_USES = 99;
export const DND_MAX_CHARACTER_LEVEL = 20;

/** Bloc titre + description : base d'un effet ou d'une option d'aptitude, trait ou action d'un monstre. */
export interface DndTextBlock {
  title: string;
  description: string;
}

/** Bloc en cours d'édition : `key` sert uniquement de clé React stable. */
export interface DndTextBlockDraft extends DndTextBlock {
  key: string;
}

/** Évolution d'une aptitude, ou d'une de ses options, à un niveau supérieur du personnage. */
export interface DndFeatureUpgrade {
  /** Niveau de personnage à partir duquel l'évolution s'applique (supérieur à celui de l'aptitude). */
  level: number;
  /** Facultatif : le niveau suffit à identifier l'évolution. */
  title: string;
  description: string;
  /** Sorts du compendium accordés à ce niveau (vide si aucun). */
  spell_ids: string[];
}

/** Évolution en cours d'édition : `key` sert uniquement de clé React stable. */
export interface DndFeatureUpgradeDraft extends Omit<DndFeatureUpgrade, "level"> {
  key: string;
  /** Saisie libre du niveau de personnage. */
  level: string;
}

/** Effet d'une aptitude, avec son coût éventuel. */
export interface DndFeatureEffect extends DndTextBlock {
  /** Coût en points de la ressource de la classe (ex. options de Métamagie) ; null si aucun. */
  resource_cost: number | null;
}

export interface DndFeatureEffectDraft extends DndTextBlockDraft {
  /** Saisie libre du coût en points de ressource ; vide = sans coût. */
  resourceCost: string;
}

/** Option au choix d'une aptitude, avec son coût éventuel et ses propres évolutions. */
export interface DndFeatureOption extends DndFeatureEffect {
  /** Évolutions de l'option aux niveaux supérieurs, triées par niveau (vide si aucune). */
  upgrades: DndFeatureUpgrade[];
}

export interface DndFeatureOptionDraft extends DndFeatureEffectDraft {
  upgrades: DndFeatureUpgradeDraft[];
}

/** Une aptitude telle qu'enregistrée. */
export interface DndFeature {
  title: string;
  description: string;
  /** Niveau de personnage à partir duquel l'aptitude s'applique (1 à 20). */
  level: number;
  activation: DndFeatureActivation;
  /** Aptitude active mesurée en utilisations ; null sinon. */
  uses: DndFeatureUses | null;
  /** Aptitude active qui coûte des points de la ressource de la classe ; null sinon. */
  resource_cost: number | null;
  /** Aptitude active en utilisations uniquement ; null si passive ou payée en points de ressource. */
  recovery: DndFeatureRecovery | null;
  /** Sorts du compendium accordés par l'aptitude (dnd_spells.id), dans l'ordre de saisie. */
  spell_ids: string[];
  /** Effets, qui s'appliquent tous (vide si aucun). */
  effects: DndFeatureEffect[];
  /** Options au choix, dans l'ordre de saisie (vide si aucune). */
  options: DndFeatureOption[];
  /** Évolutions aux niveaux supérieurs, triées par niveau (vide si aucune). */
  upgrades: DndFeatureUpgrade[];
}

/** Aptitude en cours d'édition : `key` sert uniquement de clé React stable. */
export interface DndFeatureDraft {
  key: string;
  title: string;
  description: string;
  /** Saisie libre du niveau de personnage. */
  level: string;
  activation: DndFeatureActivation;
  usesMode: DndFeatureUsesMode;
  /** Saisie libre du nombre d'utilisations (mode « nombre »). */
  uses: string;
  /** Saisie libre du coût en points de ressource (mode « ressource »). */
  resourceCost: string;
  /** Colonne du tableau d'évolution choisie (mode « tableau »). */
  usesColumn: string | null;
  /** Caractéristique dont le modificateur donne les utilisations (mode « caracteristique »). */
  usesAbility: DndAbility | null;
  recovery: DndFeatureRecovery;
  /** Case « Relié à un ou plusieurs sorts » : sans elle, `spell_ids` est ignoré à l'enregistrement. */
  linkSpell: boolean;
  spell_ids: string[];
  effects: DndFeatureEffectDraft[];
  options: DndFeatureOptionDraft[];
  upgrades: DndFeatureUpgradeDraft[];
}

let featureKeySeq = 0;

export function createEmptyFeature(): DndFeatureDraft {
  featureKeySeq += 1;
  return {
    key: `feature-${featureKeySeq}`,
    title: "",
    description: "",
    level: "1",
    activation: "passif",
    usesMode: "nombre",
    uses: "1",
    resourceCost: "1",
    usesColumn: null,
    usesAbility: null,
    recovery: "repos_long",
    linkSpell: false,
    spell_ids: [],
    effects: [],
    options: [],
    upgrades: [],
  };
}

let blockKeySeq = 0;

export function createEmptyTextBlock(): DndTextBlockDraft {
  blockKeySeq += 1;
  return { key: `block-${blockKeySeq}`, title: "", description: "" };
}

export function createEmptyEffect(): DndFeatureEffectDraft {
  return { ...createEmptyTextBlock(), resourceCost: "" };
}

export function createEmptyOption(): DndFeatureOptionDraft {
  return { ...createEmptyEffect(), upgrades: [] };
}

let upgradeKeySeq = 0;

export function createEmptyUpgrade(): DndFeatureUpgradeDraft {
  upgradeKeySeq += 1;
  return { key: `upgrade-${upgradeKeySeq}`, level: "", title: "", description: "", spell_ids: [] };
}

// ── Lecture depuis la base ─────────────────────────────────────────────

const isRecord = (item: unknown): item is Record<string, unknown> => !!item && typeof item === "object";
const asText = (value: unknown): string => (typeof value === "string" ? value : "");
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= FEATURE_MAX_USES;
const isLevel = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= DND_MAX_CHARACTER_LEVEL;
const isRecovery = (value: unknown): value is DndFeatureRecovery => DND_FEATURE_RECOVERIES.some((r) => r.value === value);

const isAbility = (value: unknown): value is DndAbility => typeof value === "string" && Object.hasOwn(DND_ABILITY_LABELS, value);

/** Sorts liés, sans doublon ; à défaut de `spell_ids`, lit l'ancien champ `spell_id`. */
function parseSpellIds(item: Record<string, unknown>): string[] {
  const raw = Array.isArray(item.spell_ids) ? item.spell_ids : [item.spell_id];
  return [...new Set(raw.filter((id): id is string => typeof id === "string" && !!id))];
}

/** Évolutions lues depuis le jsonb, triées par niveau : ignore celles sans niveau valide ou sans contenu. */
function parseUpgrades(value: unknown): DndFeatureUpgrade[] {
  if (!Array.isArray(value)) return [];
  const upgrades = value.filter(isRecord).flatMap((item): DndFeatureUpgrade[] => {
    if (!isLevel(item.level)) return [];
    const upgrade = { level: item.level, title: asText(item.title), description: asText(item.description), spell_ids: parseSpellIds(item) };
    return upgrade.title.trim() || upgrade.description.trim() || upgrade.spell_ids.length ? [upgrade] : [];
  });
  return sortFeaturesByLevel(upgrades);
}

function parseUses(value: unknown): DndFeatureUses {
  if (isRecord(value)) {
    if (typeof value.column === "string" && value.column) return { column: value.column };
    if (isAbility(value.ability)) return { ability: value.ability };
  }
  return value === "maitrise" ? "maitrise" : isCount(value) ? value : 1;
}

/** Blocs lus depuis le jsonb : ignore ce qui n'est pas exploitable. */
export function parseTextBlocks(value: unknown): DndTextBlock[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => ({ title: asText(item.title), description: asText(item.description) }))
    .filter((b) => b.title.trim() || b.description.trim());
}

function parseEffect(item: Record<string, unknown>): DndFeatureEffect {
  return { title: asText(item.title), description: asText(item.description), resource_cost: isCount(item.resource_cost) ? item.resource_cost : null };
}

const hasText = (block: DndTextBlock) => !!(block.title.trim() || block.description.trim());

/** Effets lus depuis le jsonb : comme les blocs, avec leur coût. */
function parseEffects(value: unknown): DndFeatureEffect[] {
  return Array.isArray(value) ? value.filter(isRecord).map(parseEffect).filter(hasText) : [];
}

/** Options lues depuis le jsonb : comme les effets, avec leurs évolutions. */
function parseOptions(value: unknown): DndFeatureOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => ({ ...parseEffect(item), upgrades: parseUpgrades(item.upgrades) }))
    .filter(hasText);
}

/**
 * Lit la valeur jsonb de la base : ignore ce qui n'est pas une aptitude exploitable.
 * Valeurs par défaut des anciens formats : passive, niveau 1, sans effet ni option.
 * Une aptitude active sans usage valide compte 1 utilisation.
 */
export function parseFeatures(value: unknown): DndFeature[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item): DndFeature => {
      const base = {
        title: asText(item.title),
        description: asText(item.description),
        level: isLevel(item.level) ? item.level : 1,
        spell_ids: parseSpellIds(item),
        effects: parseEffects(item.effects),
        options: parseOptions(item.options),
        upgrades: parseUpgrades(item.upgrades),
      };
      if (item.activation !== "actif") return { ...base, activation: "passif", uses: null, resource_cost: null, recovery: null };
      const recovery = isRecovery(item.recovery) ? item.recovery : "repos_long";
      // Payée en points de ressource : c'est la ressource qui se récupère, pas l'aptitude.
      if (isCount(item.resource_cost)) return { ...base, activation: "actif", uses: null, resource_cost: item.resource_cost, recovery: null };
      return { ...base, activation: "actif", uses: parseUses(item.uses), resource_cost: null, recovery };
    })
    .filter((f) => f.title.trim() || f.description.trim());
}

/** Utilisations lues dans une colonne du tableau d'évolution. */
export function isColumnUses(uses: DndFeatureUses | null): uses is { column: string } {
  return !!uses && typeof uses === "object" && "column" in uses;
}

/** Utilisations égales au modificateur d'une caractéristique. */
export function isAbilityUses(uses: DndFeatureUses | null): uses is { ability: DndAbility } {
  return !!uses && typeof uses === "object" && "ability" in uses;
}

// ── Brouillon ↔ aptitude ───────────────────────────────────────────────

/** Entier entre 1 et `max`, null si vide, NaN si invalide. */
function parseCount(raw: string, max: number): number | null {
  const value = raw.trim();
  if (!value) return null;
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max ? Number(value) : NaN;
}

/** Textes nettoyés ; coût null si vide, NaN si invalide (refusé par validateFeatures). */
function cleanEffect(draft: DndFeatureEffectDraft): DndFeatureEffect {
  return { title: draft.title.trim(), description: draft.description.trim(), resource_cost: parseCount(draft.resourceCost, FEATURE_MAX_USES) };
}

/** Effets à enregistrer : un effet sans texte mais avec un coût est gardé (il lui faut un titre). */
function cleanEffects(effects: DndFeatureEffectDraft[]): DndFeatureEffect[] {
  return effects.map(cleanEffect).filter((e) => e.title || e.description || e.resource_cost !== null);
}

/** Évolutions à enregistrer : triées par niveau, sans celles qui n'ont ni titre, ni description, ni sort. */
function cleanUpgrades(upgrades: DndFeatureUpgradeDraft[]): DndFeatureUpgrade[] {
  const cleaned = upgrades
    .map((u) => ({
      // Le niveau est obligatoire : vide = invalide.
      level: parseCount(u.level, DND_MAX_CHARACTER_LEVEL) ?? NaN,
      title: u.title.trim(),
      description: u.description.trim(),
      spell_ids: u.spell_ids,
    }))
    .filter((u) => u.title || u.description || u.spell_ids.length > 0);
  // Un niveau invalide fausserait le tri ; validateFeatures le refuse de toute façon.
  return cleaned.some((u) => Number.isNaN(u.level)) ? cleaned : sortFeaturesByLevel(cleaned);
}

/** Options à enregistrer : une option sans texte mais avec un coût ou une évolution est gardée (il lui faut un titre). */
function cleanOptions(options: DndFeatureOptionDraft[]): DndFeatureOption[] {
  return options
    .map((o) => ({ ...cleanEffect(o), upgrades: cleanUpgrades(o.upgrades) }))
    .filter((o) => o.title || o.description || o.resource_cost !== null || o.upgrades.length > 0);
}

/** Brouillon → aptitude enregistrée (textes nettoyés, usage vidé pour une aptitude passive). */
function draftToFeature(draft: DndFeatureDraft): DndFeature {
  const base = {
    title: draft.title.trim(),
    description: draft.description.trim(),
    // Le niveau est obligatoire : vide = invalide.
    level: parseCount(draft.level, DND_MAX_CHARACTER_LEVEL) ?? NaN,
    spell_ids: draft.linkSpell ? draft.spell_ids : [],
    effects: cleanEffects(draft.effects),
    options: cleanOptions(draft.options),
    upgrades: cleanUpgrades(draft.upgrades),
  };
  if (draft.activation === "passif") return { ...base, activation: "passif", uses: null, resource_cost: null, recovery: null };
  if (draft.usesMode === "ressource") {
    return { ...base, activation: "actif", uses: null, resource_cost: parseCount(draft.resourceCost, FEATURE_MAX_USES), recovery: null };
  }
  if (draft.usesMode === "tableau") {
    // Colonne manquante : null, signalé par validateFeatures.
    return { ...base, activation: "actif", uses: draft.usesColumn ? { column: draft.usesColumn } : null, resource_cost: null, recovery: draft.recovery };
  }
  if (draft.usesMode === "caracteristique") {
    // Caractéristique manquante : null, signalé par validateFeatures.
    return { ...base, activation: "actif", uses: draft.usesAbility ? { ability: draft.usesAbility } : null, resource_cost: null, recovery: draft.recovery };
  }
  const uses = draft.usesMode === "maitrise" ? "maitrise" : parseCount(draft.uses, FEATURE_MAX_USES);
  return { ...base, activation: "actif", uses, resource_cost: null, recovery: draft.recovery };
}

/** Aptitudes à enregistrer : blocs sans titre, description ni sort retirés. */
export function cleanFeatures(drafts: DndFeatureDraft[]): DndFeature[] {
  return drafts.filter((f) => f.title.trim() || f.description.trim() || f.linkSpell).map(draftToFeature);
}

function usesModeOf(feature: DndFeature): DndFeatureUsesMode {
  if (feature.resource_cost !== null) return "ressource";
  if (isColumnUses(feature.uses)) return "tableau";
  if (isAbilityUses(feature.uses)) return "caracteristique";
  return feature.uses === "maitrise" ? "maitrise" : "nombre";
}

export function featureToDraft(feature: DndFeature): DndFeatureDraft {
  const toEffectDraft = (e: DndFeatureEffect): DndFeatureEffectDraft => ({
    ...createEmptyEffect(),
    title: e.title,
    description: e.description,
    resourceCost: e.resource_cost !== null ? String(e.resource_cost) : "",
  });
  const toUpgradeDraft = (u: DndFeatureUpgrade) => ({ ...createEmptyUpgrade(), ...u, level: String(u.level) });
  return {
    ...createEmptyFeature(),
    title: feature.title,
    description: feature.description,
    level: String(feature.level),
    activation: feature.activation,
    usesMode: usesModeOf(feature),
    uses: typeof feature.uses === "number" ? String(feature.uses) : "1",
    resourceCost: feature.resource_cost !== null ? String(feature.resource_cost) : "1",
    usesColumn: isColumnUses(feature.uses) ? feature.uses.column : null,
    usesAbility: isAbilityUses(feature.uses) ? feature.uses.ability : null,
    recovery: feature.recovery ?? "repos_long",
    linkSpell: feature.spell_ids.length > 0,
    spell_ids: feature.spell_ids,
    effects: feature.effects.map(toEffectDraft),
    options: feature.options.map((o) => ({ ...toEffectDraft(o), upgrades: o.upgrades.map(toUpgradeDraft) })),
    upgrades: feature.upgrades.map(toUpgradeDraft),
  };
}

/**
 * Message d'erreur bloquant pour une liste d'aptitudes, ou null.
 * `noun` désigne une aptitude dans le message sur les titres (« trait spécial », « aptitude »).
 */
export function validateFeatures(drafts: DndFeatureDraft[], noun: string): string | null {
  const features = cleanFeatures(drafts);
  if (features.some((f) => !f.title)) return `Chaque ${noun} doit avoir un titre.`;
  const missingSpell = drafts.find((f) => f.linkSpell && f.spell_ids.length === 0);
  if (missingSpell) return `« ${missingSpell.title.trim() || "Sans titre"} » : choisissez au moins un sort, ou décochez « Relié à un ou plusieurs sorts ».`;
  const untitledEffect = features.find((f) => f.effects.some((e) => !e.title));
  if (untitledEffect) return `« ${untitledEffect.title} » : chaque effet doit avoir un titre.`;
  const untitledOption = features.find((f) => f.options.some((o) => !o.title));
  if (untitledOption) return `« ${untitledOption.title} » : chaque option doit avoir un titre.`;
  const badLevel = features.find((f) => Number.isNaN(f.level));
  if (badLevel) return `« ${badLevel.title} » : le niveau de personnage doit être un entier entre 1 et ${DND_MAX_CHARACTER_LEVEL}.`;
  for (const f of features) {
    const invalid = (upgrades: DndFeatureUpgrade[]) => upgrades.some((u) => Number.isNaN(u.level) || u.level <= f.level);
    const badOption = f.options.find((o) => invalid(o.upgrades));
    if (invalid(f.upgrades) || badOption) {
      const name = invalid(f.upgrades) || !badOption ? `« ${f.title} »` : `« ${f.title} », option « ${badOption.title} »`;
      return f.level >= DND_MAX_CHARACTER_LEVEL
        ? `${name} : une aptitude de niveau ${DND_MAX_CHARACTER_LEVEL} ne peut pas évoluer à un niveau supérieur.`
        : `${name} : chaque niveau supérieur doit être un entier entre ${f.level + 1} et ${DND_MAX_CHARACTER_LEVEL}.`;
    }
  }
  for (const f of features) {
    const effect = f.effects.find((e) => Number.isNaN(e.resource_cost));
    const bad = effect ?? f.options.find((o) => Number.isNaN(o.resource_cost));
    if (bad) {
      return `« ${f.title} », ${effect ? "effet" : "option"} « ${bad.title} » : le coût en points doit être un entier entre 1 et ${FEATURE_MAX_USES}, ou vide.`;
    }
  }
  const badCost = features.find((f) => f.activation === "actif" && Number.isNaN(f.resource_cost));
  if (badCost) return `« ${badCost.title} » : le coût en points doit être un entier entre 1 et ${FEATURE_MAX_USES}.`;
  const missingColumn = drafts.find((d) => d.activation === "actif" && d.usesMode === "tableau" && !d.usesColumn && (d.title.trim() || d.description.trim()));
  if (missingColumn) return `« ${missingColumn.title.trim() || "Sans titre"} » : choisissez la colonne du tableau d'évolution qui donne les utilisations.`;
  const missingAbility = drafts.find(
    (d) => d.activation === "actif" && d.usesMode === "caracteristique" && !d.usesAbility && (d.title.trim() || d.description.trim()),
  );
  if (missingAbility) return `« ${missingAbility.title.trim() || "Sans titre"} » : choisissez la caractéristique qui donne les utilisations.`;
  const badUses = features.find(
    (f) => f.activation === "actif" && f.resource_cost === null && (f.uses === null || Number.isNaN(f.uses)),
  );
  if (badUses) return `« ${badUses.title} » : le nombre d'utilisations doit être un entier entre 1 et ${FEATURE_MAX_USES}.`;
  return null;
}

// ── Affichage ──────────────────────────────────────────────────────────

export function featureRecoveryLabel(recovery: string | null | undefined): string {
  return DND_FEATURE_RECOVERIES.find((r) => r.value === recovery)?.label ?? "";
}

/** « modificateur de Charisme », « modificateur d'Intelligence ». */
function abilityModifierLabel(ability: DndAbility): string {
  const label = DND_ABILITY_LABELS[ability];
  return `modificateur ${/^[AEIOU]/.test(label) ? "d'" : "de "}${label}`;
}

/** « 1 utilisation », « 2 utilisations », « Utilisations : bonus de maîtrise », « Utilisations : modificateur de Charisme (min. 1) ». */
export function formatFeatureUses(uses: DndFeatureUses | null, columns?: DndUsesColumn[]): string {
  if (uses === null) return "";
  if (uses === "maitrise") return "Utilisations : bonus de maîtrise";
  if (isAbilityUses(uses)) return `Utilisations : ${abilityModifierLabel(uses.ability)} (min. 1)`;
  if (isColumnUses(uses)) {
    const label = columns?.find((c) => c.key === uses.column)?.label;
    return label ? `Utilisations : colonne ${label} du tableau` : "Utilisations : selon le tableau d'évolution";
  }
  return `${uses} utilisation${uses > 1 ? "s" : ""}`;
}

/**
 * « Coût : 2 points de sorcellerie » ; au singulier, le premier mot perd son « s » final
 * (« 1 point de sorcellerie »). Sans nom de ressource : « Coût : 2 points ».
 */
export function formatResourceCost(cost: number | null, resourceName?: string | null): string {
  if (cost === null) return "";
  const name = resourceName?.trim().toLowerCase() || "points";
  const label = cost > 1 ? name : name.replace(/^(\S+?)s\b/, "$1");
  return `Coût : ${cost} ${label}`;
}

/** Ce qu'il faut pour décrire l'usage d'une aptitude de classe : ressource et colonnes du tableau. */
export interface DndFeatureUsageContext {
  resourceName?: string | null;
  /** Colonnes du tableau d'évolution, pour nommer celle qui donne les utilisations. */
  usesColumns?: DndUsesColumn[];
}

/** Usage seul, sans « Actif » : « 2 utilisations · Repos long », « Coût : 1 point de ki », « Utilisations : colonne Rages du tableau · … ». */
export function formatFeatureUsageDetail(
  feature: Pick<DndFeature, "activation" | "uses" | "resource_cost" | "recovery">,
  context: DndFeatureUsageContext = {},
): string {
  if (feature.activation === "passif") return "";
  const usage =
    feature.resource_cost !== null ? formatResourceCost(feature.resource_cost, context.resourceName) : formatFeatureUses(feature.uses, context.usesColumns);
  return [usage, featureRecoveryLabel(feature.recovery)].filter(Boolean).join(" · ");
}

/** « Passif » ; « Actif · 2 utilisations · Repos long ». */
export function formatFeatureUsage(
  feature: Pick<DndFeature, "activation" | "uses" | "recovery"> & { resource_cost?: number | null },
  context: DndFeatureUsageContext = {},
): string {
  if (feature.activation === "passif") return "Passif";
  return ["Actif", formatFeatureUsageDetail({ ...feature, resource_cost: feature.resource_cost ?? null }, context)].filter(Boolean).join(" · ");
}

/** Aptitudes triées par niveau (stable : l'ordre de saisie est gardé à niveau égal). */
export function sortFeaturesByLevel<T extends { level: number }>(features: T[]): T[] {
  return features.map((f, i) => ({ f, i })).sort((a, b) => a.f.level - b.f.level || a.i - b.i).map(({ f }) => f);
}
