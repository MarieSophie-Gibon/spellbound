import { describe, expect, it } from "vitest";
import {
  createEmptySpeciesDraft,
  formatSizes,
  formatSpeed,
  speciesDraftToPayload,
  speciesToDraft,
  validateSpeciesDraft,
  createEmptyTrait,
  formatTraitUsage,
  parseSpeciesTraits,
  type DndSpecies,
  type DndSpeciesTrait,
  type DndSpeciesTraitDraft,
} from "@/types/dnd/species";

function passive(title: string, description = ""): DndSpeciesTrait {
  return { title, description, level: 1, activation: "passif", uses: null, recovery: null };
}

function species(overrides: Partial<DndSpecies>): DndSpecies {
  return {
    id: overrides.name ?? "id",
    name: "Espèce",
    description: null,
    image_url: null,
    creature_type: "humanoide",
    sizes: ["M"],
    speed_m: 9,
    traits: [],
    source_book: null,
    campaign_id: null,
    is_custom: false,
    updated_at: "2026-12-04T00:00:00Z",
    ...overrides,
  };
}

const elfe = species({ name: "Elfe", creature_type: "fee", speed_m: 10.5 });
const draftTrait = (overrides: Partial<DndSpeciesTraitDraft>): DndSpeciesTraitDraft => ({ ...createEmptyTrait(), ...overrides });

describe("affichage", () => {
  it("formate les tailles dans l'ordre, avec le choix quand il y en a plusieurs", () => {
    expect(formatSizes(["M"])).toBe("Moyenne");
    expect(formatSizes(["M", "P"])).toBe("Petite ou Moyenne (au choix)");
    expect(formatSizes(["G", "P", "M"])).toBe("Petite, Moyenne ou Grande (au choix)");
    expect(formatSizes([])).toBe("");
  });

  it("formate la vitesse en mètres", () => {
    expect(formatSpeed(9)).toBe("9 m");
    expect(formatSpeed(10.5)).toBe("10,5 m");
    expect(formatSpeed(null)).toBe("");
  });
});

describe("brouillon", () => {
  it("valide le nom, la taille, la vitesse et les titres de traits", () => {
    const draft = { ...createEmptySpeciesDraft(), name: "Nain" };
    expect(validateSpeciesDraft(draft)).toBeNull();
    expect(validateSpeciesDraft({ ...draft, name: " " })).toBe("Le nom de l'espèce est obligatoire.");
    expect(validateSpeciesDraft({ ...draft, sizes: [] })).toBe("Choisissez au moins une catégorie de taille.");
    expect(validateSpeciesDraft({ ...draft, speed: "" })).toBe("La vitesse est obligatoire (ex : 9).");
    expect(validateSpeciesDraft({ ...draft, speed: "rapide" })).toContain("La vitesse doit être un nombre");
    expect(validateSpeciesDraft({ ...draft, traits: [draftTrait({ title: "", description: "Texte" })] })).toBe("Chaque trait spécial doit avoir un titre.");
  });

  it("nettoie le brouillon à l'enregistrement", () => {
    const payload = speciesDraftToPayload({
      ...createEmptySpeciesDraft(),
      name: " Gnome ",
      sizes: ["M", "P"],
      speed: "10,5",
      traits: [
        draftTrait({ title: " Ruse gnome ", description: " Avantage ", uses: "3" }),
        draftTrait({ title: "", description: " " }),
      ],
    });
    expect(payload).toMatchObject({
      name: "Gnome",
      description: null,
      sizes: ["P", "M"],
      speed_m: 10.5,
      traits: [{ title: "Ruse gnome", description: "Avantage", level: 1, activation: "passif", uses: null, recovery: null }],
      source_book: null,
    });
  });

  it("aller-retour espèce → brouillon → enregistrement", () => {
    const draft = speciesToDraft({ ...elfe, image_url: "https://exemple/elfe.png" });
    expect(draft).toMatchObject({ speed: "10,5", creature_type: "fee", image_url: "https://exemple/elfe.png" });
    expect(draft.traits).toHaveLength(1);
    expect(speciesDraftToPayload(draft)).toMatchObject({ speed_m: 10.5, creature_type: "fee", sizes: ["M"], traits: [] });
  });
});

describe("traits passifs et actifs", () => {
  it("enregistre l'usage d'un trait actif et le vide pour un trait passif", () => {
    const traits = speciesDraftToPayload({
      ...createEmptySpeciesDraft(),
      name: "Drakéide",
      traits: [
        draftTrait({ title: "Souffle", activation: "actif", uses: "2", recovery: "repos_long" }),
        draftTrait({ title: "Vol draconique", activation: "actif", usesMode: "maitrise", uses: "", recovery: "repos_court" }),
        draftTrait({ title: "Résistance", activation: "passif", uses: "4", recovery: "repos_court" }),
      ],
    }).traits;
    expect(traits).toEqual([
      { title: "Souffle", description: "", level: 1, activation: "actif", uses: 2, recovery: "repos_long" },
      { title: "Vol draconique", description: "", level: 1, activation: "actif", uses: "maitrise", recovery: "repos_court" },
      { title: "Résistance", description: "", level: 1, activation: "passif", uses: null, recovery: null },
    ]);
  });

  it("exige un nombre d'utilisations valide pour un trait actif", () => {
    const draft = { ...createEmptySpeciesDraft(), name: "Nain" };
    const withUses = (uses: string) => validateSpeciesDraft({ ...draft, traits: [draftTrait({ title: "Robustesse", activation: "actif", uses })] });
    expect(withUses("2")).toBeNull();
    expect(withUses("")).toContain("« Robustesse » : le nombre d'utilisations");
    expect(withUses("0")).not.toBeNull();
    expect(withUses("1,5")).not.toBeNull();
    expect(validateSpeciesDraft({ ...draft, traits: [draftTrait({ title: "Passif", uses: "x" })] })).toBeNull();
  });

  it("lit l'ancien format sans activation comme passif et corrige les valeurs inconnues", () => {
    expect(parseSpeciesTraits([{ title: "Vision", description: "18 m" }])).toEqual([passive("Vision", "18 m")]);
    expect(parseSpeciesTraits([{ title: "Souffle", activation: "actif", uses: 0, recovery: "aube" }])).toEqual([
      { title: "Souffle", description: "", level: 1, activation: "actif", uses: 1, recovery: "repos_long" },
    ]);
  });

  it("résume l'usage du trait", () => {
    expect(formatTraitUsage(passive("Vision"))).toBe("Passif");
    expect(formatTraitUsage({ activation: "actif", uses: 1, recovery: "repos_long" })).toBe("Actif · 1 utilisation · Repos long");
    expect(formatTraitUsage({ activation: "actif", uses: "maitrise", recovery: "repos_court" })).toBe(
      "Actif · Utilisations : bonus de maîtrise · Repos court ou long",
    );
  });

  it("aller-retour d'un trait actif dans le brouillon", () => {
    const draft = speciesToDraft(species({ name: "Drakéide", traits: [{ title: "Vol", description: "", level: 1, activation: "actif", uses: "maitrise", recovery: "repos_long" }] }));
    expect(draft.traits[0]).toMatchObject({ activation: "actif", usesMode: "maitrise", recovery: "repos_long" });
    expect(speciesDraftToPayload(draft).traits[0]).toMatchObject({ uses: "maitrise" });
  });
});

describe("niveau de personnage des traits", () => {
  it("enregistre le niveau saisi et l'exige entre 1 et 20", () => {
    const draft = { ...createEmptySpeciesDraft(), name: "Drakéide" };
    const withLevel = (level: string) => ({ ...draft, traits: [draftTrait({ title: "Vol draconique", level })] });
    expect(speciesDraftToPayload(withLevel(" 5 ")).traits[0].level).toBe(5);
    expect(validateSpeciesDraft(withLevel("5"))).toBeNull();
    for (const bad of ["", "0", "21", "3,5", "cinq"]) {
      expect(validateSpeciesDraft(withLevel(bad))).toBe("« Vol draconique » : le niveau de personnage doit être un entier entre 1 et 20.");
    }
  });

  it("lit un trait sans niveau (ou avec un niveau invalide) comme niveau 1, et fait l'aller-retour", () => {
    expect(parseSpeciesTraits([{ title: "A" }, { title: "B", level: 25 }, { title: "C", level: 5 }]).map((t) => t.level)).toEqual([1, 1, 5]);
    const draft = speciesToDraft(species({ name: "Drakéide", traits: [{ ...passive("Vol"), level: 5 }] }));
    expect(draft.traits[0].level).toBe("5");
    expect(speciesDraftToPayload(draft).traits[0].level).toBe(5);
  });
});
