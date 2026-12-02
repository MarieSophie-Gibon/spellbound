// Ouverture des fenêtres annexes (écran streaming, combat).
//
// Dans l'app installée (PWA), `window.open(url, "_blank", "noopener")` ouvre un
// onglet du navigateur. Une fenêtre « popup » (avec dimensions, sans noopener)
// s'ouvre au contraire dans une fenêtre de l'app. Dans le navigateur, on garde un
// onglet. Le nom de fenêtre réutilise celle déjà ouverte au lieu d'en empiler.

const APP_DISPLAY_MODES = ["standalone", "window-controls-overlay", "minimal-ui", "fullscreen"];

/** Vrai quand Spellbound tourne comme app installée (fenêtre dédiée). */
export function isInstalledApp(): boolean {
  if (typeof window === "undefined") return false;
  if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
  return APP_DISPLAY_MODES.some((mode) => window.matchMedia?.(`(display-mode: ${mode})`).matches);
}

export function openAppWindow(url: string, name: string): Window | null {
  let win: Window | null = null;
  if (isInstalledApp()) {
    const width = Math.round(Math.min(1600, window.screen.availWidth * 0.85));
    const height = Math.round(Math.min(1000, window.screen.availHeight * 0.85));
    const left = Math.round((window.screen.availWidth - width) / 2);
    const top = Math.round((window.screen.availHeight - height) / 2);
    win = window.open(url, name, `popup=yes,width=${width},height=${height},left=${left},top=${top}`);
  }
  win ??= window.open(url, name);
  win?.focus();
  return win;
}
