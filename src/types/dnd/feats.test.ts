import { describe, expect, it } from "vitest";
import {
  cleanFeatBenefits,
  createEmptyBenefit,
  parseFeatBenefits,
  countActiveFeatFilters,
  createEmptyFeatDraft,
  createEmptyFeatFilters,
  featCategoryInfo,
  featToDraft,
  filterFeats,
  groupFeatsByCategory,
  listFeatSources,
  validateFeatDraft,
  type DndFeat,
} from "@/types/dnd/feats";

function feat(overrides: Partial<DndFeat>): DndFeat {
  return {
    id: overrides.name ?? "id",
    name: "Don",
    category: "general",
    prerequisites: null,
    benefits: [],
    repeatable: false,
    source_book: null,
    campaign_id: null,
    is_custom: false,
    updated_at: "2026-12-04T00:00:00Z",
    ...overrides,
  };
}

const feats = [
  feat({ name: "Vigilant", category: "origine", source_book: "Player's Handbook 2024" }),
  feat({ name: "Amélioration de caractéristique", category: "general", prerequisites: "Niveau 4", repeatable: true }),
  feat({ name: "Archerie", category: "style_combat", prerequisites: "Aptitude Style de combat" }),
  feat({ name: "Don de la nuit", category: "faveur_epique", prerequisites: "Niveau 19", source_book: "Player's Handbook 2024" }),
  feat({ name: "Alerte", category: "origine", source_book: "Forgotten Realms" }),
];

const names = (list: DndFeat[]) => list.map((f) => f.name);

describe("filterFeats", () => {
  it("trie par catégorie puis par nom sans filtre", () => {
    expect(names(filterFeats(feats, createEmptyFeatFilters()))).toEqual([
      "Alerte",
      "Vigilant",
      "Amélioration de caractéristique",
      "Archerie",
      "Don de la nuit",
    ]);
  });

  it("recherche sans tenir compte des accents ni de la casse", () => {
    expect(names(filterFeats(feats, { ...createEmptyFeatFilters(), search: "AMELIO" }))).toEqual(["Amélioration de caractéristique"]);
  });

  it("combine les catégories cochées en OU", () => {
    const result = filterFeats(feats, { ...createEmptyFeatFilters(), categories: ["style_combat", "faveur_epique"] });
    expect(names(result)).toEqual(["Archerie", "Don de la nuit"]);
  });

  it("filtre sur répétable et sur la présence de prérequis", () => {
    expect(names(filterFeats(feats, { ...createEmptyFeatFilters(), repeatable: "yes" }))).toEqual(["Amélioration de caractéristique"]);
    expect(names(filterFeats(feats, { ...createEmptyFeatFilters(), prerequisites: "no" }))).toEqual(["Alerte", "Vigilant"]);
  });

  it("filtre par source", () => {
    expect(names(filterFeats(feats, { ...createEmptyFeatFilters(), sources: ["Forgotten Realms"] }))).toEqual(["Alerte"]);
  });
});

describe("groupFeatsByCategory", () => {
  it("regroupe par type dans l'ordre d'affichage, dons triés par nom, sans les types vides", () => {
    const groups = groupFeatsByCategory(feats.filter((f) => f.category !== "style_combat"));
    expect(groups.map((g) => [g.label, names(g.feats)])).toEqual([
      ["Dons d'origine", ["Alerte", "Vigilant"]],
      ["Dons généraux", ["Amélioration de caractéristique"]],
      ["Faveurs épiques", ["Don de la nuit"]],
    ]);
  });

  it("garde en dernier les dons d'une catégorie inconnue", () => {
    const unknown = feat({ name: "Étrange", category: "inconnue" as DndFeat["category"] });
    expect(groupFeatsByCategory([unknown, ...feats]).at(-1)).toMatchObject({ label: "inconnue", feats: [unknown] });
  });
});

describe("compteurs et listes", () => {
  it("compte les filtres actifs", () => {
    expect(countActiveFeatFilters(createEmptyFeatFilters())).toBe(0);
    expect(
      countActiveFeatFilters({ search: "a", categories: ["origine", "general"], repeatable: "yes", prerequisites: "all", sources: ["X"] }),
    ).toBe(5);
  });

  it("liste les sources distinctes triées", () => {
    expect(listFeatSources(feats)).toEqual(["Forgotten Realms", "Player's Handbook 2024"]);
  });

  it("donne un libellé de repli pour une catégorie inconnue", () => {
    expect(featCategoryInfo("style_combat").label).toBe("Style de combat");
    expect(featCategoryInfo("inconnue").label).toBe("inconnue");
  });
});

describe("brouillon", () => {
  it("exige un nom", () => {
    expect(validateFeatDraft(createEmptyFeatDraft())).toBe("Le nom du don est obligatoire.");
    expect(validateFeatDraft({ ...createEmptyFeatDraft(), name: "Robuste" })).toBeNull();
  });

  it("exige un titre pour chaque bénéfice renseigné, mais ignore les blocs vides", () => {
    const base = { ...createEmptyFeatDraft(), name: "Robuste" };
    const withoutTitle = { ...base, benefits: [{ ...createEmptyBenefit(), description: "+2 PV par niveau" }] };
    expect(validateFeatDraft(withoutTitle)).toBe("Chaque bénéfice doit avoir un titre.");
    expect(validateFeatDraft({ ...base, benefits: [createEmptyBenefit(), createEmptyBenefit()] })).toBeNull();
  });

  it("démarre avec un bloc de bénéfice vide", () => {
    expect(createEmptyFeatDraft().benefits).toHaveLength(1);
  });

  it("convertit un don en brouillon en conservant l'ordre des bénéfices", () => {
    const draft = featToDraft(
      feat({
        id: "f1",
        name: "Robuste",
        repeatable: true,
        benefits: [
          { title: "Points de vie", description: "+2 PV par niveau." },
          { title: "Récupération", description: "" },
        ],
      }),
    );
    expect(draft).toMatchObject({ id: "f1", name: "Robuste", category: "general", prerequisites: "", repeatable: true, source_book: "" });
    expect(draft.benefits.map(({ title, description }) => ({ title, description }))).toEqual([
      { title: "Points de vie", description: "+2 PV par niveau." },
      { title: "Récupération", description: "" },
    ]);
    expect(new Set(draft.benefits.map((b) => b.key)).size).toBe(2);
  });

  it("donne un bloc vide à éditer pour un don sans bénéfice", () => {
    expect(featToDraft(feat({ name: "Alerte" })).benefits).toHaveLength(1);
  });
});

describe("bénéfices", () => {
  it("nettoie les textes et retire les blocs vides à l'enregistrement", () => {
    expect(
      cleanFeatBenefits([
        { title: "  Initiative ", description: " Ajoutez votre bonus de maîtrise. " },
        { title: " ", description: "  " },
      ]),
    ).toEqual([{ title: "Initiative", description: "Ajoutez votre bonus de maîtrise." }]);
  });

  it("lit la valeur jsonb en ignorant les entrées invalides", () => {
    expect(parseFeatBenefits(null)).toEqual([]);
    expect(parseFeatBenefits("texte")).toEqual([]);
    expect(
      parseFeatBenefits([{ title: "Vigilance", description: "Pas de surprise." }, null, 3, { title: 1, description: "Seule" }, {}]),
    ).toEqual([
      { title: "Vigilance", description: "Pas de surprise." },
      { title: "", description: "Seule" },
    ]);
  });
});
