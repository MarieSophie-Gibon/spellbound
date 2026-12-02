import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import {
  ZOOM_DOUBLE_TAP,
  ZOOM_IDENTITY,
  clampPan,
  zoomAt,
  type ZoomBox,
  type ZoomState,
} from "./zoomMath";

export interface ZoomableImageHandle {
  /** Zoom (multiplié par `factor`) autour du centre de l'image. */
  zoomBy: (factor: number) => void;
  reset: () => void;
}

interface ZoomableImageProps {
  src: string;
  alt: string;
  className?: string;
  zoom: ZoomState;
  onZoomChange: (zoom: ZoomState) => void;
  ref?: Ref<ZoomableImageHandle>;
}

/** Deux appuis à moins de ce délai (ms) et cette distance (px) : double-tap. */
const DOUBLE_TAP_MS = 300;
const DOUBLE_TAP_PX = 30;
/** Au-delà de ce déplacement (px), un appui n'est plus un tap. */
const TAP_MOVE_PX = 10;

interface PinchStart {
  distance: number;
  midX: number;
  midY: number;
  zoom: ZoomState;
}

/**
 * Image zoomable de l'album :
 * - mobile : pincer pour zoomer, double-tap pour zoomer / revenir, un doigt pour
 *   se déplacer dans l'image agrandie ;
 * - ordinateur : molette, double-clic, glisser pour se déplacer ;
 * - boutons et clavier via `ref` (zoomBy, reset).
 */
export function ZoomableImage({ src, alt, className = "", zoom, onZoomChange: emitZoom, ref }: ZoomableImageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  // Dernier zoom connu, à jour dès l'événement (sans attendre le rendu) pour enchaîner les gestes.
  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  const onZoomChange = useCallback(
    (next: ZoomState) => {
      zoomRef.current = next;
      emitZoom(next);
    },
    [emitZoom],
  );
  const [isGesturing, setIsGesturing] = useState(false);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<PinchStart | null>(null);
  const panRef = useRef<{ x: number; y: number } | null>(null);
  const tapRef = useRef<{ x: number; y: number; at: number; moved: boolean } | null>(null);
  const lastTapRef = useRef<{ x: number; y: number; at: number } | null>(null);
  // Le double-tap au doigt déclenche aussi un dblclick : seul celui de la souris compte.
  const lastPointerTypeRef = useRef<string>("mouse");

  // Géométrie sans transformation : le conteneur garde la place de l'image à 100 %.
  const measure = useCallback((): ZoomBox | null => {
    const el = wrapperRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      centerX: rect.left + rect.width / 2,
      centerY: rect.top + rect.height / 2,
      width: rect.width,
      height: rect.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    };
  }, []);

  const zoomAround = useCallback(
    (scale: number, focusX?: number, focusY?: number) => {
      const box = measure();
      if (!box) return;
      onZoomChange(zoomAt(zoomRef.current, scale, focusX ?? box.centerX, focusY ?? box.centerY, box));
    },
    [measure, onZoomChange],
  );

  const toggleAt = useCallback(
    (x: number, y: number) => {
      if (zoomRef.current.scale > 1.01) onZoomChange(ZOOM_IDENTITY);
      else zoomAround(ZOOM_DOUBLE_TAP, x, y);
    },
    [onZoomChange, zoomAround],
  );

  useImperativeHandle(
    ref,
    () => ({
      zoomBy: (factor) => zoomAround(zoomRef.current.scale * factor),
      reset: () => onZoomChange(ZOOM_IDENTITY),
    }),
    [zoomAround, onZoomChange],
  );

  // Molette : écouteur non passif pour empêcher le défilement de la page.
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Pavé tactile (ctrlKey = pincement) : plus sensible que la molette.
      const intensity = e.ctrlKey ? 0.01 : 0.0025;
      zoomAround(zoomRef.current.scale * Math.exp(-e.deltaY * intensity), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  // Fenêtre redimensionnée / téléphone tourné : on garde l'image dans l'écran.
  useEffect(() => {
    const onResize = () => {
      const box = measure();
      if (box) onZoomChange(clampPan(zoomRef.current, box));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure, onZoomChange]);

  const startPinch = () => {
    const [a, b] = [...pointersRef.current.values()];
    pinchRef.current = {
      distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
      zoom: zoomRef.current,
    };
    panRef.current = null;
    tapRef.current = null;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lastPointerTypeRef.current = e.pointerType;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setIsGesturing(true);
    if (pointersRef.current.size === 2) {
      startPinch();
    } else if (pointersRef.current.size === 1) {
      panRef.current = { x: e.clientX, y: e.clientY };
      tapRef.current = { x: e.clientX, y: e.clientY, at: performance.now(), moved: false };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const tap = tapRef.current;
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > TAP_MOVE_PX) tap.moved = true;

    const pinch = pinchRef.current;
    const box = measure();
    if (!box) return;
    if (pinch && pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      // Zoom autour du point de départ entre les doigts, puis on suit leur déplacement.
      const zoomed = zoomAt(pinch.zoom, pinch.zoom.scale * (distance / pinch.distance), pinch.midX, pinch.midY, box);
      onZoomChange(clampPan({ ...zoomed, x: zoomed.x + midX - pinch.midX, y: zoomed.y + midY - pinch.midY }, box));
      return;
    }
    const pan = panRef.current;
    if (pan && zoomRef.current.scale > 1.01) {
      const current = zoomRef.current;
      onZoomChange(clampPan({ ...current, x: current.x + e.clientX - pan.x, y: current.y + e.clientY - pan.y }, box));
      panRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 1) {
      // Un doigt levé pendant le pincement : l'autre reprend le déplacement.
      pinchRef.current = null;
      const [rest] = [...pointersRef.current.values()];
      panRef.current = { x: rest.x, y: rest.y };
      return;
    }
    if (pointersRef.current.size > 0) return;
    setIsGesturing(false);
    pinchRef.current = null;
    panRef.current = null;

    // Double-tap au doigt (le double-clic de la souris passe par onDoubleClick).
    const tap = tapRef.current;
    tapRef.current = null;
    if (e.pointerType === "mouse" || e.type === "pointercancel" || !tap || tap.moved) return;
    const now = performance.now();
    const last = lastTapRef.current;
    if (last && now - last.at < DOUBLE_TAP_MS && Math.hypot(tap.x - last.x, tap.y - last.y) < DOUBLE_TAP_PX) {
      lastTapRef.current = null;
      toggleAt(tap.x, tap.y);
    } else {
      lastTapRef.current = { x: tap.x, y: tap.y, at: now };
    }
  };

  const isZoomed = zoom.scale > 1.01;

  return (
    <div
      ref={wrapperRef}
      className={`relative max-w-full animate-in fade-in duration-300 ${isZoomed ? "z-20 cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
      // Le navigateur ne zoome / ne défile pas la page : les gestes sont pour l'image.
      style={{ touchAction: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDoubleClick={(e) => {
        if (lastPointerTypeRef.current === "mouse") toggleAt(e.clientX, e.clientY);
      }}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        className={`${className} select-none`}
        style={{
          transform: `translate3d(${zoom.x}px, ${zoom.y}px, 0) scale(${zoom.scale})`,
          transformOrigin: "center",
          // Pas d'animation pendant les gestes, seulement aux changements nets (boutons, double-tap).
          transition: isGesturing ? "none" : "transform 180ms ease-out",
          willChange: isZoomed ? "transform" : undefined,
        }}
      />
    </div>
  );
}
