import type { CSSProperties } from "react";

/**
 * Cadrage d'une illustration : zoom et décalage (en % de la taille de l'image affichée).
 * Même convention que le jeton des monstres COF (`token_face`) : translate(x %, y %) puis scale(zoom).
 */
export interface DndImageFrame {
  zoom: number;
  offsetX: number;
  offsetY: number;
}

export type DndImageFrameShape = "card" | "token";

export const FRAME_MIN_ZOOM = 0.25;
export const FRAME_MAX_ZOOM = 6;
export const FRAME_MIN_OFFSET = -150;
export const FRAME_MAX_OFFSET = 150;

/** Carte : image centrée qui remplit la carte. Jeton : image entière, légèrement descendue (comme le jeton COF). */
export const DEFAULT_FRAMES: Record<DndImageFrameShape, DndImageFrame> = {
  card: { zoom: 1, offsetX: 0, offsetY: 0 },
  token: { zoom: 1, offsetX: 0, offsetY: 18 },
};

const round = (value: number) => Math.round(value * 100) / 100;

export function clampZoom(value: number): number {
  return Number.isFinite(value) ? round(Math.max(FRAME_MIN_ZOOM, Math.min(FRAME_MAX_ZOOM, value))) : 1;
}

export function clampOffset(value: number): number {
  return Number.isFinite(value) ? round(Math.max(FRAME_MIN_OFFSET, Math.min(FRAME_MAX_OFFSET, value))) : 0;
}

/** Lit un cadrage jsonb ; valeurs absentes ou invalides = cadrage par défaut de la forme. */
export function parseFrame(value: unknown, shape: DndImageFrameShape): DndImageFrame {
  const fallback = DEFAULT_FRAMES[shape];
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...fallback };
  const raw = value as Record<string, unknown>;
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    zoom: clampZoom(num(raw.zoom, fallback.zoom)),
    offsetX: clampOffsetFor(num(raw.offsetX, fallback.offsetX), shape),
    offsetY: clampOffsetFor(num(raw.offsetY, fallback.offsetY), shape),
  };
}

/**
 * Décalage maximal selon la forme. Carte : ±50 couvre toute la partie rognée de l'image
 * (point de cadrage de 0 % à 100 %). Jeton : ±150, comme le jeton COF.
 */
export const OFFSET_LIMITS: Record<DndImageFrameShape, number> = { card: 50, token: FRAME_MAX_OFFSET };

/** Décalage borné pour la forme (carte : ±50, jeton : ±150). */
export function clampOffsetFor(value: number, shape: DndImageFrameShape): number {
  const limit = OFFSET_LIMITS[shape];
  return Math.max(-limit, Math.min(limit, clampOffset(value)));
}

/**
 * Style de l'image cadrée.
 * - Carte : l'image remplit le cadre (cover) ; le décalage déplace le point de cadrage DANS l'image
 *   (object-position), ce qui permet d'atteindre les bords rognés, et le zoom se fait autour de ce point.
 *   Glisser vers le bas (offsetY > 0) remonte dans l'image : on voit davantage le haut.
 * - Jeton : l'image entière tient dans le cercle (contain), déplacée puis agrandie, comme sur la battlemap COF.
 */
export function frameImageStyle(frame: DndImageFrame, shape: DndImageFrameShape): CSSProperties {
  if (shape === "card") {
    const position = `${50 - clampOffsetFor(frame.offsetX, "card")}% ${50 - clampOffsetFor(frame.offsetY, "card")}%`;
    return {
      width: "100%",
      height: "100%",
      objectFit: "cover",
      objectPosition: position,
      transformOrigin: position,
      transform: `scale(${frame.zoom})`,
    };
  }
  return {
    width: "100%",
    height: "100%",
    objectFit: "contain",
    transformOrigin: "center center",
    transform: `translate(${frame.offsetX}%, ${frame.offsetY}%) scale(${frame.zoom})`,
  };
}
