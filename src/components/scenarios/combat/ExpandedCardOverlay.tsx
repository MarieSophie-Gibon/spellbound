import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ExpandedCardOverlayProps {
  children: ReactNode;
  onClose: () => void;
}

/** Agrandissement maximal : au-delà, le texte devient inutilement gros. */
const MAX_SCALE = 2.6;

/**
 * Fiche de combattant en grand format : centrée sur un voile, agrandie pour
 * occuper l'écran sans déborder. Échap ou un clic sur le voile la referme.
 */
export function ExpandedCardOverlay({ children, onClose }: ExpandedCardOverlayProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  const fit = useCallback(() => {
    const el = contentRef.current;
    if (!el) return;
    // offsetWidth/offsetHeight ignorent le transform : taille naturelle de la carte.
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (!w || !h) return;
    const next = Math.min(MAX_SCALE, (window.innerWidth * 0.92) / w, (window.innerHeight * 0.88) / h);
    setScale(Math.max(1, Math.round(next * 100) / 100));
  }, []);

  useLayoutEffect(() => {
    fit();
    const el = contentRef.current;
    if (!el) return;
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [fit]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-150 flex items-center justify-center bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ transform: `scale(${scale})`, transformOrigin: "center" }}>
        <div ref={contentRef} className="pointer-events-auto">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
