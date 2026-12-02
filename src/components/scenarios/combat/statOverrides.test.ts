import { describe, expect, it } from "vitest";
import { applyStatOverrides, hasStatOverrides, type Combatant } from "./types";

const monster: Combatant = {
  id: "m1",
  type: "monster",
  name: "Ogre",
  initiative: 8,
  pv: 30,
  pvMax: 30,
  defense: 12,
  conditions: [],
  details: { stats: { for: { mod: 3 } }, combat: { pv: 30, pv_max: 30, defense: 12, initiative: 8 } },
};

const npc: Combatant = {
  id: "n1",
  type: "npc",
  name: "Garde",
  initiative: 10,
  pv: 12,
  pvMax: 12,
  defense: 14,
  conditions: [],
  pjStats: { caracteristiques: { FOR: 12 }, att_contact: 3, is_combatant: true },
};

describe("applyStatOverrides", () => {
  it("sans retouche, renvoie le même objet", () => {
    expect(applyStatOverrides(monster)).toBe(monster);
    expect(hasStatOverrides({ stats: {} })).toBe(false);
  });

  it("monstre : PV max, défense, initiative et modificateurs, en gardant la casse du bestiaire", () => {
    const edited = applyStatOverrides({ ...monster, statOverrides: { pvMax: 45, defense: 15, initiative: 4, stats: { FOR: 5, AGI: -1 } } });
    expect(edited.pvMax).toBe(45);
    expect(edited.defense).toBe(15);
    expect(edited.initiative).toBe(4);
    expect(edited.details?.combat).toMatchObject({ pv_max: 45, defense: 15, initiative: 4 });
    expect(edited.details?.stats?.for).toEqual({ mod: 5 });
    expect(edited.details?.stats?.AGI).toEqual({ mod: -1 });
    expect(edited.pv).toBe(30);
  });

  it("PNJ : caractéristiques et attaques dans pjStats", () => {
    const edited = applyStatOverrides({ ...npc, statOverrides: { att_contact: 6, stats: { FOR: 16 } } });
    expect(edited.pjStats?.att_contact).toBe(6);
    expect(edited.pjStats?.caracteristiques).toEqual({ FOR: 16 });
    expect(edited.pjStats?.is_combatant).toBe(true);
  });

  it("même combattant source : même objet affiché (pas de re-rendu inutile)", () => {
    const source = { ...npc, statOverrides: { defense: 18 } };
    expect(applyStatOverrides(source)).toBe(applyStatOverrides(source));
  });
});
