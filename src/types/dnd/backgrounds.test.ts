import { describe, expect, it } from "vitest";
import {
  DND_SKILLS,
  backgroundToDraft,
  countActiveBackgroundFilters,
  createEmptyBackgroundDraft,
  createEmptyBackgroundFilters,
  filterBackgrounds,
  formatBackgroundEquipment,
  listBackgroundSources,
  skillLabel,
  sortAbilities,
  toggleLimited,
  validateBackgroundDraft,
  type DndBackground,
} from "@/types/dnd/backgrounds";

function background(overrides: Partial<DndBackground>): DndBackground {
  return {
    id: overrides.name ?? "id",
    name: "Historique",
    description: null,
    ability_scores: ["FOR", "DEX", "CON"],
    feat: null,
    skill_proficiencies: ["athletisme", "intimidation"],
    tool_proficiency: null,
    equipment: null,
    source_book: null,
    campaign_id: null,
    is_custom: false,
    updated_at: "2026-12-04T00:00:00Z",
    ...overrides,
  };
}

const backgrounds = [
  background({ name: "Soldat", ability_scores: ["FOR", "DEX", "CON"], feat: { id: "f1", name: "Sauvagerie martiale", benefits: [] }, source_book: "PHB 2024" }),
  background({ name: "Acolyte", ability_scores: ["INT", "SAG", "CHA"], skill_proficiencies: ["intuition", "religion"], feat: { id: "f2", name: "Initié à la magie", benefits: [] } }),
  background({ name: "Érudit", ability_scores: ["CON", "INT", "SAG"], skill_proficiencies: ["arcanes", "histoire"], source_book: "Forgotten Realms" }),
];

const names = (list: DndBackground[]) => list.map((b) => b.name);

describe("filterBackgrounds", () => {
  it("trie par nom sans filtre", () => {
    expect(names(filterBackgrounds(backgrounds, createEmptyBackgroundFilters()))).toEqual(["Acolyte", "Érudit", "Soldat"]);
  });

  it("recherche dans le nom et dans le don, sans tenir compte des accents", () => {
    expect(names(filterBackgrounds(backgrounds, { ...createEmptyBackgroundFilters(), search: "erud" }))).toEqual(["Érudit"]);
    expect(names(filterBackgrounds(backgrounds, { ...createEmptyBackgroundFilters(), search: "magie" }))).toEqual(["Acolyte"]);
  });

  it("combine les caractéristiques cochées en OU et les filtres entre eux en ET", () => {
    expect(names(filterBackgrounds(backgrounds, { ...createEmptyBackgroundFilters(), abilities: ["FOR", "CHA"] }))).toEqual(["Acolyte", "Soldat"]);
    expect(
      names(filterBackgrounds(backgrounds, { ...createEmptyBackgroundFilters(), abilities: ["INT"], skills: ["religion"] })),
    ).toEqual(["Acolyte"]);
  });

  it("filtre par source", () => {
    expect(names(filterBackgrounds(backgrounds, { ...createEmptyBackgroundFilters(), sources: ["PHB 2024"] }))).toEqual(["Soldat"]);
  });

  it("compte les filtres actifs et liste les sources", () => {
    expect(countActiveBackgroundFilters({ search: "a", abilities: ["FOR"], skills: ["arcanes", "survie"], sources: [] })).toBe(4);
    expect(listBackgroundSources(backgrounds)).toEqual(["Forgotten Realms", "PHB 2024"]);
  });
});

describe("sélections limitées", () => {
  it("ajoute puis retire une valeur", () => {
    expect(toggleLimited(["FOR"], "DEX", 3)).toEqual(["FOR", "DEX"]);
    expect(toggleLimited(["FOR", "DEX"], "FOR", 3)).toEqual(["DEX"]);
  });

  it("remplace la plus ancienne sélection quand la limite est atteinte", () => {
    expect(toggleLimited(["arcanes", "histoire"], "survie", 2)).toEqual(["histoire", "survie"]);
  });

  it("remet les caractéristiques dans l'ordre de la feuille", () => {
    expect(sortAbilities(["CHA", "FOR", "INT"])).toEqual(["FOR", "INT", "CHA"]);
  });
});

describe("brouillon", () => {
  const valid = {
    ...createEmptyBackgroundDraft(),
    name: "Soldat",
    ability_scores: ["FOR", "DEX", "CON"] as DndBackground["ability_scores"],
    skill_proficiencies: ["athletisme", "intimidation"] as DndBackground["skill_proficiencies"],
  };

  it("valide un historique complet, don et outils facultatifs", () => {
    expect(validateBackgroundDraft(valid)).toBeNull();
  });

  it("exige un nom, 3 caractéristiques et 2 compétences", () => {
    expect(validateBackgroundDraft({ ...valid, name: " " })).toBe("Le nom de l'historique est obligatoire.");
    expect(validateBackgroundDraft({ ...valid, ability_scores: ["FOR", "DEX"] })).toBe("Choisissez exactement 3 caractéristiques.");
    expect(validateBackgroundDraft({ ...valid, skill_proficiencies: ["athletisme"] })).toBe("Choisissez exactement 2 compétences.");
  });

  it("convertit un historique en brouillon", () => {
    const draft = backgroundToDraft(background({ id: "b1", name: "Soldat", ability_scores: ["CON", "FOR", "DEX"], feat: { id: "f1", name: "Sauvagerie", benefits: [] } }));
    expect(draft).toMatchObject({ id: "b1", name: "Soldat", ability_scores: ["FOR", "DEX", "CON"], feat_id: "f1", equipment: "", tool_proficiency: "" });
  });
});

describe("affichage", () => {
  it("ajoute toujours l'alternative de 50 po à l'équipement", () => {
    expect(formatBackgroundEquipment("Lance, arc court, 20 flèches")).toBe("Lance, arc court, 20 flèches ; ou 50 po");
    expect(formatBackgroundEquipment("  ")).toBe("50 po");
  });

  it("connaît les 18 compétences", () => {
    expect(DND_SKILLS).toHaveLength(18);
    expect(skillLabel("medecine")).toBe("Médecine");
    expect(skillLabel("inconnue")).toBe("inconnue");
  });
});
