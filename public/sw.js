// Service worker de Spellbound : accélère le démarrage de l'app installée.
// - Fichiers de build (/assets/*, noms avec empreinte) : servis depuis le cache.
// - Polices et images de /public : cache, rafraîchi en arrière-plan.
// - Pages : réseau d'abord (toujours la dernière version), cache si hors ligne.
// Les requêtes vers Supabase et les autres domaines ne passent pas par ici.
// Il affiche aussi les notifications push et met à jour la pastille de l'icône.

const VERSION = "v1";
const ASSETS_CACHE = `spellbound-assets-${VERSION}`;
const STATIC_CACHE = `spellbound-static-${VERSION}`;
const PAGES_CACHE = `spellbound-pages-${VERSION}`;
const CACHES = [ASSETS_CACHE, STATIC_CACHE, PAGES_CACHE];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("spellbound-") && !CACHES.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const STATIC_EXT = /\.(?:otf|ttf|woff2?|png|jpe?g|webp|svg|ico)$/i;

async function cacheFirst(request) {
  const cache = await caches.open(ASSETS_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => hit);
  return hit ?? refresh;
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES_CACHE);
  try {
    const response = await fetch(request);
    // Application monopage : un seul index.html, quelle que soit l'URL.
    if (response.ok) cache.put("/index.html", response.clone());
    return response;
  } catch (error) {
    const hit = await cache.match("/index.html");
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request));
  } else if (STATIC_EXT.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

// ─── Notifications push ──────────────────────────────────────────────────────
// Envoyées par la fonction Edge « send-push » : { title, body, url, tag, badge }.
// iOS exige qu'une notification s'affiche à chaque push reçu.

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const tasks = [
    self.registration.showNotification(data.title || "Spellbound", {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: data.tag,
      data: { url: data.url || "/" },
    }),
  ];

  // Pastille de l'icône de l'app (Android, iOS 16.4+ en app installée).
  if (typeof data.badge === "number" && "setAppBadge" in self.navigator) {
    tasks.push((data.badge > 0 ? self.navigator.setAppBadge(data.badge) : self.navigator.clearAppBadge()).catch(() => {}));
  }

  event.waitUntil(Promise.all(tasks));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        return open.focus().then((w) => (w && w.url !== target && "navigate" in w ? w.navigate(target) : w));
      }
      return self.clients.openWindow(target);
    }),
  );
});
