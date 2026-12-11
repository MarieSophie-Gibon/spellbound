import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { DndImageFrame, DndImageFrameShape } from "@/types/dnd/imageFrame";
import { DEFAULT_FRAMES, FRAME_MAX_ZOOM, FRAME_MIN_ZOOM, clampOffsetFor, clampZoom, frameImageStyle } from "@/types/dnd/imageFrame";

const WHEEL_STEP = 0.1;

/** Taille de l'aperçu : carte au format de la fiche (2:3), jeton rond. */
const PREVIEW_SIZE: Record<DndImageFrameShape, { width: number; height: number }> = {
  card: { width: 120, height: 180 },
  token: { width: 96, height: 96 },
};

const LABELS: Record<DndImageFrameShape, { title: string; hint: string }> = {
  card: { title: "Cadrage de la carte", hint: "Illustration affichée sur la fiche." },
  token: { title: "Jeton de battlemap", hint: "Visage du pion sur la future battlemap." },
};

interface DndImageFramerProps {
  imageUrl: string;
  shape: DndImageFrameShape;
  frame: DndImageFrame;
  onChange: (frame: DndImageFrame) => void;
}

/** Aperçu à cadrer : glisser pour déplacer l'image, molette ou curseur pour zoomer. */
export function DndImageFramer({ imageUrl, shape, frame, onChange }: DndImageFramerProps) {
  const previewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; base: DndImageFrame; size: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const size = PREVIEW_SIZE[shape];
  const labels = LABELS[shape];

  // Molette : écouteur natif non passif, pour empêcher le défilement de la modale pendant le zoom.
  const frameRef = useRef(frame);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    frameRef.current = frame;
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const current = frameRef.current;
      onChangeRef.current({ ...current, zoom: clampZoom(current.zoom + (e.deltaY < 0 ? WHEEL_STEP : -WHEEL_STEP)) });
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, base: frame, size: rect.height || size.height };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    // Un déplacement de la hauteur de l'aperçu = 100 % ; atténué quand l'image est agrandie.
    const sensitivity = 100 / drag.size / Math.max(drag.base.zoom, 1);
    onChange({
      ...drag.base,
      zoom: frame.zoom,
      offsetX: clampOffsetFor(drag.base.offsetX + (e.clientX - drag.startX) * sensitivity, shape),
      offsetY: clampOffsetFor(drag.base.offsetY + (e.clientY - drag.startY) * sensitivity, shape),
    });
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/3 p-3">
      <div
        ref={previewRef}
        role="img"
        aria-label={`${labels.title} : glisser pour déplacer, molette pour zoomer`}
        title="Glisser pour déplacer l'image, molette pour zoomer"
        className={`relative shrink-0 overflow-hidden border border-white/20 bg-black/30 touch-none select-none ${shape === "token" ? "rounded-full" : "rounded-lg"} ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
        style={size}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
      >
        <img src={imageUrl} alt="" draggable={false} className="pointer-events-none" style={frameImageStyle(frame, shape)} />
        {shape === "card" && (
          <div className="pointer-events-none absolute inset-0 bg-contain bg-center bg-no-repeat opacity-80" style={{ backgroundImage: "url('/card-overlay.svg')" }} />
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-2">
        <div>
          <p className="text-[10px] uppercase tracking-[0.15em] text-white/60">{labels.title}</p>
          <p className="text-[11px] text-white/40 italic">{labels.hint}</p>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-white/60">
          Zoom
          <input
            type="range"
            min={FRAME_MIN_ZOOM}
            max={FRAME_MAX_ZOOM}
            step={0.05}
            value={frame.zoom}
            onChange={(e) => onChange({ ...frame, zoom: clampZoom(Number(e.target.value)) })}
            aria-label={`Zoom du ${shape === "card" ? "cadrage de la carte" : "jeton"}`}
            className="flex-1 accent-[#E3CCCD]"
          />
          <span className="w-10 text-right tabular-nums text-white/50">{frame.zoom.toFixed(2)}x</span>
        </label>
        <p className="text-[10px] text-white/40">Glisser l'image pour la positionner, molette pour zoomer.</p>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_FRAMES[shape] })}
          className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border border-white/12 text-white/60 hover:text-white hover:bg-white/8 transition-colors"
        >
          <RotateCcw className="w-3 h-3" /> Réinitialiser
        </button>
      </div>
    </div>
  );
}
