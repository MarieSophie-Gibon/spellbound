import { describe, expect, it } from "vitest";
import {
  DND_WEAPON_MASTERIES,
  changeDraftKind,
  copperToPriceInput,
  countActiveEquipmentFilters,
  createEmptyEquipmentDraft,
  createEmptyEquipmentFilters,
  equipmentDraftToPayload,
  equipmentToDraft,
  filterEquipment,
  formatArmorClass,
  formatDamage,
  formatPrice,
  formatProperties,
  formatWeight,
  groupEquipment,
  parseDecimal,
  priceToCopper,
  resalePriceCp,
  validateEquipmentDraft,
  weaponMasteryDescription,
  type DndEquipment,
} from "@/types/dnd/equipment";

function item(overrides: Partial<DndEquipment>): DndEquipment {
  return {
    id: overrides.name ?? "id",
    kind: "arme",
    name: "Objet",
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
    updated_at: "2026-12-04T00:00:00Z",
    ...overrides,
  };
}

const dague = item({
  name: "Dague",
  weapon_category: "courante",
  weapon_range: "corps_a_corps",
  damage: "1d4",
  damage_type: "perforants",
  properties: ["finesse", "legere", "lancer"],
  range: "6/18 m",
  mastery: "ecorchure",
  price_cp: 200,
});
const epeeLongue = item({
  name: "Épée longue",
  weapon_category: "guerre",
  weapon_range: "corps_a_corps",
  damage: "1d8",
  damage_type: "tranchants",
  properties: ["polyvalente"],
  versatile_damage: "1d10",
  mastery: "sape",
  price_cp: 1500,
});
const arcLong = item({ name: "Arc long", weapon_category: "guerre", weapon_range: "distance", damage_type: "perforants", properties: ["munitions", "lourde", "deux_mains"] });
const cuir = item({ name: "Armure de cuir", kind: "armure", armor_category: "legere", armor_class: 11 });
const harnois = item({ name: "Harnois", kind: "armure", armor_category: "lourde", armor_class: 18, strength_requirement: 15, stealth_disadvantage: true });
const corde = item({ name: "Corde", kind: "aventurier", price_cp: 100 });
const all = [epeeLongue, cuir, dague, harnois, arcLong, corde];
const names = (list: DndEquipment[]) => list.map((i) => i.name);

describe("prix", () => {
  it("convertit la saisie en pièces de cuivre, virgule acceptée", () => {
    expect(priceToCopper("15", "po")).toBe(1500);
    expect(priceToCopper("0,5", "po")).toBe(50);
    expect(priceToCopper("2", "pa")).toBe(20);
    expect(priceToCopper("", "po")).toBeNull();
    expect(priceToCopper("abc", "po")).toBeNaN();
  });

  it("repropose la plus grande unité qui tombe juste", () => {
    expect(copperToPriceInput(1500)).toEqual({ amount: "15", unit: "po" });
    expect(copperToPriceInput(20)).toEqual({ amount: "2", unit: "pa" });
    expect(copperToPriceInput(5)).toEqual({ amount: "5", unit: "pc" });
    expect(copperToPriceInput(null)).toEqual({ amount: "", unit: "po" });
  });

  it("affiche le prix décomposé et la revente à moitié prix", () => {
    expect(formatPrice(1500)).toBe("15 po");
    expect(formatPrice(1250)).toBe("12 po 5 pa");
    expect(formatPrice(5)).toBe("5 pc");
    expect(formatPrice(0)).toBe("0 po");
    expect(formatPrice(null)).toBe("");
    expect(resalePriceCp(2500)).toBe(1250);
    expect(resalePriceCp(5)).toBe(2);
    expect(resalePriceCp(null)).toBeNull();
  });

  it("lit et affiche les poids", () => {
    expect(parseDecimal("1,5")).toBe(1.5);
    expect(parseDecimal("-1")).toBeNaN();
    expect(formatWeight(1.5)).toBe("1,5 kg");
  });
});

describe("affichage des armes et armures", () => {
  it("formate les dégâts et les propriétés avec leur complément", () => {
    expect(formatDamage(dague)).toBe("1d4 perforants");
    expect(formatProperties(dague)).toEqual(["Finesse", "Lancer (6/18 m)", "Légère"]);
    expect(formatProperties(epeeLongue)).toEqual(["Polyvalente (1d10)"]);
  });

  it("donne le texte de règle de chaque botte d'arme", () => {
    expect(DND_WEAPON_MASTERIES.every((m) => m.description.length > 0)).toBe(true);
    expect(weaponMasteryDescription("sape")).toContain("Désavantage");
    expect(weaponMasteryDescription(null)).toBe("");
  });

  it("calcule l'affichage de la CA selon la catégorie", () => {
    expect(formatArmorClass(cuir)).toBe("11 + modificateur de Dex");
    expect(formatArmorClass({ armor_class: 14, armor_category: "intermediaire" })).toBe("14 + modificateur de Dex (max 2)");
    expect(formatArmorClass(harnois)).toBe("18");
  });
});

describe("filtres et groupes", () => {
  it("ne garde que le type demandé, trié par nom", () => {
    expect(names(filterEquipment(all, "arme", createEmptyEquipmentFilters()))).toEqual(["Arc long", "Dague", "Épée longue"]);
    expect(names(filterEquipment(all, "aventurier", createEmptyEquipmentFilters()))).toEqual(["Corde"]);
  });

  it("exige toutes les propriétés cochées et combine les bottes en OU", () => {
    const f = createEmptyEquipmentFilters();
    expect(names(filterEquipment(all, "arme", { ...f, properties: ["finesse", "legere"] }))).toEqual(["Dague"]);
    expect(names(filterEquipment(all, "arme", { ...f, masteries: ["sape", "ecorchure"] }))).toEqual(["Dague", "Épée longue"]);
  });

  it("filtre les armures sur la discrétion", () => {
    expect(names(filterEquipment(all, "armure", { ...createEmptyEquipmentFilters(), stealth: "yes" }))).toEqual(["Harnois"]);
  });

  it("ne compte que les filtres du type affiché", () => {
    const f = { ...createEmptyEquipmentFilters(), properties: ["finesse" as const], stealth: "yes" as const };
    expect(countActiveEquipmentFilters(f, "arme")).toBe(1);
    expect(countActiveEquipmentFilters(f, "armure")).toBe(1);
    expect(countActiveEquipmentFilters(f, "aventurier")).toBe(0);
  });

  it("groupe les armes par catégorie et portée, et n'oublie pas les éléments incomplets", () => {
    const weapons = filterEquipment([...all, item({ name: "Arme bizarre" })], "arme", createEmptyEquipmentFilters());
    expect(groupEquipment(weapons, "arme").map((g) => [g.label, names(g.items)])).toEqual([
      ["Armes courantes de corps à corps", ["Dague"]],
      ["Armes de guerre de corps à corps", ["Épée longue"]],
      ["Armes de guerre à distance", ["Arc long"]],
      ["Autres", ["Arme bizarre"]],
    ]);
  });
});

describe("brouillon", () => {
  it("valide une arme et une armure", () => {
    expect(validateEquipmentDraft({ ...createEmptyEquipmentDraft("arme"), name: "Dague" })).toBeNull();
    expect(validateEquipmentDraft({ ...createEmptyEquipmentDraft("armure"), name: "Cuir" })).toBe(
      "La classe d'armure doit être un nombre entier (ex : 11).",
    );
    expect(validateEquipmentDraft({ ...createEmptyEquipmentDraft("armure"), name: "Cuir", armor_class: "11", strength_requirement: "x" })).toBe(
      "La Force minimale doit être un nombre entier entre 1 et 30.",
    );
    expect(validateEquipmentDraft({ ...createEmptyEquipmentDraft("aventurier"), name: "Corde", price_amount: "1,2,3" })).toBe(
      "Le prix doit être un nombre positif (ex : 15 ou 0,5).",
    );
  });

  it("vide les champs des autres types et les compléments de propriétés inutilisées à l'enregistrement", () => {
    const draft = {
      ...createEmptyEquipmentDraft("arme"),
      name: " Massue ",
      price_amount: "1",
      price_unit: "pa" as const,
      weight_kg: "1,5",
      properties: ["legere" as const],
      range: "6/18 m",
      versatile_damage: "1d8",
      armor_class: "12",
    };
    expect(equipmentDraftToPayload(draft)).toMatchObject({
      name: "Massue",
      price_cp: 10,
      weight_kg: 1.5,
      properties: ["legere"],
      range: null,
      versatile_damage: null,
      armor_class: null,
      armor_category: null,
    });
    expect(equipmentDraftToPayload({ ...createEmptyEquipmentDraft("aventurier"), name: "Corde", weight_kg: "5" }).weight_kg).toBeNull();
  });

  it("aller-retour équipement → brouillon → enregistrement", () => {
    const payload = equipmentDraftToPayload(equipmentToDraft(harnois));
    expect(payload).toMatchObject({ kind: "armure", armor_category: "lourde", armor_class: 18, strength_requirement: 15, stealth_disadvantage: true });
    expect(equipmentToDraft(epeeLongue)).toMatchObject({ price_amount: "15", price_unit: "po", versatile_damage: "1d10" });
  });

  it("conserve l'illustration au changement de type et à l'enregistrement", () => {
    const draft = { ...createEmptyEquipmentDraft("arme"), name: "Lanterne", image_url: "https://exemple/lanterne.png" };
    const asGear = changeDraftKind(draft, "aventurier");
    expect(asGear.image_url).toBe("https://exemple/lanterne.png");
    expect(equipmentDraftToPayload(asGear).image_url).toBe("https://exemple/lanterne.png");
    expect(equipmentToDraft(item({ name: "Sans image" })).image_url).toBeNull();
  });

  it("change de type en gardant les champs communs", () => {
    const draft = { ...createEmptyEquipmentDraft("arme"), name: "Bouclier", price_amount: "10", damage: "1d4" };
    expect(changeDraftKind(draft, "armure")).toMatchObject({ kind: "armure", name: "Bouclier", price_amount: "10", damage: "", armor_category: "legere" });
  });
});
