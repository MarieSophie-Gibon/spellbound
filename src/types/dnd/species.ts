import { parseDecimal } from "@/types/dnd/equipment";
import type { DndFeature, DndFeatureActivation, DndFeatureDraft, DndFeatureRecovery, DndFeatureUses, DndFeatureOption, DndFeatureOptionDraft } from "@/types/dnd/features";
import {
  DND_FEATURE_ACTIVATIONS,
  DND_FEATURE_RECOVERIES,
  DND_MAX_CHARACTER_LEVEL,
  FEATURE_MAX_USES,
  cleanFeatures,
  createEmptyFeature,
  createEmptyOption,
  featureRecoveryLabel,
  featureToDraft,
  formatFeatureUsage,
  formatFeatureUses,
  parseFeatures,
  validateFeatures,
} from "@/types/dnd/features";

export type DndCreatureType =
  | "aberration"
  | "bete"
  | "celeste"
  | "artificiel"
  | "dragon"
  | "elementaire"
  | "fee"
  | "fielon"
  | "geant"
  | "humanoide"
  | "monstruosite"
  | "mort_vivant"
  | "plante"
  | "vase";

export type DndSize = "TP" | "P" | "M" | "G" | "TG" | "Gig";

/** Types de créature, triés par libellé. */
export const DND_CREATURE_TYPES: { value: DndCreatureType; label: string }[] = [
  { value: "aberration", label: "Aberration" },
  { value: "bete", label: "Bête" },
  { value: "celeste", label: "Céleste" },
  { value: "artificiel", label: "Créature artificielle" },
  { value: "dragon", label: "Dragon" },
  { value: "elementaire", label: "Élémentaire" },
  { value: "fee", label: "Fée" },
  { value: "fielon", label: "Fiélon" },
  { value: "geant", label: "Géant" },
  { value: "humanoide", label: "Humanoïde" },
  { value: "monstruosite", label: "Monstruosité" },
  { value: "mort_vivant", label: "Mort-vivant" },
  { value: "plante", label: "Plante" },
  { value: "vase", label: "Vase" },
];

/** Catégories de taille, de la plus petite à la plus grande. */
export const DND_SIZES: { value: DndSize; label: string }[] = [
  { value: "TP", label: "Très petite" },
  { value: "P", label: "Petite" },
  { value: "M", label: "Moyenne" },
  { value: "G", label: "Grande" },
  { value: "TG", label: "Très grande" },
  { value: "Gig", label: "Gigantesque" },
];

export const SPECIES_DEFAULT_SPEED_M = 9;
export const SPECIES_MAX_SPEED_M = 100;
export const SPECIES_SIZE_CHOICE_RULE = "Plusieurs tailles : le joueur choisit lors de la création du personnage.";

// Les traits spéciaux sont des aptitudes du compendium : modèle commun dans features.ts.
export type DndTraitActivation = DndFeatureActivation;
export type DndTraitRecovery = DndFeatureRecovery;
export type DndTraitUses = DndFeatureUses;
export type DndTraitOption = DndFeatureOption;
export type DndTraitOptionDraft = DndFeatureOptionDraft;
export type DndSpeciesTrait = DndFeature;
export type DndSpeciesTraitDraft = DndFeatureDraft;

export {
  DND_FEATURE_ACTIVATIONS as DND_TRAIT_ACTIVATIONS,
  DND_FEATURE_RECOVERIES as DND_TRAIT_RECOVERIES,
  DND_MAX_CHARACTER_LEVEL,
  FEATURE_MAX_USES as TRAIT_MAX_USES,
  createEmptyFeature as createEmptyTrait,
  createEmptyOption as createEmptyTraitOption,
  parseFeatures as parseSpeciesTraits,
  cleanFeatures as cleanSpeciesTraits,
  featureToDraft as traitToDraft,
  featureRecoveryLabel as traitRecoveryLabel,
  formatFeatureUses as formatTraitUses,
  formatFeatureUsage as formatTraitUsage,
};

export interface DndSpecies {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  creature_type: DndCreatureType;
  sizes: DndSize[];
  speed_m: number;
  traits: DndSpeciesTrait[];
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

/** État du formulaire (wizard) de création / édition d'une espèce. */
export interface DndSpeciesDraft {
  id?: string;
  name: string;
  description: string;
  image_url: string | null;
  creature_type: DndCreatureType;
  sizes: DndSize[];
  /** Saisie libre, virgule acceptée. */
  speed: string;
  traits: DndSpeciesTraitDraft[];
  source_book: string;
}

export function creatureTypeLabel(type: string | null | undefined): string {
  if (!type) return "";
  return DND_CREATURE_TYPES.find((t) => t.value === type)?.label ?? type;
}

export function sizeLabel(size: string): string {
  return DND_SIZES.find((s) => s.value === size)?.label ?? size;
}

/** Tailles dans l'ordre croissant, sans doublon ni valeur inconnue. */
export function sortSizes(sizes: readonly string[]): DndSize[] {
  return DND_SIZES.map((s) => s.value).filter((s) => sizes.includes(s));
}

/** « Moyenne » ; « Petite ou Moyenne (au choix) ». */
export function formatSizes(sizes: readonly string[]): string {
  const labels = sortSizes(sizes).map(sizeLabel);
  if (labels.length <= 1) return labels[0] ?? "";
  return `${labels.slice(0, -1).join(", ")} ou ${labels[labels.length - 1]} (au choix)`;
}

export function formatSpeed(speed: number | null | undefined): string {
  if (speed === null || speed === undefined) return "";
  return `${speed.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} m`;
}

export function createEmptySpeciesDraft(): DndSpeciesDraft {
  return {
    name: "",
    description: "",
    image_url: null,
    creature_type: "humanoide",
    sizes: ["M"],
    speed: String(SPECIES_DEFAULT_SPEED_M),
    traits: [createEmptyFeature()],
    source_book: "",
  };
}

export function speciesToDraft(species: DndSpecies): DndSpeciesDraft {
  return {
    id: species.id,
    name: species.name,
    description: species.description ?? "",
    image_url: species.image_url,
    creature_type: species.creature_type,
    sizes: sortSizes(species.sizes),
    speed: species.speed_m.toLocaleString("fr-FR", { maximumFractionDigits: 1, useGrouping: false }),
    traits: species.traits.length ? species.traits.map(featureToDraft) : [createEmptyFeature()],
    source_book: species.source_book ?? "",
  };
}

/** Message d'erreur bloquant pour l'étape « Espèce ». */
export function validateSpeciesIdentity(draft: DndSpeciesDraft): string | null {
  if (!draft.name.trim()) return "Le nom de l'espèce est obligatoire.";
  return null;
}

/** Message d'erreur bloquant pour l'étape « Traits d'espèce ». */
export function validateSpeciesBasics(draft: DndSpeciesDraft): string | null {
  if (!DND_CREATURE_TYPES.some((t) => t.value === draft.creature_type)) return "Choisissez un type de créature.";
  if (sortSizes(draft.sizes).length === 0) return "Choisissez au moins une catégorie de taille.";
  const speed = parseDecimal(draft.speed);
  if (speed === null) return "La vitesse est obligatoire (ex : 9).";
  if (Number.isNaN(speed) || speed > SPECIES_MAX_SPEED_M) return `La vitesse doit être un nombre en mètres, entre 0 et ${SPECIES_MAX_SPEED_M} (ex : 9 ou 10,5).`;
  return null;
}

/** Message d'erreur bloquant pour l'étape « Traits spéciaux ». */
export function validateSpeciesTraits(draft: DndSpeciesDraft): string | null {
  return validateFeatures(draft.traits, "trait spécial");
}

/** Message d'erreur bloquant pour l'enregistrement, ou null si le brouillon est valide. */
export function validateSpeciesDraft(draft: DndSpeciesDraft): string | null {
  return validateSpeciesIdentity(draft) ?? validateSpeciesBasics(draft) ?? validateSpeciesTraits(draft);
}

/** Colonnes à enregistrer (sans campagne ni horodatage). Le brouillon doit être valide. */
export function speciesDraftToPayload(draft: DndSpeciesDraft) {
  const trimOrNull = (value: string) => value.trim() || null;
  return {
    name: draft.name.trim(),
    description: trimOrNull(draft.description),
    image_url: draft.image_url,
    creature_type: draft.creature_type,
    sizes: sortSizes(draft.sizes),
    speed_m: parseDecimal(draft.speed) ?? SPECIES_DEFAULT_SPEED_M,
    traits: cleanFeatures(draft.traits),
    source_book: trimOrNull(draft.source_book),
  };
}
