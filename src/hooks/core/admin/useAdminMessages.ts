import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { appBadgeKey } from "@/hooks/shared/useAppBadge";

export const adminMessagesKey = ["adminMessages"] as const;

export const ADMIN_MESSAGE_MAX_LENGTH = 2000;

/** Envoie un message au super admin. */
export function useSendAdminMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, context }: { body: string; context?: string | null }) => {
      const text = body.trim();
      if (!text) throw new Error("Le message est vide.");
      if (text.length > ADMIN_MESSAGE_MAX_LENGTH) throw new Error(`Le message dépasse ${ADMIN_MESSAGE_MAX_LENGTH} caractères.`);
      const { error } = await supabase.from("admin_messages").insert({ body: text, context: context?.slice(0, 500) || null });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminMessagesKey }),
  });
}

export interface AdminMessage {
  id: string;
  senderId: string;
  senderName: string | null;
  senderEmail: string | null;
  body: string;
  context: string | null;
  createdAt: string;
  readAt: string | null;
}

interface AdminMessageRow {
  id: string;
  sender_id: string;
  sender_name: string | null;
  sender_email: string | null;
  body: string;
  context: string | null;
  created_at: string;
  read_at: string | null;
}

/** Messages reçus par le super admin (non lus d'abord). */
export function useAdminMessages(enabled = true) {
  return useQuery({
    queryKey: adminMessagesKey,
    enabled,
    queryFn: async (): Promise<AdminMessage[]> => {
      const { data, error } = await supabase.rpc("admin_list_messages");
      if (error) throw new Error(error.message);
      return ((data ?? []) as AdminMessageRow[]).map((row) => ({
        id: row.id,
        senderId: row.sender_id,
        senderName: row.sender_name,
        senderEmail: row.sender_email,
        body: row.body,
        context: row.context,
        createdAt: row.created_at,
        readAt: row.read_at,
      }));
    },
  });
}

/** Nombre de messages non lus (pastille du menu profil du super admin). */
export function useUnreadAdminMessagesCount(enabled: boolean) {
  return useQuery({
    queryKey: [...adminMessagesKey, "unread"],
    enabled,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase.from("admin_messages").select("id", { count: "exact", head: true }).is("read_at", null);
      if (error) throw new Error(error.message);
      return count ?? 0;
    },
  });
}

export function useMarkAdminMessageRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, read }: { id: string; read: boolean }) => {
      const { error } = await supabase.from("admin_messages").update({ read_at: read ? new Date().toISOString() : null }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: appBadgeKey });
      return queryClient.invalidateQueries({ queryKey: adminMessagesKey });
    },
  });
}

export function useDeleteAdminMessage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("admin_messages").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: appBadgeKey });
      return queryClient.invalidateQueries({ queryKey: adminMessagesKey });
    },
  });
}
