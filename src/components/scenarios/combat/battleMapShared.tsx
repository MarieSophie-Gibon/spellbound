// Éléments de la battlemap partagés avec l'écran streaming (/battlemap) : gardés
// à part pour que la fenêtre streaming ne charge pas tout l'éditeur de carte.

import type { BattleMapGrid, Combatant, EncounterEntry, FogRevealStamp, MapToken, TokenVision } from "./types";

// eslint-disable-next-line react-refresh/only-export-components
export function tokenRingClass(type: string, isDouble = false) {
  // Double d'un PJ (doppelgänger) : orange, pour ne pas le confondre avec l'original.
  if (isDouble) return "border-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.6)]";
  if (type === "pj") return "border-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.6)]";
  if (type === "familier") return "border-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.6)]";
  if (type === "monster") return "border-red-400 shadow-[0_0_8px_rgba(248,113,113,0.6)]";
  return "border-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.6)]";
}

export const BATTLEMAP_CHANNEL = "spellbound-battlemap";

export interface BattleMapBroadcast {
  type: "update";
  imageUrl: string | null;
  mapTokens: MapToken[];
  combatants: Combatant[];
  encounters: EncounterEntry[];
  activeCombatantId: string | null;
  tokenSize: number;
  tokenSizePct?: number;
  zoom: number;
  pan: { x: number; y: number };
  fogEnabled: boolean;
  fogReveals: FogRevealStamp[];
  showNameTags?: boolean;
  dragPreviewToken?: { combatantId: string; x: number; y: number } | null;
  dragPreviewTokens?: Record<string, { x: number; y: number }> | null;
  /** Quadrillage à afficher aux joueurs (null : masqué). */
  grid?: BattleMapGrid | null;
  /** Trajets du tour : points de départ des jetons visibles (null : rien à afficher)… */
  moveOrigins?: Record<string, { x: number; y: number }> | null;
  /** …et règles de la grille pour les mesurer (même si la grille est masquée aux joueurs). */
  moveGrid?: BattleMapGrid | null;
  /** Vision des PJ : cases déjà vues et cônes (null : vision dynamique inactive)… */
  vision?: { explored: string[]; tokens: Record<string, TokenVision> } | null;
  /** …et géométrie de la grille pour les placer. */
  visionGrid?: BattleMapGrid | null;
}

export interface BattleMapPing {
  type: "ping";
  id: number;
  x: number;
  y: number;
}

/** Repère du sens du regard : flèche sur le bord du jeton (MJ et écran streaming). */
export function FacingMarker({ facing, tokenSize }: { facing: number; tokenSize: number }) {
  const s = Math.max(4, tokenSize * 0.16);
  return (
    <div className="absolute inset-0 pointer-events-none z-10" style={{ transform: `rotate(${facing}deg)` }} aria-hidden>
      <div
        className="absolute top-1/2"
        style={{
          left: "100%",
          transform: "translate(1px, -50%)",
          width: 0,
          height: 0,
          borderTop: `${s}px solid transparent`,
          borderBottom: `${s}px solid transparent`,
          borderLeft: `${s * 1.3}px solid #fcd34d`,
          filter: "drop-shadow(0 0 2px rgba(0,0,0,0.9))",
        }}
      />
    </div>
  );
}

