/** Rôles applicatifs stockés dans `utilisateurs.role` (null : utilisateur standard). */
export type UserRole = "super_admin" | "redacteur" | null;

export const ROLE_LABELS: Record<Exclude<UserRole, null>, string> = {
  super_admin: "Super admin",
  redacteur: "Rédacteur",
};

/** Lit une valeur brute de `utilisateurs.role` ; toute valeur inconnue vaut null. */
export function normalizeUserRole(value: unknown): UserRole {
  const raw = String(value ?? "").trim().toLowerCase();
  return raw === "super_admin" || raw === "redacteur" ? raw : null;
}

/** Peut créer et modifier le contenu général (compendiums, bestiaire, grimoire). */
export function canEditGlobalContent(role: UserRole): boolean {
  return role === "super_admin" || role === "redacteur";
}
