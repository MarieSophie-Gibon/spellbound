// Calculs du zoom de l'image de l'album : transform `translate(x, y) scale(s)`,
// origine au centre de l'image.

export interface ZoomState {
  scale: number;
  x: number;
  y: number;
}

export const ZOOM_MIN = 1;
export const ZOOM_MAX = 5;
/** Zoom du double-clic / double-tap. */
export const ZOOM_DOUBLE_TAP = 2.5;
/** Paliers des boutons + / −. */
export const ZOOM_STEP = 1.5;

export const ZOOM_IDENTITY: ZoomState = { scale: 1, x: 0, y: 0 };

/** Géométrie de l'image sans transformation : centre (écran) et taille affichée. */
export interface ZoomBox {
  centerX: number;
  centerY: number;
  width: number;
  height: number;
  /** Fenêtre visible (viewport). */
  viewportWidth: number;
  viewportHeight: number;
}

export function clampScale(scale: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, scale));
}

/**
 * Bornes du déplacement : une image agrandie peut glisser jusqu'à ce que ses bords
 * atteignent ceux de l'écran, pas au-delà ; à 100 %, elle reste centrée.
 */
export function clampPan(state: ZoomState, box: ZoomBox): ZoomState {
  if (state.scale <= ZOOM_MIN + 1e-3) return ZOOM_IDENTITY;
  const clampAxis = (value: number, center: number, size: number, viewport: number) => {
    const half = (size * state.scale) / 2;
    // Bord gauche/haut à 0 au plus loin d'un côté, bord droit/bas au bout de l'écran de l'autre.
    const a = half - center;
    const b = viewport - center - half;
    return Math.min(Math.max(a, b), Math.max(Math.min(a, b), value));
  };
  return {
    scale: state.scale,
    x: clampAxis(state.x, box.centerX, box.width, box.viewportWidth),
    y: clampAxis(state.y, box.centerY, box.height, box.viewportHeight),
  };
}

/**
 * Nouveau zoom en gardant immobile le point de l'écran (`focusX`, `focusY`) :
 * celui sous le curseur, entre les deux doigts, ou le centre.
 */
export function zoomAt(state: ZoomState, nextScale: number, focusX: number, focusY: number, box: ZoomBox): ZoomState {
  const scale = clampScale(nextScale);
  // Point de l'image (repère non agrandi, depuis son centre) sous le point visé.
  const px = (focusX - box.centerX - state.x) / state.scale;
  const py = (focusY - box.centerY - state.y) / state.scale;
  return clampPan({ scale, x: focusX - box.centerX - scale * px, y: focusY - box.centerY - scale * py }, box);
}
