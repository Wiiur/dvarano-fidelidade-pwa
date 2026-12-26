/* D'Varano Fidelidade — service worker
   Cache offline do app + pronto para push real (Web Push/VAPID) quando houver backend. */
const CACHE = "dvarano-fidelidade-v1";
const CORE = [
  ".",
  "index.html",
  "css/styles.css",
  "js/config.js",
  "js/app.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(CORE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      // App shell: cache primeiro (abre instantâneo e offline); CDN: rede com fallback.
      return cached || network;
    })
  );
});

/* Push real (futuro, com backend + VAPID):
   o servidor envia {title, body, url} e a notificação abre o app/promoção. */
self.addEventListener("push", (event) => {
  let data = { title: "D'Varano Sorvetes", body: "Tem novidade na loja!", url: "." };
  try { if (event.data) data = Object.assign(data, event.data.json()); } catch (e) { /* texto puro */ }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      data: { url: data.url || "." }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || ".";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) { client.navigate(url); return client.focus(); }
      }
      return clients.openWindow(url);
    })
  );
});
