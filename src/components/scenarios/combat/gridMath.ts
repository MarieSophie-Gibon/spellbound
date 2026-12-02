// Géométrie du quadrillage. Les positions sur la map sont en % : x en % de la
// largeur de l'image, y en % de sa hauteur. La grille, elle, est exprimée en %
// de la largeur dans les deux sens (cases carrées) : `aspect` (hauteur / largeur)
// fait la conversion.

import { GRID_CELL_MAX, GRID_CELL_MIN, type BattleMapGrid, type DiagonalRule } from "./types";

export interface GridCell {
  col: number;
  row: number;
}

/** Case qui contient un point de la map. */
export function cellAt(point: MapPoint, grid: BattleMapGrid, aspect: number): GridCell {
  return {
    col: Math.floor((point.x - grid.offsetX) / grid.cellSize),
    row: Math.floor((point.y * aspect - grid.offsetY) / grid.cellSize),
  };
}

/** Centre d'une case, en coordonnées de map (% largeur, % hauteur). */
export function cellCenter(cell: GridCell, grid: BattleMapGrid, aspect: number): MapPoint {
  return {
    x: grid.offsetX + (cell.col + 0.5) * grid.cellSize,
    y: (grid.offsetY + (cell.row + 0.5) * grid.cellSize) / aspect,
  };
}

/** Aimante un point au centre de sa case, sans sortir de l'image (cases partielles des bords). */
export function snapToCell(point: MapPoint, grid: BattleMapGrid, aspect: number): MapPoint {
  const center = cellCenter(cellAt(point, grid, aspect), grid, aspect);
  return { x: Math.max(0, Math.min(100, center.x)), y: Math.max(0, Math.min(100, center.y)) };
}

/**
 * Nombre de cases parcourues entre deux cases, selon la règle des diagonales :
 * - one : une diagonale compte 1 case (D&D 5e) ;
 * - alternate : une diagonale sur deux compte double (1-2-1) ;
 * - euclidean : distance réelle, arrondie au dixième.
 */
export function gridDistance(a: GridCell, b: GridCell, rule: DiagonalRule): number {
  const dx = Math.abs(b.col - a.col);
  const dy = Math.abs(b.row - a.row);
  const diagonals = Math.min(dx, dy);
  const straight = Math.max(dx, dy) - diagonals;
  switch (rule) {
    case "alternate":
      return straight + diagonals + Math.floor(diagonals / 2);
    case "euclidean":
      return Math.round(Math.hypot(dx, dy) * 10) / 10;
    default:
      return Math.max(dx, dy);
  }
}

export interface MoveTrail {
  id: string;
  origin: MapPoint;
  position: MapPoint;
  cells: number;
  /** Jeton en cours de glissement : trajet mis en avant. */
  isDragged: boolean;
}

/**
 * Trajets du tour : pour chaque jeton qui a un point de départ, la distance en
 * cases jusqu'à sa position actuelle (ou glissée). Les jetons revenus sur leur
 * case de départ n'ont pas de trajet.
 */
export function computeMoveTrails(
  origins: Record<string, MapPoint>,
  positions: Record<string, MapPoint>,
  draggedIds: ReadonlySet<string>,
  grid: BattleMapGrid,
  aspect: number,
): MoveTrail[] {
  const trails: MoveTrail[] = [];
  for (const [id, origin] of Object.entries(origins)) {
    const position = positions[id];
    if (!position) continue;
    const cells = gridDistance(cellAt(origin, grid, aspect), cellAt(position, grid, aspect), grid.diagonalRule);
    if (cells === 0) continue;
    trails.push({ id, origin, position, cells, isDragged: draggedIds.has(id) });
  }
  return trails;
}

const numberFormat = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** « 4 cases · 6 m » */
export function formatGridDistance(cells: number, metersPerCell: number): string {
  const cellLabel = `${numberFormat.format(cells)} case${cells >= 2 ? "s" : ""}`;
  return `${cellLabel} · ${numberFormat.format(cells * metersPerCell)} m`;
}

export interface MapPoint {
  x: number;
  y: number;
}

/**
 * Outil « Caler sur la carte » : le MJ trace un rectangle couvrant `cols` × `rows`
 * cases de la grille dessinée sur l'image. On en déduit la taille d'une case
 * (moyenne des deux sens, pour lisser l'imprécision du tracé) et le décalage.
 * Renvoie null si le tracé est trop petit pour être exploitable.
 */
export function gridFromCalibration(
  a: MapPoint,
  b: MapPoint,
  aspect: number,
  cols: number,
  rows: number,
): { cellSize: number; offsetX: number; offsetY: number } | null {
  if (!(aspect > 0) || cols < 1 || rows < 1) return null;
  const left = Math.min(a.x, b.x);
  const top = Math.min(a.y, b.y) * aspect;
  const width = Math.abs(b.x - a.x);
  const height = Math.abs(b.y - a.y) * aspect;
  if (width < 0.2 || height < 0.2) return null;

  const cellSize = Math.min(GRID_CELL_MAX, Math.max(GRID_CELL_MIN, (width / cols + height / rows) / 2));
  const wrap = (v: number) => ((v % cellSize) + cellSize) % cellSize;
  return { cellSize, offsetX: wrap(left), offsetY: wrap(top) };
}

/** Bornes du nombre de cases en largeur proposées par le calage automatique. */
export const AUTO_FIT_MIN_COLS = 4;
export const AUTO_FIT_MAX_COLS = Math.floor(100 / GRID_CELL_MIN);

/**
 * Cale la grille sur l'image : `cols` cases entières sur la largeur, partant du
 * bord gauche ; le reste éventuel en hauteur est partagé entre le haut et le bas.
 */
export function fitGridColumns(cols: number, aspect: number): { cellSize: number; offsetX: number; offsetY: number } {
  const n = Math.min(AUTO_FIT_MAX_COLS, Math.max(Math.ceil(100 / GRID_CELL_MAX), Math.round(cols)));
  const cellSize = 100 / n;
  const height = 100 * (aspect > 0 ? aspect : 1);
  const leftover = height - Math.floor(height / cellSize + 1e-6) * cellSize;
  // Presque une case entière de reste : c'est une case, pas un reste.
  const offsetY = leftover > cellSize * 0.98 ? 0 : leftover / 2;
  return { cellSize, offsetX: 0, offsetY };
}

/**
 * Calage automatique : autour du nombre de cases actuel (±25 %), celui pour
 * lequel les cases tombent le plus juste aussi en hauteur.
 */
export function autoFitGrid(currentCellSize: number, aspect: number): { cellSize: number; offsetX: number; offsetY: number } {
  const target = 100 / (currentCellSize > 0 ? currentCellSize : 5);
  const ratio = aspect > 0 ? aspect : 1;
  const min = Math.max(AUTO_FIT_MIN_COLS, Math.floor(target * 0.75));
  const max = Math.min(AUTO_FIT_MAX_COLS, Math.ceil(target * 1.25));
  let best = Math.round(target);
  let bestScore = Number.POSITIVE_INFINITY;
  for (let n = min; n <= max; n++) {
    const rows = n * ratio;
    const misfit = Math.abs(rows - Math.round(rows));
    const score = misfit + Math.abs(n - target) * 0.01;
    if (score < bestScore) {
      bestScore = score;
      best = n;
    }
  }
  return fitGridColumns(best, ratio);
}
