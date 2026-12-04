import { parseDecimal } from "@/types/dnd/equipment";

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

export type DndTraitActivation = "passif" | "actif";
export type DndTraitRecovery = "repos_court" | "repos_long";
/** Nombre d'utilisations d'un trait actif : fixe, ou égal au bonus de maîtrise. */
export type DndTraitUses = number | "maitrise";

export const DND_TRAIT_ACTIVATIONS: { value: DndTraitActivation; label: string }[] = [
  { value: "passif", label: "Passif" },
  { value: "actif", label: "Actif" },
];

export const DND_TRAIT_RECOVERIES: { value: DndTraitRecovery; label: string }[] = [
  { value: "repos_court", label: "Repos court ou long" },
  { value: "repos_long", label: "Repos long" },
];

export const TRAIT_MAX_USES = 99;
export const DND_MAX_CHARACTER_LEVEL = 20;

/** Une option au choix proposée par un trait (ex. « Ailes célestes » pour Révélation céleste). */
export interface DndTraitOption {
  title: string;
  description: string;
}

/** Option en cours d'édition : `key` sert uniquement de clé React stable. */
export interface DndTraitOptionDraft extends DndTraitOption {
  key: string;
}

/** Un trait spécial de l'espèce, tel qu'enregistré (colonne jsonb `traits`). */
export interface DndSpeciesTrait {
  title: string;
  description: string;
  /** Niveau de personnage à partir duquel le trait s'applique (1 à 20). */
  level: number;
  activation: DndTraitActivation;
  /** Trait actif uniquement ; null pour un trait passif. */
  uses: DndTraitUses | null;
  /** Trait actif uniquement ; null pour un trait passif. */
  recovery: DndTraitRecovery | null;
  /** Sort du compendium accordé par le trait (dnd_spells.id), ou null. */
  spell_id: string | null;
  /** Options au choix, dans l'ordre de saisie (vide si le trait n'en propose pas). */
  options: DndTraitOption[];
}

/** Trait en cours d'édition : `key` sert uniquement de clé React stable. */
export interface DndSpeciesTraitDraft {
  key: string;
  title: string;
  description: string;
  /** Saisie libre du niveau de personnage. */
  level: string;
  activation: DndTraitActivation;
  usesMode: "nombre" | "maitrise";
  /** Saisie libre du nombre d'utilisations (mode « nombre »). */
  uses: string;
  recovery: DndTraitRecovery;
  /** Case « Relié à un sort » : sans elle, `spell_id` est ignoré à l'enregistrement. */
  linkSpell: boolean;
  spell_id: string | null;
  options: DndTraitOptionDraft[];
}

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

let traitKeySeq = 0;

export function createEmptyTrait(): DndSpeciesTraitDraft {
  traitKeySeq += 1;
  return { key: `trait-${traitKeySeq}`, title: "", description: "", level: "1", activation: "passif", usesMode: "nombre", uses: "1", recovery: "repos_long", linkSpell: false, spell_id: null, options: [] };
}

let optionKeySeq = 0;

export function createEmptyTraitOption(): DndTraitOptionDraft {
  optionKeySeq += 1;
  return { key: `option-${optionKeySeq}`, title: "", description: "" };
}

/** Options lues depuis le jsonb : ignore ce qui n'est pas une option exploitable. */
function readOptions(value: unknown): DndTraitOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      title: typeof item.title === "string" ? item.title : "",
      description: typeof item.description === "string" ? item.description : "",
    }))
    .filter((o) => o.title.trim() || o.description.trim());
}

/** Options à enregistrer : textes nettoyés, options entièrement vides retirées. */
function cleanOptions(options: DndTraitOption[]): DndTraitOption[] {
  return options.map((o) => ({ title: o.title.trim(), description: o.description.trim() })).filter((o) => o.title || o.description);
}

const isRecovery = (value: unknown): value is DndTraitRecovery => DND_TRAIT_RECOVERIES.some((r) => r.value === value);

/** Utilisations valides, ou null : entier entre 1 et TRAIT_MAX_USES, ou « maitrise ». */
function readUses(value: unknown): DndTraitUses | null {
  if (value === "maitrise") return "maitrise";
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= TRAIT_MAX_USES ? value : null;
}

const isLevel = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= DND_MAX_CHARACTER_LEVEL;

/**
 * Lit la valeur jsonb de la base : ignore ce qui n'est pas un trait exploitable.
 * Un trait sans activation (ancien format { title, description }) est passif ; sans niveau, il est de niveau 1.
 */
export function parseSpeciesTraits(value: unknown): DndSpeciesTrait[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item): DndSpeciesTrait => {
      const title = typeof item.title === "string" ? item.title : "";
      const description = typeof item.description === "string" ? item.description : "";
      const level = isLevel(item.level) ? item.level : 1;
      const spell_id = typeof item.spell_id === "string" && item.spell_id ? item.spell_id : null;
      const options = readOptions(item.options);
      if (item.activation !== "actif") return { title, description, level, activation: "passif", uses: null, recovery: null, spell_id, options };
      return {
        title,
        description,
        level,
        activation: "actif",
        uses: readUses(item.uses) ?? 1,
        recovery: isRecovery(item.recovery) ? item.recovery : "repos_long",
        spell_id,
        options,
      };
    })
    .filter((t) => t.title.trim() || t.description.trim());
}

/** Utilisations saisies : entier, « maitrise », null si vide, NaN si invalide. */
function draftUses(trait: DndSpeciesTraitDraft): DndTraitUses | null {
  if (trait.usesMode === "maitrise") return "maitrise";
  const raw = trait.uses.trim();
  if (!raw) return null;
  return /^\d+$/.test(raw) && Number(raw) >= 1 && Number(raw) <= TRAIT_MAX_USES ? Number(raw) : NaN;
}

/** Niveau saisi : entier entre 1 et 20, NaN si invalide (vide = invalide). */
function draftLevel(trait: DndSpeciesTraitDraft): number {
  const raw = trait.level.trim();
  return /^\d+$/.test(raw) && isLevel(Number(raw)) ? Number(raw) : NaN;
}

/** Sort lié à enregistrer : seulement si la case « Relié à un sort » est cochée. */
function draftSpellId(trait: DndSpeciesTraitDraft): string | null {
  return trait.linkSpell ? trait.spell_id : null;
}

/** Brouillon → trait enregistré (textes nettoyés, usage vidé pour un trait passif). */
function draftToTrait(trait: DndSpeciesTraitDraft): DndSpeciesTrait {
  const base = { title: trait.title.trim(), description: trait.description.trim(), level: draftLevel(trait), spell_id: draftSpellId(trait), options: cleanOptions(trait.options) };
  if (trait.activation === "passif") return { ...base, activation: "passif", uses: null, recovery: null };
  return { ...base, activation: "actif", uses: draftUses(trait), recovery: trait.recovery };
}

/** Traits à enregistrer : textes nettoyés, blocs sans titre, description ni sort retirés. */
export function cleanSpeciesTraits(traits: DndSpeciesTraitDraft[]): DndSpeciesTrait[] {
  return traits.filter((t) => t.title.trim() || t.description.trim() || t.linkSpell).map(draftToTrait);
}

export function traitToDraft(trait: DndSpeciesTrait): DndSpeciesTraitDraft {
  return {
    ...createEmptyTrait(),
    title: trait.title,
    description: trait.description,
    level: String(trait.level),
    activation: trait.activation,
    usesMode: trait.uses === "maitrise" ? "maitrise" : "nombre",
    uses: typeof trait.uses === "number" ? String(trait.uses) : "1",
    recovery: trait.recovery ?? "repos_long",
    linkSpell: !!trait.spell_id,
    spell_id: trait.spell_id,
    options: trait.options.map((o) => ({ ...createEmptyTraitOption(), ...o })),
  };
}

export function traitRecoveryLabel(recovery: string | null | undefined): string {
  return DND_TRAIT_RECOVERIES.find((r) => r.value === recovery)?.label ?? "";
}

/** « 1 utilisation », « 2 utilisations », « Utilisations : bonus de maîtrise ». */
export function formatTraitUses(uses: DndTraitUses | null): string {
  if (uses === null) return "";
  if (uses === "maitrise") return "Utilisations : bonus de maîtrise";
  return `${uses} utilisation${uses > 1 ? "s" : ""}`;
}

/** « Passif » ; « Actif · 2 utilisations · Repos long ». */
export function formatTraitUsage(trait: Pick<DndSpeciesTrait, "activation" | "uses" | "recovery">): string {
  if (trait.activation === "passif") return "Passif";
  return ["Actif", formatTraitUses(trait.uses), traitRecoveryLabel(trait.recovery)].filter(Boolean).join(" · ");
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
    traits: [createEmptyTrait()],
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
    traits: species.traits.length ? species.traits.map(traitToDraft) : [createEmptyTrait()],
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
  const traits = cleanSpeciesTraits(draft.traits);
  if (traits.some((t) => !t.title)) return "Chaque trait spécial doit avoir un titre.";
  const missingSpell = draft.traits.find((t) => t.linkSpell && !t.spell_id);
  if (missingSpell) return `« ${missingSpell.title.trim() || "Trait sans titre"} » : choisissez le sort lié, ou décochez « Relié à un sort ».`;
  const untitledOption = traits.find((t) => t.options.some((o) => !o.title));
  if (untitledOption) return `« ${untitledOption.title} » : chaque option doit avoir un titre.`;
  const badLevel = traits.find((t) => Number.isNaN(t.level));
  if (badLevel) return `« ${badLevel.title} » : le niveau de personnage doit être un entier entre 1 et ${DND_MAX_CHARACTER_LEVEL}.`;
  const invalid = traits.find((t) => t.activation === "actif" && (t.uses === null || Number.isNaN(t.uses)));
  if (invalid) return `« ${invalid.title} » : le nombre d'utilisations doit être un entier entre 1 et ${TRAIT_MAX_USES}.`;
  return null;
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
    traits: cleanSpeciesTraits(draft.traits),
    source_book: trimOrNull(draft.source_book),
  };
}
