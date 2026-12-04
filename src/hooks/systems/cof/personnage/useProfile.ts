import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { normalizeUserRole, type UserRole } from "@/lib/roles";
import { useAuthStore } from "@/stores/useAuthStore";

export function useProfile() {
  const { session } = useAuthStore();
  const [refreshTick, setRefreshTick] = useState(0);
  const [profile, setProfile] = useState<{
    pseudo: string;
    role: UserRole;
  } | null>(null);

  useEffect(() => {
    const onProfileUpdated = () => setRefreshTick((v) => v + 1);
    window.addEventListener("spellbound:profile-updated", onProfileUpdated);
    return () => window.removeEventListener("spellbound:profile-updated", onProfileUpdated);
  }, []);

  useEffect(() => {
    // Si l'utilisateur n'est pas connecté, on ne fait rien
    if (!session?.user?.id) return;

    async function getProfile() {
      const { data, error } = await supabase
        .from("utilisateurs")
        .select("pseudo, role")
        .eq("id", session?.user.id)
        .maybeSingle();

      // Profil absent/inaccessible (RLS): on garde un fallback local sans bruit console.
      if (error || !data) {
        setProfile({
          pseudo: session?.user?.user_metadata?.pseudo ?? session?.user?.email?.split("@")[0] ?? "Voyageur",
          role: useAuthStore.getState().role,
        });
        return;
      }

      setProfile({
        ...data,
        role: normalizeUserRole(data.role),
      });
    }

    getProfile();
  }, [session, refreshTick]);

  return profile;
}
