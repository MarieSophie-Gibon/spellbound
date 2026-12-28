import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { appBadgeKey } from "@/hooks/shared/useAppBadge";

export type CampaignNotificationType = "compendium" | "album" | "new_player" | "monstre" | "pnj";

export interface CampaignNotification {
  id: string;
  campaign_id: string;
  recipient_id: string;
  actor_id: string | null;
  type: CampaignNotificationType;
  title: string;
  body: string | null;
  data: Record<string, unknown>;
  created_at: string;
}

/** Nombre maximal de notifications chargées dans le panneau. */
const NOTIFICATIONS_LIMIT = 100;

export const notificationsKey = (campaignId: string) => ["campaignNotifications", campaignId] as const;

/**
 * Notifications de l'utilisateur connecté pour une campagne (la RLS ne renvoie
 * que les siennes), avec suppression unitaire et « tout effacer ».
 */
export function useCampaignNotifications(campaignId: string | undefined) {
  const queryClient = useQueryClient();
  const key = notificationsKey(campaignId ?? "");

  const query = useQuery({
    queryKey: key,
    enabled: !!campaignId,
    queryFn: async (): Promise<CampaignNotification[]> => {
      const { data, error } = await supabase
        .from("campaign_notifications")
        .select("*")
        .eq("campaign_id", campaignId!)
        .order("created_at", { ascending: false })
        .limit(NOTIFICATIONS_LIMIT);
      if (error) throw new Error(error.message);
      return (data ?? []) as CampaignNotification[];
    },
  });

  const removeLocally = (predicate: (n: CampaignNotification) => boolean) => {
    const previous = queryClient.getQueryData<CampaignNotification[]>(key);
    queryClient.setQueryData<CampaignNotification[]>(key, (list) => (list ?? []).filter((n) => !predicate(n)));
    return { previous };
  };

  const deleteNotification = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("campaign_notifications").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onMutate: (id) => removeLocally((n) => n.id === id),
    onError: (_err, _id, ctx) => queryClient.setQueryData(key, ctx?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: appBadgeKey }),
  });

  const clearNotifications = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("campaign_notifications").delete().eq("campaign_id", campaignId!);
      if (error) throw new Error(error.message);
    },
    onMutate: () => removeLocally(() => true),
    onError: (_err, _v, ctx) => queryClient.setQueryData(key, ctx?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: appBadgeKey }),
  });

  return {
    notifications: query.data ?? [],
    isLoading: query.isLoading,
    deleteNotification,
    clearNotifications,
  };
}

/**
 * Écoute en temps réel les notifications reçues par l'utilisateur pour la
 * campagne active : met la liste à jour et appelle onReceive (toast).
 * À monter une seule fois (App).
 */
export function useCampaignNotificationsRealtime(
  campaignId: string | undefined,
  userId: string | undefined,
  onReceive?: (notification: CampaignNotification) => void,
) {
  const queryClient = useQueryClient();
  const onReceiveRef = useRef(onReceive);
  useEffect(() => {
    onReceiveRef.current = onReceive;
  }, [onReceive]);

  useEffect(() => {
    if (!campaignId || !userId) return;

    const handle = (notification: CampaignNotification) => {
      if (notification.campaign_id !== campaignId) return;
      queryClient.setQueryData<CampaignNotification[]>(notificationsKey(campaignId), (list) => {
        const rest = (list ?? []).filter((n) => n.id !== notification.id);
        return [notification, ...rest].slice(0, NOTIFICATIONS_LIMIT);
      });
      onReceiveRef.current?.(notification);
      void queryClient.invalidateQueries({ queryKey: appBadgeKey });
    };

    const channel = supabase
      .channel(`campaign-notifications:${campaignId}:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "campaign_notifications", filter: `recipient_id=eq.${userId}` },
        (payload) => handle(payload.new as CampaignNotification),
      )
      .on(
        // Album : plusieurs photos d'affilée mettent à jour la même notification.
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "campaign_notifications", filter: `recipient_id=eq.${userId}` },
        (payload) => handle(payload.new as CampaignNotification),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [campaignId, userId, queryClient]);
}
