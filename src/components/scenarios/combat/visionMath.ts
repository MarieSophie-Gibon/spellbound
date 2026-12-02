// Vision des PJ dans le brouillard : cônes, cases vues et rendu sur le canvas.
// Repères (voir gridMath) : positions en % (x de la largeur, y de la hauteur),
// grille et portées en % de la largeur ; `aspect` = hauteur / largeur.

import type { MapPoint } from "./gridMath";
import type { BattleMapGrid, TokenVision } from "./types";

/**
 * Le PJ voit toujours sa propre case et ses 8 voisines, quelle que soit
 * l'orientation : rayon (× √2) un peu au-delà du centre des voisines en diagonale.
 */
const SELF_RADIUS_CELLS = 1.05;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Écart entre deux angles, en degrés, dans [0, 180]. */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs((((a - b) % 360) + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/** Orientation (degrés) d'un déplacement ; null s'il est trop court pour être significatif. */
export function directionFromMove(from: MapPoint, to: MapPoint, aspect: number): number | null {
  const dx = to.x - from.x;
  const dy = (to.y - from.y) * aspect;
  if (Math.hypot(dx, dy) < 0.5) return null;
  return Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
}

/**
 * Oriente le regard sur la grille : multiple de `step` degrés le plus proche
 * (45° : droite, diagonales, haut, bas…), dans ]-180, 180].
 */
export function quantizeDirection(deg: number, step = 45): number {
  const q = Math.round(deg / step) * step;
  const wrapped = ((((q + 180) % 360) + 360) % 360) - 180;
  return wrapped === -180 ? 180 : wrapped;
}

/** Orientation (degrés) d'un point vu depuis le jeton : poignée de rotation du cône. */
export function directionTowards(from: MapPoint, to: MapPoint, aspect: number): number {
  return Math.round((Math.atan2((to.y - from.y) * aspect, to.x - from.x) * 180) / Math.PI);
}

/** Bout du cône (dans l'axe), en coordonnées de map : position de la poignée. */
export function coneTip(origin: MapPoint, vision: TokenVision, grid: BattleMapGrid, aspect: number): MapPoint {
  const r = vision.range * grid.cellSize;
  const a = toRad(vision.direction);
  return { x: origin.x + Math.cos(a) * r, y: origin.y + (Math.sin(a) * r) / aspect };
}

/**
 * Géométrie du faisceau dans un repère orthonormé où une case mesure `cell` :
 * le cône s'ouvre depuis le bord du jeton (largeur `vision.width` cases) plutôt
 * que depuis son centre. Il est alors porté par un sommet virtuel placé derrière
 * le jeton (`back` en arrière du centre), et coupé à la hauteur du centre.
 */
interface ConeGeometry {
  full: boolean;
  /** Portée depuis le centre du jeton. */
  range: number;
  dir: number;
  half: number;
  /** Demi-largeur du faisceau au centre du jeton. */
  baseHalf: number;
  /** Recul du sommet virtuel derrière le centre du jeton. */
  back: number;
}

function coneGeometry(vision: TokenVision, cell: number): ConeGeometry {
  const full = vision.angle >= 360;
  const half = toRad(Math.min(vision.angle, 360) / 2);
  const baseHalf = Math.max(0, ((vision.width ?? 0) / 2) * cell);
  const back = !full && baseHalf > 0 && vision.angle < 180 ? baseHalf / Math.tan(half) : 0;
  return { full, range: vision.range * cell, dir: toRad(vision.direction), half, baseHalf, back };
}

/** Contour du faisceau (polygone fermé), dans le repère orthonormé de `coneGeometry`. */
export function coneOutline(ox: number, oy: number, vision: TokenVision, cell: number, steps = 36): Array<[number, number]> {
  const g = coneGeometry(vision, cell);
  const points: Array<[number, number]> = [];
  if (g.full) {
    const r = Math.max(g.range, g.baseHalf);
    for (let i = 0; i < steps * 2; i++) {
      const a = (Math.PI * 2 * i) / (steps * 2);
      points.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]);
    }
    return points;
  }
  const ax = ox - Math.cos(g.dir) * g.back;
  const ay = oy - Math.sin(g.dir) * g.back;
  const radius = g.range + g.back;
  const truncated = g.back > 0;
  if (truncated) points.push([ox + Math.cos(g.dir - Math.PI / 2) * g.baseHalf, oy + Math.sin(g.dir - Math.PI / 2) * g.baseHalf]);
  else points.push([ox, oy]);
  for (let i = 0; i <= steps; i++) {
    const a = g.dir - g.half + (2 * g.half * i) / steps;
    points.push([ax + Math.cos(a) * radius, ay + Math.sin(a) * radius]);
  }
  if (truncated) points.push([ox + Math.cos(g.dir + Math.PI / 2) * g.baseHalf, oy + Math.sin(g.dir + Math.PI / 2) * g.baseHalf]);
  return points;
}

/** Contour du cône pour un <polygon> SVG en viewBox 0 0 100 100 (coordonnées de map). */
export function conePolygonPoints(origin: MapPoint, vision: TokenVision, grid: BattleMapGrid, aspect: number, steps = 36): string {
  return coneOutline(origin.x, origin.y * aspect, vision, grid.cellSize, steps)
    .map(([x, y]) => `${x.toFixed(3)},${(y / aspect).toFixed(3)}`)
    .join(" ");
}

/**
 * Cases (« col,row ») dont le centre est dans le champ de vision : à portée et
 * dans l'ouverture du cône, plus la case du PJ et ses voisines immédiates.
 */
export function visibleCellKeys(origin: MapPoint, vision: TokenVision, grid: BattleMapGrid, aspect: number): string[] {
  const { cellSize, offsetX, offsetY } = grid;
  const ox = origin.x;
  const oy = origin.y * aspect;
  const g = coneGeometry(vision, cellSize);
  const ax = ox - Math.cos(g.dir) * g.back;
  const ay = oy - Math.sin(g.dir) * g.back;
  const coneRadius = g.range + g.back;
  const radius = Math.max(g.range, g.baseHalf) + g.baseHalf;
  const height = 100 * aspect;
  const keys: string[] = [];
  const minCol = Math.floor((Math.max(0, ox - radius) - offsetX) / cellSize);
  const maxCol = Math.floor((Math.min(100, ox + radius) - offsetX) / cellSize);
  const minRow = Math.floor((Math.max(0, oy - radius) - offsetY) / cellSize);
  const maxRow = Math.floor((Math.min(height, oy + radius) - offsetY) / cellSize);
  for (let col = minCol; col <= maxCol; col++) {
    for (let row = minRow; row <= maxRow; row++) {
      const cx = offsetX + (col + 0.5) * cellSize;
      const cy = offsetY + (row + 0.5) * cellSize;
      const dx = cx - ox;
      const dy = cy - oy;
      const dist = Math.hypot(dx, dy);
      const inSelf = dist <= SELF_RADIUS_CELLS * cellSize * Math.SQRT2;
      let inCone: boolean;
      if (g.full) {
        inCone = dist <= Math.max(g.range, g.baseHalf);
      } else {
        const adx = cx - ax;
        const ady = cy - ay;
        const inFront = g.back === 0 || dx * Math.cos(g.dir) + dy * Math.sin(g.dir) >= 0;
        inCone =
          inFront &&
          Math.hypot(adx, ady) <= coneRadius &&
          angleDiff((Math.atan2(ady, adx) * 180) / Math.PI, vision.direction) <= vision.angle / 2;
      }
      if (inSelf || inCone) keys.push(`${col},${row}`);
    }
  }
  return keys;
}

/** Lit une portée de vision dans les traits d'un peuple (« Vision dans le noir à 20m »). */
export function parseVisionMeters(text: string | null | undefined): number | null {
  if (!text) return null;
  const match = /vision[^.;\n]*?(\d+(?:[.,]\d+)?)\s*m\b/i.exec(text);
  if (!match) return null;
  const meters = Number(match[1].replace(",", "."));
  return Number.isFinite(meters) && meters > 0 ? meters : null;
}

export interface VisionFogInput {
  grid: BattleMapGrid;
  /** Cases déjà vues : révélées partiellement (assombries). */
  explored: string[];
  /** Cônes des PJ : position du jeton et réglages. */
  cones: Array<{ origin: MapPoint; vision: TokenVision }>;
}

/** Opacité du brouillard restant sur les zones déjà vues. */
const EXPLORED_FOG_ALPHA = 0.55;

/**
 * Perce le brouillard (canvas déjà rempli de noir) : zones vues assombries, cônes
 * actuels nets. À appeler après les révélations du pinceau ; mode destination-out.
 */
export function drawVisionReveal(ctx: CanvasRenderingContext2D, width: number, height: number, input: VisionFogInput) {
  const { grid, explored, cones } = input;
  const unit = width / 100; // px pour 1 % de largeur
  const cell = grid.cellSize * unit;
  const blur = Math.max(1, Math.round(cell * 0.15));

  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.filter = `blur(${blur}px)`;

  // Zones déjà vues : le brouillard s'éclaircit sans disparaître.
  if (explored.length) {
    ctx.globalAlpha = 1 - EXPLORED_FOG_ALPHA;
    ctx.beginPath();
    for (const key of explored) {
      const [col, row] = key.split(",").map(Number);
      ctx.rect((grid.offsetX + col * grid.cellSize) * unit, (grid.offsetY + row * grid.cellSize) * unit, cell + 0.5, cell + 0.5);
    }
    ctx.fill();
  }

  // Champ de vision actuel : entièrement dégagé.
  ctx.globalAlpha = 1;
  for (const { origin, vision } of cones) {
    const cx = (origin.x / 100) * width;
    const cy = (origin.y / 100) * height;
    ctx.beginPath();
    coneOutline(cx, cy, vision, cell).forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, SELF_RADIUS_CELLS * cell * Math.SQRT2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
