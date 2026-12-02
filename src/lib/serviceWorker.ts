// Enregistre le service worker (public/sw.js) en production : l'app installée
// démarre alors depuis le cache au lieu de retélécharger scripts, styles et polices.

export function registerServiceWorker() {
  if (!import.meta.env.PROD || typeof window === "undefined" || !("serviceWorker" in navigator)) return;

  // Après une mise en ligne, un ancien onglet peut réclamer un morceau de code
  // (page chargée à la demande) qui n'existe plus : on recharge la page.
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("Service worker non enregistré :", error);
    });
  });
}
