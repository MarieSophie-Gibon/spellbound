// Pastille sur l'icône de l'app installée (Android, iOS 16.4+ ajoutée à
// l'écran d'accueil). Sans support, ne fait rien.

export function setAppBadge(count: number) {
  if (typeof navigator === "undefined" || !("setAppBadge" in navigator)) return;
  const update = count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge();
  update.catch(() => {
    // Refus du navigateur (permission de notification absente) : sans gravité.
  });
}
