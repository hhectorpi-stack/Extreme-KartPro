import type { SupabaseClient } from '@supabase/supabase-js';
import { API_URL, SERVER_KEY, SERVER_URL } from './config';

/**
 * Conexión con la función `api` de Supabase.
 * - Personal: token que entrega el servidor al validar el PIN (cabecera x-ekp-staff).
 * - Cliente: sesión de Supabase Auth con su teléfono (código por SMS).
 * - Invitado: sin credenciales.
 * supabase-js se carga aparte y solo cuando hace falta (código por SMS, tiempo real).
 */

export type Json = Record<string, unknown>;
export interface ApiReply {
  status: number;
  body: Json;
}

export class OfflineError extends Error {
  constructor() {
    super('Sin conexión con el servidor.');
    this.name = 'OfflineError';
  }
}

const STAFF_TOKEN_KEY = 'ekp_staff_token_v1';
const AUTH_STORAGE_KEY = 'ekp_auth_v1';
const TIMEOUT_MS = 15_000;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export const staffToken = {
  get: (): string | null => read(STAFF_TOKEN_KEY),
  set(token: string | null): void {
    try {
      if (token) localStorage.setItem(STAFF_TOKEN_KEY, token);
      else localStorage.removeItem(STAFF_TOKEN_KEY);
    } catch {
      // sin almacenamiento: la sesión dura hasta cerrar la pestaña
    }
  },
};

let supabasePromise: Promise<SupabaseClient> | null = null;

export function getSupabase(): Promise<SupabaseClient> {
  supabasePromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(SERVER_URL, SERVER_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: AUTH_STORAGE_KEY },
    })
  );
  return supabasePromise;
}

/** ¿Hay una sesión de cliente guardada? (sin cargar supabase-js si no la hay). */
export function hasClientSession(): boolean {
  return !!read(AUTH_STORAGE_KEY);
}

async function clientJwt(): Promise<string | null> {
  if (!hasClientSession()) return null;
  try {
    const sb = await getSupabase();
    const { data } = await sb.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function signOutClient(): Promise<void> {
  if (!hasClientSession()) return;
  try {
    const sb = await getSupabase();
    await sb.auth.signOut({ scope: 'local' });
  } catch {
    // se borra igual la copia local
  }
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // nada
  }
}

/** POST a la función. Lanza OfflineError si no hay red; cualquier respuesta HTTP vuelve como { status, body }. */
export async function callApi(body: Json): Promise<ApiReply> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: SERVER_KEY };
  const staff = staffToken.get();
  if (staff) headers['x-ekp-staff'] = staff;
  else {
    const jwt = await clientJwt();
    if (jwt) headers.Authorization = `Bearer ${jwt}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(API_URL, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal });
  } catch {
    throw new OfflineError();
  } finally {
    clearTimeout(timer);
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // cuerpo vacío o no JSON
  }
  const parsed = typeof json === 'object' && json !== null && !Array.isArray(json) ? (json as Json) : {};
  if (!res.ok && typeof parsed.error !== 'string') parsed.error = 'El servidor no respondió bien. Intenta de nuevo.';
  if (!res.ok) parsed.ok = false;
  return { status: res.status, body: parsed };
}

/** Aviso en tiempo real «hay versión nueva» (sin datos). Devuelve cómo dejar de escuchar. */
export async function subscribeToChanges(onVersion: (version: number) => void): Promise<() => void> {
  try {
    const sb = await getSupabase();
    const channel = sb
      .channel('ekp-state')
      .on('broadcast', { event: 'changed' }, (msg) => {
        const version = Number((msg.payload as { version?: unknown } | undefined)?.version);
        if (Number.isFinite(version)) onVersion(version);
      })
      .subscribe();
    return () => {
      void sb.removeChannel(channel);
    };
  } catch {
    return () => undefined;
  }
}

/** Teléfono en formato internacional (+584145550101) para el código por SMS. */
export function toE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, '').replace(/^00/, '');
  if (digits.length < 11 || digits.length > 15 || digits.startsWith('0')) return null;
  return `+${digits}`;
}
