import { describe, expect, it } from "vitest";
import {
  createEmptySpeciesDraft,
  formatSizes,
  formatSpeed,
  speciesDraftToPayload,
  speciesToDraft,
  validateSpeciesDraft,
  createEmptyTrait,
  createEmptyTraitOption,
  formatTraitUsage,
  parseSpeciesTraits,
  type DndSpecies,
  type DndSpeciesTrait,
  type DndSpeciesTraitDraft,
} from "@/types/dnd/species";

function passive(title: string, description = ""): DndSpeciesTrait {
  return { title, description, level: 1, activation: "passif", uses: null, recovery: null, spell_ids: [], upgrades: [], resource_cost: null, effects: [], options: [] };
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
      traits: [{ title: "Ruse gnome", description: "Avantage", level: 1, activation: "passif", uses: null, recovery: null, spell_ids: [], upgrades: [], resource_cost: null, effects: [], options: [] }],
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
      { title: "Souffle", description: "", level: 1, activation: "actif", uses: 2, recovery: "repos_long", spell_ids: [], upgrades: [], resource_cost: null, effects: [], options: [] },
      { title: "Vol draconique", description: "", level: 1, activation: "actif", uses: "maitrise", recovery: "repos_court", spell_ids: [], upgrades: [], resource_cost: null, effects: [], options: [] },
      { title: "Résistance", description: "", level: 1, activation: "passif", uses: null, recovery: null, spell_ids: [], upgrades: [], resource_cost: null, effects: [], options: [] },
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
      { title: "Souffle", description: "", level: 1, activation: "actif", uses: 1, recovery: "repos_long", spell_ids: [], upgrades: [], resource_cost: null, effects: [], options: [] },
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
    const draft = speciesToDraft(species({ name: "Drakéide", traits: [{ title: "Vol", description: "", level: 1, activation: "actif", uses: "maitrise", recovery: "repos_long", spell_ids: [], upgrades: [], resource_cost: null, effects: [], options: [] }] }));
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

describe("sort lié aux traits", () => {
  it("enregistre le sort lié, y compris sur un trait qui n'a que lui, et fait l'aller-retour", () => {
    const draft = {
      ...createEmptySpeciesDraft(),
      name: "Tieffelin",
      traits: [draftTrait({ title: "Héritage infernal", level: "3", linkSpell: true, spell_ids: ["sort-1"] }), draftTrait({ linkSpell: true, spell_ids: ["sort-2"] })],
    };
    // Un trait avec seulement un sort est conservé : il lui faut alors un titre.
    expect(validateSpeciesDraft(draft)).toBe("Chaque trait spécial doit avoir un titre.");
    const ok = { ...draft, traits: [draft.traits[0]] };
    expect(speciesDraftToPayload(ok).traits[0]).toMatchObject({ spell_ids: ["sort-1"], level: 3 });
    expect(speciesToDraft(species({ traits: speciesDraftToPayload(ok).traits })).traits[0].spell_ids).toEqual(["sort-1"]);
  });

  it("lit l'ancien champ spell_id, et l'ignore s'il est absent ou invalide", () => {
    expect(parseSpeciesTraits([{ title: "A" }, { title: "B", spell_id: "" }, { title: "C", spell_id: 3 }, { title: "D", spell_id: "x" }]).map((t) => t.spell_ids)).toEqual([
      [],
      [],
      [],
      ["x"],
    ]);
  });
});

describe("case « Relié à un ou plusieurs sorts »", () => {
  const draft = { ...createEmptySpeciesDraft(), name: "Elfe" };

  it("ignore le sort quand la case est décochée", () => {
    const payload = speciesDraftToPayload({ ...draft, traits: [draftTrait({ title: "Lignage", linkSpell: false, spell_ids: ["sort-1"] })] });
    expect(payload.traits[0].spell_ids).toEqual([]);
  });

  it("exige un sort quand la case est cochée, et coche la case d'un trait déjà relié", () => {
    expect(validateSpeciesDraft({ ...draft, traits: [draftTrait({ title: "Lignage", linkSpell: true })] })).toBe(
      "« Lignage » : choisissez au moins un sort, ou décochez « Relié à un ou plusieurs sorts ».",
    );
    const roundTrip = speciesToDraft(species({ traits: [{ ...passive("Lignage"), spell_ids: ["sort-1"] }, passive("Transe")] }));
    expect(roundTrip.traits.map((t) => t.linkSpell)).toEqual([true, false]);
  });
});

describe("options des traits", () => {
  const draft = { ...createEmptySpeciesDraft(), name: "Aasimar" };
  const option = (title: string, description = "") => ({ ...createEmptyTraitOption(), title, description });

  it("enregistre les options nettoyées, dans l'ordre, sans les options vides", () => {
    const payload = speciesDraftToPayload({
      ...draft,
      traits: [
        draftTrait({
          title: "Révélation céleste",
          level: "3",
          options: [option(" Ailes célestes ", " Vitesse de vol "), option("", "  "), option("Linceul nécrotique")],
        }),
      ],
    });
    expect(payload.traits[0].options).toEqual([
      { title: "Ailes célestes", description: "Vitesse de vol", resource_cost: null, upgrades: [] },
      { title: "Linceul nécrotique", description: "", resource_cost: null, upgrades: [] },
    ]);
  });

  it("exige un titre pour chaque option renseignée", () => {
    expect(validateSpeciesDraft({ ...draft, traits: [draftTrait({ title: "Révélation céleste", options: [option("", "Lumière vive")] })] })).toBe(
      "« Révélation céleste » : chaque option doit avoir un titre.",
    );
  });

  it("lit les options depuis la base (absentes = aucune) et fait l'aller-retour", () => {
    expect(parseSpeciesTraits([{ title: "A" }, { title: "B", options: [{ title: "X" }, { description: "" }, "bruit"] }]).map((t) => t.options)).toEqual([
      [],
      [{ title: "X", description: "", resource_cost: null, upgrades: [] }],
    ]);
    const roundTrip = speciesToDraft(species({ traits: [{ ...passive("Révélation"), options: [{ title: "Ailes", description: "Vol", resource_cost: null, upgrades: [] }] }] }));
    expect(roundTrip.traits[0].options).toMatchObject([{ title: "Ailes", description: "Vol" }]);
    expect(speciesDraftToPayload(roundTrip).traits[0].options).toEqual([{ title: "Ailes", description: "Vol", resource_cost: null, upgrades: [] }]);
  });
});
