import { describe, expect, it } from "vitest";
import type { DndBackground } from "@/types/dnd/backgrounds";
import type { DndClass, DndSubclass } from "@/types/dnd/classes";
import { createDefaultProgression, spellListClassId, withSubclassMagic } from "@/types/dnd/classes";
import type { DndEquipment } from "@/types/dnd/equipment";
import type { DndFeature } from "@/types/dnd/features";
import type { DndSpecies } from "@/types/dnd/species";
import {
  characterDraftToPayload,
  characterToDraft,
  classStandardArray,
  computeArmorClass,
  createEmptyCharacterDraft,
  createEmptyResourceDraft,
  formatResourceFormula,
  longRestPatch,
  parseSpellSlotsUsed,
  setSpellSlotsUsed,
  parseResources,
  resourceMax,
  shortRestPatch,
  upsertResource,
  validateResourceDraft,
  deriveCharacter,
  draftAsCharacter,
  featureKey,
  featuresUnlockedAt,
  finalAbilities,
  grantedFeatures,
  levelForXp,
  levelUpPayload,
  normalizeLevelChoices,
  pointBuySpent,
  requiresSubclass,
  rollAbilityScore,
  rowToCharacter,
  suggestAbilityAssignment,
  validateBackgroundBonuses,
  validateCharacterAbilities,
  validateCharacterCapacities,
  validateCharacterClass,
  validateCharacterOrigins,
  validateLevelUpBonuses,
  activeBonuses,
  addInventoryItem,
  addItemBonus,
  adjustPurse,
  characterInventory,
  characterPurse,
  freeBonusValue,
  parseInventory,
  removeInventoryItem,
  setFreeBonus,
  statFreeBonusTargets,
  toggleEquipped,
  baseAbilityPatch,
  setSkillProficiency,
  statBonusTargets,
  minimumBonus,
  parseBonuses,
  parseExtraProficiencies,
  sheetEditForm,
  sheetEditPatch,
  sumBonuses,
  type DndCharacter,
  type DndCharacterDraft,
  type DndCharacterValidationContext,
} from "@/types/dnd/characters";

const feature = (title: string, level: number, options: string[] = []): DndFeature => ({
  title,
  description: "",
  level,
  activation: "passif",
  uses: null,
  resource_cost: null,
  recovery: null,
  spell_ids: [],
  upgrades: [],
  effects: [],
  options: options.map((o) => ({ title: o, description: "", resource_cost: null, upgrades: [] })),
});

const progression = createDefaultProgression().map((row) => ({
  ...row,
  cantrips: 3,
  prepared: row.level + 1,
  slots: row.level >= 3 ? [4, 2, 0, 0, 0, 0, 0, 0, 0] : [2, 0, 0, 0, 0, 0, 0, 0, 0],
}));

const magicien: DndClass = {
  id: "cls-mage",
  name: "Magicien",
  description: null,
  image_url: null,
  source_book: null,
  primary_abilities: ["INT"],
  hit_die: "d6",
  saving_throws: ["INT", "SAG"],
  skill_choice_count: 2,
  skill_options: ["arcanes", "histoire", "investigation", "medecine"],
  weapon_trainings: ["courante"],
  weapon_note: null,
  armor_training: [],
  starting_equipment: [
    { items: [{ equipment_id: "eq-baton", quantity: 1 }], gold_cp: 500 },
    { items: [], gold_cp: 5500 },
  ],
  features: [feature("Sorts", 1), feature("Érudit", 2, ["Arcanes", "Histoire"]), feature("Amélioration de caractéristique", 4)],
  resource_name: null,
  resource_recovery: null,
  resource_short_rest_regain: null,
  is_spellcaster: true,
  spellcasting_ability: "INT",
  spell_slots_recovery: "repos_long",
  progression_columns: [],
  progression,
  campaign_id: null,
  is_custom: false,
  updated_at: "",
};

const evocateur: DndSubclass = {
  id: "sub-evo",
  class_id: "cls-mage",
  name: "Évocateur",
  description: null,
  entry_level: 3,
  source_book: null,
  spellcasting: null,
  features: [feature("Savant de l'évocation", 3), feature("Sorts puissants", 6)],
  campaign_id: null,
  is_custom: false,
  updated_at: "",
};

const elfe: DndSpecies = {
  id: "sp-elfe",
  name: "Elfe",
  description: null,
  image_url: null,
  creature_type: "humanoide",
  sizes: ["M"],
  speed_m: 9,
  traits: [feature("Vision dans le noir", 1), feature("Lignage elfique", 1, ["Drow", "Haut-elfe", "Sylvestre"]), feature("Magie elfique", 3)],
  source_book: null,
  campaign_id: null,
  is_custom: false,
  updated_at: "",
};

const sage: DndBackground = {
  id: "bg-sage",
  name: "Sage",
  description: null,
  ability_scores: ["CON", "INT", "SAG"],
  feat: { id: "feat-initie", name: "Initié à la magie", benefits: [] },
  skill_proficiencies: ["arcanes", "histoire"],
  tool_proficiency: "Matériel de calligraphie",
  equipment: "Bâton, livre, parchemins",
  source_book: null,
  campaign_id: null,
  is_custom: false,
  updated_at: "",
};

const equipmentBase = {
  description: null,
  image_url: null,
  price_cp: null,
  weight_kg: null,
  weapon_category: null,
  weapon_range: null,
  damage: null,
  damage_type: null,
  versatile_damage: null,
  range: null,
  properties: [],
  mastery: null,
  armor_category: null,
  armor_class: null,
  strength_requirement: null,
  stealth_disadvantage: false,
  source_book: null,
  campaign_id: null,
  is_custom: false,
  updated_at: "",
} satisfies Partial<DndEquipment>;

const baton: DndEquipment = { ...equipmentBase, id: "eq-baton", kind: "arme", name: "Bâton" };
const cuir: DndEquipment = { ...equipmentBase, id: "eq-cuir", kind: "armure", name: "Armure de cuir", armor_category: "legere", armor_class: 11 };
const demiPlate: DndEquipment = { ...equipmentBase, id: "eq-demi", kind: "armure", name: "Demi-plate", armor_category: "intermediaire", armor_class: 15 };
const bouclier: DndEquipment = { ...equipmentBase, id: "eq-bouclier", kind: "armure", name: "Bouclier", armor_class: 2 };

const character = (patch: Partial<DndCharacter> = {}): DndCharacter => ({
  ...draftAsCharacter(createEmptyCharacterDraft()),
  id: "pj-1",
  campaign_id: "camp",
  name: "Aelar",
  class_id: magicien.id,
  species_id: elfe.id,
  background_id: sage.id,
  ability_method: "standard",
  base_abilities: { FOR: 8, DEX: 14, CON: 13, INT: 15, SAG: 12, CHA: 10 },
  background_bonuses: { INT: 2, CON: 1 },
  class_skills: ["investigation", "medecine"],
  languages: ["Elfique", "Draconique"],
  ...patch,
});

const ctx = { cls: magicien, subclass: null, species: elfe, background: sage, equipment: [baton, cuir, demiPlate, bouclier] };

describe("caractéristiques", () => {
  it("ajoute l'historique et les augmentations de niveau, sans dépasser 20", () => {
    const pj = character({
      level: 8,
      base_abilities: { FOR: 8, DEX: 14, CON: 13, INT: 15, SAG: 12, CHA: 10 },
      background_bonuses: { INT: 2, CON: 1 },
      level_choices: [
        { level: 4, hp_gain: 4, feat_id: null, ability_bonuses: { INT: 2 } },
        { level: 8, hp_gain: 4, feat_id: null, ability_bonuses: { INT: 2 } },
      ],
    });
    expect(finalAbilities(pj)).toMatchObject({ INT: 20, CON: 14, DEX: 14 });
  });

  it("ignore les augmentations des niveaux pas encore atteints", () => {
    const pj = character({ level: 3, level_choices: [{ level: 4, hp_gain: 4, feat_id: null, ability_bonuses: { DEX: 2 } }] });
    expect(finalAbilities(pj).DEX).toBe(14);
  });

  it("valide les ajustements d'historique (+2/+1 ou +1/+1/+1)", () => {
    expect(validateBackgroundBonuses({ INT: 2, CON: 1 }, sage.ability_scores)).toBeNull();
    expect(validateBackgroundBonuses({ INT: 1, CON: 1, SAG: 1 }, sage.ability_scores)).toBeNull();
    expect(validateBackgroundBonuses({ INT: 2 }, sage.ability_scores)).toMatch(/\+2/);
    expect(validateBackgroundBonuses({ INT: 2, CON: 2 }, sage.ability_scores)).toMatch(/\+2/);
    expect(validateBackgroundBonuses({ FOR: 2, CON: 1 }, sage.ability_scores)).toMatch(/historique/);
  });

  it("compte les points dépensés et lance 4d6 en gardant les trois meilleurs", () => {
    expect(pointBuySpent({ FOR: 15, DEX: 15, CON: 15, INT: 8, SAG: 8, CHA: 8 })).toBe(27);
    expect(pointBuySpent({ FOR: 14, DEX: 14, CON: 14, INT: 10, SAG: 10, CHA: 10 })).toBe(27);
    const dice = [0.99, 0, 0.5, 0.99]; // 6, 1, 4, 6 → 16
    expect(rollAbilityScore(() => dice.shift() ?? 0)).toBe(16);
  });

  it("suggère la répartition de la table des règles pour les classes connues", () => {
    const standard = [15, 14, 13, 12, 10, 8];
    expect(suggestAbilityAssignment(standard, magicien)).toEqual({ FOR: 8, DEX: 12, CON: 13, INT: 15, SAG: 14, CHA: 10 });
    expect(suggestAbilityAssignment(standard, { name: "Barbare", primary_abilities: ["FOR"] })).toEqual({ FOR: 15, DEX: 13, CON: 14, INT: 10, SAG: 12, CHA: 8 });
    expect(suggestAbilityAssignment(standard, { name: "Rôdeur", primary_abilities: ["DEX", "SAG"] })).toEqual({ FOR: 12, DEX: 15, CON: 13, INT: 8, SAG: 14, CHA: 10 });
    // Valeurs tirées aux dés : même ordre de priorité que la table.
    expect(suggestAbilityAssignment([17, 16, 12, 11, 9, 7], magicien)).toEqual({ INT: 17, SAG: 16, CON: 12, DEX: 11, CHA: 9, FOR: 7 });
  });

  it("couvre les 12 classes des règles, et la répartition standard coûte 27 points", () => {
    for (const name of ["Barbare", "Barde", "Clerc", "Druide", "Ensorceleur", "Guerrier", "Magicien", "Moine", "Occultiste", "Paladin", "Rôdeur", "Roublard"]) {
      const scores = classStandardArray({ name });
      expect(scores, name).not.toBeNull();
      expect(Object.values(scores ?? {}).sort((a, b) => b - a)).toEqual([15, 14, 13, 12, 10, 8]);
      expect(pointBuySpent(scores ?? {})).toBe(27);
    }
  });

  it("pour une classe hors des règles, privilégie la caractéristique principale, puis CON et DEX", () => {
    expect(suggestAbilityAssignment([15, 14, 13, 12, 10, 8], { name: "Artificier", primary_abilities: ["INT"] })).toEqual({ INT: 15, CON: 14, DEX: 13, SAG: 12, CHA: 10, FOR: 8 });
  });
});

describe("fiche calculée", () => {
  it("calcule maîtrise, sauvegardes, compétences, PV, initiative et incantation", () => {
    const sheet = deriveCharacter(character({ level: 3, subclass_id: evocateur.id, level_choices: [] }), { ...ctx, subclass: evocateur });
    expect(sheet.abilities).toMatchObject({ INT: 17, CON: 14 });
    expect(sheet.proficiencyBonus).toBe(2);
    expect(sheet.saves.INT).toEqual({ bonus: 5, proficient: true, fromClass: true, sources: [] });
    expect(sheet.saves.FOR).toEqual({ bonus: -1, proficient: false, fromClass: false, sources: [] });
    // Arcanes vient de l'historique, Investigation de la classe ; Perception non maîtrisée.
    expect(sheet.skills.find((s) => s.skill === "arcanes")).toMatchObject({ bonus: 5, proficient: true, source: "historique", expertise: false });
    expect(sheet.skills.find((s) => s.skill === "investigation")).toMatchObject({ bonus: 5, proficient: true, source: "classe" });
    expect(sheet.passivePerception).toEqual({ value: 11, sources: [] });
    // d6 : 6 au niveau 1 + 4 (moyenne) × 2, + 3 × CON (+2).
    expect(sheet.hpMax).toBe(6 + 4 + 4 + 6);
    expect(sheet.hitDice).toEqual({ count: 3, die: "d6" });
    expect(sheet.initiative).toEqual({ value: 2, sources: [] });
    expect(sheet.speedM).toBe(9);
    expect(sheet.spellcasting).toMatchObject({ ability: "INT", saveDc: 13, attackBonus: 5, cantrips: 3, prepared: 4, maxSpellLevel: 2 });
    expect(sheet.languages).toEqual(["Commun", "Elfique", "Draconique"]);
  });

  it("réunit l'équipement de classe et l'ensemble d'historique, ou l'or de remplacement", () => {
    const withSet = deriveCharacter(character(), ctx);
    expect(withSet.inventory.map((i) => i.name)).toEqual(["Bâton", "Bâton, livre, parchemins"]);
    expect(withSet.goldCp).toBe(500);
    const withGold = deriveCharacter(character({ class_equipment_option: 1, background_equipment_set: false }), ctx);
    expect(withGold.inventory).toEqual([]);
    expect(withGold.goldCp).toBe(5500 + 5000);
  });

  it("calcule la CA avec l'armure et le bouclier équipés", () => {
    const line = (e: DndEquipment, equipped = true) => ({ equipped, equipment: e });
    expect(computeArmorClass([], 2)).toEqual({ value: 12, detail: "Sans armure (10 + Dex)" });
    expect(computeArmorClass([line(cuir), line(bouclier)], 3)).toEqual({ value: 16, detail: "Armure de cuir + Bouclier" });
    // Intermédiaire : Dex plafonnée à +2.
    expect(computeArmorClass([line(demiPlate)], 4)).toMatchObject({ value: 17, detail: "Demi-plate" });
    // Une armure dans le sac ne compte pas.
    expect(computeArmorClass([line(demiPlate, false), line(bouclier)], 1)).toMatchObject({ value: 13, detail: "Sans armure (10 + Dex) + Bouclier" });
  });

  it("propose de monter de niveau quand les PX sont atteints", () => {
    expect(deriveCharacter(character({ level: 1, xp: 300 }), ctx).canLevelUp).toBe(true);
    expect(deriveCharacter(character({ level: 2, xp: 300 }), ctx).canLevelUp).toBe(false);
    expect(levelForXp(6500)).toBe(5);
  });
});

describe("aptitudes acquises", () => {
  const full = { cls: magicien, subclass: evocateur, species: elfe };

  it("réunit espèce, classe et sous-classe jusqu'au niveau, avec l'option retenue", () => {
    const key = featureKey("espece", elfe.traits[1]);
    const features = grantedFeatures(full, 3, { [key]: "Drow" });
    expect(features.map((f) => f.feature.title)).toEqual([
      "Vision dans le noir",
      "Lignage elfique",
      "Sorts",
      "Érudit",
      "Magie elfique",
      "Savant de l'évocation",
    ]);
    expect(features.find((f) => f.key === key)?.choice).toBe("Drow");
  });

  it("ignore une option qui n'existe plus", () => {
    const key = featureKey("espece", elfe.traits[1]);
    expect(grantedFeatures(full, 1, { [key]: "Inconnu" }).find((f) => f.key === key)?.choice).toBeNull();
  });

  it("déclenche les aptitudes du nouveau niveau, et toutes celles d'une sous-classe tout juste choisie", () => {
    expect(featuresUnlockedAt(full, 2).map((f) => f.feature.title)).toEqual(["Érudit"]);
    expect(featuresUnlockedAt(full, 3).map((f) => f.feature.title)).toEqual(["Magie elfique", "Savant de l'évocation"]);
    expect(featuresUnlockedAt({ ...full, subclass: { ...evocateur, entry_level: 2, features: [feature("A", 1), feature("B", 2)] } }, 2, {}, true).map((f) => f.feature.title)).toEqual([
      "A",
      "Érudit",
      "B",
    ]);
  });

  it("exige une sous-classe à partir de son niveau d'accès", () => {
    expect(requiresSubclass([evocateur], 2)).toBe(false);
    expect(requiresSubclass([evocateur], 3)).toBe(true);
  });
});

describe("validation du wizard", () => {
  const vctx: DndCharacterValidationContext = { cls: magicien, subclasses: [evocateur], subclass: null, species: elfe, background: sage };
  const draft = (patch: Partial<DndCharacterDraft> = {}): DndCharacterDraft => ({
    ...createEmptyCharacterDraft(),
    class_id: magicien.id,
    species_id: elfe.id,
    background_id: sage.id,
    class_skills: ["investigation", "medecine"],
    languages: ["Elfique", "Nain"],
    base_abilities: { FOR: 8, DEX: 14, CON: 13, INT: 15, SAG: 12, CHA: 10 },
    background_bonuses: { INT: 2, CON: 1 },
    ...patch,
  });

  it("exige la sous-classe au niveau 3", () => {
    expect(validateCharacterClass(draft(), vctx)).toBeNull();
    expect(validateCharacterClass(draft({ level: 3 }), vctx)).toMatch(/sous-classe/);
    expect(validateCharacterClass(draft({ level: 3, subclass_id: evocateur.id }), { ...vctx, subclass: evocateur })).toBeNull();
  });

  it("exclut les compétences d'historique des choix de classe", () => {
    expect(validateCharacterOrigins(draft(), vctx)).toBeNull();
    // Arcanes est déjà acquise par l'historique : elle ne compte pas.
    expect(validateCharacterOrigins(draft({ class_skills: ["arcanes", "medecine"] }), vctx)).toMatch(/2 compétences/);
    expect(validateCharacterOrigins(draft({ languages: ["Elfique"] }), vctx)).toMatch(/2 langues/);
  });

  it("vérifie la répartition des valeurs standard et le budget de points", () => {
    expect(validateCharacterAbilities(draft(), vctx)).toBeNull();
    expect(validateCharacterAbilities(draft({ base_abilities: { FOR: 15, DEX: 15, CON: 13, INT: 12, SAG: 10, CHA: 8 } }), vctx)).toMatch(/une seule fois/);
    expect(
      validateCharacterAbilities(draft({ ability_method: "achat", base_abilities: { FOR: 15, DEX: 15, CON: 15, INT: 15, SAG: 8, CHA: 8 } }), vctx),
    ).toMatch(/27 points/);
  });

  it("exige les options d'aptitudes et respecte le nombre de sorts", () => {
    expect(validateCharacterCapacities(draft(), vctx)).toMatch(/Lignage elfique/);
    const chosen = { [featureKey("espece", elfe.traits[1])]: "Haut-elfe" };
    expect(validateCharacterCapacities(draft({ feature_choices: chosen }), vctx)).toBeNull();
    expect(validateCharacterCapacities(draft({ feature_choices: chosen, cantrip_ids: ["a", "b", "c", "d"] }), vctx)).toMatch(/3 sorts mineurs/);
  });
});

describe("niveaux", () => {
  it("complète les PV des niveaux manquants avec la moyenne du dé", () => {
    expect(normalizeLevelChoices([{ level: 3, hp_gain: 6, feat_id: null, ability_bonuses: {} }], 3, magicien).map((c) => c.hp_gain)).toEqual([4, 6]);
  });

  it("valide les augmentations de caractéristique d'une montée de niveau", () => {
    expect(validateLevelUpBonuses({})).toBeNull();
    expect(validateLevelUpBonuses({ INT: 2 })).toBeNull();
    expect(validateLevelUpBonuses({ INT: 1, CON: 1 })).toBeNull();
    expect(validateLevelUpBonuses({ INT: 1 })).toMatch(/2/);
  });

  it("prépare la montée de niveau", () => {
    const pj = character({ level: 2, hp_current: 7, feature_choices: { a: "x" }, level_choices: [{ level: 2, hp_gain: 4, feat_id: null, ability_bonuses: {} }] });
    const payload = levelUpPayload(
      pj,
      { hp_gain: 5, subclass_id: "sub-evo", feature_choices: { b: "y" }, feat_id: null, ability_bonuses: {}, cantrip_ids: ["c1"], spell_ids: [] },
      2,
    );
    expect(payload).toMatchObject({ level: 3, subclass_id: "sub-evo", feature_choices: { a: "x", b: "y" }, hp_current: 14, cantrip_ids: ["c1"] });
    expect(payload.level_choices.map((c) => c.level)).toEqual([2, 3]);
  });
});

describe("ressources", () => {
  const barde = { ...magicien, resource_name: "Rages", resource_recovery: "repos_long" as const, resource_short_rest_regain: 1, progression: progression.map((r) => ({ ...r, resources: 3 })) };
  const inspiration = { id: "r1", name: "Inspiration bardique", ability: "CHA" as const, proficiency: false, fixed: 0, recovery: "repos_long" as const, used: 1 };

  it("calcule le maximum : caractéristique, maîtrise et/ou valeur fixe", () => {
    const mods = { FOR: 0, DEX: 2, CON: 1, INT: 3, SAG: 1, CHA: 3 };
    expect(resourceMax(inspiration, mods, 2)).toBe(3);
    expect(resourceMax({ ability: "SAG", proficiency: true, fixed: 1 }, mods, 3)).toBe(5);
    expect(resourceMax({ ability: null, proficiency: false, fixed: 2 }, mods, 3)).toBe(2);
    expect(resourceMax({ ability: "FOR", proficiency: false, fixed: -3 }, mods, 3)).toBe(0);
    expect(formatResourceFormula({ ability: "SAG", proficiency: true, fixed: 1 })).toBe("Mod. Sagesse + maîtrise + 1");
    expect(formatResourceFormula({ ability: null, proficiency: false, fixed: 4 })).toBe("4");
  });

  it("liste la ressource de classe puis celles de la fiche", () => {
    const sheet = deriveCharacter(character({ resources: [inspiration], class_resource_used: 2 }), { ...ctx, cls: barde });
    expect(sheet.resources.map((r) => [r.key, r.max, r.remaining])).toEqual([
      ["classe", 3, 1],
      ["r1", 0, 0], // CHA 10 → +0
    ]);
  });

  it("valide et enregistre une ressource", () => {
    expect(validateResourceDraft({ ...createEmptyResourceDraft(), name: "" })).toMatch(/nom/);
    expect(validateResourceDraft({ ...createEmptyResourceDraft(), name: "Ki" })).toMatch(/Liez/);
    expect(validateResourceDraft({ ...createEmptyResourceDraft(), name: "Ki", fixed: "abc" })).toMatch(/entier/);
    const added = upsertResource([], { ...createEmptyResourceDraft(), name: " Ki ", proficiency: true }, () => "new");
    expect(added).toEqual([{ id: "new", name: "Ki", ability: null, proficiency: true, fixed: 0, recovery: "repos_long", used: 0 }]);
    const edited = upsertResource([inspiration], { id: "r1", name: "Inspi", ability: "CHA", proficiency: false, fixed: "1", recovery: "repos_court" });
    expect(edited).toEqual([{ ...inspiration, name: "Inspi", fixed: 1, recovery: "repos_court" }]);
  });

  it("récupère les ressources aux repos", () => {
    const short = { ...inspiration, id: "r2", recovery: "repos_court" as const, used: 2 };
    const slots = [2, 1, 0, 0, 0, 0, 0, 0, 0];
    const pj = character({ resources: [inspiration, short], class_resource_used: 3, spell_slots_used: slots });
    expect(shortRestPatch(pj, barde)).toEqual({ resources: [inspiration, { ...short, used: 0 }], class_resource_used: 2, spell_slots_used: slots });
    expect(shortRestPatch(pj, { ...barde, resource_recovery: "repos_court" }).class_resource_used).toBe(0);
    expect(longRestPatch(pj)).toEqual({
      hp_current: null,
      hp_temp: 0,
      resources: [{ ...inspiration, used: 0 }, { ...short, used: 0 }],
      class_resource_used: 0,
      spell_slots_used: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    });
  });

  it("récupère les emplacements de pacte au repos court", () => {
    const pj = character({ spell_slots_used: [0, 0, 2, 0, 0, 0, 0, 0, 0] });
    expect(shortRestPatch(pj, { ...barde, spell_slots_recovery: "repos_court" }).spell_slots_used).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("coche et décoche les emplacements de sorts", () => {
    const none = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(setSpellSlotsUsed(none, 2, 1, 3)).toEqual([0, 1, 0, 0, 0, 0, 0, 0, 0]);
    expect(setSpellSlotsUsed([0, 1, 0, 0, 0, 0, 0, 0, 0], 2, 5, 3)[1]).toBe(3);
    expect(setSpellSlotsUsed([0, 1, 0, 0, 0, 0, 0, 0, 0], 2, -1, 3)[1]).toBe(0);
    expect(parseSpellSlotsUsed([1, -2, "x"])).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(parseSpellSlotsUsed(null)).toEqual(none);
  });

  it("lit les ressources depuis la base en ignorant les invalides", () => {
    expect(parseResources([{ id: "a", name: "Ki", ability: "XYZ", fixed: 500, used: -1, recovery: "?" }, { id: "", name: "x" }, "nope"])).toEqual([
      { id: "a", name: "Ki", ability: null, proficiency: false, fixed: 99, recovery: "repos_long", used: 0 },
    ]);
  });
});

describe("lecture depuis la base", () => {
  it("nettoie les valeurs invalides", () => {
    const pj = rowToCharacter({
      id: "x",
      campaign_id: "c",
      user_id: null,
      name: null,
      image_url: null,
      card_frame: null,
      token_frame: null,
      class_id: null,
      subclass_id: null,
      species_id: null,
      background_id: null,
      level: 42,
      xp: -5,
      size: "XXL",
      alignment: "tout_alignement",
      ability_method: "??",
      base_abilities: { FOR: 12, DEX: "14" },
      background_bonuses: { FOR: 2, DEX: -1 },
      class_skills: ["arcanes", 3, "inconnue"],
      languages: ["Elfique", null],
      class_equipment_option: null,
      background_equipment_set: null,
      feature_choices: { a: "x", b: 2 },
      level_choices: [{ level: 1 }, { level: 2, hp_gain: 0 }, { level: 30 }],
      cantrip_ids: "nope",
      spell_ids: ["s1"],
      hp_current: null,
      hp_temp: null,
      description: null,
      backstory: null,
      updated_at: "",
    });
    expect(pj).toMatchObject({
      level: 20,
      xp: 0,
      size: "M",
      alignment: null,
      ability_method: "libre",
      base_abilities: { FOR: 12, DEX: 10 },
      background_bonuses: { FOR: 2 },
      class_skills: ["arcanes"],
      languages: ["Elfique"],
      feature_choices: { a: "x" },
      level_choices: [{ level: 2, hp_gain: 1, feat_id: null, ability_bonuses: {} }],
      cantrip_ids: [],
      spell_ids: ["s1"],
    });
  });
});

describe("inventaire et bourse", () => {
  it("part de l'équipement de départ, équipe la meilleure armure et le bouclier", () => {
    const pj = character();
    const withArmor = { ...ctx, cls: { ...magicien, starting_equipment: [{ items: [{ equipment_id: cuir.id, quantity: 1 }, { equipment_id: demiPlate.id, quantity: 1 }, { equipment_id: bouclier.id, quantity: 1 }], gold_cp: 0 }] } };
    const lines = characterInventory(pj, withArmor);
    expect(lines.filter((l) => l.equipped).map((l) => l.name)).toEqual(["Demi-plate", "Bouclier"]);
    // Dex 14 (+2) : 15 + 2 + 2.
    expect(deriveCharacter(pj, withArmor).armorClass).toMatchObject({ value: 19, detail: "Demi-plate + Bouclier" });
    expect(characterPurse({ ...pj, purse_cp: 1234 }, ctx)).toBe(1234);
  });

  it("lit l'inventaire enregistré", () => {
    expect(parseInventory([{ id: "i1", equipment_id: "eq-cuir", name: " Armure ", quantity: 2, equipped: true }, { name: "" }, "x"])).toEqual([
      { id: "i1", equipment_id: "eq-cuir", name: "Armure", quantity: 2, equipped: true, notes: "" },
    ]);
  });

  it("ajoute un objet (en cumulant la quantité d'un objet identique), équipe une armure à la place de l'autre", () => {
    let items = [] as ReturnType<typeof parseInventory>;
    let n = 0;
    const id = () => `n${++n}`;
    const add = (input: Parameters<typeof addInventoryItem>[1]) => {
      const r = addInventoryItem(items, input, id);
      if ("error" in r) throw new Error(r.error);
      items = r.items;
    };
    add({ equipment: cuir, name: "", quantity: "1" });
    add({ equipment: demiPlate, name: "", quantity: "1" });
    add({ equipment: null, name: "Ceinture de force", quantity: "1" });
    add({ equipment: cuir, name: "", quantity: "2" });
    expect(items.map((i) => [i.name, i.quantity])).toEqual([["Armure de cuir", 3], ["Demi-plate", 1], ["Ceinture de force", 1]]);
    expect(addInventoryItem(items, { equipment: null, name: " ", quantity: "1" }, id)).toEqual({ error: expect.stringMatching(/nom/) });
    expect(addInventoryItem(items, { equipment: cuir, name: "", quantity: "0" }, id)).toEqual({ error: expect.stringMatching(/quantité/) });

    const lines = () => items.map((i) => ({ ...i, equipment: [cuir, demiPlate].find((e) => e.id === i.equipment_id) ?? null }));
    items = toggleEquipped(lines(), "n1");
    items = toggleEquipped(lines(), "n2");
    expect(items.filter((i) => i.equipped).map((i) => i.id)).toEqual(["n2"]);
  });

  it("retire un objet avec ses bonus, et gère la bourse", () => {
    const pj = character({ bonuses: [{ id: "b", target: "FOR", value: 2, item_id: "i1" }, { id: "c", target: "FOR", value: 1, item_id: null }] });
    const lines = [{ id: "i1", equipment_id: null, name: "Ceinture", quantity: 1, equipped: true, notes: "", equipment: null }];
    expect(removeInventoryItem(pj, lines, "i1")).toEqual({ inventory: [], bonuses: [{ id: "c", target: "FOR", value: 1, item_id: null }] });
    expect(adjustPurse(500, "2", "po", 1)).toEqual({ purse_cp: 700 });
    expect(adjustPurse(500, "6", "po", -1)).toEqual({ error: expect.stringMatching(/assez/) });
    expect(adjustPurse(500, "abc", "po", 1)).toEqual({ error: expect.stringMatching(/montant/) });
  });
});

describe("bonus et maîtrises ajoutés", () => {
  const belt = { id: "i1", equipment_id: null, name: "Ceinture", quantity: 1, equipped: true, notes: "" };

  it("lit les bonus et maîtrises enregistrés en ignorant les valeurs invalides", () => {
    const ok = { id: "b1", target: "FOR", value: 2, item_id: null };
    expect(parseBonuses([ok, { id: "x", target: "inconnu", value: 1 }, { target: "ac", value: 1.5 }, { target: "min:FOR", value: 19 }, "?"])).toEqual([ok]);
    expect(parseExtraProficiencies({ skills: ["perception", "inconnue"], expertise: ["perception"], saves: ["SAG", "XYZ"], other: [" Outils de voleur ", ""] })).toEqual({
      skills: ["perception"],
      expertise: ["perception"],
      saves: ["SAG"],
      other: ["Outils de voleur"],
    });
    expect(parseExtraProficiencies(null)).toEqual({ skills: [], expertise: [], saves: [], other: [] });
  });

  it("ne compte les bonus d'un objet que s'il est équipé, et nomme leur origine", () => {
    const bonuses = [
      { id: "a", target: "FOR", value: 2, item_id: "i1" },
      { id: "b", target: "FOR", value: 1, item_id: null },
      { id: "c", target: "min:FOR", value: 19, item_id: "i1" },
      { id: "d", target: "FOR", value: 5, item_id: "absent" },
    ];
    const active = activeBonuses(bonuses, [belt]);
    expect(sumBonuses(active, "FOR")).toEqual({ value: 3, sources: ["Ceinture (+2)", "Bonus libre (+1)"] });
    expect(minimumBonus(active, "FOR")).toEqual({ value: 19, sources: ["Ceinture (19)"] });
    expect(sumBonuses(activeBonuses(bonuses, [{ ...belt, equipped: false }]), "FOR")).toEqual({ value: 1, sources: ["Bonus libre (+1)"] });
  });

  it("fixe un bonus libre (un par valeur) et ajoute un bonus d'objet", () => {
    const id = () => "nouveau";
    const first = setFreeBonus([], "ac", "+2", id);
    expect(first).toEqual({ bonuses: [{ id: "nouveau", target: "ac", value: 2, item_id: null }] });
    if ("error" in first) throw new Error();
    expect(setFreeBonus(first.bonuses, "ac", "3", id)).toEqual({ bonuses: [{ id: "nouveau", target: "ac", value: 3, item_id: null }] });
    expect(setFreeBonus(first.bonuses, "ac", "", id)).toEqual({ bonuses: [] });
    expect(setFreeBonus([], "ac", "x", id)).toEqual({ error: expect.stringMatching(/entier/) });
    expect(freeBonusValue(first.bonuses, "ac")).toBe(2);

    expect(addItemBonus([], { item_id: "i1", target: "ac", value: "1" }, id)).toEqual({ bonuses: [{ id: "nouveau", target: "ac", value: 1, item_id: "i1" }] });
    expect(addItemBonus([], { item_id: "", target: "ac", value: "1" }, id)).toEqual({ error: expect.stringMatching(/objet/) });
    expect(addItemBonus([], { item_id: "i1", target: "FOR", value: "0" }, id)).toEqual({ error: expect.stringMatching(/0/) });
    expect(addItemBonus([], { item_id: "i1", target: "min:FOR", value: "35" }, id)).toEqual({ error: expect.stringMatching(/entre/) });
  });

  it("applique les bonus au-delà de 20, et répercute modificateurs, sauvegardes, compétences et CA", () => {
    const pj = character({
      base_abilities: { FOR: 8, DEX: 14, CON: 13, INT: 18, SAG: 12, CHA: 10 },
      inventory: [belt],
      bonuses: [
        { id: "a", target: "INT", value: 2, item_id: null },
        { id: "b", target: "min:FOR", value: 19, item_id: "i1" },
        { id: "c", target: "save:all", value: 1, item_id: "i1" },
        { id: "d", target: "skill:discretion", value: 2, item_id: null },
        { id: "e", target: "ac", value: 1, item_id: "i1" },
        { id: "f", target: "speed", value: 3, item_id: null },
        { id: "g", target: "initiative", value: 5, item_id: null },
        { id: "h", target: "hp_per_level", value: 2, item_id: null },
      ],
    });
    const sheet = deriveCharacter(pj, ctx);
    // 18 + 2 (historique) = 20, + 2 (bonus libre) = 22.
    expect(sheet.abilities.INT).toBe(22);
    expect(sheet.abilitySources.INT).toEqual(["Bonus libre (+2)"]);
    expect(sheet.abilities.FOR).toBe(19);
    expect(sheet.saves.INT).toMatchObject({ bonus: 6 + 2 + 1, sources: ["Ceinture (+1)"] });
    expect(sheet.skills.find((s) => s.skill === "discretion")).toMatchObject({ bonus: 2 + 2, bonusSources: ["Bonus libre (+2)"] });
    // Inventaire enregistré sans armure : 10 + Dex, + 1 de la ceinture équipée.
    expect(sheet.armorClass).toMatchObject({ value: 10 + 2 + 1, sources: ["Ceinture (+1)"] });
    expect(sheet.speedM).toBe(12);
    expect(sheet.initiative).toEqual({ value: 7, sources: ["Bonus libre (+5)"] });
    expect(sheet.hpMax).toBe(6 + 2 + 2);
  });

  it("ajoute maîtrises de sauvegarde et de compétence, et double la maîtrise avec l'expertise", () => {
    const pj = character({ extra_proficiencies: { skills: ["perception"], expertise: ["perception", "arcanes"], saves: ["DEX"], other: ["Outils de voleur"] } });
    const sheet = deriveCharacter(pj, ctx);
    expect(sheet.saves.DEX).toMatchObject({ bonus: 2 + 2, proficient: true, fromClass: false });
    expect(sheet.skills.find((s) => s.skill === "perception")).toMatchObject({ bonus: 1 + 4, source: "ajout", expertise: true });
    expect(sheet.skills.find((s) => s.skill === "arcanes")).toMatchObject({ bonus: 3 + 4, source: "historique", expertise: true });
    expect(sheet.passivePerception.value).toBe(15);
    expect(sheet.otherProficiencies).toEqual(["Outils de voleur"]);
  });

  it("fixe le niveau de maîtrise d'une compétence sans doubler celles de la classe ou de l'historique", () => {
    const empty = { skills: [], expertise: [], saves: [], other: [] };
    const one = setSkillProficiency(empty, "perception", "maitrise", false);
    expect(one).toMatchObject({ skills: ["perception"], expertise: [] });
    const two = setSkillProficiency(one, "perception", "expertise", false);
    expect(two).toMatchObject({ skills: ["perception"], expertise: ["perception"] });
    expect(setSkillProficiency(two, "perception", "aucune", false)).toMatchObject({ skills: [], expertise: [] });
    const expert = setSkillProficiency(empty, "arcanes", "expertise", true);
    expect(expert).toMatchObject({ skills: [], expertise: ["arcanes"] });
    expect(setSkillProficiency(expert, "arcanes", "maitrise", true)).toMatchObject({ skills: [], expertise: [] });
  });
});

describe("modification directe de la fiche", () => {
  it("enregistre les textes en gardant les maîtrises ajoutées", () => {
    const pj = character({ extra_proficiencies: { skills: ["perception"], expertise: [], saves: ["DEX"], other: [] } });
    const form = { ...sheetEditForm(pj), name: " Aelar le Sage ", xp: "900", languages: "Commun, Elfique, Nain", other_proficiencies: "Outils de voleur, Luth", backstory: " Fidèle à sa guilde ", appearance: "  " };
    expect(sheetEditPatch(pj, form)).toEqual({
      patch: {
        name: "Aelar le Sage",
        alignment: null,
        xp: 900,
        description: null,
        backstory: "Fidèle à sa guilde",
        appearance: null,
        languages: ["Elfique", "Nain"],
        extra_proficiencies: { skills: ["perception"], expertise: [], saves: ["DEX"], other: ["Outils de voleur", "Luth"] },
      },
    });
    expect(sheetEditPatch(pj, { ...sheetEditForm(pj), name: " " })).toEqual({ error: expect.stringMatching(/nom/) });
    expect(sheetEditPatch(pj, { ...sheetEditForm(pj), xp: "-3" })).toEqual({ error: expect.stringMatching(/PX/) });
  });

  it("reprend le passé et l'apparence dans le brouillon du wizard et les enregistre", () => {
    const pj = character({ backstory: "Archiviste", appearance: null });
    const draft = characterToDraft(pj);
    expect(draft).toMatchObject({ backstory: "Archiviste", appearance: "" });
    draft.appearance = " Grand, cheveux gris ";
    expect(characterDraftToPayload(draft, ctx)).toMatchObject({ backstory: "Archiviste", appearance: "Grand, cheveux gris" });
  });

  it("modifie une valeur de base (saisie libre) et propose les bonus de chaque valeur", () => {
    const pj = character();
    expect(baseAbilityPatch(pj, "FOR", "10")).toEqual({ patch: { base_abilities: { ...pj.base_abilities, FOR: 10 }, ability_method: "libre" } });
    expect(baseAbilityPatch(pj, "FOR", "31")).toEqual({ error: expect.stringMatching(/entre/) });
    expect(statFreeBonusTargets({ kind: "ability", ability: "FOR" }).map((t) => t.value)).toEqual(["FOR", "save:FOR"]);
    expect(statBonusTargets({ kind: "ability", ability: "FOR" }).map((t) => t.value)).toEqual(["FOR", "min:FOR", "save:FOR", "save:all"]);
    expect(statBonusTargets({ kind: "skill", skill: "discretion" }).map((t) => t.value)).toEqual(["skill:discretion", "skill:all"]);
    expect(statBonusTargets({ kind: "ac" })).toEqual([{ value: "ac", label: "Classe d'armure" }]);
  });
});

describe("magie apportée par la sous-classe", () => {
  const guerrier: DndClass = {
    ...magicien,
    id: "cls-guerrier",
    name: "Guerrier",
    is_spellcaster: false,
    spellcasting_ability: null,
    progression: createDefaultProgression(),
  };
  const chevalier: DndSubclass = {
    ...evocateur,
    id: "sub-chevalier",
    class_id: guerrier.id,
    spellcasting: {
      ability: "INT",
      slots_recovery: "repos_long",
      spell_list_class_id: magicien.id,
      progression: createDefaultProgression().map(({ level }) => ({
        level,
        cantrips: level >= 3 ? 2 : null,
        prepared: level >= 3 ? 3 : null,
        slots: level >= 3 ? [2, 0, 0, 0, 0, 0, 0, 0, 0] : Array(9).fill(0),
      })),
    },
  };
  const pj = (level: number) => character({ class_id: guerrier.id, level });
  const warriorCtx = { ...ctx, cls: guerrier, subclass: chevalier };

  it("donne DD, attaque et emplacements à une classe sans magie", () => {
    expect(deriveCharacter(pj(3), warriorCtx).spellcasting).toMatchObject({ ability: "INT", cantrips: 2, prepared: 3, maxSpellLevel: 1 });
    expect(deriveCharacter(pj(3), { ...warriorCtx, subclass: null }).spellcasting).toBeNull();
    expect(withSubclassMagic(guerrier, chevalier)?.progression[2]).toMatchObject({ proficiency_bonus: 2, prepared: 3 });
  });

  it("ne remplace jamais la magie d'une classe qui en a", () => {
    expect(withSubclassMagic(magicien, chevalier)).toBe(magicien);
    expect(spellListClassId(magicien, chevalier)).toBe(magicien.id);
  });

  it("utilise la liste de sorts désignée par la sous-classe", () => {
    expect(spellListClassId(guerrier, chevalier)).toBe(magicien.id);
    expect(spellListClassId(guerrier, null)).toBe(guerrier.id);
  });
});
