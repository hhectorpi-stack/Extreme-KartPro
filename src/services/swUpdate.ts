/**
 * Actualizaciones de la app: cuando el Service Worker de una versión nueva
 * queda instalado y esperando, se avisa para mostrar «Actualizar». Al aceptar,
 * la versión nueva toma el control y la página se recarga una sola vez.
 */
type Listener = (available: boolean) => void;

let waiting: ServiceWorker | null = null;
let updateRequested = false;
const listeners = new Set<Listener>();
const CHECK_EVERY_MS = 30 * 60 * 1000;

function setWaiting(worker: ServiceWorker | null) {
  waiting = worker;
  listeners.forEach((l) => l(!!worker));
}

export function subscribeToUpdates(listener: Listener): () => void {
  listeners.add(listener);
  listener(!!waiting);
  return () => {
    listeners.delete(listener);
  };
}

/** El usuario tocó «Actualizar». */
export function applyUpdate(): void {
  updateRequested = true;
  if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
  else window.location.reload();
}

export function watchForUpdates(reg: ServiceWorkerRegistration): void {
  const sw = navigator.serviceWorker;
  // Solo hay "versión nueva" si ya había una controlando la página.
  if (reg.waiting && sw.controller) setWaiting(reg.waiting);

  reg.addEventListener('updatefound', () => {
    const incoming = reg.installing;
    if (!incoming) return;
    incoming.addEventListener('statechange', () => {
      if (incoming.state === 'installed' && sw.controller) setWaiting(incoming);
    });
  });

  sw.addEventListener('controllerchange', () => {
    if (!updateRequested) return;
    updateRequested = false;
    window.location.reload();
  });

  // Busca versiones nuevas cada cierto tiempo y al volver a la app.
  const check = () => void reg.update().catch(() => undefined);
  window.setInterval(check, CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}
