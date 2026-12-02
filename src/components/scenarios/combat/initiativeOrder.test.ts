import { describe, expect, it } from "vitest";
import { applyInitiativeMove, computeInitiativeMove, sortCombatants } from "./initiativeOrder";
import { applyStatOverrides, type Combatant } from "./types";

const make = (id: string, initiative: number, extra: Partial<Combatant> = {}): Combatant => ({
  id,
  type: "monster",
  name: id,
  initiative,
  pv: 10,
  pvMax: 10,
  conditions: [],
  ...extra,
});

const order = (list: Combatant[]) => sortCombatants(list.map(applyStatOverrides)).map((c) => c.id);
const move = (list: Combatant[], id: string, delta: -1 | 1) => {
  const m = computeInitiativeMove(sortCombatants(list.map(applyStatOverrides)), id, delta);
  return m ? applyInitiativeMove(list, m) : list;
};

describe("ordre d'initiative", () => {
  const base = [make("a", 15), make("b", 12), make("c", 12), make("d", 8)];

  it("tri par initiative décroissante, puis nom", () => {
    expect(order(base)).toEqual(["a", "b", "c", "d"]);
  });

  it("à égalité, seul le rang change", () => {
    const next = move(base, "c", -1);
    expect(order(next)).toEqual(["a", "c", "b", "d"]);
    expect(next.find((c) => c.id === "c")?.statOverrides).toBeUndefined();
  });

  it("en passant un combattant d'initiative différente, on prend son initiative", () => {
    const up = move(base, "b", -1);
    expect(order(up)).toEqual(["b", "a", "c", "d"]);
    expect(up.find((c) => c.id === "b")?.statOverrides?.initiative).toBe(15);

    const down = move(base, "c", 1);
    expect(order(down)).toEqual(["a", "b", "d", "c"]);
    expect(applyStatOverrides(down.find((c) => c.id === "c")!).initiative).toBe(8);
  });

  it("plusieurs déplacements successifs vers le haut", () => {
    let list = base;
    list = move(list, "d", -1);
    list = move(list, "d", -1);
    list = move(list, "d", -1);
    expect(order(list)).toEqual(["d", "a", "b", "c"]);
  });

  it("ni au-delà du premier, ni du dernier", () => {
    expect(computeInitiativeMove(sortCombatants(base), "a", -1)).toBeNull();
    expect(computeInitiativeMove(sortCombatants(base), "d", 1)).toBeNull();
  });
});
