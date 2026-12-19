import { createCleanBusinessData, createInitialAppData } from '../../data/demoData';
import { loadCachedRates } from '../currencyService';
import { parseAppData } from '../../state/storage';
import { GUEST_SESSION, type AppData } from '../../state/types';
import type { AppMessage, CurrencyCode, ExchangeRates } from '../../types';
import { replayPending, type PendingCommand } from './replay';
import { isServerView, type ServerView } from './sync';

/**
 * Lo que el teléfono guarda en modo servidor: la última vista recibida (para abrir
 * al instante y sin red) y qué avisos generales marcó como leídos este teléfono.
 * No toca los datos del modo sin servidor, que quedan para poder subirlos.
 */

const VIEW_KEY = 'ekp_server_view_v1';
const READ_ALL_KEY = 'ekp_read_all_v1';
const READ_ALL_MAX = 400;

export function loadCachedView(): ServerView | null {
  try {
    const raw = localStorage.getItem(VIEW_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isServerView(parsed)) return null;
    const data = parseAppData(JSON.stringify(parsed.data));
    return data ? { ...parsed, data } : null;
  } catch {
    return null;
  }
}

export function saveCachedView(view: ServerView): void {
  try {
    localStorage.setItem(VIEW_KEY, JSON.stringify(view));
  } catch {
    // sin espacio: se vuelve a pedir al abrir
  }
}

/** Al cerrar sesión: que la copia de lo que veía el personal no quede en el teléfono. */
export function clearCachedView(): void {
  try {
    localStorage.removeItem(VIEW_KEY);
  } catch {
    // nada
  }
}

function loadReadAll(): Set<string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(READ_ALL_KEY) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Avisos para todos («all») que este teléfono marcó como leídos. */
export function rememberReadAll(ids: string[]): void {
  if (ids.length === 0) return;
  const set = loadReadAll();
  for (const id of ids) set.add(id);
  try {
    localStorage.setItem(READ_ALL_KEY, JSON.stringify([...set].slice(-READ_ALL_MAX)));
  } catch {
    // se volverán a ver como nuevos
  }
}

export function applyLocalReads(messages: AppMessage[]): AppMessage[] {
  const set = loadReadAll();
  if (set.size === 0) return messages;
  return messages.map((m) => (m.audience === 'all' && !m.read && set.has(m.id) ? { ...m, read: true } : m));
}

/** Estado que ve la app: la vista del servidor + lo local + los cambios en camino. */
export function stateFromView(view: ServerView, pending: readonly PendingCommand[], displayCurrency: CurrencyCode): AppData {
  const base: AppData = {
    ...view.data,
    session: view.session,
    displayCurrency,
    messages: applyLocalReads(view.data.messages),
  };
  return replayPending(base, view.rates, pending);
}

/** Primera vez sin datos del servidor: negocio vacío como invitado mientras llega la vista. */
export function placeholderState(): AppData {
  return { ...createInitialAppData(), ...createCleanBusinessData(), demoMode: false, session: GUEST_SESSION };
}

export function initialServerRates(view: ServerView | null): ExchangeRates {
  return view?.rates ?? loadCachedRates();
}
