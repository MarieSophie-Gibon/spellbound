import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

interface ExpandedCardOverlayProps {
  children: ReactNode;
  onClose: () => void;
}

/**
 * Fiche de combattant en grand format, centrée sur un voile. La carte n'est pas
 * zoomée : elle prend la place de l'écran et affiche plus de contenu, à la même
 * taille de texte. Échap ou un clic sur le voile la referme.
 */
export function ExpandedCardOverlay({ children, onClose }: ExpandedCardOverlayProps) {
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
      <div className="pointer-events-auto">{children}</div>
    </div>,
    document.body,
  );
}
