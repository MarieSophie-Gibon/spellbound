import { describe, expect, it } from "vitest";
import { addToPurse, formatPc, purseTotalPc, spendFromPurse } from "@/lib/purse";

describe("purse", () => {
  it("calcule le total en pièces de cuivre", () => {
    expect(purseTotalPc({ po: 2, pa: 3, pc: 4 })).toBe(234);
    expect(purseTotalPc({ po: -1, pa: Number.NaN, pc: 2.7 })).toBe(2);
  });

  it("formate une somme", () => {
    expect(formatPc(234)).toBe("2 po 3 pa 4 pc");
    expect(formatPc(200)).toBe("2 po");
    expect(formatPc(0)).toBe("0 pc");
  });

  it("ajoute des pièces du type choisi", () => {
    expect(addToPurse({ po: 1, pa: 0, pc: 0 }, 5, "pa")).toEqual({ po: 1, pa: 5, pc: 0 });
  });

  it("paie avec les pièces exactes quand c'est possible", () => {
    expect(spendFromPurse({ po: 3, pa: 5, pc: 5 }, 2, "po")).toEqual({ po: 1, pa: 5, pc: 5 });
    expect(spendFromPurse({ po: 3, pa: 5, pc: 5 }, 3, "pc")).toEqual({ po: 3, pa: 5, pc: 2 });
  });

  it("paie d'abord avec le type de pièce demandé", () => {
    expect(spendFromPurse({ po: 3, pa: 15, pc: 0 }, 1, "po")).toEqual({ po: 2, pa: 15, pc: 0 });
    // Pas assez d'or : on complète avec l'argent.
    expect(spendFromPurse({ po: 1, pa: 15, pc: 0 }, 2, "po")).toEqual({ po: 0, pa: 5, pc: 0 });
  });

  it("dépense les petites pièces avant de casser les grosses", () => {
    // 25 pc avec 5 pc et 3 pa : 5 pc + 2 pa, rien à rendre.
    expect(spendFromPurse({ po: 1, pa: 3, pc: 5 }, 25, "pc")).toEqual({ po: 1, pa: 1, pc: 0 });
  });

  it("rend la monnaie en cassant une pièce", () => {
    // 5 pc avec seulement 1 pa : la pièce d'argent est cassée, 5 pc rendus.
    expect(spendFromPurse({ po: 0, pa: 1, pc: 0 }, 5, "pc")).toEqual({ po: 0, pa: 0, pc: 5 });
    // 1 pa avec seulement 1 po : 9 pa rendues.
    expect(spendFromPurse({ po: 1, pa: 0, pc: 0 }, 1, "pa")).toEqual({ po: 0, pa: 9, pc: 0 });
    // 25 pc avec 1 pa et 1 po : 1 pa, puis 1 po cassée (85 pc rendus en 8 pa 5 pc).
    expect(spendFromPurse({ po: 1, pa: 1, pc: 0 }, 25, "pc")).toEqual({ po: 0, pa: 8, pc: 5 });
  });

  it("conserve la valeur totale de la bourse", () => {
    const purse = { po: 4, pa: 2, pc: 7 };
    const after = spendFromPurse(purse, 138, "pc");
    expect(after).not.toBeNull();
    expect(purseTotalPc(after!)).toBe(purseTotalPc(purse) - 138);
  });

  it("refuse une dépense supérieure à la bourse", () => {
    expect(spendFromPurse({ po: 0, pa: 9, pc: 9 }, 1, "po")).toBeNull();
  });
});
