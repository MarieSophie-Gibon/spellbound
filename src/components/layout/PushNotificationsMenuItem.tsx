import { useEffect, useState } from "react";
import { BellOff, BellRing, Share } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { disablePush, enablePush, getPushStatus, type PushStatus } from "@/lib/pushNotifications";

const itemClass = "cursor-pointer hover:bg-white/10 hover:text-white text-xs focus:bg-white/10 flex items-center gap-2";
const hintClass = "text-xs flex items-start gap-2 text-white/50";

/** Activation des notifications push sur cet appareil (menu profil). */
export function PushNotificationsMenuItem() {
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPushStatus()
      .then((s) => active && setStatus(s))
      .catch(() => active && setStatus("unsupported"));
    return () => {
      active = false;
    };
  }, []);

  if (!status || status === "unconfigured" || status === "unsupported") return null;

  if (status === "needs-install") {
    return (
      <DropdownMenuItem disabled className={hintClass}>
        <Share className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        Notifications : ajoute d'abord l'app à l'écran d'accueil
      </DropdownMenuItem>
    );
  }

  if (status === "denied") {
    return (
      <DropdownMenuItem disabled className={hintClass}>
        <BellOff className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        Notifications bloquées dans les réglages
      </DropdownMenuItem>
    );
  }

  const isOn = status === "on";
  const toggle = async () => {
    setIsPending(true);
    setError(null);
    try {
      if (isOn) await disablePush();
      else await enablePush();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action impossible.");
    } finally {
      setStatus(await getPushStatus().catch(() => status));
      setIsPending(false);
    }
  };

  return (
    <>
      <DropdownMenuItem
        disabled={isPending}
        onSelect={(event) => {
          // Le menu reste ouvert : la permission s'affiche, puis le nouvel état.
          event.preventDefault();
          void toggle();
        }}
        className={itemClass}
      >
        {isOn ? <BellOff className="w-3.5 h-3.5 text-white/50" /> : <BellRing className="w-3.5 h-3.5 text-amber-200/90" />}
        {isOn ? "Désactiver les notifications" : "Activer les notifications"}
      </DropdownMenuItem>
      {error && <p className="px-2 pb-1 text-[10px] text-red-300">{error}</p>}
    </>
  );
}
