import { memo, useRef, useState, useCallback, useEffect, useMemo } from "react";
import { Brush, Cloud, Crosshair, Flashlight, Grid3x3, ImagePlus, Library, Loader2, Minus, MonitorPlay, Plus, RotateCcw, Ruler, TimerReset, Trash2, Undo2, Users, X, ZoomIn } from "lucide-react";
import { useScenarioBlocksData } from "@/hooks/scenarios/useScenarioBlocksData";
import { useCampaignBattlemaps, type LibraryBattlemap } from "@/hooks/campaign/useCampaignBattlemaps";
import { BattlemapPickerModal } from "./BattlemapPickerModal";
import { readTokenFaceFromCombatant, type Combatant, type EncounterEntry, type FogRevealStamp, type MapToken } from "./types";
import { CONDITION_OPTIONS, MAX_EXPLORED_CELLS, defaultTorchVision, type BattleMapGrid, type TokenVision, type VisionState } from "./types";
import { VisionPanel } from "./VisionPanel";
import { coneTip, conePolygonPoints, directionFromMove, directionTowards, drawVisionReveal, quantizeDirection, visibleCellKeys } from "./visionMath";
import { GridOverlay } from "./GridOverlay";
import { GridSettingsPanel } from "./GridSettingsPanel";
import { autoFitGrid, computeMoveTrails, fitGridColumns, gridFromCalibration, snapToCell, type MapPoint } from "./gridMath";
import { MoveTrailsOverlay } from "./MoveTrailsOverlay";
import { BATTLEMAP_CHANNEL, FacingMarker, tokenRingClass, type BattleMapBroadcast, type BattleMapPing } from "./battleMapShared";
import { StreamRevealButton, StreamRevealControl, StreamRevealPicker } from "@/components/stream/StreamRevealControl";
import { useStreamReveal } from "@/hooks/scenarios/useStreamReveal";
import { openAppWindow } from "@/lib/appWindow";
import { STREAM_WINDOW_NAME } from "@/lib/streamReveal";
import { candidatesFromCombatants, characterRevealKind, createReveal, partyCandidatesFromCombatants } from "@/lib/streamReveal";

interface BattleMapProps {
  chapitreId?: string;
  /** Campagne du combat : donne accès à sa bibliothèque de battlemaps. */
  campaignId?: string;
  imageUrl: string | null;
  onChange: (url: string | null) => void;
  combatants: Combatant[];
  encounters: EncounterEntry[];
  mapTokens: MapToken[];
  onUpdateTokens: (tokens: MapToken[]) => void;
  activeCombatantId?: string | null;
  fogEnabled: boolean;
  fogReveals: FogRevealStamp[];
  onFogEnabledChange: (enabled: boolean) => void;
  onFogRevealsChange: (reveals: FogRevealStamp[]) => void;
  grid: BattleMapGrid;
  onGridChange: (grid: BattleMapGrid) => void;
  vision: VisionState;
  onVisionChange: (vision: VisionState) => void;
  /** Portée de vision lue dans le peuple de chaque PJ, en cases : { combattantId: portée }. */
  visionRangeHints?: Record<string, number>;
  // Session partagée : positions des jetons glissés localement (null = fin du glissement)…
  onDragPreviewChange?: (positions: Record<string, { x: number; y: number }> | null) => void;
  // …et positions des jetons glissés par un autre MJ.
  remoteDragPreview?: Record<string, { x: number; y: number }> | null;
  // Session partagée : ping émis localement, et ping reçu d'un autre MJ.
  onPing?: (ping: { id: number; x: number; y: number }) => void;
  remotePing?: { id: number; x: number; y: number } | null;
  /** Double-clic sur un jeton : ouvre la fiche du combattant. */
  onOpenCombatant?: (combatantId: string) => void;
}

export type { FogRevealStamp } from "./types";
// eslint-disable-next-line react-refresh/only-export-components
export { BATTLEMAP_CHANNEL, FacingMarker, tokenRingClass, type BattleMapBroadcast, type BattleMapPing } from "./battleMapShared";

interface FogRevealPath {
  id: number;
  r: number;
  points: Array<{ x: number; y: number }>;
}

export interface TokenNameTagMetrics {
  fontSize: number;
  offset: number;
  padX: number;
  padY: number;
}

// eslint-disable-next-line react-refresh/only-export-components
export function getTokenNameTagMetrics(tokenSize: number): TokenNameTagMetrics {
  return {
    fontSize: Math.max(6, tokenSize * 0.16),
    offset: Math.max(4, tokenSize * 0.18),
    padX: Math.max(3, tokenSize * 0.06),
    padY: Math.max(1, tokenSize * 0.02),
  };
}

const FOG_STAMP_LIMIT = 20000;
const FOG_BRUSH_MIN = 0.5;
const FOG_BRUSH_MAX = 16;
const FOG_BRUSH_PRESETS: Array<{ size: number; label: string }> = [
  { size: 0.5, label: "XS" },
  { size: 1.5, label: "S" },
  { size: 4, label: "M" },
  { size: 8, label: "L" },
  { size: 16, label: "XL" },
];
/** En deçà de ce déplacement du pointeur (px), un appui est un clic, pas un glissement. */
const CLICK_TOLERANCE_PX = 4;
/** Durée d'affichage des mesures de déplacement après le lâcher d'un jeton. */
const MOVE_TRAILS_LINGER_MS = 3000;
const FOG_PATH_LIMIT = 2500;

type ImgRect = { left: number; top: number; width: number; height: number };

interface MapTokenMarkerProps {
  token: MapToken;
  combatant: Combatant;
  isActive: boolean;
  tokenSize: number;
  isSelected: boolean;
  /** Sens du regard (torche), en degrés ; null : pas de repère. */
  facing?: number | null;
  onPointerDown: (e: React.PointerEvent, token: MapToken) => void;
  onDoubleClick?: (combatantId: string) => void;
  setTokenEl: (id: string) => (el: HTMLDivElement | null) => void;
}

const MapTokenMarker = memo(function MapTokenMarker({
  token,
  combatant,
  isActive,
  tokenSize,
  isSelected,
  facing,
  onPointerDown,
  onDoubleClick,
  setTokenEl,
}: MapTokenMarkerProps) {
  const activeConditions = CONDITION_OPTIONS.filter((o) => combatant.conditions.includes(o.key));
  const instanceMatch = combatant.name.match(/^(.*?) #(\d+)$/);
  const instanceNum = instanceMatch ? instanceMatch[2] : null;
  const tokenFace = readTokenFaceFromCombatant(combatant);

  return (
    <div
      ref={setTokenEl(token.combatantId)}
      style={{ left: `${token.x}%`, top: `${token.y}%`, transform: "translate(-50%, -50%)", zIndex: 20 }}
      className="absolute group/token select-none touch-none"
      onPointerDown={(e) => onPointerDown(e, token)}
      onDoubleClick={onDoubleClick ? () => onDoubleClick(token.combatantId) : undefined}
    >
      {facing !== null && facing !== undefined && <FacingMarker facing={facing} tokenSize={tokenSize} />}
      {isActive && (
        <div className="absolute rounded-full border-2 border-amber-400 animate-ping pointer-events-none opacity-75" style={{ inset: -6, width: tokenSize + 12, height: tokenSize + 12 }} />
      )}
      <div
        className={`relative rounded-full border-2 overflow-hidden ${tokenRingClass(combatant.type, combatant.isDouble)} ${isSelected ? "ring-2 ring-cyan-300 ring-offset-2 ring-offset-black/40" : ""}`}
        style={{ width: tokenSize, height: tokenSize, cursor: "grab" }}
      >
        <img
          src={combatant.imageUrl || "/default-avatar.png"}
          alt={combatant.name}
          className="w-full h-full object-contain pointer-events-none"
          style={{ transform: `translate(${tokenFace.offsetX}%, ${tokenFace.offsetY}%) scale(${tokenFace.zoom})` }}
          draggable={false}
        />
        {activeConditions.length > 0 && (
          <div className="absolute inset-0 bg-black/70 flex items-center justify-center flex-wrap content-center gap-0.5 pointer-events-none" style={{ padding: tokenSize * 0.08 }}>
            {activeConditions.map((opt) => (
              <span key={opt.key} title={opt.label} style={{ fontSize: tokenSize * 0.28, lineHeight: 1 }}>{opt.icon}</span>
            ))}
          </div>
        )}
      </div>
      {instanceNum && (
        <div className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-0.5 rounded-full bg-black/80 border border-white/30 flex items-center justify-center z-30 pointer-events-none">
          <span className="text-[8px] font-bold text-white leading-none">{instanceNum}</span>
        </div>
      )}
    </div>
  );
});

/** Calcule la zone réellement occupée par l'image dans un conteneur object-contain. */
function computeContainRect(containerW: number, containerH: number, nw: number, nh: number): ImgRect {
  const scale = Math.min(containerW / nw, containerH / nh);
  const w = nw * scale, h = nh * scale;
  return { left: (containerW - w) / 2, top: (containerH - h) / 2, width: w, height: h };
}

function BattleMapInner({ chapitreId, campaignId, imageUrl, onChange, combatants, encounters, mapTokens, onUpdateTokens, activeCombatantId, fogEnabled, fogReveals: fogRevealsProp, onFogEnabledChange, onFogRevealsChange, grid, onGridChange, vision, onVisionChange, visionRangeHints, onDragPreviewChange, remoteDragPreview, onPing, remotePing, onOpenCombatant }: BattleMapProps) {
  const scenarioBlocksData = useScenarioBlocksData();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const { data: libraryMaps = [] } = useCampaignBattlemaps(campaignId);
  const mapZoneRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  // Div positionné exactement sur les pixels rendus de l'image (sans les bandes noires)
  const imgContainerRef = useRef<HTMLDivElement>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const tokenElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const incomingPreviewRef = useRef<Record<string, { x: number; y: number }> | null>(null);
  const incomingPreviewRafRef = useRef<number | null>(null);

  const [uploading, setUploading] = useState(false);
  const dragCountRef = useRef(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [playerTabOpen, setPlayerTabOpen] = useState(false);

  // Révélations sur l'écran streaming : la rencontre (monstres et PNJ visibles)
  // et la compagnie (PJ visibles).
  const streamReveal = useStreamReveal();
  const encounterSource = `encounter:${chapitreId ?? "none"}`;
  const partySource = `party:${chapitreId ?? "none"}`;
  const encounterCandidates = useMemo(() => candidatesFromCombatants(combatants), [combatants]);
  const partyCandidates = useMemo(() => partyCandidatesFromCombatants(combatants), [combatants]);
  const [revealPicker, setRevealPicker] = useState<"encounter" | "party" | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panRafRef = useRef<number | null>(null);
  const pendingPanRef = useRef<{ x: number; y: number } | null>(null);

  const [tokenSize, setTokenSize] = useState(40);
  const [showNameTags] = useState(true);
  const [dragPreviewTokens, setDragPreviewTokens] = useState<Record<string, { x: number; y: number }> | null>(null);
  const [selectedTokenIds, setSelectedTokenIds] = useState<Set<string>>(() => new Set());
  const [mapPing, setMapPing] = useState<Pick<BattleMapPing, "id" | "x" | "y"> | null>(null);
  const [isPingMode, setIsPingMode] = useState(false);
  const pingTimerRef = useRef<number | null>(null);
  const fogRevealsToPaths = useCallback((stamps: FogRevealStamp[]): FogRevealPath[] => {
    if (!Array.isArray(stamps) || stamps.length === 0) return [];

    const grouped = new Map<number, FogRevealPath>();
    const ordered: FogRevealPath[] = [];
    let fallbackId = 1;

    for (const stamp of stamps) {
      const id = Number.isFinite(stamp.strokeId) ? Number(stamp.strokeId) : fallbackId++;
      let path = grouped.get(id);
      if (!path) {
        path = { id, r: stamp.r, points: [] };
        grouped.set(id, path);
        ordered.push(path);
      }
      path.r = stamp.r;
      path.points.push({ x: stamp.x, y: stamp.y });
    }

    return ordered;
  }, []);

  // Pinceau du brouillard : rayon en % du petit côté de l'image, le plus fin par défaut.
  const [fogBrushSize, setFogBrushSize] = useState(FOG_BRUSH_MIN);
  const [fogPaths, setFogPaths] = useState<FogRevealPath[]>(() => fogRevealsToPaths(fogRevealsProp));
  const [isFogEditMode, setIsFogEditMode] = useState(false);
  const fogCanvasRef = useRef<HTMLCanvasElement>(null);
  const isFogPaintingRef = useRef(false);
  const fogPathsRef = useRef<FogRevealPath[]>([]);
  const lastFogPointRef = useRef<{ x: number; y: number; strokeId: number } | null>(null);
  // Coups de pinceau peints dans cette session : l'annulation ne retire que ceux-là.
  const ownFogStrokeIdsRef = useRef(new Set<number>());
  const currentFogStrokeIdRef = useRef<number | null>(null);
  const [fogActionNotice, setFogActionNotice] = useState<string | null>(null);
  const fogNoticeTimerRef = useRef<number | null>(null);

  const fogReveals = useMemo<FogRevealStamp[]>(() => {
    const flat = fogPaths.flatMap((path) =>
      path.points.map((point) => ({
        x: point.x,
        y: point.y,
        r: path.r,
        strokeId: path.id,
      }))
    );
    return flat;
  }, [fogPaths]);

  // Rect en coordonnées locales de innerRef (avant transform)
  const [imgLocalRect, setImgLocalRect] = useState<ImgRect | null>(null);

  const tokenSizePct = useMemo(() => {
    if (!imgLocalRect) return undefined;
    const base = Math.min(imgLocalRect.width, imgLocalRect.height);
    if (!Number.isFinite(base) || base <= 0) return undefined;
    return (tokenSize / base) * 100;
  }, [imgLocalRect, tokenSize]);

  const draggingRef = useRef<{ tokenIds: string[]; primaryId: string; offsets: Record<string, { x: number; y: number }> } | null>(null);
  const livePositionsRef = useRef<Record<string, { x: number; y: number }> | null>(null);
  const pendingCommittedPositionsRef = useRef<Record<string, { x: number; y: number }> | null>(null);
  const isDraggingTokenRef = useRef(false);
  const localCommitAtRef = useRef(0);
  const [isDraggingToken, setIsDraggingToken] = useState(false);

  // ── Quadrillage ──────────────────────────────────────────────────────────────
  const [isGridPanelOpen, setIsGridPanelOpen] = useState(false);
  // Outil « Caler sur la carte » : rectangle tracé sur cols × rows cases de la carte.
  const [calibration, setCalibration] = useState<{ cols: number; rows: number; start: MapPoint | null; current: MapPoint | null } | null>(null);
  const imgAspect = imgLocalRect && imgLocalRect.width > 0 ? imgLocalRect.height / imgLocalRect.width : null;
  const isCalibrating = calibration !== null;
  const playerGrid = useMemo(
    () => (grid.enabled && grid.showToPlayers && !isCalibrating ? grid : null),
    [grid, isCalibrating],
  );

  const enableGrid = useCallback(() => {
    onGridChange({
      ...grid,
      enabled: true,
      showToPlayers: true,
      ...(grid.autoFit && imgAspect ? autoFitGrid(grid.cellSize, imgAspect) : {}),
    });
  }, [grid, imgAspect, onGridChange]);
  // Calage automatique : recalé quand la carte change de proportions (nouvelle image).
  useEffect(() => {
    if (!grid.enabled || !grid.autoFit || !imgAspect) return;
    const fitted = autoFitGrid(grid.cellSize, imgAspect);
    const columns = Math.round(100 / grid.cellSize);
    const target = fitGridColumns(columns, imgAspect);
    const isFitted =
      Math.abs(100 / grid.cellSize - columns) < 1e-6 &&
      Math.abs(grid.offsetX) < 1e-6 &&
      Math.abs(grid.offsetY - target.offsetY) < 1e-3;
    if (!isFitted) onGridChange({ ...grid, ...fitted });
  }, [grid, imgAspect, onGridChange]);

  // ── Déplacements sur la grille ───────────────────────────────────────────────
  const snapActive = grid.enabled && grid.snapTokens && imgAspect !== null && !isCalibrating;
  const snapPosition = useCallback(
    (p: MapPoint): MapPoint => (snapActive && imgAspect ? snapToCell(p, grid, imgAspect) : p),
    [snapActive, grid, imgAspect],
  );
  // Lu par le gestionnaire de glissement (abonné une seule fois par glissement).
  const snapPositionRef = useRef(snapPosition);
  useEffect(() => {
    snapPositionRef.current = snapPosition;
  }, [snapPosition]);

  // Point de départ de chaque jeton depuis le début du tour du combattant actif :
  // le décompte cumule les glissements successifs et repart à zéro au tour suivant.
  const [turnMoves, setTurnMoves] = useState<{ turnKey: string | null; origins: Record<string, MapPoint> }>({
    turnKey: null,
    origins: {},
  });
  // Les mesures ne s'affichent que pendant un glissement et quelques secondes après
  // le lâcher ; le décompte, lui, est conservé jusqu'au tour suivant ou à sa remise à zéro.
  const [trailsLinger, setTrailsLinger] = useState(false);
  const trailsLingerTimerRef = useRef<number | null>(null);
  const lingerTrails = useCallback(() => {
    if (trailsLingerTimerRef.current !== null) window.clearTimeout(trailsLingerTimerRef.current);
    setTrailsLinger(true);
    trailsLingerTimerRef.current = window.setTimeout(() => {
      trailsLingerTimerRef.current = null;
      setTrailsLinger(false);
    }, MOVE_TRAILS_LINGER_MS);
  }, []);
  useEffect(() => () => {
    if (trailsLingerTimerRef.current !== null) window.clearTimeout(trailsLingerTimerRef.current);
  }, []);
  const resetMoveCount = useCallback(() => {
    if (trailsLingerTimerRef.current !== null) window.clearTimeout(trailsLingerTimerRef.current);
    trailsLingerTimerRef.current = null;
    setTrailsLinger(false);
    setTurnMoves({ turnKey: activeCombatantId ?? null, origins: {} });
  }, [activeCombatantId]);
  // Trajets affichés : ceux du tour en cours (ou d'un glissement hors combat), temporairement.
  const visibleMoveOrigins = useMemo(() => {
    const isCurrentTurn = turnMoves.turnKey === (activeCombatantId ?? null);
    return grid.enabled && (isDraggingToken || (trailsLinger && isCurrentTurn)) ? turnMoves.origins : null;
  }, [grid.enabled, turnMoves, activeCombatantId, isDraggingToken, trailsLinger]);
  // Écran streaming : sans les combattants cachés aux joueurs, et seulement si le MJ le permet.
  const playerMoveOrigins = useMemo(() => {
    if (!visibleMoveOrigins || !grid.showMovesToPlayers) return null;
    const hiddenIds = new Set(combatants.filter((c) => c.hidden).map((c) => c.id));
    const visible = Object.fromEntries(Object.entries(visibleMoveOrigins).filter(([id]) => !hiddenIds.has(id)));
    return Object.keys(visible).length ? visible : null;
  }, [visibleMoveOrigins, grid.showMovesToPlayers, combatants]);
  const moveGrid = grid.enabled ? grid : null;

  // ── Vision des PJ (cônes dans le brouillard) ─────────────────────────────────
  // La torche ne s'utilise qu'avec le quadrillage : portée et regard se lisent en cases.
  const visionActive = fogEnabled && vision.enabled && grid.enabled && imgAspect !== null;
  // Orientation en cours de réglage à la poignée : envoyée au relâcher seulement.
  const [rotatingCone, setRotatingCone] = useState<{ id: string; direction: number } | null>(null);
  // Sens du dernier pas de chaque jeton glissé localement (le regard suit le mouvement).
  const [dragDirections, setDragDirections] = useState<Record<string, number>>({});
  const dragDirectionsRef = useRef<Record<string, number>>({});
  // Diamètre d'un jeton, en cases : la torche par défaut lui est proportionnelle.
  const tokenCells = useMemo(() => {
    if (!imgLocalRect || !(imgLocalRect.width > 0) || !(grid.cellSize > 0)) return 1;
    return tokenSize / ((grid.cellSize / 100) * imgLocalRect.width);
  }, [imgLocalRect, grid.cellSize, tokenSize]);
  const defaultTorch = useMemo(() => defaultTorchVision(tokenCells), [tokenCells]);
  // Torche de chaque PJ visible sur la carte : réglage enregistré, sinon la plus petite,
  // proportionnelle au jeton. Pendant un glissement, elle suit le jeton et s'oriente
  // dans le sens du mouvement (8 directions sur la grille).
  const pjCones = useMemo(() => {
    if (!visionActive || !imgAspect) return [];
    return mapTokens.flatMap((token) => {
      const combatant = combatants.find((c) => c.id === token.combatantId);
      if (!combatant || combatant.type !== "pj" || combatant.hidden) return [];
      let cone: TokenVision = { ...(vision.tokens[token.combatantId] ?? defaultTorch), width: tokenCells };
      const preview = dragPreviewTokens?.[token.combatantId];
      const rawMove = preview ? directionFromMove(token, preview, imgAspect) : null;
      const moveDirection = dragDirections[token.combatantId] ?? (rawMove === null ? null : quantizeDirection(rawMove));
      if (moveDirection !== null) cone = { ...cone, direction: moveDirection };
      if (rotatingCone?.id === token.combatantId) cone = { ...cone, direction: rotatingCone.direction };
      return [{ id: token.combatantId, name: combatant.name, origin: preview ?? { x: token.x, y: token.y }, vision: cone }];
    });
  }, [visionActive, imgAspect, mapTokens, combatants, vision.tokens, defaultTorch, tokenCells, dragPreviewTokens, dragDirections, rotatingCone]);
  const facingById = useMemo(() => {
    const byId: Record<string, number> = {};
    for (const cone of pjCones) if (cone.vision.angle < 360) byId[cone.id] = cone.vision.direction;
    return byId;
  }, [pjCones]);
  // Cases vues pendant un glissement : gardées localement (affichées et diffusées en direct),
  // puis ajoutées à la mémoire des zones vues au lâcher du jeton.
  const [dragExplored, setDragExplored] = useState<string[]>([]);
  const dragLastOriginsRef = useRef<Record<string, MapPoint>>({});
  const displayedExplored = useMemo(
    () => (dragExplored.length ? [...vision.explored, ...dragExplored] : vision.explored),
    [vision.explored, dragExplored],
  );
  const playerVision = useMemo(
    () => (visionActive ? { explored: displayedExplored, tokens: Object.fromEntries(pjCones.map((c) => [c.id, c.vision])) } : null),
    [visionActive, displayedExplored, pjCones],
  );
  const visionGrid = visionActive ? grid : null;
  const selectedCone =
    visionActive && selectedTokenIds.size === 1 ? pjCones.find((c) => selectedTokenIds.has(c.id)) ?? null : null;
  // Échap désélectionne tous les jetons (sauf pendant la saisie dans un champ).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      setSelectedTokenIds((current) => (current.size ? new Set() : current));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  // Panneau de la torche : ne s'ouvre que depuis le bouton lampe de la barre d'outils.
  const [isVisionPanelOpen, setIsVisionPanelOpen] = useState(false);
  const updateTokenVision = useCallback(
    (id: string, next: TokenVision) => {
      // La largeur suit la taille du jeton à l'affichage : inutile de l'enregistrer.
      const { width: _width, ...stored } = next;
      void _width;
      onVisionChange({ ...vision, tokens: { ...vision.tokens, [id]: stored } });
    },
    [vision, onVisionChange],
  );
  const forgetExplored = useCallback(() => {
    if (vision.explored.length) onVisionChange({ ...vision, explored: [], exploredResetAt: Date.now() });
  }, [vision, onVisionChange]);

  // ── Broadcast ────────────────────────────────────────────────────────────────
  const stateRef = useRef<BattleMapBroadcast>({
    type: "update", imageUrl, mapTokens, combatants, encounters, activeCombatantId: activeCombatantId ?? null, tokenSize, tokenSizePct, zoom, pan, fogEnabled, fogReveals, showNameTags, dragPreviewTokens, grid: playerGrid, moveOrigins: playerMoveOrigins, moveGrid, vision: playerVision, visionGrid,
  });
  useEffect(() => {
    stateRef.current = { type: "update", imageUrl, mapTokens, combatants, encounters, activeCombatantId: activeCombatantId ?? null, tokenSize, tokenSizePct, zoom, pan, fogEnabled, fogReveals, showNameTags, dragPreviewTokens, grid: playerGrid, moveOrigins: playerMoveOrigins, moveGrid, vision: playerVision, visionGrid };
  }, [imageUrl, mapTokens, combatants, encounters, activeCombatantId, tokenSize, tokenSizePct, zoom, pan, fogEnabled, fogReveals, showNameTags, dragPreviewTokens, playerGrid, playerMoveOrigins, moveGrid, playerVision, visionGrid]);

  useEffect(() => {
    const pending = pendingCommittedPositionsRef.current;
    if (!pending) return;
    const isApplied = Object.entries(pending).every(([combatantId, position]) => {
      const token = mapTokens.find((item) => item.combatantId === combatantId);
      return token?.x === position.x && token.y === position.y;
    });
    if (isApplied) {
      pendingCommittedPositionsRef.current = null;
      requestAnimationFrame(() => setDragPreviewTokens(null));
    }
  }, [mapTokens]);

  useEffect(() => {
    fogPathsRef.current = fogPaths;
  }, [fogPaths]);

  // Brouillard reçu du parent (ex. dessiné par un co-MJ) : on l'adopte localement,
  // sauf pendant un coup de pinceau en cours.
  const lastFogPropSigRef = useRef(JSON.stringify(fogRevealsProp ?? []));
  const lastLocalFogSigRef = useRef(JSON.stringify(fogReveals));
  useEffect(() => {
    const propSig = JSON.stringify(fogRevealsProp ?? []);
    if (propSig === lastFogPropSigRef.current) return;
    lastFogPropSigRef.current = propSig;
    // Écho de notre propre valeur remontée : rien à faire.
    if (propSig === lastLocalFogSigRef.current) return;
    const incoming = fogRevealsToPaths(fogRevealsProp ?? []);
    requestAnimationFrame(() => setFogPaths((prev) => {
      const paintingId = isFogPaintingRef.current ? currentFogStrokeIdRef.current : null;
      const painting = paintingId === null ? undefined : prev.find((path) => path.id === paintingId);
      if (!painting) return incoming;
      return [...incoming.filter((path) => path.id !== painting.id), painting];
    }));
  }, [fogRevealsProp, fogRevealsToPaths]);

  // Brouillard modifié localement : remonté au parent, uniquement quand c'est le local qui change
  // (sinon une valeur reçue du parent serait aussitôt écrasée par l'ancienne valeur locale).
  useEffect(() => {
    const localSig = JSON.stringify(fogReveals);
    if (localSig === lastLocalFogSigRef.current) return;
    lastLocalFogSigRef.current = localSig;
    if (localSig === JSON.stringify(fogRevealsProp ?? [])) return;
    onFogRevealsChange(fogReveals);
  }, [fogReveals, fogRevealsProp, onFogRevealsChange]);

  const showFogNotice = useCallback((message: string) => {
    setFogActionNotice(message);
    if (fogNoticeTimerRef.current !== null) window.clearTimeout(fogNoticeTimerRef.current);
    fogNoticeTimerRef.current = window.setTimeout(() => {
      setFogActionNotice(null);
      fogNoticeTimerRef.current = null;
    }, 1200);
  }, []);

  useEffect(() => {
    const ch = new BroadcastChannel(BATTLEMAP_CHANNEL);
    channelRef.current = ch;
    ch.onmessage = (e) => {
      if (e.data?.type === "request") {
        ch.postMessage(stateRef.current);
        return;
      }

      if (e.data?.type === "ping") {
        const ping = e.data as BattleMapPing;
        setMapPing(ping);
        if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
        pingTimerRef.current = window.setTimeout(() => setMapPing(null), 1200);
        return;
      }

      if (e.data?.type !== "update") return;
      if (isDraggingTokenRef.current || pendingCommittedPositionsRef.current) return;
      const incoming = e.data as BattleMapBroadcast;
      incomingPreviewRef.current = incoming.dragPreviewTokens
        ?? (incoming.dragPreviewToken ? { [incoming.dragPreviewToken.combatantId]: incoming.dragPreviewToken } : null);
      if (incomingPreviewRafRef.current === null) {
        incomingPreviewRafRef.current = requestAnimationFrame(() => {
          incomingPreviewRafRef.current = null;
          setDragPreviewTokens(incomingPreviewRef.current);
        });
      }

      if (!incomingPreviewRef.current && Array.isArray(incoming.mapTokens)) {
        if (Date.now() - localCommitAtRef.current < 1500) return;
        const currentSig = JSON.stringify(stateRef.current.mapTokens ?? []);
        const incomingSig = JSON.stringify(incoming.mapTokens);
        if (currentSig !== incomingSig) {
          onUpdateTokens(incoming.mapTokens);
        }
      }
    };
    return () => {
      if (incomingPreviewRafRef.current !== null) cancelAnimationFrame(incomingPreviewRafRef.current);
      incomingPreviewRafRef.current = null;
      ch.close();
    };
  }, [onUpdateTokens]);

  useEffect(() => {
    channelRef.current?.postMessage({ type: "update", imageUrl, mapTokens, combatants, encounters, activeCombatantId: activeCombatantId ?? null, tokenSize, tokenSizePct, zoom, pan, fogEnabled, fogReveals, showNameTags, dragPreviewTokens, grid: playerGrid, moveOrigins: playerMoveOrigins, moveGrid, vision: playerVision, visionGrid });
  }, [imageUrl, mapTokens, combatants, encounters, activeCombatantId, tokenSize, tokenSizePct, zoom, pan, fogEnabled, fogReveals, showNameTags, dragPreviewTokens, playerGrid, playerMoveOrigins, moveGrid, playerVision, visionGrid]);

  useEffect(() => {
    return () => {
      if (panRafRef.current !== null) cancelAnimationFrame(panRafRef.current);
      if (fogNoticeTimerRef.current !== null) window.clearTimeout(fogNoticeTimerRef.current);
      if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
    };
  }, []);

  const combatantsById = useMemo(() => {
    const byId = new Map<string, Combatant>();
    combatants.forEach((c) => byId.set(c.id, c));
    return byId;
  }, [combatants]);

  // Trajets du tour : du point de départ à la position actuelle (ou glissée), en cases.
  const moveTrails = useMemo(() => {
    if (!visibleMoveOrigins || !imgAspect) return [];
    const positions: Record<string, MapPoint> = {};
    for (const token of mapTokens) positions[token.combatantId] = dragPreviewTokens?.[token.combatantId] ?? token;
    const dragged = new Set(isDraggingToken && dragPreviewTokens ? Object.keys(dragPreviewTokens) : []);
    return computeMoveTrails(visibleMoveOrigins, positions, dragged, grid, imgAspect);
  }, [visibleMoveOrigins, imgAspect, mapTokens, dragPreviewTokens, isDraggingToken, grid]);

  const placedCombatantIds = useMemo(() => new Set(mapTokens.map((t) => t.combatantId)), [mapTokens]);

  const openPlayerView = () => {
    // On respecte le choix du MJ : ouvrir la vue joueur ne réactive plus le brouillard.
    const url = chapitreId ? `/battlemap?chapitreId=${encodeURIComponent(chapitreId)}` : "/battlemap";
    openAppWindow(url, STREAM_WINDOW_NAME);
    setPlayerTabOpen(true);
  };

  // ── Calcul du rect image-aligné (coordonnées locales innerRef) ───────────────
  const updateImgRect = useCallback(() => {
    if (!innerRef.current || !imgRef.current) return;
    const { naturalWidth: nw, naturalHeight: nh } = imgRef.current;
    if (!nw || !nh) return;
    setImgLocalRect(computeContainRect(innerRef.current.offsetWidth, innerRef.current.offsetHeight, nw, nh));
  }, []);

  useEffect(() => {
    if (!innerRef.current) return;
    const ro = new ResizeObserver(updateImgRect);
    ro.observe(innerRef.current);
    return () => ro.disconnect();
  }, [updateImgRect]);

  // ── Conversion écran → % image ───────────────────────────────────────────────
  // imgContainerRef.getBoundingClientRect() tient compte du zoom/pan CSS
  const screenToMapPct = useCallback((clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = imgContainerRef.current ?? innerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(1, Math.min(99, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(1, Math.min(99, ((clientY - rect.top) / rect.height) * 100)),
    };
  }, []);

  // ── Outil « Caler sur la carte » ─────────────────────────────────────────────
  // Coordonnées non bornées (0–100 %) : le tracé peut aller jusqu'aux bords de l'image.
  const screenToImagePct = useCallback((clientX: number, clientY: number): MapPoint | null => {
    const el = imgContainerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)),
      y: Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100)),
    };
  }, []);

  const onCalibrationPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation(); // pas de déplacement de la vue pendant le tracé
    const point = screenToImagePct(e.clientX, e.clientY);
    if (!point) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setCalibration((c) => (c ? { ...c, start: point, current: point } : c));
  }, [screenToImagePct]);

  const onCalibrationPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const point = screenToImagePct(e.clientX, e.clientY);
    if (!point) return;
    setCalibration((c) => (c?.start ? { ...c, current: point } : c));
  }, [screenToImagePct]);

  const onCalibrationPointerUp = useCallback(() => {
    if (!calibration?.start || !calibration.current || !imgAspect) return;
    const fitted = gridFromCalibration(calibration.start, calibration.current, imgAspect, calibration.cols, calibration.rows);
    if (!fitted) {
      // Tracé trop petit : on laisse le MJ recommencer.
      setCalibration({ ...calibration, start: null, current: null });
      return;
    }
    onGridChange({ ...grid, ...fitted, enabled: true, autoFit: false });
    setCalibration(null);
  }, [calibration, imgAspect, grid, onGridChange]);

  const onPingRef = useRef(onPing);
  useEffect(() => {
    onPingRef.current = onPing;
  }, [onPing]);

  // Ping d'un autre MJ : affiché ici et relayé à l'écran de streaming de ce navigateur.
  useEffect(() => {
    if (!remotePing) return;
    channelRef.current?.postMessage({ type: "ping", ...remotePing } satisfies BattleMapPing);
    const frame = requestAnimationFrame(() => setMapPing(remotePing));
    if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
    pingTimerRef.current = window.setTimeout(() => setMapPing(null), 1200);
    return () => cancelAnimationFrame(frame);
  }, [remotePing]);

  const emitMapPing = useCallback((clientX: number, clientY: number) => {
    const pos = screenToMapPct(clientX, clientY);
    if (!pos) return;
    const ping: BattleMapPing = { type: "ping", id: Date.now(), ...pos };
    setMapPing(ping);
    if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
    pingTimerRef.current = window.setTimeout(() => setMapPing(null), 1200);
    channelRef.current?.postMessage(ping);
    onPingRef.current?.({ id: ping.id, x: ping.x, y: ping.y });
  }, [screenToMapPct]);

  const clampZoom = (z: number) => Math.min(4, Math.max(0.4, z));

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    if (!mapZoneRef.current) return;
    const rect = mapZoneRef.current.getBoundingClientRect();
    const cx = e.clientX - rect.left - rect.width / 2;
    const cy = e.clientY - rect.top - rect.height / 2;
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom(prev => {
      const next = clampZoom(prev * delta);
      setPan(p => ({ x: cx + (p.x - cx) * (next / prev), y: cy + (p.y - cy) * (next / prev) }));
      return next;
    });
  }, []);

  const handleBgPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    if (isPingMode) {
      emitMapPing(e.clientX, e.clientY);
      return;
    }
    const startPan = { x: pan.x, y: pan.y };
    const startMouse = { x: e.clientX, y: e.clientY };

    const onMove = (ev: PointerEvent) => {
      pendingPanRef.current = {
        x: startPan.x + (ev.clientX - startMouse.x),
        y: startPan.y + (ev.clientY - startMouse.y),
      };
      if (panRafRef.current !== null) return;
      panRafRef.current = requestAnimationFrame(() => {
        panRafRef.current = null;
        if (pendingPanRef.current) setPan(pendingPanRef.current);
      });
    };

    const onUp = (ev: PointerEvent) => {
      if (pendingPanRef.current) { setPan(pendingPanRef.current); pendingPanRef.current = null; }
      // Un simple clic sur la carte (sans la déplacer) désélectionne les jetons.
      if (Math.hypot(ev.clientX - startMouse.x, ev.clientY - startMouse.y) < CLICK_TOLERANCE_PX) {
        setSelectedTokenIds((current) => (current.size ? new Set() : current));
      }
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  }, [emitMapPing, isPingMode, pan]);
  const resetView = () => { setZoom(1); setPan({ x: 0, y: 0 }); };

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setUploading(true);
    let url: string | null = null;
    try {
      url = await scenarioBlocksData.uploadWikiImage(file, "battlemaps");
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Erreur inconnue";
      console.error("Erreur upload battlemap :", message);
    }
    setUploading(false);
    if (url) {
      setFogPaths([]);
      onFogRevealsChange([]);
      forgetExplored();
      onChange(url);
      resetView();
    }
  };

  // Carte choisie dans la bibliothèque : même remise à zéro qu'un envoi, puis sa grille enregistrée.
  const handlePickLibraryMap = (map: LibraryBattlemap) => {
    setIsLibraryOpen(false);
    if (map.image_url !== imageUrl) {
      setFogPaths([]);
      onFogRevealsChange([]);
      forgetExplored();
      onChange(map.image_url);
      resetView();
    }
    if (map.grid) onGridChange(map.grid);
  };

  const handleMapDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragCountRef.current = 0;
    setIsDragOver(false);
    const raw = e.dataTransfer.getData("text/plain");
    if (raw) {
      try {
        const { combatantId } = JSON.parse(raw) as { combatantId: string };
        if (combatantId) {
          const pos = screenToMapPct(e.clientX, e.clientY);
          if (pos) { const p = snapPosition(pos); onUpdateTokens([...mapTokens.filter(t => t.combatantId !== combatantId), { combatantId, x: p.x, y: p.y }]); return; }
        }
      } catch { /* pas un jeton */ }
    }
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  };

  const removeToken = useCallback((id: string) => {
    onUpdateTokens(mapTokens.filter((t) => t.combatantId !== id));
  }, [mapTokens, onUpdateTokens]);
  const enterDrag = (e: React.DragEvent) => { e.preventDefault(); dragCountRef.current++; setIsDragOver(true); };
  const leaveDrag = () => { dragCountRef.current--; if (dragCountRef.current <= 0) { dragCountRef.current = 0; setIsDragOver(false); } };

  // ── Drag DOM-direct ──────────────────────────────────────────────────────────
  const onDragPreviewChangeRef = useRef(onDragPreviewChange);
  useEffect(() => {
    onDragPreviewChangeRef.current = onDragPreviewChange;
  }, [onDragPreviewChange]);

  // Glissement d'un autre MJ : affiché comme un aperçu. Au lâcher (null), on garde la dernière
  // position jusqu'à ce que les jetons définitifs arrivent (même logique que le lâcher local).
  const lastRemotePreviewRef = useRef<Record<string, { x: number; y: number }> | null>(null);
  useEffect(() => {
    if (isDraggingTokenRef.current) return;
    if (remoteDragPreview) {
      lastRemotePreviewRef.current = remoteDragPreview;
      const frame = requestAnimationFrame(() => setDragPreviewTokens(remoteDragPreview));
      return () => cancelAnimationFrame(frame);
    }
    const last = lastRemotePreviewRef.current;
    lastRemotePreviewRef.current = null;
    if (!last) return;
    const isApplied = Object.entries(last).every(([combatantId, position]) => {
      const token = mapTokens.find((item) => item.combatantId === combatantId);
      return token?.x === position.x && token.y === position.y;
    });
    if (isApplied) {
      const frame = requestAnimationFrame(() => setDragPreviewTokens(null));
      return () => cancelAnimationFrame(frame);
    }
    pendingCommittedPositionsRef.current = last;
    // Filet de sécurité si les jetons définitifs n'arrivent jamais.
    const timer = window.setTimeout(() => {
      if (pendingCommittedPositionsRef.current === last) {
        pendingCommittedPositionsRef.current = null;
        setDragPreviewTokens(null);
      }
    }, 2000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- réagit uniquement aux aperçus distants
  }, [remoteDragPreview]);

  const commitTokenDrag = useCallback(() => {
    const d = draggingRef.current;
    const positions = livePositionsRef.current;
    const nextTokens = d && positions
      ? mapTokens.map((token) => positions[token.combatantId] ? { ...token, ...positions[token.combatantId] } : token)
      : mapTokens;
    stateRef.current = { ...stateRef.current, mapTokens: nextTokens, dragPreviewTokens: null };
    if (d && positions) {
      pendingCommittedPositionsRef.current = positions;
      onUpdateTokens(nextTokens);
      if (visionActive && imgAspect) {
        let tokens = vision.tokens;
        for (const [id, to] of Object.entries(positions)) {
          const cone = pjCones.find((c) => c.id === id);
          const from = mapTokens.find((t) => t.combatantId === id);
          const rawMove = cone && from ? directionFromMove(from, to, imgAspect) : null;
          const direction = dragDirectionsRef.current[id] ?? (rawMove === null ? null : quantizeDirection(rawMove));
          if (cone && direction !== null) {
            const { width: _width, ...stored } = cone.vision;
            void _width;
            tokens = { ...tokens, [id]: { ...stored, direction } };
          }
        }
        if (tokens !== vision.tokens) onVisionChange({ ...vision, tokens });
      }
      setDragPreviewTokens(positions);
      lingerTrails();
    } else {
      setDragPreviewTokens(null);
    }
    channelRef.current?.postMessage(stateRef.current);
    onDragPreviewChangeRef.current?.(null);
    dragDirectionsRef.current = {};
    setDragDirections({});
    localCommitAtRef.current = Date.now();
    draggingRef.current = null;
    livePositionsRef.current = null;
    isDraggingTokenRef.current = false;
    setIsDraggingToken(false);
  }, [mapTokens, onUpdateTokens, visionActive, imgAspect, vision, pjCones, onVisionChange, lingerTrails]);

  useEffect(() => {
    if (!isDraggingToken) return;
    const onMove = (e: PointerEvent) => {
      const d = draggingRef.current;
      if (!d) return;
      const el = imgContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * 100;
      const py = ((e.clientY - rect.top) / rect.height) * 100;
      const nextPositions: Record<string, { x: number; y: number }> = {};
      for (const tokenId of d.tokenIds) {
        const offset = d.offsets[tokenId];
        if (!offset) continue;
        nextPositions[tokenId] = snapPositionRef.current({
          x: Math.max(1, Math.min(99, px - offset.x)),
          y: Math.max(1, Math.min(99, py - offset.y)),
        });
      }
      // Le regard suit le dernier pas : à droite, le cône regarde à droite ; vers le haut, en haut…
      const previous = livePositionsRef.current;
      const aspect = rect.width > 0 ? rect.height / rect.width : 1;
      let directionsChanged = false;
      const directions = { ...dragDirectionsRef.current };
      for (const [tokenId, position] of Object.entries(nextPositions)) {
        const from = previous?.[tokenId];
        const step = from ? directionFromMove(from, position, aspect) : null;
        if (step === null) continue;
        const facing = quantizeDirection(step);
        if (directions[tokenId] !== facing) {
          directions[tokenId] = facing;
          directionsChanged = true;
        }
      }
      if (directionsChanged) {
        dragDirectionsRef.current = directions;
        setDragDirections(directions);
      }
      livePositionsRef.current = nextPositions;
      setDragPreviewTokens(nextPositions);
      onDragPreviewChangeRef.current?.(nextPositions);
      channelRef.current?.postMessage({
        ...stateRef.current,
        dragPreviewTokens: nextPositions,
      });
      for (const [tokenId, position] of Object.entries(nextPositions)) {
        const tokenEl = tokenElsRef.current.get(tokenId);
        if (tokenEl) { tokenEl.style.left = `${position.x}%`; tokenEl.style.top = `${position.y}%`; }
      }
    };
    const onUp = () => commitTokenDrag();
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
    };
  }, [isDraggingToken, commitTokenDrag]);

  const tokenPointerDown = useCallback((e: React.PointerEvent, token: MapToken) => {
    e.stopPropagation();
    e.preventDefault();
    if (isPingMode) {
      emitMapPing(e.clientX, e.clientY);
      return;
    }
    const pct = screenToMapPct(e.clientX, e.clientY);
    if (!pct) return;
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      setSelectedTokenIds((current) => {
        const next = new Set(current);
        if (next.has(token.combatantId)) next.delete(token.combatantId); else next.add(token.combatantId);
        return next;
      });
      return;
    }
    const selectedIds = selectedTokenIds.has(token.combatantId) ? [...selectedTokenIds] : [token.combatantId];
    const tokensToDrag = mapTokens.filter((item) => selectedIds.includes(item.combatantId));
    const offsets: Record<string, { x: number; y: number }> = {};
    const initialPositions: Record<string, { x: number; y: number }> = {};
    for (const selectedToken of tokensToDrag) {
      offsets[selectedToken.combatantId] = { x: pct.x - selectedToken.x, y: pct.y - selectedToken.y };
      initialPositions[selectedToken.combatantId] = { x: selectedToken.x, y: selectedToken.y };
    }
    setSelectedTokenIds(new Set(selectedIds));
    // Clic sans déplacement sur un jeton d'un groupe sélectionné : on ne garde que lui.
    if (selectedIds.length > 1) {
      const start = { x: e.clientX, y: e.clientY };
      let moved = false;
      const onMove = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) >= CLICK_TOLERANCE_PX) moved = true;
      };
      const onUp = () => {
        if (!moved) setSelectedTokenIds(new Set([token.combatantId]));
        document.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerup", onUp);
        document.removeEventListener("pointercancel", onUp);
      };
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onUp);
    }
    draggingRef.current ={ tokenIds: tokensToDrag.map((item) => item.combatantId), primaryId: token.combatantId, offsets };
    // Hors combat (aucun combattant actif), le décompte part du début de chaque glissement.
    const turnKey = activeCombatantId ?? null;
    setTurnMoves((prev) => {
      const sameTurn = turnKey !== null && prev.turnKey === turnKey;
      const origins = sameTurn ? { ...prev.origins } : {};
      for (const [id, position] of Object.entries(initialPositions)) {
        if (!origins[id]) origins[id] = snapPosition(position);
      }
      return { turnKey, origins };
    });
    livePositionsRef.current = initialPositions;
    dragDirectionsRef.current = {};
    setDragDirections({});
    isDraggingTokenRef.current = true;
    setDragPreviewTokens(initialPositions);
    setIsDraggingToken(true);
  }, [activeCombatantId, emitMapPing, isPingMode, mapTokens, screenToMapPct, selectedTokenIds, snapPosition]);

  const setTokenEl = useCallback((id: string) => (el: HTMLDivElement | null) => {
    if (el) tokenElsRef.current.set(id, el); else tokenElsRef.current.delete(id);
  }, []);

  const drawFog = useCallback(() => {
    const canvas = fogCanvasRef.current;
    const host = imgContainerRef.current;
    if (!canvas || !host) return;

    const width = Math.max(1, Math.round(host.clientWidth));
    const height = Math.max(1, Math.round(host.clientHeight));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);
    if (!fogEnabled) return;

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "destination-out";

    for (const path of fogPaths) {
      const radius = (path.r / 100) * Math.min(width, height);
      for (const point of path.points) {
        ctx.beginPath();
        ctx.arc((point.x / 100) * width, (point.y / 100) * height, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (visionActive && (pjCones.length || displayedExplored.length)) {
      drawVisionReveal(ctx, width, height, { grid, explored: displayedExplored, cones: pjCones });
    }

    ctx.globalCompositeOperation = "source-over";
  }, [fogEnabled, fogPaths, visionActive, pjCones, displayedExplored, grid]);

  // Pendant un glissement : le trajet du jeton s'éclaire au fur et à mesure. Entre deux
  // positions reçues, on échantillonne tous les demi-cases pour ne sauter aucune case.
  useEffect(() => {
    if (!isDraggingToken) {
      dragLastOriginsRef.current = {};
      return;
    }
    if (!visionActive || !imgAspect || !dragPreviewTokens) return;
    const known = new Set(displayedExplored);
    if (known.size >= MAX_EXPLORED_CELLS) return;
    const added: string[] = [];
    const lastOrigins = dragLastOriginsRef.current;
    for (const cone of pjCones) {
      if (!dragPreviewTokens[cone.id]) continue;
      const token = mapTokens.find((t) => t.combatantId === cone.id);
      const from = lastOrigins[cone.id] ?? (token ? { x: token.x, y: token.y } : cone.origin);
      const to = cone.origin;
      const distance = Math.hypot(to.x - from.x, (to.y - from.y) * imgAspect);
      const steps = Math.min(200, Math.max(1, Math.ceil(distance / (grid.cellSize / 2))));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const point = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
        for (const key of visibleCellKeys(point, cone.vision, grid, imgAspect)) {
          if (!known.has(key)) {
            known.add(key);
            added.push(key);
          }
        }
      }
      lastOrigins[cone.id] = to;
    }
    if (added.length) setDragExplored((current) => [...current, ...added].slice(0, MAX_EXPLORED_CELLS - vision.explored.length));
  }, [isDraggingToken, visionActive, imgAspect, dragPreviewTokens, pjCones, mapTokens, grid, displayedExplored, vision.explored.length]);

  // Mémoire des zones vues : cases dans le champ des PJ une fois leurs jetons posés,
  // plus celles éclairées le long du trajet.
  useEffect(() => {
    if (!visionActive || !imgAspect || isDraggingToken) {
      if (!visionActive && dragExplored.length) setDragExplored([]);
      return;
    }
    const known = new Set(vision.explored);
    const added: string[] = [];
    for (const key of dragExplored) {
      if (!known.has(key)) {
        known.add(key);
        added.push(key);
      }
    }
    for (const cone of pjCones) {
      for (const key of visibleCellKeys(cone.origin, cone.vision, grid, imgAspect)) {
        if (!known.has(key)) {
          known.add(key);
          added.push(key);
        }
      }
    }
    if (dragExplored.length) setDragExplored([]);
    if (added.length && vision.explored.length < MAX_EXPLORED_CELLS) {
      onVisionChange({ ...vision, explored: [...vision.explored, ...added].slice(0, MAX_EXPLORED_CELLS) });
    }
  }, [visionActive, imgAspect, isDraggingToken, pjCones, grid, vision, onVisionChange, dragExplored]);

  useEffect(() => {
    drawFog();
  }, [drawFog, imgLocalRect, zoom, pan]);

  const trimFogPaths = useCallback((paths: FogRevealPath[]): FogRevealPath[] => {
    let next = paths;

    if (next.length > FOG_PATH_LIMIT) {
      next = next.slice(next.length - FOG_PATH_LIMIT);
    }

    let pointCount = next.reduce((sum, path) => sum + path.points.length, 0);
    if (pointCount <= FOG_STAMP_LIMIT) return next;

    let removeUntil = 0;
    while (removeUntil < next.length && pointCount > FOG_STAMP_LIMIT) {
      pointCount -= next[removeUntil].points.length;
      removeUntil += 1;
    }

    return removeUntil > 0 ? next.slice(removeUntil) : next;
  }, []);

  const addFogRevealAt = useCallback((clientX: number, clientY: number) => {
    const strokeId = currentFogStrokeIdRef.current;
    if (strokeId === null) return;
    const host = imgContainerRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return;

    const last = lastFogPointRef.current;
    const currentPath = fogPathsRef.current.find((path) => path.id === strokeId);
    const activeRadius = currentPath?.r ?? fogBrushSize;
    // Pas en pixels écran : un tampon tous les ~40 % du rayon, pour un trait continu
    // même avec le plus petit pinceau.
    const radiusPx = (activeRadius / 100) * Math.min(rect.width, rect.height);
    const stepPx = Math.max(1, radiusPx * 0.4);
    const points: Array<{ x: number; y: number }> = [];
    if (last && last.strokeId === strokeId) {
      const dxPx = ((x - last.x) / 100) * rect.width;
      const dyPx = ((y - last.y) / 100) * rect.height;
      const distPx = Math.hypot(dxPx, dyPx);
      if (distPx < stepPx) return;
      // Mouvement rapide : on comble l'écart pour ne pas laisser de trous.
      const steps = Math.min(200, Math.floor(distPx / stepPx));
      for (let i = 1; i < steps; i++) {
        points.push({ x: last.x + ((x - last.x) * i) / steps, y: last.y + ((y - last.y) * i) / steps });
      }
    }
    points.push({ x, y });

    lastFogPointRef.current = { x, y, strokeId };

    setFogPaths((prev) => {
      const index = prev.findIndex((path) => path.id === strokeId);
      if (index === -1) return prev;

      const updated = [...prev];
      const target = updated[index];
      updated[index] = { ...target, points: [...target.points, ...points] };
      return trimFogPaths(updated);
    });
  }, [fogBrushSize, trimFogPaths]);

  // Aperçu du pinceau : cercle qui suit le pointeur sur la carte.
  const fogBrushCursorRef = useRef<HTMLDivElement>(null);
  const moveFogBrushCursor = useCallback((clientX: number, clientY: number) => {
    const cursor = fogBrushCursorRef.current;
    const host = imgContainerRef.current;
    if (!cursor || !host) return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    cursor.style.left = `${((clientX - rect.left) / rect.width) * 100}%`;
    cursor.style.top = `${((clientY - rect.top) / rect.height) * 100}%`;
    cursor.style.display = "block";
  }, []);
  const hideFogBrushCursor = useCallback(() => {
    if (fogBrushCursorRef.current) fogBrushCursorRef.current.style.display = "none";
  }, []);

  const undoLastFogStroke = useCallback(() => {
    const current = fogPathsRef.current;
    let index = current.length - 1;
    while (index >= 0 && !ownFogStrokeIdsRef.current.has(current[index].id)) index--;
    if (index < 0) return false;
    ownFogStrokeIdsRef.current.delete(current[index].id);
    setFogPaths([...current.slice(0, index), ...current.slice(index + 1)]);
    return true;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isUndo = (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z";
      if (!isUndo) return;

      const target = e.target as HTMLElement | null;
      const isTypingTarget = !!target && (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      );
      if (isTypingTarget) return;

      e.preventDefault();
      const undone = undoLastFogStroke();
      showFogNotice(undone ? "Trait annulé" : "Rien à annuler");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undoLastFogStroke, showFogNotice]);

  const onFogPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isFogEditMode || !fogEnabled) return;
    e.preventDefault();
    e.stopPropagation();

    const host = imgContainerRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    if (x < 0 || x > 100 || y < 0 || y > 100) return;

    // Identifiant unique entre sessions : deux MJ peuvent peindre en même temps.
    const strokeId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
    ownFogStrokeIdsRef.current.add(strokeId);
    currentFogStrokeIdRef.current = strokeId;
    setFogPaths((prev) => trimFogPaths([
      ...prev,
      { id: strokeId, r: fogBrushSize, points: [{ x, y }] },
    ]));
    lastFogPointRef.current = { x, y, strokeId };
    isFogPaintingRef.current = true;
    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
  }, [isFogEditMode, fogEnabled, fogBrushSize, trimFogPaths]);

  const onFogPointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    moveFogBrushCursor(e.clientX, e.clientY);
    if (!isFogPaintingRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    addFogRevealAt(e.clientX, e.clientY);
  }, [addFogRevealAt, moveFogBrushCursor]);

  const onFogPointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isFogPaintingRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    isFogPaintingRef.current = false;
    currentFogStrokeIdRef.current = null;
    lastFogPointRef.current = null;
    if ((e.currentTarget as HTMLCanvasElement).hasPointerCapture(e.pointerId)) {
      (e.currentTarget as HTMLCanvasElement).releasePointerCapture(e.pointerId);
    }
  }, []);

  return (
    <div className="relative w-full h-full">
      <div
        ref={mapZoneRef}
        className="absolute inset-0 bottom-18 rounded-xl overflow-hidden bg-black/20"
        style={{ cursor: isPingMode ? "crosshair" : isDraggingToken ? "grabbing" : "grab" }}
        onWheel={handleWheel}
        onDragEnter={enterDrag}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={leaveDrag}
        onDrop={handleMapDrop}
      >
        {imageUrl ? (
          <>
            {/* Calque transformé */}
            <div
              ref={innerRef}
              className="absolute inset-0"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "center" }}
              onPointerDown={handleBgPointerDown}
            >
              {/* Image de fond */}
              <img
                ref={imgRef}
                src={imageUrl}
                alt="Carte de combat"
                className="w-full h-full object-contain pointer-events-none select-none"
                onLoad={updateImgRect}
                draggable={false}
              />

              {/* Conteneur de tokens aligné sur les pixels réels de l'image */}
              <div
                ref={imgContainerRef}
                className="absolute"
                style={imgLocalRect ? {
                  left: imgLocalRect.left,
                  top: imgLocalRect.top,
                  width: imgLocalRect.width,
                  height: imgLocalRect.height,
                } : { inset: 0 }}
              >
                {/* Masquée pendant le calage : seule la grille dessinée sur la carte doit guider le tracé. */}
                {grid.enabled && imgAspect && !calibration && <GridOverlay grid={grid} aspect={imgAspect} className="z-10" />}
                {/* Trajets du tour : départ, ligne pointillée et décompte au-dessus du jeton */}
                <MoveTrailsOverlay trails={moveTrails} metersPerCell={grid.metersPerCell} tokenSize={tokenSize} />
                {selectedCone && imgAspect && (
                  <>
                    <svg className="absolute inset-0 w-full h-full pointer-events-none z-15" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                      <polygon
                        points={conePolygonPoints(selectedCone.origin, selectedCone.vision, grid, imgAspect)}
                        fill="rgba(252, 211, 77, 0.08)"
                        stroke="#fcd34d"
                        strokeOpacity={0.75}
                        strokeWidth={1.5}
                        strokeDasharray="6 4"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>
                    {selectedCone.vision.angle < 360 && (() => {
                      const tip = coneTip(selectedCone.origin, selectedCone.vision, grid, imgAspect);
                      const rotateTo = (e: React.PointerEvent<HTMLDivElement>) => {
                        const point = screenToImagePct(e.clientX, e.clientY);
                        if (point) setRotatingCone({ id: selectedCone.id, direction: directionTowards(selectedCone.origin, point, imgAspect) });
                      };
                      return (
                        <div
                          className="absolute z-35 w-4 h-4 rounded-full bg-amber-300 border-2 border-black/60 shadow-lg cursor-grab active:cursor-grabbing touch-none"
                          style={{ left: `${Math.max(0, Math.min(100, tip.x))}%`, top: `${Math.max(0, Math.min(100, tip.y))}%`, transform: "translate(-50%, -50%)" }}
                          title="Orienter le regard"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            rotateTo(e);
                          }}
                          onPointerMove={(e) => {
                            if (e.currentTarget.hasPointerCapture(e.pointerId)) rotateTo(e);
                          }}
                          onPointerUp={() => {
                            if (rotatingCone) updateTokenVision(selectedCone.id, { ...selectedCone.vision, direction: rotatingCone.direction });
                            setRotatingCone(null);
                          }}
                          onPointerCancel={() => setRotatingCone(null)}
                        />
                      );
                    })()}
                  </>
                )}
                {calibration && (
                  <div
                    className="absolute inset-0 z-40 cursor-crosshair touch-none"
                    onPointerDown={onCalibrationPointerDown}
                    onPointerMove={onCalibrationPointerMove}
                    onPointerUp={onCalibrationPointerUp}
                    onPointerCancel={() => setCalibration((c) => (c ? { ...c, start: null, current: null } : c))}
                  >
                    {calibration.start && calibration.current && (
                      <div
                        className="absolute border-2 border-amber-300 bg-amber-300/15 pointer-events-none"
                        style={{
                          left: `${Math.min(calibration.start.x, calibration.current.x)}%`,
                          top: `${Math.min(calibration.start.y, calibration.current.y)}%`,
                          width: `${Math.abs(calibration.current.x - calibration.start.x)}%`,
                          height: `${Math.abs(calibration.current.y - calibration.start.y)}%`,
                        }}
                      />
                    )}
                  </div>
                )}
                <canvas
                  ref={fogCanvasRef}
                  className="absolute inset-0 z-25"
                  style={{ pointerEvents: isFogEditMode && fogEnabled && !isPingMode ? "auto" : "none", opacity: 0.5, cursor: isFogEditMode ? "none" : undefined }}
                  onPointerDown={onFogPointerDown}
                  onPointerMove={onFogPointerMove}
                  onPointerUp={onFogPointerUp}
                  onPointerCancel={onFogPointerUp}
                  onPointerLeave={hideFogBrushCursor}
                />
                {isFogEditMode && fogEnabled && !isPingMode && imgLocalRect && (
                  <div
                    ref={fogBrushCursorRef}
                    className="absolute z-26 rounded-full border border-cyan-200 bg-cyan-200/15 pointer-events-none shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
                    style={{
                      display: "none",
                      width: Math.max(2, (fogBrushSize / 100) * Math.min(imgLocalRect.width, imgLocalRect.height) * 2),
                      height: Math.max(2, (fogBrushSize / 100) * Math.min(imgLocalRect.width, imgLocalRect.height) * 2),
                      transform: "translate(-50%, -50%)",
                    }}
                  />
                )}
                {mapPing && (
                  <div
                    key={mapPing.id}
                    className="absolute z-30 pointer-events-none"
                    style={{ left: `${mapPing.x}%`, top: `${mapPing.y}%`, transform: "translate(-50%, -50%)" }}
                  >
                    <div className="absolute -inset-8 rounded-full border-2 border-cyan-300/90 animate-ping" />
                    <div className="relative w-4 h-4 rounded-full bg-cyan-300 border-2 border-white shadow-[0_0_14px_rgba(103,232,249,0.9)]" />
                  </div>
                )}
                {mapTokens.map((token) => {
                  const combatant = combatantsById.get(token.combatantId);
                  if (!combatant) return null;
                  const isActive = combatant.id === activeCombatantId;
                  const previewPosition = dragPreviewTokens?.[token.combatantId];
                  const displayToken = previewPosition
                    ? { ...token, x: previewPosition.x, y: previewPosition.y }
                    : token;
                  return (
                    <div key={token.combatantId} className={combatant.hidden ? "opacity-40 grayscale" : ""}>
                      <MapTokenMarker
                      key={token.combatantId}
                      token={displayToken}
                      combatant={combatant}
                      isActive={isActive}
                      tokenSize={tokenSize}
                      isSelected={selectedTokenIds.has(token.combatantId)}
                      facing={facingById[token.combatantId] ?? null}
                      onPointerDown={tokenPointerDown}
                      onDoubleClick={onOpenCombatant}
                      setTokenEl={setTokenEl}
                    />
                    </div>
                  );
                })}
              </div>
            </div>

            {calibration && (
              <div
                className="absolute top-3 left-1/2 -translate-x-1/2 z-40 pointer-events-auto flex flex-wrap items-center justify-center gap-2 max-w-[calc(100%-1.5rem)] px-3 py-2 rounded-xl bg-[#1b1738]/95 backdrop-blur border border-amber-300/30 shadow-2xl text-[12px] text-white/80"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span>Trace un rectangle sur</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={calibration.cols}
                  onChange={(e) => setCalibration((c) => (c ? { ...c, cols: Math.max(1, Math.min(50, Number(e.target.value) || 1)) } : c))}
                  className="w-12 px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-center text-white outline-none"
                  title="Nombre de cases tracées en largeur"
                />
                <span>×</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={calibration.rows}
                  onChange={(e) => setCalibration((c) => (c ? { ...c, rows: Math.max(1, Math.min(50, Number(e.target.value) || 1)) } : c))}
                  className="w-12 px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-center text-white outline-none"
                  title="Nombre de cases tracées en hauteur"
                />
                <span>case(s) de la carte</span>
                <span className="text-white/40">(plus il y en a, plus c'est précis)</span>
                <button
                  onClick={() => setCalibration(null)}
                  className="px-2 py-0.5 rounded-md text-white/60 hover:text-white hover:bg-white/10"
                >
                  Annuler
                </button>
              </div>
            )}

            {isDragOver && (
              <div className="absolute inset-0 border-2 border-dashed border-white/50 rounded-xl bg-white/5 pointer-events-none flex items-center justify-center z-10">
                <span className="text-white/70 text-sm bg-black/50 px-3 py-1.5 rounded-lg backdrop-blur">Déposer ici</span>
              </div>
            )}

            <div className="absolute top-3 right-3 flex gap-1.5 z-30 pointer-events-auto">
              {fogActionNotice && (
                <div className="absolute -top-10 right-0 px-2 py-1 rounded-md bg-black/80 border border-white/20 text-[10px] uppercase tracking-wide text-white/80 whitespace-nowrap">
                  {fogActionNotice}
                </div>
              )}
              {isFogEditMode && fogEnabled && (
                <div
                  className="absolute top-full mt-2 left-0 w-56 rounded-xl bg-[#1b1738]/95 backdrop-blur border border-white/15 shadow-2xl p-3 space-y-2"
                  onPointerDown={(e) => e.stopPropagation()}
                  onWheel={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-white/40">
                    <span className="flex items-center gap-1.5"><Brush className="w-3 h-3 text-cyan-200" /> Pinceau</span>
                    <span className="font-mono normal-case tracking-normal text-white/60">{fogBrushSize.toLocaleString("fr-FR")}</span>
                  </div>
                  <div className="grid grid-cols-5 p-0.5 rounded-lg bg-black/40 border border-white/10">
                    {FOG_BRUSH_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setFogBrushSize(preset.size)}
                        className={`px-1 py-1 rounded-md text-[11px] transition-colors ${fogBrushSize === preset.size ? "bg-white/15 text-white" : "text-white/45 hover:text-white/80"}`}
                        title={`Taille ${preset.size.toLocaleString("fr-FR")}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="range"
                    min={FOG_BRUSH_MIN}
                    max={FOG_BRUSH_MAX}
                    step={0.5}
                    value={fogBrushSize}
                    onChange={(e) => setFogBrushSize(Number(e.target.value))}
                    className="w-full accent-cyan-300 cursor-pointer"
                    title="Taille du pinceau de brouillard"
                  />
                </div>
              )}
              <div className="flex items-center gap-1 rounded-xl bg-black/60 backdrop-blur border border-white/15 p-1">
                <button
                  onClick={() => {
                    // Ping et pinceau sont exclusifs : sinon le canvas du brouillard capte le clic
                    if (!isPingMode) setIsFogEditMode(false);
                    setIsPingMode((value) => !value);
                  }}
                  className={`p-1.5 rounded-lg border transition-colors ${isPingMode ? "bg-cyan-500/25 border-cyan-300/40 text-cyan-200" : "bg-transparent border-white/10 text-white/60 hover:text-white"}`}
                  title="Mode ping"
                >
                  <Crosshair className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const next = !fogEnabled;
                    if (!next) setIsFogEditMode(false);
                    onFogEnabledChange(next);
                  }}
                  className={`p-1.5 rounded-lg border transition-colors ${fogEnabled ? "bg-amber-500/25 border-amber-300/40 text-amber-200" : "bg-transparent border-white/10 text-white/60 hover:text-white"}`}
                  title="Activer/Désactiver le brouillard"
                >
                  <Cloud className="w-4 h-4" />
                </button>
                <div className="relative flex">
                  <button
                    onClick={() => {
                      if (!isVisionPanelOpen) setIsGridPanelOpen(false);
                      setIsVisionPanelOpen((v) => !v);
                    }}
                    className={`p-1.5 rounded-lg border transition-colors ${visionActive ? "bg-amber-500/25 border-amber-300/40 text-amber-200" : isVisionPanelOpen ? "bg-white/10 border-white/20 text-white" : "bg-transparent border-white/10 text-white/60 hover:text-white"}`}
                    title="Torche des PJ"
                    aria-expanded={isVisionPanelOpen}
                  >
                    <Flashlight className="w-4 h-4" />
                  </button>
                  {isVisionPanelOpen && (
                    <div className="absolute right-0 top-full mt-2 z-40">
                      <VisionPanel
                        enabled={vision.enabled}
                        unavailableReason={
                          !fogEnabled
                            ? "Active d'abord le brouillard."
                            : !grid.enabled
                              ? "Active d'abord le quadrillage : portée et regard se mesurent en cases."
                              : null
                        }
                        onEnabledChange={(enabled) => onVisionChange({ ...vision, enabled })}
                        selected={
                          selectedCone && {
                            name: selectedCone.name,
                            vision: selectedCone.vision,
                            metersPerCell: grid.metersPerCell,
                            peupleRange: visionRangeHints?.[selectedCone.id] ?? null,
                            defaultVision: defaultTorch,
                            onChange: (next) => updateTokenVision(selectedCone.id, next),
                          }
                        }
                        onClose={() => setIsVisionPanelOpen(false)}
                      />
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    if (!isFogEditMode) setIsPingMode(false);
                    setIsFogEditMode((v) => !v);
                  }}
                  disabled={!fogEnabled}
                  className={`p-1.5 rounded-lg border transition-colors ${isFogEditMode ? "bg-cyan-500/25 border-cyan-300/40 text-cyan-200" : "bg-transparent border-white/10 text-white/60 hover:text-white"} ${!fogEnabled ? "opacity-40 cursor-not-allowed" : ""}`}
                  title="Mode pinceau"
                >
                  <Brush className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    const undone = undoLastFogStroke();
                    showFogNotice(undone ? "Trait annulé" : "Rien à annuler");
                  }}
                  disabled={!fogEnabled}
                  className={`p-1.5 rounded-lg border transition-colors ${!fogEnabled ? "opacity-40 cursor-not-allowed" : "bg-transparent border-white/10 text-white/60 hover:text-white"}`}
                  title="Annuler le dernier trait (Ctrl+Z)"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setFogPaths([]);
                    forgetExplored();
                    showFogNotice("Brouillard réinitialisé");
                  }}
                  disabled={!fogEnabled}
                  className={`p-1.5 rounded-lg border transition-colors ${!fogEnabled ? "opacity-40 cursor-not-allowed" : "bg-transparent border-white/10 text-white/60 hover:text-white"}`}
                  title="Réinitialiser le brouillard"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
              {/* flex : le bouton s'étire à la hauteur de la barre, comme ses voisins directs */}
              <div className="relative flex">
                <button
                  onClick={() => {
                    // Un clic sur la grille éteinte l'active aussitôt : visible et calée sur l'image.
                    if (!grid.enabled) enableGrid();
                    setIsGridPanelOpen((v) => !v || !grid.enabled);
                    setIsVisionPanelOpen(false);
                  }}
                  className={`p-1.5 rounded-lg backdrop-blur border transition-colors ${grid.enabled ? "bg-amber-500/25 border-amber-300/40 text-amber-200" : "bg-black/60 border-white/20 text-white/70 hover:text-white"}`}
                  title="Quadrillage"
                >
                  <Grid3x3 className="w-4 h-4" />
                </button>
                {isGridPanelOpen && (
                  <div className="absolute right-0 top-full mt-2 z-40">
                    <GridSettingsPanel
                      grid={grid}
                      onChange={onGridChange}
                      onStartCalibration={() => {
                        setIsGridPanelOpen(false);
                        setIsPingMode(false);
                        setIsFogEditMode(false);
                        setCalibration({ cols: 1, rows: 1, start: null, current: null });
                      }}
                      onClose={() => setIsGridPanelOpen(false)}
                      aspect={imgAspect}
                    />
                  </div>
                )}
              </div>
              {grid.enabled && (
                <div className="flex items-center gap-1 rounded-xl bg-black/60 backdrop-blur border border-white/15 p-1">
                  <button
                    onClick={() => onGridChange({ ...grid, showMovesToPlayers: !grid.showMovesToPlayers })}
                    className={`p-1.5 rounded-lg border transition-colors ${grid.showMovesToPlayers ? "bg-amber-500/25 border-amber-300/40 text-amber-200" : "bg-transparent border-white/10 text-white/60 hover:text-white"}`}
                    title={grid.showMovesToPlayers ? "Mesures de déplacement visibles sur l'écran streaming (cliquer pour les masquer)" : "Mesures de déplacement masquées sur l'écran streaming (cliquer pour les afficher)"}
                    aria-pressed={grid.showMovesToPlayers}
                  >
                    <Ruler className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      resetMoveCount();
                      showFogNotice("Décompte remis à zéro");
                    }}
                    className="p-1.5 rounded-lg border bg-transparent border-white/10 text-white/60 hover:text-white transition-colors"
                    title="Remettre à zéro le décompte des déplacements (repart aussi à zéro au tour suivant)"
                  >
                    <TimerReset className="w-4 h-4" />
                  </button>
                </div>
              )}
              <button
                onClick={openPlayerView}
                className={`p-1.5 rounded-lg backdrop-blur border transition-colors ${playerTabOpen ? "bg-emerald-500/30 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/40" : "bg-black/60 border-white/20 text-white/70 hover:text-white"}`}
                title="Ouvrir la vue joueur"
              >
                <MonitorPlay className="w-4 h-4" />
              </button>
              <StreamRevealButton
                active={streamReveal.current?.source === encounterSource}
                disabled={encounterCandidates.length === 0}
                title={encounterCandidates.length ? "Révéler la rencontre aux joueurs" : "Aucun monstre ni PNJ visible à révéler"}
                className="rounded-lg! backdrop-blur border bg-black/60 border-white/20"
                onClick={() => setRevealPicker("encounter")}
                onClear={streamReveal.clear}
              />
              <button
                onClick={() => (streamReveal.current?.source === partySource ? streamReveal.clear() : setRevealPicker("party"))}
                disabled={partyCandidates.length === 0}
                className={`p-1.5 rounded-lg backdrop-blur border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  streamReveal.current?.source === partySource
                    ? "bg-amber-400/15 border-amber-300/40 text-amber-300 hover:bg-amber-400/25"
                    : "bg-black/60 border-white/20 text-white/70 hover:text-amber-300"
                }`}
                title={
                  streamReveal.current?.source === partySource
                    ? "Retirer les PJ de l'écran des joueurs"
                    : partyCandidates.length ? "Montrer les PJ aux joueurs" : "Aucun PJ visible à montrer"
                }
              >
                <Users className="w-4 h-4" />
              </button>
              {campaignId && (
                <button onClick={() => setIsLibraryOpen(true)} className="p-1.5 rounded-lg bg-black/60 backdrop-blur text-white/70 hover:text-white border border-white/20 transition-colors" title="Bibliothèque de battlemaps"><Library className="w-4 h-4" /></button>
              )}
              <button onClick={() => inputRef.current?.click()} className="p-1.5 rounded-lg bg-black/60 backdrop-blur text-white/70 hover:text-white border border-white/20 transition-colors" title="Remplacer la carte"><ImagePlus className="w-4 h-4" /></button>
              <button
                onClick={() => {
                  setFogPaths([]);
                  onFogRevealsChange([]);
                  forgetExplored();
                  onChange(null);
                }}
                className="p-1.5 rounded-lg bg-black/60 backdrop-blur text-white/70 hover:text-red-300 border border-white/20 transition-colors"
                title="Supprimer la carte"
              ><Trash2 className="w-4 h-4" /></button>
            </div>

            <div className="absolute bottom-3 left-3 flex items-center gap-1 z-30 pointer-events-auto">
              <button onClick={() => setZoom(z => clampZoom(z * 0.8))} className="p-1 rounded bg-black/60 backdrop-blur text-white/60 hover:text-white border border-white/15 transition-colors"><Minus className="w-3 h-3" /></button>
              <button onClick={resetView} className="px-1.5 py-0.5 rounded bg-black/60 backdrop-blur text-[9px] text-white/60 hover:text-white border border-white/15 transition-colors min-w-8 text-center" title="Réinitialiser la vue">{Math.round(zoom * 100)}%</button>
              <button onClick={() => setZoom(z => clampZoom(z * 1.25))} className="p-1 rounded bg-black/60 backdrop-blur text-white/60 hover:text-white border border-white/15 transition-colors"><Plus className="w-3 h-3" /></button>
            </div>
          </>
        ) : (
          <div
            onClick={() => !uploading && inputRef.current?.click()}
            onPointerDown={(e) => e.stopPropagation()}
            className={`w-full h-full rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer flex flex-col items-center justify-center gap-4 group ${isDragOver ? "border-white/60 bg-white/10" : "border-white/15 bg-white/3 hover:bg-white/6 hover:border-white/30"}`}
          >
            {uploading ? (
              <><Loader2 className="w-8 h-8 text-white/40 animate-spin" /><span className="text-[12px] text-white/40">Upload en cours...</span></>
            ) : (
              <>
                <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                  <ImagePlus className="w-7 h-7 text-white/30 group-hover:text-white/55 transition-colors" />
                </div>
                <div className="text-center space-y-1">
                  <p className="text-[13px] text-white/50 group-hover:text-white/70 font-medium">Carte de combat</p>
                  <p className="text-[11px] text-white/25 group-hover:text-white/40">Cliquer ou glisser une image</p>
                </div>
                {campaignId && (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setIsLibraryOpen(true); }}
                    className="inline-flex items-center gap-2 rounded-lg px-3 py-1.5 border border-[#E3CCCD]/25 bg-[#E3CCCD]/6 text-[12px] text-[#E3CCCD]/80 hover:text-[#E3CCCD] hover:bg-[#E3CCCD]/12 transition-colors"
                  >
                    <Library className="w-4 h-4" />
                    {libraryMaps.length > 0
                      ? `Choisir parmi les ${libraryMaps.length} carte${libraryMaps.length > 1 ? "s" : ""} préparée${libraryMaps.length > 1 ? "s" : ""}`
                      : "Bibliothèque de battlemaps"}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <div className="absolute bottom-0 inset-x-0 h-16 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl px-4 flex items-center gap-3 overflow-x-auto scrollbar-none">
        <span className="text-[9px] uppercase tracking-widest text-white/30 font-semibold shrink-0 pr-3 border-r border-white/10">Jetons</span>
        {combatants.length === 0 ? (
          <p className="text-[11px] text-white/25 italic flex-1">Aucun combattant dans l'arène</p>
        ) : combatants.map((combatant) => {
          const isPlaced = placedCombatantIds.has(combatant.id);
          const isActive = combatant.id === activeCombatantId;
          const tokenFace = readTokenFaceFromCombatant(combatant);
          return (
            <div
              key={combatant.id}
              draggable={!isPlaced && !!imageUrl}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", JSON.stringify({ combatantId: combatant.id }));
                e.dataTransfer.effectAllowed = "move";
                const dragImage = e.currentTarget.querySelector<HTMLElement>("[data-drag-token]");
                if (dragImage) e.dataTransfer.setDragImage(dragImage, 18, 18);
              }}
              onClick={() => { if (isPlaced) removeToken(combatant.id); }}
              className={`relative shrink-0 group/tt select-none ${
                isPlaced
                  ? "cursor-pointer"
                  : imageUrl ? "cursor-grab active:cursor-grabbing" : "opacity-40 cursor-not-allowed"
              }`}
            >
              <div data-drag-token className={`relative w-9 h-9 rounded-full border-2 overflow-hidden transition-transform group-hover/tt:scale-110 ${tokenRingClass(combatant.type, combatant.isDouble)} ${isPlaced ? "opacity-60" : ""}`}>
                <img
                  src={combatant.imageUrl || "/default-avatar.png"}
                  alt={combatant.name}
                  className="w-full h-full object-contain pointer-events-none"
                  style={{ transform: `translate(${tokenFace.offsetX}%, ${tokenFace.offsetY}%) scale(${tokenFace.zoom})` }}
                />
                {isPlaced && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover/tt:opacity-100 transition-opacity">
                    <X className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>
              {(() => { const m = combatant.name.match(/^(.*?) #(\d+)$/); return m ? (
                <div className="absolute top-0 left-0 w-4 h-4 rounded-full bg-black/70 border border-white/25 flex items-center justify-center z-10">
                  <span className="text-[7px] font-bold text-white/80 leading-none">{m[2]}</span>
                </div>
              ) : null; })()}
              {isPlaced && (
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-black flex items-center justify-center">
                  <span className="text-[6px] text-black font-bold leading-none">✓</span>
                </div>
              )}
              {isActive && <div className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-amber-400 border-2 border-black animate-pulse" />}
            </div>
          );
        })}
        {imageUrl && (
          <>
            <div className="shrink-0 h-8 w-px bg-white/10 ml-auto" />
            <div className="shrink-0 flex items-center gap-2 pl-2">
              <ZoomIn className="w-3.5 h-3.5 text-white/30 shrink-0" />
              <input type="range" min={12} max={72} step={2} value={tokenSize} onChange={(e) => setTokenSize(Number(e.target.value))} className="w-20 accent-white/60 cursor-pointer" title="Taille des jetons" />
              <span className="text-[9px] text-white/30 w-6 text-right">{tokenSize}</span>
            </div>

          </>
        )}
      </div>

      <input ref={inputRef} type="file" accept="image/*" className="hidden"
        onChange={(e) => { const file = e.target.files?.[0]; if (file) void handleFile(file); e.target.value = ""; }}
      />
      {isLibraryOpen && campaignId && (
        <BattlemapPickerModal
          campaignId={campaignId}
          currentImageUrl={imageUrl}
          grid={grid}
          onPick={handlePickLibraryMap}
          onClose={() => setIsLibraryOpen(false)}
        />
      )}
      <StreamRevealControl api={streamReveal} />
      {revealPicker && (
        <StreamRevealPicker
          title={revealPicker === "party" ? "Montrer les PJ aux joueurs" : "Montrer aux joueurs"}
          candidates={revealPicker === "party" ? partyCandidates : encounterCandidates}
          initialSelected={(revealPicker === "party" ? partyCandidates : encounterCandidates).map((c) => c.key)}
          onClose={() => setRevealPicker(null)}
          onConfirm={(chosen, nameHidden) => {
            const source = revealPicker === "party" ? partySource : encounterSource;
            setRevealPicker(null);
            const cards = chosen.map((c) => c.card);
            streamReveal.reveal(createReveal(source, characterRevealKind(cards), cards, nameHidden));
          }}
        />
      )}
    </div>
  );
}

function areBattleMapPropsEqual(prev: BattleMapProps, next: BattleMapProps): boolean {
  return (
    prev.chapitreId === next.chapitreId &&
    prev.campaignId === next.campaignId &&
    prev.imageUrl === next.imageUrl &&
    prev.onChange === next.onChange &&
    prev.combatants === next.combatants &&
    prev.encounters === next.encounters &&
    prev.mapTokens === next.mapTokens &&
    prev.onUpdateTokens === next.onUpdateTokens &&
    prev.activeCombatantId === next.activeCombatantId &&
    prev.fogEnabled === next.fogEnabled &&
    prev.fogReveals === next.fogReveals &&
    prev.onFogEnabledChange === next.onFogEnabledChange &&
    prev.onFogRevealsChange === next.onFogRevealsChange &&
    prev.onDragPreviewChange === next.onDragPreviewChange &&
    prev.remoteDragPreview === next.remoteDragPreview &&
    prev.onPing === next.onPing &&
    prev.remotePing === next.remotePing &&
    prev.grid === next.grid &&
    prev.onGridChange === next.onGridChange &&
    prev.vision === next.vision &&
    prev.onVisionChange === next.onVisionChange &&
    prev.visionRangeHints === next.visionRangeHints &&
    prev.onOpenCombatant === next.onOpenCombatant
  );
}

export const BattleMap = memo(BattleMapInner, areBattleMapPropsEqual);
