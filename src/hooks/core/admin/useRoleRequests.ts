import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { normalizeUserRole, type UserRole } from "@/lib/roles";
import { useAuthStore } from "@/stores/useAuthStore";
import { appBadgeKey } from "@/hooks/shared/useAppBadge";

const myRoleRequestKey = (userId: string | null) => ["roleRequest", userId ?? "none"] as const;
export const adminUsersKey = ["adminUsers"] as const;

/** Demande « Participer à l'aventure Spellbound » de l'utilisateur connecté (null s'il n'y en a pas). */
export function useMyRoleRequest() {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const role = useAuthStore((s) => s.role);
  return useQuery({
    queryKey: myRoleRequestKey(userId),
    enabled: !!userId && role === null,
    queryFn: async (): Promise<{ created_at: string } | null> => {
      const { data, error } = await supabase.from("role_requests").select("created_at").eq("user_id", userId as string).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function useSendRoleRequest() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  return useMutation({
    mutationFn: async (message?: string) => {
      const { error } = await supabase.from("role_requests").insert({ message: message?.trim() || null });
      // 23505 : demande déjà envoyée, l'état attendu est atteint.
      if (error && error.code !== "23505") throw new Error(error.message);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myRoleRequestKey(userId) }),
  });
}

export interface AdminUser {
  id: string;
  pseudo: string | null;
  email: string | null;
  role: UserRole;
  imageUrl: string | null;
  createdAt: string;
  requestedAt: string | null;
  requestMessage: string | null;
}

interface AdminUserRow {
  id: string;
  pseudo: string | null;
  email: string | null;
  role: string | null;
  image_url: string | null;
  created_at: string;
  requested_at: string | null;
  request_message: string | null;
}

/** Utilisateurs pour l'écran d'administration : demandes en attente d'abord. */
export function useAdminUsers(enabled = true) {
  return useQuery({
    queryKey: adminUsersKey,
    enabled,
    queryFn: async (): Promise<AdminUser[]> => {
      const { data, error } = await supabase.rpc("admin_list_users");
      if (error) throw new Error(error.message);
      return ((data ?? []) as AdminUserRow[]).map((row) => ({
        id: row.id,
        pseudo: row.pseudo,
        email: row.email,
        role: normalizeUserRole(row.role),
        imageUrl: row.image_url,
        createdAt: row.created_at,
        requestedAt: row.requested_at,
        requestMessage: row.request_message,
      }));
    },
  });
}

/** Attribue ou retire le rôle rédacteur ; la demande éventuelle est close. */
export function useSetUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: "redacteur" | null }) => {
      const { error } = await supabase.rpc("set_user_role", { target_user_id: userId, new_role: role });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: appBadgeKey });
      return queryClient.invalidateQueries({ queryKey: adminUsersKey });
    },
  });
}

/** Refuse une demande sans changer le rôle. */
export function useDismissRoleRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.from("role_requests").delete().eq("user_id", userId);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: appBadgeKey });
      return queryClient.invalidateQueries({ queryKey: adminUsersKey });
    },
  });
}
