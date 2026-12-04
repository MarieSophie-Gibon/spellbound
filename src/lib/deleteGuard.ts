export const DELETE_DENIED_MESSAGE = "Suppression refusée : vous ne pouvez supprimer que vos propres ajouts.";

/**
 * Une suppression refusée par les règles d'accès (RLS) ne renvoie pas d'erreur, seulement 0 ligne.
 * À appeler sur le résultat de `.delete()…select("id")` : lève une erreur explicite si rien n'a été supprimé.
 */
export function assertDeleted(result: { data: unknown[] | null; error: { message: string } | null }, message = DELETE_DENIED_MESSAGE): void {
  if (result.error) throw new Error(result.error.message);
  if (!result.data || result.data.length === 0) throw new Error(message);
}
