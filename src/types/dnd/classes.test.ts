import { describe, expect, it } from "vitest";
import type { DbClassRow, DndClassDraft } from "@/types/dnd/classes";
import {
  classDraftToPayload,
  classToDraft,
  cleanStartingEquipment,
  createEmptyClassDraft,
  createEmptySubclassDraft,
  createProgressionColumn,
  defaultProficiencyBonus,
  featuresByLevel,
  formatPrimaryAbilities,
  formatResourceRecovery,
  classUsesColumns,
  RESOURCE_COLUMN_KEY,
  formatSkillChoices,
  formatStartingEquipment,
  formatWeaponTrainings,
  highestSlotLevel,
  parseProgression,
  parseStartingEquipment,
  rowToClass,
  subclassDraftToPayload,
  validateClassBasics,
  validateClassDraft,
  validateClassFeatures,
  validateClassIdentity,
  validateClassProgression,
  validateSubclassIdentity,
  rowToSubclass,
  subclassToDraft,
  validateSubclassSpellcasting,
} from "@/types/dnd/classes";
import { createEmptyFeature, formatFeatureUsage, parseFeatures } from "@/types/dnd/features";

/** Brouillon de barbare valide, à adapter dans chaque test. */
function barbarian(patch: Partial<DndClassDraft> = {}): DndClassDraft {
  const draft = createEmptyClassDraft();
  return {
    ...draft,
    name: "Barbare",
    primary_abilities: ["FOR"],
    hit_die: "d12",
    saving_throws: ["FOR", "CON"],
    skill_choice_count: "2",
    skill_options: ["athletisme", "intimidation", "survie"],
    weapon_trainings: ["courante", "guerre"],
    armor_training: ["legere", "intermediaire", "boucliers"],
    starting_equipment: [],
    features: [{ ...createEmptyFeature(), title: "Rage", activation: "actif", uses: "2", level: "1" }],
    ...patch,
  };
}

const baseRow: DbClassRow = {
  id: "c1",
  name: "Barbare",
  description: null,
  image_url: null,
  source_book: null,
  primary_abilities: null,
  primary_ability: null,
  hit_die: "d12",
  saving_throw_proficiencies: ["CON", "FOR"],
  skill_choices_count: 2,
  skill_options: ["survie", "athletisme"],
  weapon_proficiencies: ["guerre", "courante"],
  weapon_proficiency_note: null,
  armor_training: ["boucliers", "legere"],
  starting_equipment_options: [],
  features: [],
  resource_name: null,
  resource_recovery: null,
  resource_short_rest_regain: null,
  is_spellcaster: null,
  spellcasting_ability: null,
  progression_columns: [],
  progression: [],
  campaign_id: null,
  is_custom: false,
  updated_at: "2026-12-04",
};

describe("bonus de maîtrise", () => {
  it("suit la progression standard", () => {
    expect([1, 4, 5, 8, 9, 13, 17, 20].map(defaultProficiencyBonus)).toEqual([2, 2, 3, 3, 4, 5, 6, 6]);
  });
});

describe("rowToClass", () => {
  it("trie les listes et reprend l'ancienne caractéristique principale", () => {
    const cls = rowToClass({ ...baseRow, primary_ability: "FOR" });
    expect(cls.primary_abilities).toEqual(["FOR"]);
    expect(cls.saving_throws).toEqual(["FOR", "CON"]);
    expect(cls.skill_options).toEqual(["athletisme", "survie"]);
    expect(cls.weapon_trainings).toEqual(["courante", "guerre"]);
    expect(cls.armor_training).toEqual(["legere", "boucliers"]);
    expect(cls.progression).toHaveLength(20);
  });

  it("ignore un dé de vie inconnu", () => {
    expect(rowToClass({ ...baseRow, hit_die: "d20" }).hit_die).toBe("d8");
  });
});

describe("parseProgression", () => {
  it("complète toujours les 20 niveaux et ignore les valeurs invalides", () => {
    const rows = parseProgression([
      { level: 3, proficiency_bonus: 2, resources: 3, extras: { rage: "+2", vide: "" }, cantrips: 4, prepared: "x", slots: [4, 2, -1] },
    ]);
    expect(rows).toHaveLength(20);
    expect(rows[2]).toEqual({ level: 3, proficiency_bonus: 2, resources: 3, extras: { rage: "+2" }, cantrips: 4, prepared: null, slots: [4, 2, 0, 0, 0, 0, 0, 0, 0] });
    expect(rows[4].proficiency_bonus).toBe(3);
  });
});

describe("équipement de départ", () => {
  it("lit le jsonb en ignorant les objets sans équipement", () => {
    expect(parseStartingEquipment([{ items: [{ equipment_id: "e1", quantity: 4 }, { quantity: 2 }], gold_cp: 1500 }, { items: [], gold_cp: null }])).toEqual([
      { items: [{ equipment_id: "e1", quantity: 4 }], gold_cp: 1500 },
    ]);
  });

  it("nettoie le brouillon : or en pc, lignes vides retirées", () => {
    expect(
      cleanStartingEquipment([
        { key: "a", items: [{ key: "i1", equipment_id: "e1", quantity: "4" }, { key: "i2", equipment_id: null, quantity: "1" }], gold: "15" },
        { key: "b", items: [], gold: "0,5" },
        { key: "c", items: [], gold: "" },
      ]),
    ).toEqual([
      { items: [{ equipment_id: "e1", quantity: 4 }], gold_cp: 1500 },
      { items: [], gold_cp: 50 },
    ]);
  });

  it("formate les choix A / B", () => {
    const names = new Map([
      ["e1", "Hachette"],
      ["e2", "Paquetage d'explorateur"],
    ]);
    const options = [
      { items: [{ equipment_id: "e1", quantity: 4 }, { equipment_id: "e2", quantity: 1 }], gold_cp: 1500 },
      { items: [], gold_cp: 7500 },
    ];
    expect(formatStartingEquipment(options, names)).toBe("(A) 4 × Hachette, Paquetage d'explorateur et 15 po ; ou (B) 75 po");
    expect(formatStartingEquipment([options[1]], names)).toBe("75 po");
  });

  it("refuse une quantité ou un montant invalide", () => {
    expect(validateClassBasics(barbarian({ starting_equipment: [{ key: "a", items: [{ key: "i", equipment_id: "e1", quantity: "0" }], gold: "" }] }))).toMatch(
      /\(A\).*quantité/,
    );
    expect(validateClassBasics(barbarian({ starting_equipment: [{ key: "a", items: [], gold: "abc" }] }))).toMatch(/\(A\).*or/);
  });
});

describe("validation de la classe", () => {
  it("accepte un brouillon complet", () => {
    expect(validateClassDraft(barbarian())).toBeNull();
  });

  it("exige un nom", () => {
    expect(validateClassIdentity(barbarian({ name: "  " }))).toMatch(/nom/);
  });

  it("exige une caractéristique principale et exactement deux jets de sauvegarde", () => {
    expect(validateClassBasics(barbarian({ primary_abilities: [] }))).toMatch(/caractéristique principale/);
    expect(validateClassBasics(barbarian({ saving_throws: ["FOR"] }))).toMatch(/exactement 2/);
  });

  it("exige assez de compétences proposées", () => {
    expect(validateClassBasics(barbarian({ skill_choice_count: "4" }))).toMatch(/au moins 4 compétences/);
    expect(validateClassBasics(barbarian({ skill_choice_count: "x" }))).toMatch(/entier/);
  });

  it("exige le nom de la ressource et la caractéristique d'incantation", () => {
    expect(validateClassProgression(barbarian({ has_resource: true, resource_name: " " }))).toMatch(/ressource/);
    expect(validateClassBasics(barbarian({ is_spellcaster: true }))).toMatch(/incantation/);
  });

  it("valide les aptitudes", () => {
    expect(validateClassFeatures(barbarian({ features: [{ ...createEmptyFeature(), description: "Sans titre" }] }))).toMatch(/aptitude doit avoir un titre/);
  });

  it("valide le tableau d'évolution", () => {
    const draft = barbarian({ is_spellcaster: true, spellcasting_ability: "CHA" });
    draft.progression = draft.progression.map((r) => (r.level === 2 ? { ...r, slots: ["2", "x", "", "", "", "", "", "", ""] } : r));
    expect(validateClassProgression(draft)).toMatch(/Niveau 2.*emplacements/);
    draft.progression = draft.progression.map((r) => (r.level === 2 ? { ...r, slots: Array(9).fill("") } : r));
    draft.progression[0].proficiency_bonus = "";
    expect(validateClassProgression(draft)).toMatch(/Niveau 1.*maîtrise/);
  });
});

describe("classDraftToPayload", () => {
  it("ne garde ressource et sorts que s'ils sont activés", () => {
    const draft = barbarian({ resource_name: "Rages", spellcasting_ability: "CHA" });
    draft.progression[0] = { ...draft.progression[0], resources: "2", cantrips: "3", slots: ["2", "", "", "", "", "", "", "", ""] };
    const payload = classDraftToPayload(draft);
    expect(payload.resource_name).toBeNull();
    expect(payload.spellcasting_ability).toBeNull();
    expect(payload.progression[0]).toMatchObject({ resources: null, cantrips: null, slots: Array(9).fill(0) });

    const caster = classDraftToPayload({ ...draft, has_resource: true, is_spellcaster: true });
    expect(caster.resource_name).toBe("Rages");
    expect(caster.progression[0]).toMatchObject({ resources: 2, cantrips: 3, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] });
  });

  it("retire les colonnes sans libellé et leurs valeurs", () => {
    const rage = createProgressionColumn("Dégâts de rage");
    const empty = createProgressionColumn("  ");
    const draft = barbarian({ progression_columns: [rage, empty] });
    draft.progression[0] = { ...draft.progression[0], extras: { [rage.key]: " +2 ", [empty.key]: "x" } };
    const payload = classDraftToPayload(draft);
    expect(payload.progression_columns).toEqual([{ key: rage.key, label: "Dégâts de rage" }]);
    expect(payload.progression[0].extras).toEqual({ [rage.key]: "+2" });
  });

  it("sans ressource, un coût en points devient un nombre d'utilisations", () => {
    const draft = barbarian({ features: [{ ...createEmptyFeature(), title: "Métamagie", activation: "actif", usesMode: "ressource", resourceCost: "2", uses: "1" }] });
    expect(classDraftToPayload(draft).features[0]).toMatchObject({ uses: 1, resource_cost: null });
    expect(classDraftToPayload({ ...draft, has_resource: true, resource_name: "Points de sorcellerie" }).features[0]).toMatchObject({ uses: null, resource_cost: 2 });
  });

  it("garde l'ancienne colonne primary_ability en phase", () => {
    expect(classDraftToPayload(barbarian({ primary_abilities: ["DEX", "FOR"] }))).toMatchObject({ primary_abilities: ["FOR", "DEX"], primary_ability: "FOR" });
  });

  it("aller-retour classe → brouillon → classe", () => {
    const cls = rowToClass({
      ...baseRow,
      primary_abilities: ["FOR"],
      resource_name: "Rages",
      starting_equipment_options: [{ items: [{ equipment_id: "e1", quantity: 4 }], gold_cp: 1550 }],
      features: [{ title: "Rage", description: "", level: 1, activation: "actif", resource_cost: null, uses: 2, recovery: "repos_long", spell_ids: [], upgrades: [], effects: [], options: [] }],
      progression: [{ level: 1, proficiency_bonus: 2, resources: 2, extras: {}, cantrips: null, prepared: null, slots: [] }],
    });
    const payload = classDraftToPayload(classToDraft(cls));
    expect(payload.starting_equipment_options).toEqual(cls.starting_equipment);
    expect(payload.features).toEqual(cls.features);
    expect(payload.progression).toEqual(cls.progression);
    expect(payload.resource_name).toBe("Rages");
  });
});

describe("affichage", () => {
  it("formate caractéristiques, compétences et armes", () => {
    expect(formatPrimaryAbilities(["FOR", "DEX"])).toBe("Force ou Dextérité");
    expect(formatSkillChoices(2, ["athletisme", "intimidation", "survie"])).toBe("x2 : Athlétisme, Intimidation ou Survie");
    expect(formatSkillChoices(0, [])).toBe("");
    expect(formatWeaponTrainings(["courante", "guerre"])).toBe("Armes courantes et armes de guerre");
    expect(formatWeaponTrainings(["courante"], "armes de guerre Légère")).toBe("Armes courantes (armes de guerre Légère)");
  });

  it("regroupe les aptitudes par niveau et trouve le plus haut emplacement", () => {
    const f = (title: string, level: number) => ({ title, description: "", level, activation: "passif" as const, uses: null, resource_cost: null, recovery: null, spell_ids: [], upgrades: [], effects: [], options: [] });
    expect(featuresByLevel([f("Rage", 1), f("Défense sans armure", 1), f("Attaque téméraire", 2)]).get(1)).toEqual(["Rage", "Défense sans armure"]);
    const rows = parseProgression([{ level: 5, slots: [4, 3, 2] }]);
    expect(highestSlotLevel(rows)).toBe(3);
  });
});

describe("sous-classes", () => {
  it("valide le nom et le niveau d'accès", () => {
    const draft = { ...createEmptySubclassDraft("c1"), name: "Voie du Berserker" };
    expect(validateSubclassIdentity(draft)).toBeNull();
    expect(validateSubclassIdentity({ ...draft, name: "" })).toMatch(/nom/);
    expect(validateSubclassIdentity({ ...draft, entry_level: "21" })).toMatch(/niveau/i);
  });

  it("construit la ligne à enregistrer", () => {
    const draft = { ...createEmptySubclassDraft("c1"), name: " Voie du Berserker ", features: [{ ...createEmptyFeature(), title: "Frénésie", level: "3" }] };
    expect(subclassDraftToPayload(draft)).toMatchObject({ class_id: "c1", name: "Voie du Berserker", entry_level: 3, source_book: null, features: [{ title: "Frénésie", level: 3 }] });
  });
});

describe("ressource de classe", () => {
  it("enregistre la récupération partielle au repos court (Rages)", () => {
    const draft = barbarian({ has_resource: true, resource_name: "Rages", resource_recovery: "repos_long", resource_short_rest_regain: "1" });
    const payload = classDraftToPayload(draft);
    expect(payload).toMatchObject({ resource_name: "Rages", resource_recovery: "repos_long", resource_short_rest_regain: 1 });
    expect(formatResourceRecovery(payload)).toBe("1 au repos court, toutes au repos long");
  });

  it("ignore la récupération partielle si tout revient au repos court", () => {
    const payload = classDraftToPayload(barbarian({ has_resource: true, resource_name: "Points de focalisation", resource_recovery: "repos_court", resource_short_rest_regain: "2" }));
    expect(payload.resource_short_rest_regain).toBeNull();
    expect(formatResourceRecovery(payload)).toBe("Toutes au repos court ou long");
  });

  it("sans ressource, aucune récupération n'est enregistrée", () => {
    expect(classDraftToPayload(barbarian({ resource_short_rest_regain: "1" }))).toMatchObject({ resource_recovery: null, resource_short_rest_regain: null });
  });

  it("refuse une récupération partielle invalide", () => {
    expect(validateClassProgression(barbarian({ has_resource: true, resource_name: "Rages", resource_short_rest_regain: "x" }))).toMatch(/repos court/);
  });

  it("une aptitude payée en points n'a pas de récupération propre", () => {
    const draft = barbarian({
      has_resource: true,
      resource_name: "Rages",
      features: [{ ...createEmptyFeature(), title: "Rage", activation: "actif", usesMode: "ressource", resourceCost: "1", recovery: "repos_court" }],
    });
    expect(classDraftToPayload(draft).features[0]).toMatchObject({ resource_cost: 1, uses: null, recovery: null });
  });

  it("relit la ressource depuis la base", () => {
    const cls = rowToClass({ ...baseRow, resource_name: "Rages", resource_recovery: "repos_long", resource_short_rest_regain: 1 });
    expect(classToDraft(cls)).toMatchObject({ has_resource: true, resource_recovery: "repos_long", resource_short_rest_regain: "1" });
    expect(rowToClass({ ...baseRow, resource_recovery: "repos_long", resource_short_rest_regain: 1 }).resource_recovery).toBeNull();
  });
});

describe("utilisations selon une colonne du tableau (Rage)", () => {
  const rageDraft = (patch: Partial<DndClassDraft> = {}) =>
    barbarian({
      has_resource: true,
      resource_name: "Rages",
      features: [
        { ...createEmptyFeature(), title: "Rage", activation: "actif", usesMode: "tableau", usesColumn: RESOURCE_COLUMN_KEY, recovery: "repos_long_partiel" },
      ],
      ...patch,
    });

  it("enregistre la colonne et la récupération partielle", () => {
    expect(validateClassDraft(rageDraft())).toBeNull();
    expect(classDraftToPayload(rageDraft()).features[0]).toMatchObject({
      uses: { column: RESOURCE_COLUMN_KEY },
      resource_cost: null,
      recovery: "repos_long_partiel",
    });
  });

  it("affiche le nom de la colonne", () => {
    const payload = classDraftToPayload(rageDraft());
    const columns = classUsesColumns(payload);
    expect(formatFeatureUsage(payload.features[0], { usesColumns: columns })).toBe(
      "Actif · Utilisations : colonne Rages du tableau · 1 au repos court, toutes au repos long",
    );
  });

  it("peut lire une colonne « autre bonus »", () => {
    const col = createProgressionColumn("Inspirations");
    const draft = barbarian({
      progression_columns: [col],
      features: [{ ...createEmptyFeature(), title: "Inspiration", activation: "actif", usesMode: "tableau", usesColumn: col.key }],
    });
    expect(validateClassFeatures(draft)).toBeNull();
    expect(classUsesColumns(classDraftToPayload(draft))).toEqual([{ key: col.key, label: "Inspirations" }]);
  });

  it("exige une colonne, et une colonne qui existe encore", () => {
    const noColumn = rageDraft({ features: [{ ...createEmptyFeature(), title: "Rage", activation: "actif", usesMode: "tableau", usesColumn: null }] });
    expect(validateClassFeatures(noColumn)).toMatch(/choisissez la colonne/);
    expect(validateClassFeatures(rageDraft({ has_resource: false }))).toMatch(/n'existe plus/);
  });

  it("aller-retour jsonb → brouillon", () => {
    const [feature] = parseFeatures([{ title: "Rage", activation: "actif", uses: { column: "ressource" }, recovery: "repos_long_partiel" }]);
    expect(feature).toMatchObject({ uses: { column: "ressource" }, recovery: "repos_long_partiel" });
    const draft = classToDraft({ ...rowToClass({ ...baseRow, resource_name: "Rages" }), features: [feature] });
    expect(draft.features[0]).toMatchObject({ usesMode: "tableau", usesColumn: "ressource", recovery: "repos_long_partiel" });
  });
});

describe("magie d'une sous-classe", () => {
  const row = { id: "s1", class_id: "c1", name: "Chevalier occulte", description: null, entry_level: 3, source_book: null, features: [], campaign_id: null, is_custom: false, updated_at: "" };
  const magicDraft = () => {
    const base = createEmptySubclassDraft("c1");
    return {
      ...base,
      name: "Chevalier occulte",
      has_spellcasting: true,
      spellcasting_ability: "INT" as const,
      spell_list_class_id: "mage",
      spell_progression: base.spell_progression.map((r) => ({ ...r, cantrips: "2", prepared: "3", slots: ["2", "", "", "", "1", "", "", "", ""] })),
    };
  };

  it("n'enregistre ni les niveaux avant l'accès, ni les emplacements au-delà du maximum", () => {
    const { spellcasting } = subclassDraftToPayload(magicDraft());
    expect(spellcasting).toMatchObject({ ability: "INT", slots_recovery: "repos_long", spell_list_class_id: "mage" });
    expect(spellcasting?.progression[1]).toEqual({ level: 2, cantrips: null, prepared: null, slots: Array(9).fill(0) });
    expect(spellcasting?.progression[2]).toEqual({ level: 3, cantrips: 2, prepared: 3, slots: [2, 0, 0, 0, 0, 0, 0, 0, 0] });
  });

  it("fait l'aller-retour, et reste sans magie par défaut (y compris avant la migration)", () => {
    const { spellcasting } = subclassDraftToPayload(magicDraft());
    const saved = rowToSubclass({ ...row, spellcasting });
    expect(saved.spellcasting).toEqual(spellcasting);
    expect(subclassDraftToPayload(subclassToDraft(saved)).spellcasting).toEqual(spellcasting);
    expect(rowToSubclass(row).spellcasting).toBeNull();
    expect(subclassDraftToPayload(createEmptySubclassDraft("c1")).spellcasting).toBeNull();
  });

  it("exige la caractéristique et la liste de sorts, et contrôle les cases visibles", () => {
    const draft = magicDraft();
    expect(validateSubclassSpellcasting(draft)).toBeNull();
    expect(validateSubclassSpellcasting({ ...draft, spellcasting_ability: null })).toMatch(/incantation/);
    expect(validateSubclassSpellcasting({ ...draft, spell_list_class_id: null })).toMatch(/liste de sorts/);
    const bad = (level: number) => ({ ...draft, spell_progression: draft.spell_progression.map((r) => (r.level === level ? { ...r, prepared: "x" } : r)) });
    expect(validateSubclassSpellcasting(bad(5))).toMatch(/^Niveau 5/);
    expect(validateSubclassSpellcasting(bad(2))).toBeNull();
    expect(validateSubclassSpellcasting({ ...bad(5), has_spellcasting: false })).toBeNull();
  });
});
