/**
 * Bourse d'un personnage (Chroniques Oubliées) : pièces d'or, d'argent et de cuivre.
 * 1 po = 10 pa = 100 pc.
 */
export interface Purse {
  po: number;
  pa: number;
  pc: number;
}

export type Coin = keyof Purse;

export const COIN_VALUE_PC: Record<Coin, number> = { po: 100, pa: 10, pc: 1 };

const count = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function purseTotalPc(purse: Purse): number {
  return count(purse.po) * 100 + count(purse.pa) * 10 + count(purse.pc);
}

/** « 3 po 4 pa 5 pc » (pièces à zéro omises ; « 0 pc » pour une somme nulle). */
export function formatPc(totalPc: number): string {
  const total = count(totalPc);
  const parts: string[] = [];
  const po = Math.floor(total / 100);
  const pa = Math.floor((total % 100) / 10);
  const pc = total % 10;
  if (po) parts.push(`${po} po`);
  if (pa) parts.push(`${pa} pa`);
  if (pc || parts.length === 0) parts.push(`${pc} pc`);
  return parts.join(" ");
}

export function addToPurse(purse: Purse, amount: number, coin: Coin): Purse {
  const base = { po: count(purse.po), pa: count(purse.pa), pc: count(purse.pc) };
  return { ...base, [coin]: base[coin] + count(amount) };
}

/**
 * Paie `amount` pièces de type `coin` avec la bourse. On paie d'abord avec ce
 * type de pièce, puis on complète avec les petites pièces, et enfin on casse
 * les plus grosses en rendant la monnaie.
 * Renvoie null si la bourse ne suffit pas.
 */
export function spendFromPurse(purse: Purse, amount: number, coin: Coin): Purse | null {
  const coins: Purse = { po: count(purse.po), pa: count(purse.pa), pc: count(purse.pc) };
  const asked = count(amount);
  let cost = asked * COIN_VALUE_PC[coin];
  if (cost > purseTotalPc(coins)) return null;

  // 0. Les pièces demandées, tant qu'il y en a.
  const exact = Math.min(coins[coin], asked);
  coins[coin] -= exact;
  cost -= exact * COIN_VALUE_PC[coin];
  let { po, pa, pc } = coins;

  // 1. Cuivre.
  const fromPc = Math.min(pc, cost);
  pc -= fromPc;
  cost -= fromPc;

  // 2. Argent : la dernière pièce peut dépasser, la monnaie revient en cuivre.
  const paNeeded = Math.ceil(cost / 10);
  const fromPa = Math.min(pa, paNeeded);
  pa -= fromPa;
  cost -= fromPa * 10;
  if (cost < 0) {
    pc += -cost;
    cost = 0;
  }

  // 3. Or : monnaie rendue en argent et en cuivre.
  if (cost > 0) {
    const fromPo = Math.ceil(cost / 100);
    po -= fromPo;
    const change = fromPo * 100 - cost;
    pa += Math.floor(change / 10);
    pc += change % 10;
  }

  return { po, pa, pc };
}
