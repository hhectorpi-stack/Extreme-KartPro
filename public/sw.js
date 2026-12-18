// Service Worker de Extreme Kart Pro.
// Solo se registra en producción (ver src/services/pushService.ts).
// Cada compilación reemplaza __BUILD_ID__ (ver vite.config.ts): así el navegador
// detecta la versión nueva y la app ofrece «Actualizar». La nueva versión espera
// a que el usuario acepte (mensaje SKIP_WAITING) para no recargar a mitad de uso.
const BUILD_ID = '__BUILD_ID__';
const CACHE_PREFIX = 'extreme-kart-pro-';
const CACHE_NAME = `${CACHE_PREFIX}v3-${BUILD_ID}`;
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-32.png',
  '/images/logo-dark.jpeg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .catch(() => undefined)
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

function putInCache(request, response) {
  if (response && response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // APIs de tasas, fuentes y cualquier otro dominio: siempre en vivo, sin pasar por la caché.
  if (url.origin !== self.location.origin) return;

  // Navegación: red primero; sin conexión se sirve la app guardada.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => putInCache('/index.html', response))
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Archivos con hash de Vite: no cambian nunca, caché primero.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((r) => putInCache(request, r))));
    return;
  }

  // Resto del mismo origen: red primero con respaldo en caché.
  event.respondWith(
    fetch(request)
      .then((response) => putInCache(request, response))
      .catch(() => caches.match(request))
  );
});

// Push real cuando exista backend (FCM / Web Push VAPID).
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Extreme Kart Pro',
    body: 'Tienes un aviso nuevo.',
    tag: 'ekp-notification',
    url: '/?tab=mensajes',
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.tag || 'ekp-notification',
      vibrate: [150, 80, 150],
      data: { url: payload.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Solo se abren rutas de esta misma app.
  const raw = (event.notification.data && event.notification.data.url) || '/';
  const target = new URL(raw, self.location.origin);
  const targetUrl = target.origin === self.location.origin ? target.href : self.location.origin + '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if ('navigate' in client) client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
