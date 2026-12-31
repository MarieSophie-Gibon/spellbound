export type DndFeatCategory = "origine" | "general" | "style_combat" | "faveur_epique";

/** Un bénéfice du don, tel qu'enregistré (colonne jsonb `benefits`). */
export interface DndFeatBenefit {
  title: string;
  description: string;
}

/** Bénéfice en cours d'édition : `key` sert uniquement de clé React stable. */
export interface DndFeatBenefitDraft extends DndFeatBenefit {
  key: string;
}

export interface DndFeat {
  id: string;
  name: string;
  category: DndFeatCategory;
  prerequisites: string | null;
  benefits: DndFeatBenefit[];
  repeatable: boolean;
  source_book: string | null;
  campaign_id: string | null;
  is_custom: boolean;
  updated_at: string;
}

/** État du formulaire (wizard) de création / édition d'un don. */
export interface DndFeatDraft {
  id?: string;
  name: string;
  category: DndFeatCategory;
  prerequisites: string;
  benefits: DndFeatBenefitDraft[];
  repeatable: boolean;
  source_book: string;
}

let benefitKeySeq = 0;

export function createEmptyBenefit(): DndFeatBenefitDraft {
  benefitKeySeq += 1;
  return { key: `benefit-${benefitKeySeq}`, title: "", description: "" };
}

/** Lit la valeur jsonb de la base : ignore tout ce qui n'est pas un bénéfice exploitable. */
export function parseFeatBenefits(value: unknown): DndFeatBenefit[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      title: typeof item.title === "string" ? item.title : "",
      description: typeof item.description === "string" ? item.description : "",
    }))
    .filter((b) => b.title.trim() || b.description.trim());
}

/** Bénéfices à enregistrer : textes nettoyés, blocs entièrement vides retirés. */
export function cleanFeatBenefits(benefits: DndFeatBenefit[]): DndFeatBenefit[] {
  return benefits
    .map((b) => ({ title: b.title.trim(), description: b.description.trim() }))
    .filter((b) => b.title || b.description);
}

/** Dans l'ordre d'affichage (groupes de la liste, choix du wizard). */
export const DND_FEAT_CATEGORIES: { value: DndFeatCategory; label: string; plural: string; color: string }[] = [
  { value: "origine", label: "Origine", plural: "Dons d'origine", color: "text-emerald-300 border-emerald-300/30" },
  { value: "general", label: "Général", plural: "Dons généraux", color: "text-sky-300 border-sky-300/30" },
  { value: "style_combat", label: "Style de combat", plural: "Styles de combat", color: "text-orange-300 border-orange-300/30" },
  { value: "faveur_epique", label: "Faveur épique", plural: "Faveurs épiques", color: "text-amber-300 border-amber-300/30" },
];

export function featCategoryInfo(category: string) {
  return (
    DND_FEAT_CATEGORIES.find((c) => c.value === category) ?? {
      value: category,
      label: category,
      plural: category,
      color: "text-white/60 border-white/20",
    }
  );
}

export function createEmptyFeatDraft(): DndFeatDraft {
  return { name: "", category: "general", prerequisites: "", benefits: [createEmptyBenefit()], repeatable: false, source_book: "" };
}

export function featToDraft(feat: DndFeat): DndFeatDraft {
  return {
    id: feat.id,
    name: feat.name,
    category: feat.category,
    prerequisites: feat.prerequisites ?? "",
    benefits: feat.benefits.length ? feat.benefits.map((b) => ({ ...createEmptyBenefit(), ...b })) : [createEmptyBenefit()],
    repeatable: feat.repeatable,
    source_book: feat.source_book ?? "",
  };
}

/** Message d'erreur bloquant pour l'enregistrement, ou null si le brouillon est valide. */
export function validateFeatDraft(draft: DndFeatDraft): string | null {
  if (!draft.name.trim()) return "Le nom du don est obligatoire.";
  if (!DND_FEAT_CATEGORIES.some((c) => c.value === draft.category)) return "Choisissez une catégorie.";
  if (cleanFeatBenefits(draft.benefits).some((b) => !b.title)) return "Chaque bénéfice doit avoir un titre.";
  return null;
}

// ── Filtres d'affichage ────────────────────────────────────────────────

export interface DndFeatFilters {
  search: string;
  categories: DndFeatCategory[];
  repeatable: "all" | "yes" | "no";
  prerequisites: "all" | "yes" | "no";
  sources: string[];
}

export function createEmptyFeatFilters(): DndFeatFilters {
  return { search: "", categories: [], repeatable: "all", prerequisites: "all", sources: [] };
}

export function countActiveFeatFilters(filters: DndFeatFilters): number {
  return (
    (filters.search.trim() ? 1 : 0) +
    filters.categories.length +
    (filters.repeatable !== "all" ? 1 : 0) +
    (filters.prerequisites !== "all" ? 1 : 0) +
    filters.sources.length
  );
}

function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

const CATEGORY_ORDER = new Map(DND_FEAT_CATEGORIES.map((c, i) => [c.value, i]));

function compareFeats(a: DndFeat, b: DndFeat): number {
  return (CATEGORY_ORDER.get(a.category) ?? 99) - (CATEGORY_ORDER.get(b.category) ?? 99) || a.name.localeCompare(b.name, "fr");
}

/** Dons regroupés par catégorie (ordre de DND_FEAT_CATEGORIES), triés par nom ; les catégories vides sont omises. */
export function groupFeatsByCategory(feats: DndFeat[]): { category: DndFeatCategory; label: string; feats: DndFeat[] }[] {
  const byCategory = new Map<DndFeatCategory, DndFeat[]>();
  for (const feat of [...feats].sort(compareFeats)) byCategory.set(feat.category, [...(byCategory.get(feat.category) ?? []), feat]);
  return [...byCategory].map(([category, list]) => ({ category, label: featCategoryInfo(category).plural, feats: list }));
}

/**
 * Filtre les dons. Dans une même catégorie de filtre, les valeurs cochées sont combinées en « OU » ;
 * entre filtres, en « ET ». Résultat trié par catégorie (ordre de DND_FEAT_CATEGORIES) puis par nom.
 */
export function filterFeats(feats: DndFeat[], filters: DndFeatFilters): DndFeat[] {
  const search = normalizeText(filters.search);
  return feats
    .filter((feat) => {
      if (search && !normalizeText(feat.name).includes(search)) return false;
      if (filters.categories.length && !filters.categories.includes(feat.category)) return false;
      if (filters.repeatable === "yes" && !feat.repeatable) return false;
      if (filters.repeatable === "no" && feat.repeatable) return false;
      const hasPrerequisites = !!feat.prerequisites?.trim();
      if (filters.prerequisites === "yes" && !hasPrerequisites) return false;
      if (filters.prerequisites === "no" && hasPrerequisites) return false;
      if (filters.sources.length && !filters.sources.includes(feat.source_book?.trim() ?? "")) return false;
      return true;
    })
    .sort(compareFeats);
}

/** Sources distinctes présentes dans la liste, triées. */
export function listFeatSources(feats: DndFeat[]): string[] {
  const set = new Set<string>();
  for (const feat of feats) {
    const source = feat.source_book?.trim();
    if (source) set.add(source);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "fr"));
}
