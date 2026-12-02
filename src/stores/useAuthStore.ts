import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

async function resolveIsSuperAdmin(user: User | null): Promise<boolean> {
  if (!user) return false

  const { data, error } = await supabase
    .from('utilisateurs')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (error) return false
  return data?.role === 'super_admin'
}

interface AuthState {
  session: Session | null
  user: User | null
  isSuperAdmin: boolean
  isLoading: boolean
  isPasswordRecovery: boolean
  initializeAuth: () => (() => void)
  clearPasswordRecovery: () => void
  signOut: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  isSuperAdmin: false,
  isLoading: true,
  isPasswordRecovery: false,

  clearPasswordRecovery: () => set({ isPasswordRecovery: false }),

  initializeAuth: () => {
    // Le rôle super admin ne conditionne que quelques droits d'édition : on ne fait
    // plus attendre l'affichage de l'app sur cette requête (une aller-retour en base
    // de moins au démarrage). Il est résolu en arrière-plan, une fois par utilisateur.
    let roleUserId: string | null = null
    const refreshRole = (user: User | null) => {
      const userId = user?.id ?? null
      if (userId === roleUserId) return
      roleUserId = userId
      if (!user) {
        set({ isSuperAdmin: false })
        return
      }
      void resolveIsSuperAdmin(user).then((isSuperAdmin) => {
        if (roleUserId === userId) set({ isSuperAdmin })
      })
    }

    // 1. Récupération de la session initiale (lue localement par supabase-js)
    void supabase.auth.getSession().then(({ data: { session } }) => {
      const user = session?.user ?? null
      set({ session, user, isLoading: false })
      refreshRole(user)
    })

    // 2. Écoute des événements (connexion, déconnexion, expiration du token)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null
      set({
        session,
        user,
        isLoading: false,
        // Active le flag à la réception d'un lien de récupération.
        // Le formulaire de reset l'effacera explicitement après succès.
        isPasswordRecovery: event === 'PASSWORD_RECOVERY'
          ? true
          : (event === 'USER_UPDATED' || event === 'SIGNED_IN' || event === 'SIGNED_OUT')
            ? false
            : get().isPasswordRecovery,
      })
      refreshRole(user)
    })

    // Cleanup de la souscription si besoin (optionnel dans un store global, mais bonne pratique)
    return () => {
      subscription.unsubscribe()
    }
  },

  signOut: async () => {
    await supabase.auth.signOut()
  },
}))