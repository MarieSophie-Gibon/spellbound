import { describe, expect, it } from "vitest";
import { featuresUpgradedAt } from "@/types/dnd/characters";
import { featuresByLevel, rowToClass } from "@/types/dnd/classes";
import {
  cleanFeatures,
  createEmptyEffect,
  createEmptyFeature,
  createEmptyOption,
  createEmptyUpgrade,
  featureToDraft,
  formatFeatureUsage,
  parseFeatures,
  validateFeatures,
  type DndFeatureDraft,
  type DndFeatureUpgradeDraft,
} from "@/types/dnd/features";
import type { DndSpecies } from "@/types/dnd/species";

const draft = (patch: Partial<DndFeatureDraft>): DndFeatureDraft => ({ ...createEmptyFeature(), title: "Inspiration", ...patch });
const upgrade = (patch: Partial<DndFeatureUpgradeDraft>): DndFeatureUpgradeDraft => ({ ...createEmptyUpgrade(), ...patch });

describe("utilisations selon une caractéristique", () => {
  it("enregistre, relit et affiche le modificateur choisi", () => {
    const [saved] = cleanFeatures([draft({ activation: "actif", usesMode: "caracteristique", usesAbility: "CHA" })]);
    expect(saved).toMatchObject({ uses: { ability: "CHA" }, resource_cost: null, recovery: "repos_long" });
    expect(parseFeatures([saved])).toEqual([saved]);
    expect(featureToDraft(saved)).toMatchObject({ usesMode: "caracteristique", usesAbility: "CHA", usesColumn: null });
    expect(formatFeatureUsage(saved)).toBe("Actif · Utilisations : modificateur de Charisme (min. 1) · Repos long");
    expect(formatFeatureUsage({ ...saved, uses: { ability: "INT" } })).toContain("modificateur d'Intelligence");
  });

  it("exige une caractéristique et ignore une valeur inconnue en base", () => {
    expect(validateFeatures([draft({ activation: "actif", usesMode: "caracteristique" })], "aptitude")).toContain("choisissez la caractéristique");
    expect(parseFeatures([{ title: "A", activation: "actif", uses: { ability: "LUCK" } }])[0].uses).toBe(1);
  });
});

describe("plusieurs sorts liés", () => {
  it("garde tous les sorts, sans doublon à la lecture", () => {
    const [saved] = cleanFeatures([draft({ linkSpell: true, spell_ids: ["s1", "s2"] })]);
    expect(saved.spell_ids).toEqual(["s1", "s2"]);
    expect(parseFeatures([{ title: "A", spell_ids: ["s1", "s1", 3, "s2"] }])[0].spell_ids).toEqual(["s1", "s2"]);
  });
});

describe("niveaux supérieurs", () => {
  it("nettoie, trie par niveau et fait l'aller-retour", () => {
    const [saved] = cleanFeatures([
      draft({ upgrades: [upgrade({ level: "9", spell_ids: ["s1", "s2"] }), upgrade({ level: "7" }), upgrade({ level: "5", title: " d8 ", description: " Le dé devient un d8. " })] }),
    ]);
    expect(saved.upgrades).toEqual([
      { level: 5, title: "d8", description: "Le dé devient un d8.", spell_ids: [] },
      { level: 9, title: "", description: "", spell_ids: ["s1", "s2"] },
    ]);
    expect(parseFeatures([saved])).toEqual([saved]);
    expect(cleanFeatures([featureToDraft(saved)])).toEqual([saved]);
  });

  it("exige un niveau supérieur à celui de l'aptitude", () => {
    const check = (level: string) => validateFeatures([draft({ level: "3", upgrades: [upgrade({ level, title: "d8" })] })], "aptitude");
    expect(check("4")).toBeNull();
    for (const bad of ["", "3", "21", "x"]) expect(check(bad)).toBe("« Inspiration » : chaque niveau supérieur doit être un entier entre 4 et 20.");
  });

  it("signale les évolutions dans le tableau de classe et à la montée de niveau", () => {
    const features = parseFeatures([{ title: "Inspiration", level: 1, upgrades: [{ level: 5, title: "d8" }] }, { title: "Source", level: 5 }]);
    expect(featuresByLevel(features).get(5)).toEqual(["Source", "Inspiration (amélioration)"]);
    const cls = { ...rowToClass({ id: "c", name: "Barde" } as Parameters<typeof rowToClass>[0]), features };
    const ctx = { cls, subclass: null, species: null };
    expect(featuresUpgradedAt(ctx, 5).map((g) => g.feature.title)).toEqual(["Inspiration"]);
    expect(featuresUpgradedAt(ctx, 6)).toEqual([]);
  });
});

describe("niveaux supérieurs d'une option", () => {
  const withOption = (level: string, title = "Tueur de colosses") =>
    draft({ level: "3", options: [{ ...createEmptyOption(), title, upgrades: [upgrade({ level, title: "2d8", spell_ids: ["s1"] })] }] });

  it("fait l'aller-retour et garde une option sans évolution", () => {
    const [saved] = cleanFeatures([withOption("11")]);
    expect(saved.options).toEqual([{ title: "Tueur de colosses", description: "", resource_cost: null, upgrades: [{ level: 11, title: "2d8", description: "", spell_ids: ["s1"] }] }]);
    expect(parseFeatures([saved])).toEqual([saved]);
    expect(cleanFeatures([featureToDraft(saved)])).toEqual([saved]);
    expect(parseFeatures([{ title: "A", options: [{ title: "X" }] }])[0].options).toEqual([{ title: "X", description: "", resource_cost: null, upgrades: [] }]);
  });

  it("valide le niveau et le titre de l'option", () => {
    expect(validateFeatures([withOption("11")], "aptitude")).toBeNull();
    expect(validateFeatures([withOption("3")], "aptitude")).toBe(
      "« Inspiration », option « Tueur de colosses » : chaque niveau supérieur doit être un entier entre 4 et 20.",
    );
    expect(validateFeatures([withOption("11", "")], "aptitude")).toBe("« Inspiration » : chaque option doit avoir un titre.");
  });

  it("n'améliore l'aptitude du personnage que si l'option est celle retenue", () => {
    const features = parseFeatures([{ title: "Proie", level: 3, options: [{ title: "Colosses", upgrades: [{ level: 11, title: "2d8" }] }, { title: "Horde" }] }]);
    expect(featuresByLevel(features).get(11)).toEqual(["Proie (amélioration)"]);
    const cls = { ...rowToClass({ id: "c", name: "Rôdeur" } as Parameters<typeof rowToClass>[0]), features };
    const at = (choice: string) => featuresUpgradedAt({ cls, subclass: null, species: null }, 11, { "classe:3:proie": choice });
    expect(at("Colosses")).toHaveLength(1);
    expect(at("Horde")).toEqual([]);
  });
});

describe("niveaux supérieurs d'un effet", () => {
  const withEffect = (level: string, title = "Résistance") =>
    draft({ level: "3", effects: [{ ...createEmptyEffect(), title, upgrades: [upgrade({ level, title: "Immunité", spell_ids: ["s1"] })] }] });

  it("fait l'aller-retour et lit un ancien effet sans évolution", () => {
    const [saved] = cleanFeatures([withEffect("11")]);
    expect(saved.effects).toEqual([
      { title: "Résistance", description: "", resource_cost: null, upgrades: [{ level: 11, title: "Immunité", description: "", spell_ids: ["s1"] }] },
    ]);
    expect(parseFeatures([saved])).toEqual([saved]);
    expect(cleanFeatures([featureToDraft(saved)])).toEqual([saved]);
    expect(parseFeatures([{ title: "A", effects: [{ title: "X" }] }])[0].effects).toEqual([{ title: "X", description: "", resource_cost: null, upgrades: [] }]);
  });

  it("valide le niveau et le titre de l'effet", () => {
    expect(validateFeatures([withEffect("11")], "trait spécial")).toBeNull();
    expect(validateFeatures([withEffect("3")], "trait spécial")).toBe(
      "« Inspiration », effet « Résistance » : chaque niveau supérieur doit être un entier entre 4 et 20.",
    );
    expect(validateFeatures([withEffect("11", "")], "trait spécial")).toBe("« Inspiration » : chaque effet doit avoir un titre.");
  });

  it("améliore le trait d'espèce ou l'aptitude de classe au niveau concerné", () => {
    const features = parseFeatures([{ title: "Héritage", level: 1, effects: [{ title: "Résistance", upgrades: [{ level: 5, title: "Immunité" }] }] }]);
    expect(featuresByLevel(features).get(5)).toEqual(["Héritage (amélioration)"]);
    const species = { name: "Tieffelin", traits: features } as DndSpecies;
    const at = (level: number) => featuresUpgradedAt({ cls: null, subclass: null, species }, level);
    expect(at(5).map((g) => [g.source, g.feature.title])).toEqual([["espece", "Héritage"]]);
    expect(at(6)).toEqual([]);
  });
});

describe("coût d'un effet ou d'une option", () => {
  const metamagie = (cost: string) =>
    draft({
      title: "Métamagie",
      effects: [{ ...createEmptyEffect(), title: "Regain", resourceCost: cost }],
      options: [
        { ...createEmptyOption(), title: "Sort accéléré", resourceCost: "2" },
        { ...createEmptyOption(), title: "Sans coût" },
      ],
    });

  it("s'enregistre même sur une aptitude passive et fait l'aller-retour", () => {
    const [saved] = cleanFeatures([metamagie("1")]);
    expect(saved).toMatchObject({ activation: "passif", resource_cost: null });
    expect(saved.effects.map((e) => e.resource_cost)).toEqual([1]);
    expect(saved.options.map((o) => o.resource_cost)).toEqual([2, null]);
    expect(parseFeatures([saved])).toEqual([saved]);
    expect(cleanFeatures([featureToDraft(saved)])).toEqual([saved]);
  });

  it("accepte un coût vide et refuse un coût invalide", () => {
    expect(validateFeatures([metamagie("")], "aptitude")).toBeNull();
    for (const bad of ["0", "x", "100"]) {
      expect(validateFeatures([metamagie(bad)], "aptitude")).toBe("« Métamagie », effet « Regain » : le coût en points doit être un entier entre 1 et 99, ou vide.");
    }
  });
});
