// ── Types ──────────────────────────────────────────────────────────────

export type DndEquipmentKind = "arme" | "armure" | "aventurier";
export type DndWeaponCategory = "courante" | "guerre";
export type DndWeaponRange = "corps_a_corps" | "distance";
export type DndDamageType = "contondants" | "perforants" | "tranchants";
export type DndWeaponProperty =
  | "allonge"
  | "chargement"
  | "deux_mains"
  | "finesse"
  | "lancer"
  | "legere"
  | "lourde"
  | "munitions"
  | "polyvalente"
  | "portee";
export type DndWeaponMastery =
  | "coup_double"
  | "ecorchure"
  | "enchainement"
  | "ouverture"
  | "poussee"
  | "ralentissement"
  | "renversement"
  | "sape";
export type DndArmorCategory = "legere" | "intermediaire" | "lourde";
export type DndCoinUnit = "pc" | "pa" | "po";

export interface DndEquipment {
  id: string;
  kind: DndEquipmentKind;
  name: string;
  description: string | null;
  /** Illustration facultative (URL publique). */
  image_url: string | null;
  /** Prix d'achat en pièces de cuivre. */
  price_cp: number | null;
  weight_kg: number | null;
  // Armes
  weapon_category: DndWeaponCategory | null;
  weapon_range: DndWeaponRange | null;
  damage: string | null;
  damage_type: DndDamageType | null;
  versatile_damage: string | null;
  range: string | null;
  properties: DndWeaponProperty[];
  mastery: DndWeaponMastery | null;
  // Armures
  armor_category: DndArmorCategory | null;
  armor_class: number | null;
  strength_requirement: number | null;
  stealth_disadvantage: boolean;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

/** État du formulaire (wizard). Les nombres sont saisis en texte (virgule décimale acceptée). */
export interface DndEquipmentDraft {
  id?: string;
  kind: DndEquipmentKind;
  name: string;
  description: string;
  /** Image déjà enregistrée ; null si aucune ou retirée. */
  image_url: string | null;
  price_amount: string;
  price_unit: DndCoinUnit;
  weight_kg: string;
  weapon_category: DndWeaponCategory | null;
  weapon_range: DndWeaponRange | null;
  damage: string;
  damage_type: DndDamageType | null;
  versatile_damage: string;
  range: string;
  properties: DndWeaponProperty[];
  mastery: DndWeaponMastery | null;
  armor_category: DndArmorCategory | null;
  armor_class: string;
  strength_requirement: string;
  stealth_disadvantage: boolean;
  source_book: string;
}

// ── Référentiels ───────────────────────────────────────────────────────

export const DND_EQUIPMENT_KINDS: { value: DndEquipmentKind; label: string; plural: string }[] = [
  { value: "arme", label: "Arme", plural: "Armes" },
  { value: "armure", label: "Armure", plural: "Armures" },
  { value: "aventurier", label: "Équipement d'aventurier", plural: "Équipement d'aventurier" },
];

export const DND_WEAPON_CATEGORIES: { value: DndWeaponCategory; label: string }[] = [
  { value: "courante", label: "Arme courante" },
  { value: "guerre", label: "Arme de guerre" },
];

export const DND_WEAPON_RANGES: { value: DndWeaponRange; label: string }[] = [
  { value: "corps_a_corps", label: "Corps à corps" },
  { value: "distance", label: "Distance" },
];

export const DND_DAMAGE_TYPES: { value: DndDamageType; label: string }[] = [
  { value: "contondants", label: "Contondants" },
  { value: "perforants", label: "Perforants" },
  { value: "tranchants", label: "Tranchants" },
];

/** `detail` : champ complémentaire affiché entre parenthèses après la propriété. */
export const DND_WEAPON_PROPERTIES: { value: DndWeaponProperty; label: string; detail?: "range" | "versatile" }[] = [
  { value: "allonge", label: "Allonge" },
  { value: "chargement", label: "Chargement" },
  { value: "deux_mains", label: "Deux mains" },
  { value: "finesse", label: "Finesse" },
  { value: "lancer", label: "Lancer", detail: "range" },
  { value: "legere", label: "Légère" },
  { value: "lourde", label: "Lourde" },
  { value: "munitions", label: "Munitions", detail: "range" },
  { value: "polyvalente", label: "Polyvalente", detail: "versatile" },
  { value: "portee", label: "Portée", detail: "range" },
];

export const DND_WEAPON_MASTERIES: { value: DndWeaponMastery; label: string; description: string }[] = [
  {
    value: "coup_double",
    label: "Coup double",
    description:
      "Lorsque vous effectuez l'attaque supplémentaire de la propriété Légère de l'arme, vous pouvez l'effectuer dans le cadre de l'action Attaque au lieu de devoir y consacrer votre action Bonus. Vous ne pouvez effectuer cette attaque supplémentaire qu'une seule fois par tour.",
  },
  {
    value: "ecorchure",
    label: "Écorchure",
    description:
      "Si votre jet d'attaque avec cette arme rate une créature, vous pouvez lui infliger des dégâts égaux au modificateur de la caractéristique utilisée pour effectuer le jet d'attaque. Ces dégâts sont du même type que ceux infligés par l'arme, et ne peuvent être augmentés qu'en augmentant le modificateur de caractéristique.",
  },
  {
    value: "enchainement",
    label: "Enchaînement",
    description:
      "Si vous touchez une créature avec un jet d'attaque de corps à corps avec cette arme, vous pouvez effectuer un jet d'attaque de corps à corps avec cette arme contre une deuxième créature située dans un rayon de 1,50 m de la première, et qui est elle aussi à votre portée. Si l'attaque touche, la deuxième créature subit les dégâts de l'arme, mais sans ajouter votre modificateur de caractéristique à ces dégâts, sauf si ce modificateur est négatif. Vous ne pouvez effectuer cette attaque supplémentaire qu'une seule fois par tour.",
  },
  {
    value: "ouverture",
    label: "Ouverture",
    description:
      "Si vous touchez une créature avec cette arme et lui infligez des dégâts, vous avez un Avantage à votre prochain jet d'attaque contre cette créature avant la fin de votre tour suivant.",
  },
  {
    value: "poussee",
    label: "Poussée",
    description:
      "Si vous touchez une créature avec cette arme, vous pouvez la repousser d'un maximum de 3 m en ligne droite pour peu qu'elle soit de taille G ou inférieure.",
  },
  {
    value: "ralentissement",
    label: "Ralentissement",
    description:
      "Si vous touchez une créature avec cette arme et lui infligez des dégâts, vous pouvez réduire sa Vitesse de 3 m jusqu'au début de votre tour suivant. Si la créature est touchée plus d'une fois par des armes dotées de cette propriété, la réduction de sa Vitesse n'excède pas 3 m.",
  },
  {
    value: "renversement",
    label: "Renversement",
    description:
      "Si vous touchez une créature avec cette arme, vous pouvez la contraindre à effectuer un jet de sauvegarde de Constitution (DD égal à 8 + le modificateur de caractéristique utilisé pour le jet d'attaque + votre bonus de maîtrise). En cas d'échec, la créature subit l'état À terre.",
  },
  {
    value: "sape",
    label: "Sape",
    description:
      "Si vous touchez une créature avec cette arme, cette créature subit un Désavantage à son prochain jet d'attaque avant le début de votre tour suivant.",
  },
];

/** Texte de règle de la botte ; chaîne vide si aucune ou inconnue. */
export function weaponMasteryDescription(value: string | null | undefined): string {
  return DND_WEAPON_MASTERIES.find((m) => m.value === value)?.description ?? "";
}

export const WEAPON_MASTERY_RULE = "N'est utilisable que par un personnage disposant d'une aptitude lui permettant d'exploiter les bottes d'arme.";

export const DND_ARMOR_CATEGORIES: { value: DndArmorCategory; label: string; plural: string }[] = [
  { value: "legere", label: "Armure légère", plural: "Armures légères" },
  { value: "intermediaire", label: "Armure intermédiaire", plural: "Armures intermédiaires" },
  { value: "lourde", label: "Armure lourde", plural: "Armures lourdes" },
];

export const ARMOR_STRENGTH_RULE = "Si le porteur n'a pas une valeur de Force au moins égale, sa vitesse est réduite de 3 m.";
export const ARMOR_STEALTH_RULE = "Le porteur subit un désavantage à ses tests de Dextérité (Discrétion).";

export const DND_COIN_UNITS: { value: DndCoinUnit; label: string; cp: number }[] = [
  { value: "pc", label: "pc", cp: 1 },
  { value: "pa", label: "pa", cp: 10 },
  { value: "po", label: "po", cp: 100 },
];

function labelOf<T extends string>(list: { value: T; label: string }[], value: string | null | undefined): string {
  if (!value) return "";
  return list.find((item) => item.value === value)?.label ?? value;
}

export const equipmentKindLabel = (v: string | null | undefined) => labelOf(DND_EQUIPMENT_KINDS, v);
export const weaponCategoryLabel = (v: string | null | undefined) => labelOf(DND_WEAPON_CATEGORIES, v);
export const weaponRangeLabel = (v: string | null | undefined) => labelOf(DND_WEAPON_RANGES, v);
export const damageTypeLabel = (v: string | null | undefined) => labelOf(DND_DAMAGE_TYPES, v);
export const weaponMasteryLabel = (v: string | null | undefined) => labelOf(DND_WEAPON_MASTERIES, v);
export const armorCategoryLabel = (v: string | null | undefined) => labelOf(DND_ARMOR_CATEGORIES, v);

// ── Prix et poids ──────────────────────────────────────────────────────

/** Nombre saisi en texte (« 1,5 », « 2 ») ; null si vide, NaN si invalide. */
export function parseDecimal(value: string): number | null {
  const trimmed = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!trimmed) return null;
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : NaN;
}

/** Prix saisi → pièces de cuivre (arrondi à la pc). null si vide, NaN si invalide. */
export function priceToCopper(amount: string, unit: DndCoinUnit): number | null {
  const value = parseDecimal(amount);
  if (value === null || Number.isNaN(value)) return value;
  const cp = DND_COIN_UNITS.find((u) => u.value === unit)?.cp ?? 1;
  return Math.round(value * cp);
}

/** Pièces de cuivre → saisie dans la plus grande unité qui tombe juste (1500 → 15 po, 20 → 2 pa). */
export function copperToPriceInput(cp: number | null): { amount: string; unit: DndCoinUnit } {
  if (cp === null) return { amount: "", unit: "po" };
  const unit = [...DND_COIN_UNITS].reverse().find((u) => cp % u.cp === 0) ?? DND_COIN_UNITS[0];
  return { amount: String(cp / unit.cp), unit: unit.value };
}

/** « 12 po 5 pa », « 2 pa », « 0 po » ; chaîne vide si aucun prix. */
export function formatPrice(cp: number | null | undefined): string {
  if (cp === null || cp === undefined) return "";
  if (cp === 0) return "0 po";
  const parts: string[] = [];
  const po = Math.floor(cp / 100);
  const pa = Math.floor((cp % 100) / 10);
  const pc = cp % 10;
  if (po) parts.push(`${po.toLocaleString("fr-FR")} po`);
  if (pa) parts.push(`${pa} pa`);
  if (pc) parts.push(`${pc} pc`);
  return parts.join(" ");
}

/** Prix de revente estimé : la moitié du prix d'achat, arrondie à la pc inférieure. */
export function resalePriceCp(cp: number | null | undefined): number | null {
  return cp === null || cp === undefined ? null : Math.floor(cp / 2);
}

export function formatWeight(kg: number | null | undefined): string {
  if (kg === null || kg === undefined) return "";
  return `${kg.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg`;
}

// ── Affichage des armes et armures ─────────────────────────────────────

/** « 1d8 tranchants » ; « — » géré par l'appelant si vide. */
export function formatDamage(item: Pick<DndEquipment, "damage" | "damage_type">): string {
  return [item.damage?.trim(), damageTypeLabel(item.damage_type).toLowerCase()].filter(Boolean).join(" ");
}

/** Propriétés triées, avec leur complément : « Finesse, Lancer (6/18 m), Polyvalente (1d10) ». */
export function formatProperties(item: Pick<DndEquipment, "properties" | "range" | "versatile_damage">): string[] {
  return DND_WEAPON_PROPERTIES.filter((p) => item.properties.includes(p.value)).map((p) => {
    const detail = p.detail === "range" ? item.range?.trim() : p.detail === "versatile" ? item.versatile_damage?.trim() : "";
    return detail ? `${p.label} (${detail})` : p.label;
  });
}

/** CA selon la catégorie : « 11 + modificateur de Dex », « 14 + modificateur de Dex (max 2) », « 18 ». */
export function formatArmorClass(item: Pick<DndEquipment, "armor_class" | "armor_category">): string {
  if (item.armor_class === null) return "";
  if (item.armor_category === "legere") return `${item.armor_class} + modificateur de Dex`;
  if (item.armor_category === "intermediaire") return `${item.armor_class} + modificateur de Dex (max 2)`;
  return String(item.armor_class);
}

// ── Brouillon ──────────────────────────────────────────────────────────

export function createEmptyEquipmentDraft(kind: DndEquipmentKind = "arme"): DndEquipmentDraft {
  return {
    kind,
    name: "",
    description: "",
    image_url: null,
    price_amount: "",
    price_unit: "po",
    weight_kg: "",
    weapon_category: kind === "arme" ? "courante" : null,
    weapon_range: kind === "arme" ? "corps_a_corps" : null,
    damage: "",
    damage_type: null,
    versatile_damage: "",
    range: "",
    properties: [],
    mastery: null,
    armor_category: kind === "armure" ? "legere" : null,
    armor_class: "",
    strength_requirement: "",
    stealth_disadvantage: false,
    source_book: "",
  };
}

/** Change le type d'un brouillon en conservant les champs communs. */
export function changeDraftKind(draft: DndEquipmentDraft, kind: DndEquipmentKind): DndEquipmentDraft {
  const empty = createEmptyEquipmentDraft(kind);
  return {
    ...empty,
    id: draft.id,
    name: draft.name,
    description: draft.description,
    image_url: draft.image_url,
    price_amount: draft.price_amount,
    price_unit: draft.price_unit,
    weight_kg: draft.weight_kg,
    source_book: draft.source_book,
  };
}

export function equipmentToDraft(item: DndEquipment): DndEquipmentDraft {
  const price = copperToPriceInput(item.price_cp);
  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    description: item.description ?? "",
    image_url: item.image_url,
    price_amount: price.amount,
    price_unit: price.unit,
    weight_kg: item.weight_kg === null ? "" : String(item.weight_kg).replace(".", ","),
    weapon_category: item.weapon_category,
    weapon_range: item.weapon_range,
    damage: item.damage ?? "",
    damage_type: item.damage_type,
    versatile_damage: item.versatile_damage ?? "",
    range: item.range ?? "",
    properties: item.properties,
    mastery: item.mastery,
    armor_category: item.armor_category,
    armor_class: item.armor_class === null ? "" : String(item.armor_class),
    strength_requirement: item.strength_requirement === null ? "" : String(item.strength_requirement),
    stealth_disadvantage: item.stealth_disadvantage,
    source_book: item.source_book ?? "",
  };
}

function parseInteger(value: string): number | null {
  const parsed = parseDecimal(value);
  return parsed === null || Number.isInteger(parsed) ? parsed : NaN;
}

/** Message d'erreur bloquant pour l'étape « Identité ». */
export function validateEquipmentIdentity(draft: DndEquipmentDraft): string | null {
  if (!draft.name.trim()) return "Le nom est obligatoire.";
  if (Number.isNaN(priceToCopper(draft.price_amount, draft.price_unit))) return "Le prix doit être un nombre positif (ex : 15 ou 0,5).";
  if (draft.kind !== "aventurier" && Number.isNaN(parseDecimal(draft.weight_kg))) return "Le poids doit être un nombre positif (ex : 1,5).";
  return null;
}

/** Message d'erreur bloquant pour l'étape des caractéristiques (armes et armures). */
export function validateEquipmentStats(draft: DndEquipmentDraft): string | null {
  if (draft.kind === "arme") {
    if (!draft.weapon_category) return "Choisissez la catégorie de l'arme.";
    if (!draft.weapon_range) return "Indiquez si l'arme est de corps à corps ou à distance.";
  }
  if (draft.kind === "armure") {
    if (!draft.armor_category) return "Choisissez la catégorie de l'armure.";
    const ac = parseInteger(draft.armor_class);
    if (ac === null || Number.isNaN(ac) || ac > 30) return "La classe d'armure doit être un nombre entier (ex : 11).";
    const strength = parseInteger(draft.strength_requirement);
    if (Number.isNaN(strength) || (strength !== null && (strength < 1 || strength > 30))) {
      return "La Force minimale doit être un nombre entier entre 1 et 30.";
    }
  }
  return null;
}

export function validateEquipmentDraft(draft: DndEquipmentDraft): string | null {
  return validateEquipmentIdentity(draft) ?? validateEquipmentStats(draft);
}

/** Colonnes à enregistrer : les champs propres aux autres types sont remis à zéro. */
export function equipmentDraftToPayload(draft: DndEquipmentDraft) {
  const trimOrNull = (value: string) => value.trim() || null;
  const isWeapon = draft.kind === "arme";
  const isArmor = draft.kind === "armure";
  const properties = isWeapon ? DND_WEAPON_PROPERTIES.map((p) => p.value).filter((p) => draft.properties.includes(p)) : [];
  const usesRange = properties.some((p) => DND_WEAPON_PROPERTIES.find((d) => d.value === p)?.detail === "range");
  return {
    kind: draft.kind,
    name: draft.name.trim(),
    description: trimOrNull(draft.description),
    image_url: draft.image_url,
    price_cp: priceToCopper(draft.price_amount, draft.price_unit),
    weight_kg: draft.kind === "aventurier" ? null : parseDecimal(draft.weight_kg),
    weapon_category: isWeapon ? draft.weapon_category : null,
    weapon_range: isWeapon ? draft.weapon_range : null,
    damage: isWeapon ? trimOrNull(draft.damage) : null,
    damage_type: isWeapon ? draft.damage_type : null,
    versatile_damage: isWeapon && properties.includes("polyvalente") ? trimOrNull(draft.versatile_damage) : null,
    range: isWeapon && usesRange ? trimOrNull(draft.range) : null,
    properties,
    mastery: isWeapon ? draft.mastery : null,
    armor_category: isArmor ? draft.armor_category : null,
    armor_class: isArmor ? parseInteger(draft.armor_class) : null,
    strength_requirement: isArmor ? parseInteger(draft.strength_requirement) : null,
    stealth_disadvantage: isArmor && draft.stealth_disadvantage,
    source_book: trimOrNull(draft.source_book),
  };
}

// ── Filtres d'affichage ────────────────────────────────────────────────

export interface DndEquipmentFilters {
  search: string;
  weaponCategories: DndWeaponCategory[];
  weaponRanges: DndWeaponRange[];
  damageTypes: DndDamageType[];
  properties: DndWeaponProperty[];
  masteries: DndWeaponMastery[];
  armorCategories: DndArmorCategory[];
  stealth: "all" | "yes" | "no";
  sources: string[];
}

export function createEmptyEquipmentFilters(): DndEquipmentFilters {
  return {
    search: "",
    weaponCategories: [],
    weaponRanges: [],
    damageTypes: [],
    properties: [],
    masteries: [],
    armorCategories: [],
    stealth: "all",
    sources: [],
  };
}

/** Filtres actifs pertinents pour le type affiché (les filtres d'armes ne comptent pas sur l'onglet Armures). */
export function countActiveEquipmentFilters(filters: DndEquipmentFilters, kind: DndEquipmentKind): number {
  let count = (filters.search.trim() ? 1 : 0) + filters.sources.length;
  if (kind === "arme") {
    count +=
      filters.weaponCategories.length + filters.weaponRanges.length + filters.damageTypes.length + filters.properties.length + filters.masteries.length;
  }
  if (kind === "armure") count += filters.armorCategories.length + (filters.stealth !== "all" ? 1 : 0);
  return count;
}

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/**
 * Équipements d'un type, filtrés. Dans un même filtre, les valeurs cochées sont combinées en « OU »
 * (pour les propriétés : l'arme doit les avoir toutes) ; entre filtres, en « ET ». Trié par nom.
 */
export function filterEquipment(items: DndEquipment[], kind: DndEquipmentKind, filters: DndEquipmentFilters): DndEquipment[] {
  const search = normalizeText(filters.search);
  return items
    .filter((item) => {
      if (item.kind !== kind) return false;
      if (search && !normalizeText(item.name).includes(search)) return false;
      if (filters.sources.length && !filters.sources.includes(item.source_book?.trim() ?? "")) return false;
      if (kind === "arme") {
        if (filters.weaponCategories.length && !(item.weapon_category && filters.weaponCategories.includes(item.weapon_category))) return false;
        if (filters.weaponRanges.length && !(item.weapon_range && filters.weaponRanges.includes(item.weapon_range))) return false;
        if (filters.damageTypes.length && !(item.damage_type && filters.damageTypes.includes(item.damage_type))) return false;
        if (filters.properties.some((p) => !item.properties.includes(p))) return false;
        if (filters.masteries.length && !(item.mastery && filters.masteries.includes(item.mastery))) return false;
      }
      if (kind === "armure") {
        if (filters.armorCategories.length && !(item.armor_category && filters.armorCategories.includes(item.armor_category))) return false;
        if (filters.stealth === "yes" && !item.stealth_disadvantage) return false;
        if (filters.stealth === "no" && item.stealth_disadvantage) return false;
      }
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

/** Groupes d'affichage : armes par catégorie et portée (comme dans le Manuel), armures par catégorie. */
export function groupEquipment(items: DndEquipment[], kind: DndEquipmentKind): { key: string; label: string; items: DndEquipment[] }[] {
  const groups: { key: string; label: string; items: DndEquipment[] }[] = [];
  if (kind === "arme") {
    for (const category of DND_WEAPON_CATEGORIES) {
      for (const range of DND_WEAPON_RANGES) {
        const list = items.filter((i) => i.weapon_category === category.value && i.weapon_range === range.value);
        const plural = category.value === "courante" ? "Armes courantes" : "Armes de guerre";
        const suffix = range.value === "corps_a_corps" ? "de corps à corps" : "à distance";
        if (list.length) groups.push({ key: `${category.value}-${range.value}`, label: `${plural} ${suffix}`, items: list });
      }
    }
  } else if (kind === "armure") {
    for (const category of DND_ARMOR_CATEGORIES) {
      const list = items.filter((i) => i.armor_category === category.value);
      if (list.length) groups.push({ key: category.value, label: category.plural, items: list });
    }
  } else if (items.length) {
    groups.push({ key: "aventurier", label: "Équipement d'aventurier", items });
  }
  // Éléments incomplets (données anciennes) : jamais masqués.
  const placed = new Set(groups.flatMap((g) => g.items.map((i) => i.id)));
  const others = items.filter((i) => !placed.has(i.id));
  if (others.length) groups.push({ key: "autres", label: "Autres", items: others });
  return groups;
}

/** Sources distinctes présentes dans la liste, triées. */
export function listEquipmentSources(items: DndEquipment[]): string[] {
  const set = new Set<string>();
  for (const item of items) {
    const source = item.source_book?.trim();
    if (source) set.add(source);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "fr"));
}
