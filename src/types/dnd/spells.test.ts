import { describe, expect, it } from "vitest";
import {
  countActiveSpellFilters,
  createEmptySpellDraft,
  createEmptySpellFilters,
  filterSpells,
  formatSpellComponents,
  listSpellSources,
  spellLevelLabel,
  validateSpellDraft,
  type DndSpell,
} from "@/types/dnd/spells";

function spell(overrides: Partial<DndSpell>): DndSpell {
  return {
    id: overrides.name ?? "id",
    name: "Sort",
    level: 1,
    school: "evocation",
    casting_time: "action",
    range: null,
    components: [],
    material: null,
    duration: null,
    concentration: false,
    ritual: false,
    saving_throw: null,
    damage: null,
    higher_levels: null,
    description: null,
    source_book: null,
    classes: [],
    campaign_id: null,
    is_custom: false,
    updated_at: "2026-12-03T00:00:00Z",
    ...overrides,
  };
}

const magicien = { id: "c-mag", name: "Magicien" };
const clerc = { id: "c-clerc", name: "Clerc" };

const spells = [
  spell({ name: "Boule de feu", level: 3, school: "evocation", classes: [magicien], source_book: "Player's Handbook 2024" }),
  spell({ name: "Bouclier", level: 1, school: "abjuration", casting_time: "reaction", classes: [magicien] }),
  spell({ name: "Bénédiction", level: 1, school: "enchantement", concentration: true, classes: [clerc], source_book: "Player's Handbook 2024" }),
  spell({ name: "Identification", level: 1, school: "divination", casting_time: "minute_1", ritual: true, classes: [magicien] }),
  spell({ name: "Lumière", level: 0, school: "evocation", classes: [magicien, clerc], source_book: "Forgotten Realms" }),
];

const names = (list: DndSpell[]) => list.map((s) => s.name);

describe("filterSpells", () => {
  it("trie par niveau puis par titre sans filtre", () => {
    expect(names(filterSpells(spells, createEmptySpellFilters()))).toEqual(["Lumière", "Bénédiction", "Bouclier", "Identification", "Boule de feu"]);
  });

  it("recherche sans tenir compte des accents ni de la casse", () => {
    expect(names(filterSpells(spells, { ...createEmptySpellFilters(), search: "BENE" }))).toEqual(["Bénédiction"]);
  });

  it("combine en OU dans une catégorie et en ET entre catégories", () => {
    const filters = { ...createEmptySpellFilters(), levels: [0, 3], schools: ["evocation" as const], classIds: [clerc.id] };
    expect(names(filterSpells(spells, filters))).toEqual(["Lumière"]);
  });

  it("filtre sur la concentration, le temps d'incantation et la source", () => {
    expect(names(filterSpells(spells, { ...createEmptySpellFilters(), concentration: "yes" }))).toEqual(["Bénédiction"]);
    expect(names(filterSpells(spells, { ...createEmptySpellFilters(), castingTimes: ["reaction"] }))).toEqual(["Bouclier"]);
    expect(names(filterSpells(spells, { ...createEmptySpellFilters(), castingTimes: ["minute_1"] }))).toEqual(["Identification"]);
    expect(names(filterSpells(spells, { ...createEmptySpellFilters(), ritual: "yes" }))).toEqual(["Identification"]);
    expect(names(filterSpells(spells, { ...createEmptySpellFilters(), ritual: "no" }))).not.toContain("Identification");
    expect(names(filterSpells(spells, { ...createEmptySpellFilters(), sources: ["Forgotten Realms"] }))).toEqual(["Lumière"]);
  });

  it("compte les filtres actifs", () => {
    expect(countActiveSpellFilters(createEmptySpellFilters())).toBe(0);
    expect(countActiveSpellFilters({ ...createEmptySpellFilters(), search: "x", levels: [1, 2], concentration: "no" })).toBe(4);
  });
});

describe("helpers de sort", () => {
  it("liste les sources distinctes", () => {
    expect(listSpellSources(spells)).toEqual(["Forgotten Realms", "Player's Handbook 2024"]);
  });

  it("formate les composantes dans l'ordre V, S, M avec le matériel", () => {
    expect(formatSpellComponents(["M", "V"], "une pincée de soufre")).toBe("V, M (une pincée de soufre)");
    expect(formatSpellComponents(["S", "V"], "ignoré")).toBe("V, S");
    expect(formatSpellComponents([])).toBe("");
  });

  it("libelle le niveau", () => {
    expect(spellLevelLabel(0)).toBe("Sort mineur");
    expect(spellLevelLabel(4)).toBe("Niveau 4");
  });

  it("valide le brouillon", () => {
    expect(validateSpellDraft(createEmptySpellDraft())).toMatch(/titre/);
    expect(validateSpellDraft({ ...createEmptySpellDraft(), name: "Projectile magique" })).toBeNull();
    expect(validateSpellDraft({ ...createEmptySpellDraft(), name: "x", level: 10 })).toMatch(/niveau/);
  });
});
