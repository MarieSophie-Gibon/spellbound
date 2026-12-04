// Utilitaires communs aux panneaux de filtres du compendium D&D (sorts, dons, historiques…).

export const TRI_STATE_OPTIONS = [
  ["all", "Tous"],
  ["yes", "Oui"],
  ["no", "Non"],
] as const;

export function toggleValue<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
