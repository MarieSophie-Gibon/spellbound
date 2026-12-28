import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { disablePush } from '@/lib/pushNotifications'
import { setAppBadge } from '@/lib/appBadge'
import { canEditGlobalContent, normalizeUserRole, type UserRole } from '@/lib/roles'

async function resolveRole(user: User | null): Promise<UserRole> {
  if (!user) return null

  const { data, error } = await supabase
    .from('utilisateurs')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (error) return null
  return normalizeUserRole(data?.role)
}

interface AuthState {
  session: Session | null
  user: User | null
  /** Rôle applicatif (`utilisateurs.role`). */
  role: UserRole
  isSuperAdmin: boolean
  /** Super admin ou rédacteur : peut écrire le contenu général. */
  isGlobalEditor: boolean
  isLoading: boolean
  isPasswordRecovery: boolean
  initializeAuth: () => (() => void)
  /** Relit le rôle en base (après une attribution par le super admin, par exemple). */
  reloadRole: () => Promise<void>
  clearPasswordRecovery: () => void
  signOut: () => Promise<void>
}

const roleState = (role: UserRole) => ({
  role,
  isSuperAdmin: role === 'super_admin',
  isGlobalEditor: canEditGlobalContent(role),
})

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  ...roleState(null),
  isLoading: true,
  isPasswordRecovery: false,

  clearPasswordRecovery: () => set({ isPasswordRecovery: false }),

  reloadRole: async () => {
    const user = get().user
    const role = await resolveRole(user)
    if (get().user?.id === user?.id) set(roleState(role))
  },

  initializeAuth: () => {
    // Le rôle ne conditionne que quelques droits d'édition : on ne fait pas attendre
    // l'affichage de l'app sur cette requête. Il est résolu en arrière-plan, une fois par utilisateur.
    let roleUserId: string | null = null
    const refreshRole = (user: User | null) => {
      const userId = user?.id ?? null
      if (userId === roleUserId) return
      roleUserId = userId
      if (!user) {
        set(roleState(null))
        return
      }
      void resolveRole(user).then((role) => {
        if (roleUserId === userId) set(roleState(role))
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

    return () => {
      subscription.unsubscribe()
    }
  },

  signOut: async () => {
    // Un appareil partagé ne doit plus recevoir les notifications du compte.
    await disablePush().catch((error) => console.warn("Désabonnement push impossible :", error))
    setAppBadge(0)
    await supabase.auth.signOut()
  },
}))
