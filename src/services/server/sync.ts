import type { AppData } from '../../state/types';
import type { AuthSession, ExchangeRates } from '../../types';
import { OfflineError, type ApiReply, type Json } from './api';
import type { PendingCommand } from './replay';

/**
 * Sincronización con el servidor.
 *
 * Cada cambio se aplica al instante en el teléfono y entra en una cola guardada
 * (sobrevive a cerrar la app). La cola se envía en orden; si no hay red se reintenta
 * con espera creciente. Cada respuesta trae la vista del servidor (lo que le toca ver
 * a esta sesión), que reemplaza a la local con los cambios pendientes aplicados encima.
 */

export interface ServerView {
  version: number;
  session: AuthSession;
  rates: ExchangeRates;
  data: AppData;
}

export interface OutboxItem extends PendingCommand {
  at: number;
  tries: number;
}

export interface SyncStatus {
  /** Hubo respuesta del servidor en el último intento. */
  online: boolean;
  /** Cambios en cola sin confirmar. */
  pending: number;
  /** Ya llegó al menos una vista del servidor. */
  ready: boolean;
}

export interface SyncHandlers {
  onView: (view: ServerView, pending: readonly OutboxItem[]) => void;
  onRejected: (item: OutboxItem, error: string) => void;
  onSessionExpired: () => void;
  onStatus: (status: SyncStatus) => void;
}

type MiniStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SyncOptions {
  call: (body: Json) => Promise<ApiReply>;
  storage?: MiniStorage | null;
  /** Esperas entre reintentos (ms). */
  retryDelays?: number[];
  schedule?: (fn: () => void, ms: number) => () => void;
}

export const OUTBOX_KEY = 'ekp_outbox_v1';
/** Errores del servidor (5xx) seguidos antes de descartar un cambio. */
const MAX_SERVER_ERRORS = 5;
const DEFAULT_DELAYS = [2_000, 5_000, 15_000, 30_000, 60_000];

const isRecord = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

export function isServerView(body: unknown): body is ServerView {
  return isRecord(body) && typeof body.version === 'number' && isRecord(body.data) && isRecord(body.session) && isRecord(body.rates);
}

function errorText(body: Json, fallback: string): string {
  return typeof body.error === 'string' && body.error ? body.error : fallback;
}

function defaultStorage(): MiniStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function loadOutbox(storage: MiniStorage | null): OutboxItem[] {
  try {
    const raw = storage?.getItem(OUTBOX_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is OutboxItem =>
        isRecord(x) && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.args) && typeof x.seed === 'string'
    ).map((x) => ({ ...x, at: Number(x.at) || Date.now(), tries: Number(x.tries) || 0 }));
  } catch {
    return [];
  }
}

export type ServerSync = ReturnType<typeof createServerSync>;

export function createServerSync(opts: SyncOptions, handlers: SyncHandlers) {
  const storage = opts.storage === undefined ? defaultStorage() : opts.storage;
  const delays = opts.retryDelays ?? DEFAULT_DELAYS;
  const schedule =
    opts.schedule ??
    ((fn: () => void, ms: number) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    });

  let outbox = loadOutbox(storage);
  let version = -1;
  let online = true;
  let ready = false;
  let flushing: Promise<void> | null = null;
  let cancelRetry: (() => void) | null = null;
  let cancelRefresh: (() => void) | null = null;
  let retryStep = 0;

  const status = () => handlers.onStatus({ online, pending: outbox.length, ready });

  const persist = () => {
    try {
      if (outbox.length > 0) storage?.setItem(OUTBOX_KEY, JSON.stringify(outbox));
      else storage?.removeItem(OUTBOX_KEY);
    } catch {
      // sin almacenamiento: la cola vive mientras la app esté abierta
    }
  };

  /** `force`: vista de otra sesión (entrar o salir), se toma aunque su versión no sea más nueva. */
  function applyView(view: ServerView, force = false): void {
    if (!force && view.version < version) return;
    version = view.version;
    ready = true;
    handlers.onView(view, outbox);
    status();
  }

  function scheduleRetry(): void {
    if (cancelRetry) return;
    const wait = delays[Math.min(retryStep, delays.length - 1)];
    retryStep++;
    cancelRetry = schedule(() => {
      cancelRetry = null;
      void flush();
    }, wait);
  }

  async function runFlush(): Promise<void> {
    while (outbox.length > 0) {
      const item = outbox[0];
      let res: ApiReply;
      try {
        res = await opts.call({ op: 'command', id: item.id, name: item.name, args: item.args, seed: item.seed });
      } catch (err) {
        if (!(err instanceof OfflineError)) throw err;
        online = false;
        status();
        scheduleRetry();
        return;
      }
      online = true;

      if (res.status >= 500 || res.status === 429) {
        item.tries++;
        if (item.tries < MAX_SERVER_ERRORS) {
          persist();
          status();
          scheduleRetry();
          return;
        }
        outbox.shift();
        persist();
        handlers.onRejected(item, errorText(res.body, 'El servidor no pudo guardar este cambio.'));
        continue;
      }

      retryStep = 0;
      outbox.shift();
      persist();

      if (res.body.sessionExpired === true) {
        // Lo que quedaba en cola era de la sesión vencida: no se envía con otra.
        outbox = [];
        persist();
        handlers.onSessionExpired();
        status();
        await refresh(true);
        return;
      }

      if (res.body.ok === false) handlers.onRejected(item, errorText(res.body, 'El servidor rechazó el cambio.'));
      else if (isRecord(res.body.result) && res.body.result.ok === false) {
        handlers.onRejected(item, errorText(res.body.result, 'El servidor rechazó el cambio.'));
      }
      if (isServerView(res.body)) applyView(res.body);
      else status();
    }
  }

  function flush(): Promise<void> {
    flushing ??= runFlush().finally(() => {
      flushing = null;
    });
    return flushing;
  }

  /** Pide la vista actual. Con cambios en cola, primero los envía (cada respuesta ya trae la vista). */
  async function refresh(force = false): Promise<void> {
    if (outbox.length > 0) return flush();
    let res: ApiReply;
    try {
      res = await opts.call({ op: 'view' });
    } catch (err) {
      if (!(err instanceof OfflineError)) throw err;
      online = false;
      status();
      return;
    }
    online = true;
    if (res.body.sessionExpired === true) {
      handlers.onSessionExpired();
      force = true;
    }
    // Si mientras tanto se encoló un cambio, su respuesta traerá una vista más nueva.
    if (isServerView(res.body) && (force || (!flushing && outbox.length === 0))) applyView(res.body, force);
    else status();
  }

  return {
    enqueue(cmd: PendingCommand): void {
      outbox.push({ ...cmd, at: Date.now(), tries: 0 });
      persist();
      status();
      void flush();
    },
    flush,
    refresh,
    applyView,
    /** Llegó un aviso en tiempo real: si es más nuevo que lo que hay, se pide la vista. */
    notifyVersion(next: number): void {
      if (next <= version || cancelRefresh) return;
      cancelRefresh = schedule(() => {
        cancelRefresh = null;
        void refresh();
      }, 250);
    },
    pending: (): readonly OutboxItem[] => outbox,
    /** Descarta la cola (al cerrar sesión sin conexión). Devuelve cuántos cambios se perdieron. */
    clear(): number {
      const n = outbox.length;
      outbox = [];
      persist();
      status();
      return n;
    },
    status: (): SyncStatus => ({ online, pending: outbox.length, ready }),
    dispose(): void {
      cancelRetry?.();
      cancelRefresh?.();
      cancelRetry = null;
      cancelRefresh = null;
    },
  };
}
