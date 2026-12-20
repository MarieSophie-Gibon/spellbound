import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { setAppBadge } from "@/lib/appBadge";
import { syncPushSubscription } from "@/lib/pushNotifications";

export const appBadgeKey = ["appBadge"] as const;

/**
 * Tient à jour la pastille de l'icône de l'app : notifications de campagne et,
 * pour le super admin, messages non lus et demandes de rôle. App fermée, ce
 * sont les notifications push qui la mettent à jour. À monter une seule fois (App).
 */
export function useAppBadge(userId: string | undefined) {
  const query = useQuery({
    queryKey: [...appBadgeKey, userId ?? "none"],
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc("my_badge_count");
      if (error) throw new Error(error.message);
      return typeof data === "number" ? data : 0;
    },
  });

  const count = userId ? (query.data ?? 0) : 0;
  useEffect(() => {
    setAppBadge(count);
  }, [count]);

  useEffect(() => {
    if (!userId) return;
    syncPushSubscription().catch((error) => console.warn("Abonnement push non synchronisé :", error));
  }, [userId]);
}
