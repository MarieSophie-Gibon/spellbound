import type { DndAbility } from "@/types/dnd/compendium";
import type { DndTextBlock, DndTextBlockDraft } from "@/types/dnd/features";
import { DEFAULT_FRAMES, type DndImageFrame } from "@/types/dnd/imageFrame";
import { createEmptyTextBlock, parseTextBlocks } from "@/types/dnd/features";
import type { DndCreatureType, DndSize } from "@/types/dnd/species";
import { DND_CREATURE_TYPES, DND_SIZES, creatureTypeLabel } from "@/types/dnd/species";

// ── Référentiels ───────────────────────────────────────────────────────

export const DND_ABILITIES: { value: DndAbility; label: string }[] = [
  { value: "FOR", label: "Force" },
  { value: "DEX", label: "Dextérité" },
  { value: "CON", label: "Constitution" },
  { value: "INT", label: "Intelligence" },
  { value: "SAG", label: "Sagesse" },
  { value: "CHA", label: "Charisme" },
];

export type DndAbilityScores = Record<DndAbility, number>;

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

/** Compétences et caractéristique associée, triées par libellé. */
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

export type DndAlignment =
  | "loyal_bon"
  | "neutre_bon"
  | "chaotique_bon"
  | "loyal_neutre"
  | "neutre"
  | "chaotique_neutre"
  | "loyal_mauvais"
  | "neutre_mauvais"
  | "chaotique_mauvais"
  | "non_aligne"
  | "tout_alignement";

export const DND_ALIGNMENTS: { value: DndAlignment; label: string }[] = [
  { value: "loyal_bon", label: "Loyal Bon" },
  { value: "neutre_bon", label: "Neutre Bon" },
  { value: "chaotique_bon", label: "Chaotique Bon" },
  { value: "loyal_neutre", label: "Loyal Neutre" },
  { value: "neutre", label: "Neutre" },
  { value: "chaotique_neutre", label: "Chaotique Neutre" },
  { value: "loyal_mauvais", label: "Loyal Mauvais" },
  { value: "neutre_mauvais", label: "Neutre Mauvais" },
  { value: "chaotique_mauvais", label: "Chaotique Mauvais" },
  { value: "non_aligne", label: "Non aligné" },
  { value: "tout_alignement", label: "Tout alignement" },
];

/**
 * Facteurs de puissance, avec leurs points d'expérience. `proficiency` (maîtrise implicite du FP)
 * ne sert qu'à proposer un bonus quand on coche un jet de sauvegarde ou une compétence.
 */
export const DND_CHALLENGE_RATINGS: { value: string; xp: number; proficiency: number }[] = [
  { value: "0", xp: 10, proficiency: 2 },
  { value: "1/8", xp: 25, proficiency: 2 },
  { value: "1/4", xp: 50, proficiency: 2 },
  { value: "1/2", xp: 100, proficiency: 2 },
  ...[
    200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900, 7200, 8400, 10000, 11500, 13000, 15000, 18000, 20000, 22000, 25000, 33000, 41000,
    50000, 62000, 75000, 90000, 105000, 120000, 135000, 155000,
  ].map((xp, i) => ({ value: String(i + 1), xp, proficiency: 2 + Math.floor(i / 4) })),
];

export const ABILITY_MIN = 1;
export const ABILITY_MAX = 30;
export const ARMOR_CLASS_MAX = 40;
export const HIT_POINTS_MAX = 9999;
/** Bonus d'un jet de sauvegarde ou d'une compétence, en valeur absolue. */
export const SKILL_BONUS_MAX = 30;

// ── Modèle ─────────────────────────────────────────────────────────────

export interface DndMonster {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  /** Cadrage de l'illustration dans la carte. */
  card_frame: DndImageFrame;
  /** Cadrage du jeton de battlemap. */
  token_frame: DndImageFrame;
  creature_type: DndCreatureType;
  size: DndSize;
  alignment: DndAlignment | null;
  armor_class: number;
  /** Bonus d'initiative. */
  initiative: number;
  hit_points: number;
  hit_dice: string | null;
  speed: string | null;
  abilities: DndAbilityScores;
  /** Jets de sauvegarde maîtrisés : bonus total. */
  saving_throws: Partial<Record<DndAbility, number>>;
  /** Compétences maîtrisées : bonus total. */
  skills: Partial<Record<DndSkill, number>>;
  senses: string | null;
  languages: string | null;
  challenge_rating: string;
  vulnerabilities: string | null;
  resistances: string | null;
  immunities: string | null;
  traits: DndTextBlock[];
  actions: DndTextBlock[];
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

/** État du formulaire (wizard) : les nombres sont saisis en texte. */
export interface DndMonsterDraft {
  id?: string;
  name: string;
  description: string;
  image_url: string | null;
  card_frame: DndImageFrame;
  token_frame: DndImageFrame;
  creature_type: DndCreatureType;
  /** PNJ uniquement : espèce du compendium (dnd_species.id). Toujours null pour un monstre. */
  species_id: string | null;
  /** PNJ uniquement : espèce saisie librement (absente du compendium) ; ignorée si `species_id` est choisi. */
  species_name: string;
  /** PNJ uniquement : historique (passé, motivations). Toujours vide pour un monstre. */
  backstory: string;
  size: DndSize;
  alignment: DndAlignment | null;
  armor_class: string;
  /** Vide = modificateur de DEX. */
  initiative: string;
  hit_points: string;
  hit_dice: string;
  speed: string;
  abilities: Record<DndAbility, string>;
  /** Présent = maîtrisé ; valeur = bonus saisi (« +5 »). */
  saving_throws: Partial<Record<DndAbility, string>>;
  skills: Partial<Record<DndSkill, string>>;
  senses: string;
  languages: string;
  challenge_rating: string;
  vulnerabilities: string;
  resistances: string;
  immunities: string;
  traits: DndTextBlockDraft[];
  actions: DndTextBlockDraft[];
  source_book: string;
}

// ── Calculs et affichage ───────────────────────────────────────────────

export function abilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** « +3 », « −1 », « +0 ». */
export function formatBonus(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

/** « 14 (+2) ». */
export function formatAbilityScore(score: number): string {
  return `${score} (${formatBonus(abilityModifier(score))})`;
}

export function challengeRatingInfo(cr: string) {
  return DND_CHALLENGE_RATINGS.find((c) => c.value === cr) ?? null;
}

/** Maîtrise implicite d'un facteur de puissance (pour préremplir les bonus). */
export function proficiencyForChallenge(cr: string): number {
  return challengeRatingInfo(cr)?.proficiency ?? 2;
}

/** « 2 (450 PX) ». */
export function formatChallengeRating(cr: string): string {
  const info = challengeRatingInfo(cr);
  return info ? `${cr} (${info.xp.toLocaleString("fr-FR")} PX)` : cr;
}

export function alignmentLabel(alignment: string | null | undefined): string {
  if (!alignment) return "";
  return DND_ALIGNMENTS.find((a) => a.value === alignment)?.label ?? alignment;
}

export function skillLabel(skill: string): string {
  return DND_SKILLS.find((s) => s.value === skill)?.label ?? skill;
}

/** « Bête de taille G ». */
export function formatTypeAndSize(type: string, size: string): string {
  return `${creatureTypeLabel(type)} de taille ${size}`;
}

/** « Bête de taille G, non aligné » ; avec une espèce (PNJ) : « Humanoïde (Elfe) de taille M, neutre ». */
export function formatMonsterSubtitle(monster: Pick<DndMonster, "creature_type" | "size" | "alignment">, speciesName?: string | null): string {
  const alignment = alignmentLabel(monster.alignment);
  const type = speciesName ? `${creatureTypeLabel(monster.creature_type)} (${speciesName})` : creatureTypeLabel(monster.creature_type);
  return [`${type} de taille ${monster.size}`, alignment.toLowerCase()].filter(Boolean).join(", ");
}

/** « +2 (12) » : bonus d'initiative et score passif (10 + bonus). */
export function formatInitiative(bonus: number): string {
  return `${formatBonus(bonus)} (${10 + bonus})`;
}

/** Bonus du jet de sauvegarde : bonus maîtrisé s'il existe, sinon le modificateur. */
export function savingThrowBonus(monster: Pick<DndMonster, "abilities" | "saving_throws">, ability: DndAbility): number {
  return monster.saving_throws[ability] ?? abilityModifier(monster.abilities[ability]);
}

/** « 45 (6d10 + 12) ». */
export function formatHitPoints(monster: Pick<DndMonster, "hit_points" | "hit_dice">): string {
  return monster.hit_dice ? `${monster.hit_points} (${monster.hit_dice})` : String(monster.hit_points);
}

/** « Dex +5, Sag +3 », dans l'ordre des caractéristiques. */
export function formatSavingThrows(saves: Partial<Record<DndAbility, number>>): string {
  return DND_ABILITIES.filter((a) => saves[a.value] !== undefined)
    .map((a) => `${a.value} ${formatBonus(saves[a.value]!)}`)
    .join(", ");
}

/** « Discrétion +6, Perception +4 », par ordre alphabétique. */
export function formatSkills(skills: Partial<Record<DndSkill, number>>): string {
  return DND_SKILLS.filter((s) => skills[s.value] !== undefined)
    .map((s) => `${s.label} ${formatBonus(skills[s.value]!)}`)
    .join(", ");
}

/**
 * Monstres regroupés par type de créature, pour la navigation : types dans l'ordre alphabétique
 * de leur libellé, monstres par nom ; les types sans monstre sont omis.
 */
export function groupMonstersByType<M extends Pick<DndMonster, "creature_type" | "name">>(
  monsters: M[],
): { type: DndCreatureType; label: string; monsters: M[] }[] {
  return DND_CREATURE_TYPES.map(({ value, label }) => ({
    type: value,
    label,
    monsters: monsters.filter((m) => m.creature_type === value).sort((a, b) => a.name.localeCompare(b.name, "fr")),
  })).filter((g) => g.monsters.length > 0);
}

// ── Lecture depuis la base ─────────────────────────────────────────────

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const isInt = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value);

export function parseAbilities(value: unknown): DndAbilityScores {
  const raw = isRecord(value) ? value : {};
  const scores = {} as DndAbilityScores;
  for (const { value: ability } of DND_ABILITIES) {
    const score = raw[ability];
    scores[ability] = isInt(score) && score >= ABILITY_MIN && score <= ABILITY_MAX ? score : 10;
  }
  return scores;
}

/** Bonus indexés par clé connue : ignore les clés inconnues et les valeurs non entières. */
function parseBonuses<K extends string>(value: unknown, keys: readonly K[]): Partial<Record<K, number>> {
  if (!isRecord(value)) return {};
  const result: Partial<Record<K, number>> = {};
  for (const key of keys) {
    const bonus = value[key];
    if (isInt(bonus)) result[key] = bonus;
  }
  return result;
}

export const parseSavingThrows = (value: unknown) => parseBonuses(value, DND_ABILITIES.map((a) => a.value));
export const parseSkills = (value: unknown) => parseBonuses(value, DND_SKILLS.map((s) => s.value));
export { parseTextBlocks as parseMonsterBlocks };

export function isCreatureType(value: unknown): value is DndCreatureType {
  return DND_CREATURE_TYPES.some((t) => t.value === value);
}

export function isSize(value: unknown): value is DndSize {
  return DND_SIZES.some((s) => s.value === value);
}

export function isAlignment(value: unknown): value is DndAlignment {
  return DND_ALIGNMENTS.some((a) => a.value === value);
}

// ── Brouillon ──────────────────────────────────────────────────────────

const DEFAULT_CR = "1";

/** Bloc de statistiques d'un monstre du bestiaire ou d'un PNJ de campagne (mêmes champs). */
export type DndStatBlockKind = "monster" | "npc";

export function createEmptyMonsterDraft(kind: DndStatBlockKind = "monster"): DndMonsterDraft {
  return {
    ...createBaseDraft(),
    // Un PNJ est le plus souvent un humanoïde ; son alignement est laissé au choix du MJ.
    ...(kind === "npc" ? { creature_type: "humanoide" as const, alignment: null } : {}),
  };
}

function createBaseDraft(): DndMonsterDraft {
  return {
    name: "",
    description: "",
    image_url: null,
    card_frame: { ...DEFAULT_FRAMES.card },
    token_frame: { ...DEFAULT_FRAMES.token },
    species_id: null,
    species_name: "",
    backstory: "",
    creature_type: "bete",
    size: "M",
    alignment: "non_aligne",
    armor_class: "10",
    initiative: "",
    hit_points: "",
    hit_dice: "",
    speed: "9 m",
    abilities: { FOR: "10", DEX: "10", CON: "10", INT: "10", SAG: "10", CHA: "10" },
    saving_throws: {},
    skills: {},
    senses: "",
    languages: "",
    challenge_rating: DEFAULT_CR,
    vulnerabilities: "",
    resistances: "",
    immunities: "",
    traits: [],
    actions: [createEmptyTextBlock()],
    source_book: "",
  };
}

const bonusToText = (value: number) => (value < 0 ? String(value) : `+${value}`);

function mapValues<K extends string, A, B>(record: Partial<Record<K, A>>, fn: (value: A) => B): Partial<Record<K, B>> {
  const result: Partial<Record<K, B>> = {};
  for (const key of Object.keys(record) as K[]) result[key] = fn(record[key] as A);
  return result;
}

/** `species_id`, `species_name` et `backstory` n'existent que pour un PNJ. */
export function monsterToDraft(
  monster: DndMonster & { species_id?: string | null; species_name?: string | null; backstory?: string | null },
): DndMonsterDraft {
  const toBlockDraft = (b: DndTextBlock) => ({ ...createEmptyTextBlock(), ...b });
  return {
    id: monster.id,
    name: monster.name,
    description: monster.description ?? "",
    image_url: monster.image_url,
    creature_type: monster.creature_type,
    size: monster.size,
    alignment: monster.alignment,
    armor_class: String(monster.armor_class),
    card_frame: { ...monster.card_frame },
    token_frame: { ...monster.token_frame },
    // Laissé vide quand il suit le modificateur de DEX : il continuera de le suivre.
    initiative: monster.initiative === abilityModifier(monster.abilities.DEX) ? "" : bonusToText(monster.initiative),
    hit_points: String(monster.hit_points),
    hit_dice: monster.hit_dice ?? "",
    speed: monster.speed ?? "",
    abilities: mapValues(monster.abilities, String) as Record<DndAbility, string>,
    saving_throws: mapValues(monster.saving_throws, bonusToText),
    skills: mapValues(monster.skills, bonusToText),
    senses: monster.senses ?? "",
    languages: monster.languages ?? "",
    challenge_rating: monster.challenge_rating,
    species_id: monster.species_id ?? null,
    species_name: monster.species_name ?? "",
    backstory: monster.backstory ?? "",
    vulnerabilities: monster.vulnerabilities ?? "",
    resistances: monster.resistances ?? "",
    immunities: monster.immunities ?? "",
    traits: monster.traits.map(toBlockDraft),
    actions: monster.actions.map(toBlockDraft),
    source_book: monster.source_book ?? "",
  };
}

/** Entier entre min et max, null si vide, NaN si invalide. Accepte « +5 » et le signe moins typographique. */
export function parseIntInRange(raw: string, min: number, max: number): number | null {
  const value = raw.trim().replace("−", "-");
  if (!value) return null;
  if (!/^[+-]?\d+$/.test(value)) return NaN;
  const n = Number(value);
  return n >= min && n <= max ? n : NaN;
}

const isValid = (n: number | null): n is number => n !== null && !Number.isNaN(n);

/** Modificateur d'une valeur saisie, ou 0 si elle est invalide (pour préremplir un bonus). */
export function draftAbilityModifier(draft: DndMonsterDraft, ability: DndAbility): number {
  const score = parseIntInRange(draft.abilities[ability], ABILITY_MIN, ABILITY_MAX);
  return isValid(score) ? abilityModifier(score) : 0;
}

/** Bonus proposé quand on coche un jet de sauvegarde : modificateur + maîtrise implicite du FP. */
export function suggestedSaveBonus(draft: DndMonsterDraft, ability: DndAbility): string {
  return bonusToText(draftAbilityModifier(draft, ability) + proficiencyForChallenge(draft.challenge_rating));
}

/** Bonus proposé quand on coche une compétence : modificateur de sa caractéristique + maîtrise implicite du FP. */
export function suggestedSkillBonus(draft: DndMonsterDraft, skill: DndSkill): string {
  const ability = DND_SKILLS.find((s) => s.value === skill)?.ability ?? "FOR";
  return bonusToText(draftAbilityModifier(draft, ability) + proficiencyForChallenge(draft.challenge_rating));
}

// ── Validation ─────────────────────────────────────────────────────────

/** Étape « Créature ». */
export function validateMonsterIdentity(draft: DndMonsterDraft, kind: DndStatBlockKind = "monster"): string | null {
  if (!draft.name.trim()) return kind === "npc" ? "Le nom du PNJ est obligatoire." : "Le nom du monstre est obligatoire.";
  return null;
}

/** Étape « Profil ». */
export function validateMonsterProfile(draft: DndMonsterDraft): string | null {
  if (!isCreatureType(draft.creature_type)) return "Choisissez un type de créature.";
  if (!isSize(draft.size)) return "Choisissez une catégorie de taille.";
  const ac = parseIntInRange(draft.armor_class, 0, ARMOR_CLASS_MAX);
  if (ac === null) return "La classe d'armure est obligatoire.";
  if (Number.isNaN(ac)) return `La classe d'armure doit être un entier entre 0 et ${ARMOR_CLASS_MAX}.`;
  const hp = parseIntInRange(draft.hit_points, 1, HIT_POINTS_MAX);
  if (hp === null) return "Les points de vie sont obligatoires.";
  if (Number.isNaN(hp)) return `Les points de vie doivent être un entier entre 1 et ${HIT_POINTS_MAX}.`;
  if (!challengeRatingInfo(draft.challenge_rating)) return "Choisissez un facteur de puissance.";
  return null;
}

/** Étape « Caractéristiques ». */
export function validateMonsterStats(draft: DndMonsterDraft): string | null {
  for (const { value, label } of DND_ABILITIES) {
    if (!isValid(parseIntInRange(draft.abilities[value], ABILITY_MIN, ABILITY_MAX))) {
      return `${label} : la valeur doit être un entier entre ${ABILITY_MIN} et ${ABILITY_MAX}.`;
    }
  }
  if (Number.isNaN(parseIntInRange(draft.initiative, -SKILL_BONUS_MAX, SKILL_BONUS_MAX))) {
    return "L'initiative doit être un entier (ex : +2), ou vide pour reprendre le modificateur de DEX.";
  }
  for (const { value, label } of DND_ABILITIES) {
    const raw = draft.saving_throws[value];
    if (raw !== undefined && !isValid(parseIntInRange(raw, -SKILL_BONUS_MAX, SKILL_BONUS_MAX))) {
      return `Jet de sauvegarde de ${label} : le bonus doit être un entier (ex : +5).`;
    }
  }
  for (const { value, label } of DND_SKILLS) {
    const raw = draft.skills[value];
    if (raw !== undefined && !isValid(parseIntInRange(raw, -SKILL_BONUS_MAX, SKILL_BONUS_MAX))) {
      return `${label} : le bonus doit être un entier (ex : +4).`;
    }
  }
  return null;
}

function validateBlocks(blocks: DndTextBlockDraft[], noun: string): string | null {
  const untitled = blocks.find((b) => !b.title.trim() && b.description.trim());
  return untitled ? `Chaque ${noun} doit avoir un titre.` : null;
}

/** Étape « Traits & actions ». */
export function validateMonsterTraitsAndActions(draft: DndMonsterDraft): string | null {
  return validateBlocks(draft.traits, "trait") ?? validateBlocks(draft.actions, "action");
}

export function validateMonsterDraft(draft: DndMonsterDraft, kind: DndStatBlockKind = "monster"): string | null {
  return validateMonsterIdentity(draft, kind) ?? validateMonsterProfile(draft) ?? validateMonsterStats(draft) ?? validateMonsterTraitsAndActions(draft);
}

// ── Enregistrement ─────────────────────────────────────────────────────

function cleanBlocks(blocks: DndTextBlock[]): DndTextBlock[] {
  return blocks.map((b) => ({ title: b.title.trim(), description: b.description.trim() })).filter((b) => b.title || b.description);
}

function cleanBonuses<K extends string>(record: Partial<Record<K, string>>): Partial<Record<K, number>> {
  const result: Partial<Record<K, number>> = {};
  for (const key of Object.keys(record) as K[]) {
    const bonus = parseIntInRange(record[key] ?? "", -SKILL_BONUS_MAX, SKILL_BONUS_MAX);
    if (isValid(bonus)) result[key] = bonus;
  }
  return result;
}

/** Colonnes à enregistrer (sans campagne ni horodatage). Le brouillon doit être valide. */
export function monsterDraftToPayload(draft: DndMonsterDraft) {
  const trimOrNull = (value: string) => value.trim() || null;
  const abilities = {} as DndAbilityScores;
  for (const { value } of DND_ABILITIES) abilities[value] = parseIntInRange(draft.abilities[value], ABILITY_MIN, ABILITY_MAX) ?? 10;
  return {
    name: draft.name.trim(),
    description: trimOrNull(draft.description),
    image_url: draft.image_url,
    creature_type: draft.creature_type,
    size: draft.size,
    alignment: draft.alignment,
    armor_class: parseIntInRange(draft.armor_class, 0, ARMOR_CLASS_MAX) ?? 10,
    card_frame: draft.card_frame,
    token_frame: draft.token_frame,
    initiative: parseIntInRange(draft.initiative, -SKILL_BONUS_MAX, SKILL_BONUS_MAX) ?? abilityModifier(abilities.DEX),
    hit_points: parseIntInRange(draft.hit_points, 1, HIT_POINTS_MAX) ?? 1,
    hit_dice: trimOrNull(draft.hit_dice),
    speed: trimOrNull(draft.speed),
    abilities,
    saving_throws: cleanBonuses(draft.saving_throws),
    skills: cleanBonuses(draft.skills),
    senses: trimOrNull(draft.senses),
    languages: trimOrNull(draft.languages),
    challenge_rating: draft.challenge_rating,
    vulnerabilities: trimOrNull(draft.vulnerabilities),
    resistances: trimOrNull(draft.resistances),
    immunities: trimOrNull(draft.immunities),
    traits: cleanBlocks(draft.traits),
    actions: cleanBlocks(draft.actions),
    source_book: trimOrNull(draft.source_book),
  };
}
