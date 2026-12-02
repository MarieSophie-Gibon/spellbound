import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Swords } from "lucide-react";
import { readTokenFaceFromCombatant, type Combatant, type EncounterEntry, type MapToken } from "@/components/scenarios/combat/types";
import { CONDITION_OPTIONS } from "@/components/scenarios/combat/types";
import { FacingMarker, tokenRingClass, BATTLEMAP_CHANNEL, type BattleMapBroadcast, type BattleMapPing } from "@/components/scenarios/combat/battleMapShared";
import type { FogRevealStamp } from "@/components/scenarios/combat/types";
import { StreamRevealOverlay } from "@/components/stream/StreamRevealOverlay";
import { GridOverlay } from "@/components/scenarios/combat/GridOverlay";
import { normalizeGrid, type BattleMapGrid } from "@/components/scenarios/combat/types";
import { MoveTrailsOverlay } from "@/components/scenarios/combat/MoveTrailsOverlay";
import { computeMoveTrails } from "@/components/scenarios/combat/gridMath";
import { drawVisionReveal } from "@/components/scenarios/combat/visionMath";
import { normalizeVision, type TokenVision } from "@/components/scenarios/combat/types";

interface LiveState {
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
  grid?: BattleMapGrid | null;
  moveOrigins?: Record<string, { x: number; y: number }> | null;
  moveGrid?: BattleMapGrid | null;
  vision?: { explored: string[]; tokens: Record<string, TokenVision> } | null;
  visionGrid?: BattleMapGrid | null;
  dragPreviewToken?: { combatantId: string; x: number; y: number } | null;
  dragPreviewTokens?: Record<string, { x: number; y: number }> | null;
}

type ImgRect = { left: number; top: number; width: number; height: number };

export function PlayerView() {
  const [state, setState] = useState<LiveState | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgRect, setImgRect] = useState<ImgRect | null>(null);
  const fogCanvasRef = useRef<HTMLCanvasElement>(null);
  const [mapPing, setMapPing] = useState<Pick<BattleMapPing, "id" | "x" | "y"> | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const [smoothedTokenPositions, setSmoothedTokenPositions] = useState<Record<string, { x: number; y: number }>>({});
  const smoothRafRef = useRef<number | null>(null);

  useEffect(() => {
    const ch = new BroadcastChannel(BATTLEMAP_CHANNEL);
    channelRef.current = ch;
    ch.onmessage = (e) => {
      if (e.data?.type === "ping") {
        const ping = e.data as BattleMapPing;
        setMapPing(ping);
        if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
        pingTimerRef.current = window.setTimeout(() => setMapPing(null), 1200);
        return;
      }
      if (e.data?.type !== "update") return;
      const incoming = e.data as BattleMapBroadcast;
      setState({
        imageUrl: incoming.imageUrl,
        mapTokens: incoming.mapTokens,
        combatants: incoming.combatants,
        encounters: incoming.encounters ?? [],
        activeCombatantId: incoming.activeCombatantId,
        tokenSize: incoming.tokenSize,
        tokenSizePct: incoming.tokenSizePct,
        zoom: incoming.zoom ?? 1,
        pan: incoming.pan ?? { x: 0, y: 0 },
        fogEnabled: incoming.fogEnabled ?? true,
        fogReveals: incoming.fogReveals ?? [],
        showNameTags: incoming.showNameTags ?? true,
        dragPreviewToken: incoming.dragPreviewToken ?? null,
        dragPreviewTokens: incoming.dragPreviewTokens ?? null,
        grid: incoming.grid ? normalizeGrid(incoming.grid) : null,
        moveOrigins: incoming.moveOrigins ?? null,
        moveGrid: incoming.moveGrid ? normalizeGrid(incoming.moveGrid) : null,
        vision: incoming.vision ? normalizeVision({ enabled: true, ...incoming.vision }) : null,
        visionGrid: incoming.visionGrid ? normalizeGrid(incoming.visionGrid) : null,
      });
    };
    ch.postMessage({ type: "request" });
    return () => {
      if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
      ch.close();
    };
  }, []);

  const updateImgRect = useCallback(() => {
    if (!containerRef.current || !imgRef.current) return;
    const { naturalWidth: nw, naturalHeight: nh } = imgRef.current;
    if (!nw || !nh) return;
    // L'image est rendue à h-full (hauteur du conteneur), largeur auto
    const ch = containerRef.current.offsetHeight;
    const cw = containerRef.current.offsetWidth;
    const scale = Math.min(cw / nw, ch / nh);
    const rw = nw * scale, rh = nh * scale;
    setImgRect({ left: (cw - rw) / 2, top: (ch - rh) / 2, width: rw, height: rh });
  }, []);

  // Recalcul au resize et au changement d'image
  useEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(updateImgRect);
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [updateImgRect, state?.imageUrl]);

  useEffect(() => {
    const canvas = fogCanvasRef.current;
    const rect = imgRect;
    if (!canvas || !rect) return;
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    if (!state?.fogEnabled) return;

    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "destination-out";

    for (const stamp of state.fogReveals) {
      ctx.beginPath();
      ctx.arc((stamp.x / 100) * width, (stamp.y / 100) * height, (stamp.r / 100) * Math.min(width, height), 0, Math.PI * 2);
      ctx.fill();
    }

    // Vision des PJ : cônes sur les positions affichées (lissées), zones déjà vues assombries.
    if (state.vision && state.visionGrid) {
      const cones = state.mapTokens.flatMap((token) => {
        const tokenVision = state.vision?.tokens[token.combatantId];
        if (!tokenVision) return [];
        const origin = smoothedTokenPositions[token.combatantId]
          ?? state.dragPreviewTokens?.[token.combatantId]
          ?? { x: token.x, y: token.y };
        return [{ origin, vision: tokenVision }];
      });
      drawVisionReveal(ctx, width, height, { grid: state.visionGrid, explored: state.vision.explored, cones });
    }

    ctx.globalCompositeOperation = "source-over";
  }, [imgRect, state?.fogEnabled, state?.fogReveals, state?.vision, state?.visionGrid, state?.mapTokens, state?.dragPreviewTokens, smoothedTokenPositions]);

  const activeCombatant = state?.combatants.find(c => c.id === state.activeCombatantId);

  const targetTokenPositions = useMemo(() => {
    const targets: Record<string, { x: number; y: number }> = {};
    if (!state) return targets;

    for (const token of state.mapTokens) {
      const preview = state.dragPreviewTokens?.[token.combatantId]
        ?? (state.dragPreviewToken?.combatantId === token.combatantId ? state.dragPreviewToken : null);
      targets[token.combatantId] = {
        x: preview?.x ?? token.x,
        y: preview?.y ?? token.y,
      };
    }

    return targets;
  }, [state]);

  useEffect(() => {
    if (!state) return;

    const animate = () => {
      let shouldContinue = false;

      setSmoothedTokenPositions((prev) => {
        const next: Record<string, { x: number; y: number }> = {};

        for (const [combatantId, target] of Object.entries(targetTokenPositions)) {
          const current = prev[combatantId] ?? target;
          const dx = target.x - current.x;
          const dy = target.y - current.y;
          const nx = Math.abs(dx) < 0.02 ? target.x : current.x + dx * 0.35;
          const ny = Math.abs(dy) < 0.02 ? target.y : current.y + dy * 0.35;
          if (Math.abs(target.x - nx) >= 0.02 || Math.abs(target.y - ny) >= 0.02) {
            shouldContinue = true;
          }
          next[combatantId] = { x: nx, y: ny };
        }

        return next;
      });

      if (shouldContinue) {
        smoothRafRef.current = requestAnimationFrame(animate);
      } else {
        smoothRafRef.current = null;
      }
    };

    if (smoothRafRef.current !== null) {
      cancelAnimationFrame(smoothRafRef.current);
    }
    smoothRafRef.current = requestAnimationFrame(animate);

    return () => {
      if (smoothRafRef.current !== null) {
        cancelAnimationFrame(smoothRafRef.current);
        smoothRafRef.current = null;
      }
    };
  }, [state, targetTokenPositions]);

  // Trajets du tour envoyés par le MJ, mesurés sur les positions affichées (lissées).
  const moveTrails = useMemo(() => {
    if (!state?.moveOrigins || !state.moveGrid || !imgRect || !(imgRect.width > 0)) return [];
    const positions: Record<string, { x: number; y: number }> = {};
    for (const token of state.mapTokens) {
      positions[token.combatantId] =
        smoothedTokenPositions[token.combatantId] ?? targetTokenPositions[token.combatantId] ?? token;
    }
    const dragged = new Set(Object.keys(state.dragPreviewTokens ?? {}));
    return computeMoveTrails(state.moveOrigins, positions, dragged, state.moveGrid, imgRect.height / imgRect.width);
  }, [state, imgRect, smoothedTokenPositions, targetTokenPositions]);

  const mapTokenSize = useMemo(() => {
    if (!state) return 40;
    if (imgRect && state.tokenSizePct !== undefined) {
      const base = Math.min(imgRect.width, imgRect.height);
      if (Number.isFinite(base) && base > 0) {
        return Math.max(8, Math.round((state.tokenSizePct / 100) * base));
      }
    }
    return state.tokenSize;
  }, [state, imgRect]);

  return (
    <div className="fixed inset-0 bg-black flex flex-col select-none overflow-hidden">
      {/* Révélations du MJ (PNJ, rencontre, lieu, image), par-dessus la map */}
      <StreamRevealOverlay />
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 sm:px-6 py-3 bg-linear-to-b from-black/80 to-transparent pointer-events-none">
        <div className="flex items-center gap-2">
          <Swords className="w-4 h-4 text-amber-400/70" />
          <span className="hidden sm:inline text-[11px] uppercase tracking-widest text-white/30 font-semibold">Spellbound — Vue joueur</span>
        </div>
        {activeCombatant && (
          <div className="flex items-center gap-2 bg-black/60 backdrop-blur px-3 py-1.5 rounded-full border border-amber-400/30">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-[12px] text-amber-300 font-medium">{activeCombatant.name}</span>
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 flex">
          {state?.imageUrl ? (
            <div ref={containerRef} className="relative flex-1 w-full overflow-hidden flex items-center justify-center">
              <div
                className="absolute inset-0"
                style={{
                  transform: `translate(${state.pan.x}px, ${state.pan.y}px) scale(${state.zoom})`,
                  transformOrigin: "center",
                }}
              >
                <img
                  ref={imgRef}
                  src={state.imageUrl}
                  alt="Carte de combat"
                  className="h-full w-full object-contain"
                  onLoad={updateImgRect}
                  draggable={false}
                />

                <div
                  className="absolute pointer-events-none"
                  style={imgRect ? {
                    left: imgRect.left,
                    top: imgRect.top,
                    width: imgRect.width,
                    height: imgRect.height,
                  } : { inset: 0 }}
                >
                  {state.grid && imgRect && imgRect.width > 0 && (
                    <GridOverlay grid={state.grid} aspect={imgRect.height / imgRect.width} />
                  )}
                  {state.moveGrid && (
                    <MoveTrailsOverlay trails={moveTrails} metersPerCell={state.moveGrid.metersPerCell} tokenSize={mapTokenSize} />
                  )}
                  {state.mapTokens.map(token => {
                    const combatant = state.combatants.find(c => c.id === token.combatantId);
                    if (!combatant || combatant.hidden) return null;
                    const isActive = combatant.id === state.activeCombatantId;
                    const target = targetTokenPositions[token.combatantId] ?? { x: token.x, y: token.y };
                    const smoothed = smoothedTokenPositions[token.combatantId] ?? target;
                    const sz = mapTokenSize;
                    const activeConditions = CONDITION_OPTIONS.filter(o => combatant.conditions.includes(o.key));
                    const tokenFace = readTokenFaceFromCombatant(combatant);
                    const torch = state.vision?.tokens[token.combatantId];
                    const facing = torch && torch.angle < 360 ? torch.direction : null;
                    return (
                      <div
                        key={token.combatantId}
                        className="absolute z-10"
                        style={{ left: `${smoothed.x}%`, top: `${smoothed.y}%`, transform: "translate(-50%, -50%)" }}
                      >
                        {facing !== null && <FacingMarker facing={facing} tokenSize={sz} />}
                        {isActive && (
                          <div className="absolute rounded-full border-2 border-amber-400 animate-ping opacity-75" style={{ inset: -6, width: sz + 12, height: sz + 12 }} />
                        )}
                        <div
                          className={`relative rounded-full border-2 overflow-hidden ${tokenRingClass(combatant.type, combatant.isDouble)}`}
                          style={{ width: sz, height: sz }}
                        >
                          <img
                            src={combatant.imageUrl || "/default-avatar.png"}
                            alt={combatant.name}
                            className="w-full h-full object-contain"
                            style={{ transform: `translate(${tokenFace.offsetX}%, ${tokenFace.offsetY}%) scale(${tokenFace.zoom})` }}
                            draggable={false}
                          />
                          {activeConditions.length > 0 && (
                            <div className="absolute inset-0 bg-black/70 flex items-center justify-center flex-wrap content-center gap-0.5 pointer-events-none" style={{ padding: sz * 0.08 }}>
                              {activeConditions.map(opt => (
                                <span key={opt.key} title={opt.label} style={{ fontSize: sz * 0.28, lineHeight: 1 }}>{opt.icon}</span>
                              ))}
                            </div>
                          )}
                        </div>
                        {(() => { const m = combatant.name.match(/^(.*?) #(\d+)$/); return m ? (
                          <div className="absolute -top-1.5 -right-1.5 min-w-4 h-4 px-0.5 rounded-full bg-black/80 border border-white/30 flex items-center justify-center z-30 pointer-events-none">
                            <span className="text-[8px] font-bold text-white leading-none">{m[2]}</span>
                          </div>
                        ) : null; })()}
                      </div>
                    );
                  })}

                  <canvas
                    ref={fogCanvasRef}
                    className="absolute inset-0"
                    style={{ opacity: 1 }}
                  />
                  {mapPing && (
                    <div
                      key={mapPing.id}
                      className="absolute z-20 pointer-events-none"
                      style={{ left: `${mapPing.x}%`, top: `${mapPing.y}%`, transform: "translate(-50%, -50%)" }}
                    >
                      <div className="absolute -inset-8 rounded-full border-2 border-cyan-300/90 animate-ping" />
                      <div className="relative w-4 h-4 rounded-full bg-cyan-300 border-2 border-white shadow-[0_0_14px_rgba(103,232,249,0.9)]" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center gap-6">
              <div className="relative">
                <div className="w-20 h-20 rounded-full border border-white/10 flex items-center justify-center">
                  <Swords className="w-8 h-8 text-white/20" />
                </div>
                <div className="absolute inset-0 rounded-full border border-white/5 animate-ping" />
              </div>
              <div className="text-center space-y-2">
                <p className="text-white/40 text-sm font-medium">En attente du Maître de Jeu...</p>
                <p className="text-white/20 text-[11px]">{state === null ? "Connexion à la session en cours" : "Aucune carte chargée pour le moment"}</p>
              </div>
              {state === null && (
                <div className="flex gap-1.5">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="w-1.5 h-1.5 rounded-full bg-white/20 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}