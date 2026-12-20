import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Bell, Trash2, X } from "lucide-react";
import { useCampaignNotifications } from "@/hooks/campaign/useCampaignNotifications";
import { formatNotificationTime } from "@/lib/notificationTime";
import { notificationIcon } from "@/components/campaign/notifications/notificationIcons";

interface CampaignNotificationsBellProps {
  campaignId: string;
  /** popover : panneau sous la cloche (desktop) ; sheet : panneau fixe en haut de l'écran (mobile). */
  variant?: "popover" | "sheet";
  /** Positionnement de la cloche (« relative » par défaut ; « absolute ... » convient aussi). */
  className?: string;
}

export function CampaignNotificationsBell({ campaignId, variant = "popover", className = "relative" }: CampaignNotificationsBellProps) {
  const { notifications, isLoading, deleteNotification, clearNotifications } = useCampaignNotifications(campaignId);
  // ?notifications=open (raccourci « Notifications » de l'icône de l'app) : panneau ouvert d'emblée.
  const [searchParams, setSearchParams] = useSearchParams();
  const [isOpen, setIsOpen] = useState(() => searchParams.get("notifications") === "open");
  const panelRef = useRef<HTMLDivElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const count = notifications.length;

  useEffect(() => {
    if (!searchParams.has("notifications")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("notifications");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || toggleRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  const panelPosition =
    variant === "sheet"
      ? "fixed left-3 right-3 top-16 z-50 max-h-[70vh]"
      : "absolute top-full right-0 mt-2 z-40 w-80 max-h-[60vh]";
  // En « sheet », le panneau sort de la carte : un parent avec backdrop-filter ou
  // overflow-hidden le recadrerait, même en position fixe.
  const renderPanel = (node: ReactNode) => (variant === "sheet" ? createPortal(node, document.body) : node);

  return (
    <div className={className}>
      <button
        ref={toggleRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="relative h-8 w-8 rounded-full border border-white/25 bg-[#1E1941]/70 backdrop-blur-md text-white/80 hover:text-white hover:bg-[#2a2356]/80 transition-colors flex items-center justify-center"
        aria-label={count > 0 ? `Notifications (${count})` : "Notifications"}
        aria-expanded={isOpen}
      >
        <Bell className="w-3.5 h-3.5" />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-amber-300 text-[#1E1941] text-[9px] font-bold leading-4 text-center shadow-[0_0_10px_rgba(252,211,77,0.65)]">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>

      {renderPanel(
      <div
        ref={panelRef}
        role="dialog"
        aria-label="Notifications"
        className={`${panelPosition} flex flex-col rounded-xl border border-[#E3CCCD]/20 bg-[#1E1941]/95 backdrop-blur-xl shadow-[0_18px_34px_rgba(7,6,18,0.55)] transition-all duration-200 ${
          isOpen ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-3 pointer-events-none"
        }`}
      >
        <div className="flex items-center justify-between px-3 pt-3 pb-2 shrink-0">
          <div className="flex items-center gap-2 text-[#E3CCCD]/80">
            <Bell className="w-3.5 h-3.5" />
            <span className="text-[10px] uppercase tracking-widest font-semibold">Notifications</span>
          </div>
          <div className="flex items-center gap-1">
            {count > 0 && (
              <button
                type="button"
                onClick={() => clearNotifications.mutate()}
                disabled={clearNotifications.isPending}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] text-white/45 hover:text-red-300 hover:bg-white/5 transition-colors disabled:opacity-40"
              >
                <Trash2 className="w-3 h-3" /> Tout effacer
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 rounded text-white/35 hover:text-white/75 transition-colors"
              aria-label="Fermer les notifications"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="h-px bg-white/12 shrink-0" />

        {count === 0 ? (
          <p className="px-3 py-4 text-[11px] text-white/40">
            {isLoading ? "Chargement…" : "Aucune notification."}
          </p>
        ) : (
          <ul className="flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 p-1.5 space-y-0.5">
            {notifications.map((notif) => {
              const { icon: Icon, color } = notificationIcon(notif.type);
              return (
                <li key={notif.id} className="group flex items-start gap-2.5 px-2 py-2 rounded-lg hover:bg-white/5 transition-colors">
                  <div className="mt-0.5 w-6 h-6 rounded-full bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                    <Icon className={`w-3 h-3 ${color}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] text-white/90 leading-snug wrap-break-word">{notif.title}</p>
                    <p className="text-[10px] text-white/40 leading-snug">
                      {notif.body && <>{notif.body} · </>}
                      <span className="tabular-nums">{formatNotificationTime(notif.created_at)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteNotification.mutate(notif.id)}
                    className="p-1 rounded text-white/30 hover:text-white/80 hover:bg-white/10 transition-all shrink-0 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100"
                    aria-label="Supprimer la notification"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>,
      )}
    </div>
  );
}
