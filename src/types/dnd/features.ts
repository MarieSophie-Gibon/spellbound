/**
 * Aptitudes du compendium D&D, communes aux traits d'espèce, aux aptitudes de classe
 * et aux aptitudes de sous-classe : niveau, passif / actif, utilisations ou coût en
 * points de ressource, récupération, sort lié, effets et options au choix.
 * Stockées en jsonb : [{ title, description, level, activation, uses, resource_cost,
 * recovery, spell_id, effects, options }].
 */

export type DndFeatureActivation = "passif" | "actif";
/** « repos_long_partiel » : une utilisation revient à chaque repos court, toutes au repos long. */
export type DndFeatureRecovery = "repos_court" | "repos_long" | "repos_long_partiel";
/**
 * Nombre d'utilisations d'une aptitude active : fixe, égal au bonus de maîtrise, ou lu dans
 * une colonne du tableau d'évolution de la classe au niveau du personnage (ex. colonne Rages).
 */
export type DndFeatureUses = number | "maitrise" | { column: string };
/** Comment se mesure l'usage d'une aptitude active. */
export type DndFeatureUsesMode = "nombre" | "maitrise" | "tableau" | "ressource";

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

/** Bloc titre + description : effet d'une aptitude, ou option au choix. */
export interface DndTextBlock {
  title: string;
  description: string;
}

/** Bloc en cours d'édition : `key` sert uniquement de clé React stable. */
export interface DndTextBlockDraft extends DndTextBlock {
  key: string;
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
  /** Sort du compendium accordé par l'aptitude (dnd_spells.id), ou null. */
  spell_id: string | null;
  /** Effets, qui s'appliquent tous (vide si aucun). */
  effects: DndTextBlock[];
  /** Options au choix, dans l'ordre de saisie (vide si aucune). */
  options: DndTextBlock[];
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
  recovery: DndFeatureRecovery;
  /** Case « Relié à un sort » : sans elle, `spell_id` est ignoré à l'enregistrement. */
  linkSpell: boolean;
  spell_id: string | null;
  effects: DndTextBlockDraft[];
  options: DndTextBlockDraft[];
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
    recovery: "repos_long",
    linkSpell: false,
    spell_id: null,
    effects: [],
    options: [],
  };
}

let blockKeySeq = 0;

export function createEmptyTextBlock(): DndTextBlockDraft {
  blockKeySeq += 1;
  return { key: `block-${blockKeySeq}`, title: "", description: "" };
}

// ── Lecture depuis la base ─────────────────────────────────────────────

const isRecord = (item: unknown): item is Record<string, unknown> => !!item && typeof item === "object";
const asText = (value: unknown): string => (typeof value === "string" ? value : "");
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= FEATURE_MAX_USES;
const isLevel = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= DND_MAX_CHARACTER_LEVEL;
const isRecovery = (value: unknown): value is DndFeatureRecovery => DND_FEATURE_RECOVERIES.some((r) => r.value === value);

/** Blocs lus depuis le jsonb : ignore ce qui n'est pas exploitable. */
export function parseTextBlocks(value: unknown): DndTextBlock[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => ({ title: asText(item.title), description: asText(item.description) }))
    .filter((b) => b.title.trim() || b.description.trim());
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
        spell_id: typeof item.spell_id === "string" && item.spell_id ? item.spell_id : null,
        effects: parseTextBlocks(item.effects),
        options: parseTextBlocks(item.options),
      };
      if (item.activation !== "actif") return { ...base, activation: "passif", uses: null, resource_cost: null, recovery: null };
      const recovery = isRecovery(item.recovery) ? item.recovery : "repos_long";
      // Payée en points de ressource : c'est la ressource qui se récupère, pas l'aptitude.
      if (isCount(item.resource_cost)) return { ...base, activation: "actif", uses: null, resource_cost: item.resource_cost, recovery: null };
      const column = isRecord(item.uses) && typeof item.uses.column === "string" && item.uses.column ? item.uses.column : null;
      const uses: DndFeatureUses = column ? { column } : item.uses === "maitrise" ? "maitrise" : isCount(item.uses) ? item.uses : 1;
      return { ...base, activation: "actif", uses, resource_cost: null, recovery };
    })
    .filter((f) => f.title.trim() || f.description.trim());
}

/** Utilisations lues dans une colonne du tableau d'évolution. */
export function isColumnUses(uses: DndFeatureUses | null): uses is { column: string } {
  return !!uses && typeof uses === "object";
}

// ── Brouillon ↔ aptitude ───────────────────────────────────────────────

/** Entier entre 1 et `max`, null si vide, NaN si invalide. */
function parseCount(raw: string, max: number): number | null {
  const value = raw.trim();
  if (!value) return null;
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= max ? Number(value) : NaN;
}

/** Blocs à enregistrer : textes nettoyés, blocs entièrement vides retirés. */
function cleanTextBlocks(blocks: DndTextBlock[]): DndTextBlock[] {
  return blocks.map((b) => ({ title: b.title.trim(), description: b.description.trim() })).filter((b) => b.title || b.description);
}

/** Brouillon → aptitude enregistrée (textes nettoyés, usage vidé pour une aptitude passive). */
function draftToFeature(draft: DndFeatureDraft): DndFeature {
  const base = {
    title: draft.title.trim(),
    description: draft.description.trim(),
    // Le niveau est obligatoire : vide = invalide.
    level: parseCount(draft.level, DND_MAX_CHARACTER_LEVEL) ?? NaN,
    spell_id: draft.linkSpell ? draft.spell_id : null,
    effects: cleanTextBlocks(draft.effects),
    options: cleanTextBlocks(draft.options),
  };
  if (draft.activation === "passif") return { ...base, activation: "passif", uses: null, resource_cost: null, recovery: null };
  if (draft.usesMode === "ressource") {
    return { ...base, activation: "actif", uses: null, resource_cost: parseCount(draft.resourceCost, FEATURE_MAX_USES), recovery: null };
  }
  if (draft.usesMode === "tableau") {
    // Colonne manquante : null, signalé par validateFeatures.
    return { ...base, activation: "actif", uses: draft.usesColumn ? { column: draft.usesColumn } : null, resource_cost: null, recovery: draft.recovery };
  }
  const uses = draft.usesMode === "maitrise" ? "maitrise" : parseCount(draft.uses, FEATURE_MAX_USES);
  return { ...base, activation: "actif", uses, resource_cost: null, recovery: draft.recovery };
}

/** Aptitudes à enregistrer : blocs sans titre, description ni sort retirés. */
export function cleanFeatures(drafts: DndFeatureDraft[]): DndFeature[] {
  return drafts.filter((f) => f.title.trim() || f.description.trim() || f.linkSpell).map(draftToFeature);
}

export function featureToDraft(feature: DndFeature): DndFeatureDraft {
  const toBlockDraft = (b: DndTextBlock) => ({ ...createEmptyTextBlock(), ...b });
  return {
    ...createEmptyFeature(),
    title: feature.title,
    description: feature.description,
    level: String(feature.level),
    activation: feature.activation,
    usesMode: feature.resource_cost !== null ? "ressource" : isColumnUses(feature.uses) ? "tableau" : feature.uses === "maitrise" ? "maitrise" : "nombre",
    uses: typeof feature.uses === "number" ? String(feature.uses) : "1",
    resourceCost: feature.resource_cost !== null ? String(feature.resource_cost) : "1",
    usesColumn: isColumnUses(feature.uses) ? feature.uses.column : null,
    recovery: feature.recovery ?? "repos_long",
    linkSpell: !!feature.spell_id,
    spell_id: feature.spell_id,
    effects: feature.effects.map(toBlockDraft),
    options: feature.options.map(toBlockDraft),
  };
}

/**
 * Message d'erreur bloquant pour une liste d'aptitudes, ou null.
 * `noun` désigne une aptitude dans le message sur les titres (« trait spécial », « aptitude »).
 */
export function validateFeatures(drafts: DndFeatureDraft[], noun: string): string | null {
  const features = cleanFeatures(drafts);
  if (features.some((f) => !f.title)) return `Chaque ${noun} doit avoir un titre.`;
  const missingSpell = drafts.find((f) => f.linkSpell && !f.spell_id);
  if (missingSpell) return `« ${missingSpell.title.trim() || "Sans titre"} » : choisissez le sort lié, ou décochez « Relié à un sort ».`;
  const untitledEffect = features.find((f) => f.effects.some((e) => !e.title));
  if (untitledEffect) return `« ${untitledEffect.title} » : chaque effet doit avoir un titre.`;
  const untitledOption = features.find((f) => f.options.some((o) => !o.title));
  if (untitledOption) return `« ${untitledOption.title} » : chaque option doit avoir un titre.`;
  const badLevel = features.find((f) => Number.isNaN(f.level));
  if (badLevel) return `« ${badLevel.title} » : le niveau de personnage doit être un entier entre 1 et ${DND_MAX_CHARACTER_LEVEL}.`;
  const badCost = features.find((f) => f.activation === "actif" && Number.isNaN(f.resource_cost));
  if (badCost) return `« ${badCost.title} » : le coût en points doit être un entier entre 1 et ${FEATURE_MAX_USES}.`;
  const missingColumn = drafts.find((d) => d.activation === "actif" && d.usesMode === "tableau" && !d.usesColumn && (d.title.trim() || d.description.trim()));
  if (missingColumn) return `« ${missingColumn.title.trim() || "Sans titre"} » : choisissez la colonne du tableau d'évolution qui donne les utilisations.`;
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

/** « 1 utilisation », « 2 utilisations », « Utilisations : bonus de maîtrise ». */
export function formatFeatureUses(uses: DndFeatureUses | null, columns?: DndUsesColumn[]): string {
  if (uses === null) return "";
  if (uses === "maitrise") return "Utilisations : bonus de maîtrise";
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
