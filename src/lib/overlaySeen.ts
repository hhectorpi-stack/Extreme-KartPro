/**
 * Avisos que cada persona ya cerró en este dispositivo (no se vuelven a mostrar).
 * Con backend, esto pasa a guardarse por usuario en el servidor.
 */
const KEY = 'ekp_overlays_closed_v1';

type ClosedStore = Record<string, string[]>;

function load(): ClosedStore {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as ClosedStore) : {};
  } catch {
    return {};
  }
}

export function closedOverlays(viewer: string): string[] {
  const list = load()[viewer];
  return Array.isArray(list) ? list : [];
}

/** Marca un aviso como cerrado. `existing` limpia los que ya no están publicados. */
export function markOverlayClosed(viewer: string, overlayId: string, existing: string[]): void {
  const store = load();
  const keep = new Set(existing);
  const list = (store[viewer] ?? []).filter((id) => keep.has(id));
  if (!list.includes(overlayId)) list.push(overlayId);
  store[viewer] = list;
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // almacenamiento lleno o bloqueado: el aviso volverá a salir, no es grave
  }
}

/** Quién está mirando: el ID del cliente, el rol y nombre del personal, o "invitado". */
export function overlayViewerKey(session: { loggedIn: boolean; role: string; name: string; clientId: string | null }): string {
  return session.clientId ?? (session.loggedIn ? `${session.role}:${session.name}` : 'invitado');
}
