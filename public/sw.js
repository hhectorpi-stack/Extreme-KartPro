// Service Worker de Extreme Kart Pro — Base lista para PWA y Web Push (FCM / VAPID / OneSignal)
const CACHE_NAME = 'extreme-kart-pro-v1';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/images/logo-dark.jpeg',
  '/images/logo-light.jpeg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

// Estrategia Network-First para APIs de tasas y contenido fresco
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (
    url.hostname.includes('dolarapi.com') ||
    url.hostname.includes('binance.com') ||
    url.hostname.includes('coingecko.com')
  ) {
    event.respondWith(
      fetch(request).catch(() => caches.match(request))
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.status === 200 && url.origin === self.location.origin) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});

// Recepción de Push real cuando el backend envíe eventos (FCM / Web Push VAPID)
self.addEventListener('push', (event) => {
  let payload = {
    title: '¡Tu vehículo está listo!',
    body: 'Pasa por Extreme Kart Pro a retirarlo. ¡Gracias por tu preferencia!',
    tag: 'vehicle-ready',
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
      icon: '/images/logo-dark.jpeg',
      badge: '/images/logo-dark.jpeg',
      tag: payload.tag || 'ekp-notification',
      vibrate: [150, 80, 150],
      data: { url: payload.url || '/' },
      actions: [
        { action: 'open', title: 'Ver detalle' },
      ],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
