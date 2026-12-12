import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

import { visibleDndMonsters } from "./useDndReveals";

const general = { id: "g", campaign_id: null };
const met = { id: "met", campaign_id: "c1" };
const unmet = { id: "unmet", campaign_id: "c1" };
const monsters = [general, met, unmet];

describe("visibleDndMonsters", () => {
  it("montre tout au MJ", () => {
    expect(visibleDndMonsters(monsters, false, new Set())).toEqual(monsters);
  });

  it("montre au joueur le bestiaire général et les monstres rencontrés", () => {
    expect(visibleDndMonsters(monsters, true, new Set(["met"]))).toEqual([general, met]);
  });

  it("cache les monstres de campagne tant que les révélations ne sont pas chargées", () => {
    expect(visibleDndMonsters(monsters, true, undefined)).toEqual([general]);
  });
});
