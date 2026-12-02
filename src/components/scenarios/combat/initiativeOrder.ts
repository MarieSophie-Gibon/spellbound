// Ordre d'initiative du dashboard de combat.
//
// La liste est toujours triée par initiative décroissante. Le MJ peut quand même
// déplacer librement un combattant avec les flèches :
// - à égalité d'initiative, seul le rang (`initiativeOrder`) change ;
// - s'il passe un combattant d'initiative différente, il prend l'initiative de
//   celui-ci (retouche `statOverrides.initiative`, gardée au rechargement et
//   quand la fiche est relue), puis se range avant ou après lui.
// Rang et retouche sont portés par les combattants : ils sont sauvegardés et
// partagés avec le co-MJ comme le reste du combat.

import { toNumber, type Combatant } from "./types";

/** Initiative décroissante, puis rang choisi par le MJ, puis nom. */
export function sortCombatants(combatants: Combatant[]): Combatant[] {
  return [...combatants].sort((a, b) => {
    const initA = toNumber(a.initiative, 0);
    const initB = toNumber(b.initiative, 0);
    if (initB !== initA) return initB - initA;
    const rankA = a.initiativeOrder ?? Number.POSITIVE_INFINITY;
    const rankB = b.initiativeOrder ?? Number.POSITIVE_INFINITY;
    if (rankA !== rankB) return rankA - rankB;
    return a.name.localeCompare(b.name);
  });
}

export interface InitiativeMove {
  /** Nouvelle initiative du combattant déplacé, s'il change de palier. */
  initiative?: { id: string; value: number };
  /** Rangs à appliquer dans le palier d'arrivée : { combattantId: rang }. */
  ranks: Record<string, number>;
}

/**
 * Déplacement d'un cran vers le haut (-1) ou le bas (+1) dans la liste affichée
 * (`ordered`, déjà triée, initiatives retouches comprises). null : rien à faire.
 */
export function computeInitiativeMove(ordered: Combatant[], id: string, delta: -1 | 1): InitiativeMove | null {
  const idx = ordered.findIndex((c) => c.id === id);
  const swapIdx = idx + delta;
  if (idx === -1 || swapIdx < 0 || swapIdx >= ordered.length) return null;

  const moved = ordered[idx];
  const neighbor = ordered[swapIdx];
  const target = toNumber(neighbor.initiative, 0);
  const crosses = toNumber(moved.initiative, 0) !== target;

  const nextOrder = ordered.map((c) => c.id);
  [nextOrder[idx], nextOrder[swapIdx]] = [nextOrder[swapIdx], nextOrder[idx]];

  const initiativeOf = (c: Combatant) => (c.id === moved.id ? target : toNumber(c.initiative, 0));
  const byId = new Map(ordered.map((c) => [c.id, c]));
  const ranks: Record<string, number> = {};
  let rank = 0;
  for (const cid of nextOrder) {
    const c = byId.get(cid);
    if (c && initiativeOf(c) === target) ranks[cid] = rank++;
  }

  return { initiative: crosses ? { id: moved.id, value: target } : undefined, ranks };
}

/** Applique un déplacement aux combattants (valeurs de base, non retouchées). */
export function applyInitiativeMove(combatants: Combatant[], move: InitiativeMove): Combatant[] {
  return combatants.map((c) => {
    let next = c;
    if (move.initiative?.id === c.id) {
      next = { ...next, statOverrides: { ...(next.statOverrides ?? {}), initiative: move.initiative.value } };
    }
    const rank = move.ranks[c.id];
    if (rank !== undefined && next.initiativeOrder !== rank) next = { ...next, initiativeOrder: rank };
    return next;
  });
}
