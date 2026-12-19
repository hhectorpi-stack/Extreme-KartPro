// @vitest-environment jsdom
/**
 * La app completa en modo servidor: la red se simula llamando al núcleo real del
 * servidor con almacenamiento en memoria (sin Supabase ni internet).
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { handle, type Identity, type ServerEnv } from './server/core';
import { createMemoryStore } from './server/memoryStore';
import type { AppData } from './state/types';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

// Tiempo real: canal que no hace nada (la prueba pide la vista ella misma).
vi.mock('@supabase/supabase-js', () => {
  const channel = { on: () => channel, subscribe: () => channel };
  return {
    createClient: () => ({
      channel: () => channel,
      removeChannel: async () => undefined,
      auth: { getSession: async () => ({ data: { session: null } }), signOut: async () => ({ error: null }) },
    }),
  };
});

const API = 'https://demo.supabase.co/functions/v1/api';
const mem = createMemoryStore();
const env: ServerEnv = { store: mem.store, now: () => new Date(), fetchRates: async () => ({}) };
const requests: Array<Record<string, unknown>> = [];
let offline = false;

function headerOf(init: RequestInit | undefined, name: string): string | null {
  const h = init?.headers as Record<string, string> | undefined;
  return h?.[name] ?? null;
}

beforeAll(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  vi.stubEnv('VITE_SUPABASE_URL', 'https://demo.supabase.co');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'clave-publica-de-prueba');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url !== API || offline) throw new TypeError('sin red');
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      requests.push(body);
      const token = headerOf(init, 'x-ekp-staff');
      const identity: Identity = token ? { kind: 'staffToken', token } : { kind: 'guest' };
      const res = await handle(env, { identity, ip: '10.1.1.1', body });
      return { ok: res.status < 400, status: res.status, json: async () => JSON.parse(JSON.stringify(res.body)) };
    })
  );
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  window.scrollTo = (() => undefined) as typeof window.scrollTo;
  localStorage.clear();
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function settle(rounds = 6) {
  for (let i = 0; i < rounds; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

function button(host: HTMLElement, text: string | RegExp): HTMLButtonElement {
  const found = [...host.querySelectorAll('button')].find((b) =>
    typeof text === 'string' ? b.textContent?.trim() === text : text.test(b.textContent ?? '')
  );
  if (!found) throw new Error(`No hay botón «${String(text)}». Pantalla: ${host.textContent?.slice(0, 400)}`);
  return found;
}

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

async function serverData(): Promise<AppData> {
  const row = await mem.store.loadState();
  return row!.data as AppData;
}

describe('modo servidor', () => {
  let root: Root;
  let host: HTMLDivElement;
  const errors: unknown[] = [];

  it('el invitado ve los datos que manda el servidor', async () => {
    window.history.replaceState(null, '', '/');
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => errors.push(args));
    const { App } = await import('./App');
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host, { onUncaughtError: (e) => errors.push(e), onCaughtError: (e) => errors.push(e) });
    await act(async () => root.render(<App />));
    await settle();

    expect(requests.some((r) => r.op === 'view')).toBe(true);
    expect(host.textContent).toContain('Crea tu tarjeta de miembro');
    expect(errors).toEqual([]);
  });

  it('el administrador crea su PIN en el servidor y entra', async () => {
    await act(async () => button(host, /^Entrar/).click());
    await settle();
    await act(async () => button(host, 'Personal').click());
    await settle();
    await act(async () => button(host, 'Admin').click());
    await settle();
    expect(host.textContent).toContain('Primer uso: crea el PIN del administrador');

    await act(async () => {
      type(host.querySelector<HTMLInputElement>('#staff-name')!, 'Dueño');
      type(host.querySelector<HTMLInputElement>('#staff-pin')!, '2468');
      type(host.querySelector<HTMLInputElement>('#staff-pin2')!, '2468');
    });
    await act(async () => button(host, 'Crear PIN y entrar').click());
    await settle();

    expect(localStorage.getItem('ekp_staff_token_v1')).toMatch(/^[0-9a-f]{64}$/);
    expect((await mem.store.getPins()).admin).toBeTruthy();
    expect((await serverData()).auditLog.some((e) => e.action === 'Creó PIN de administrador' && e.actorName === 'Dueño')).toBe(true);
    expect(host.textContent).not.toContain('Crea tu tarjeta de miembro');
    expect(errors).toEqual([]);
  });

  it('un cambio se ve al instante, se encola sin red y llega al servidor al volver la señal', async () => {
    window.history.replaceState(null, '', '/');
    const before = (await serverData()).messages.filter((m) => m.audience === 'staff' && !m.read).length;
    expect(before).toBeGreaterThan(0);

    offline = true;
    // Mensajes del personal: «Leer todo» es un comando del servidor.
    const { App } = await import('./App');
    await act(async () => root.unmount());
    root = createRoot(host);
    window.history.replaceState(null, '', '/?tab=mensajes');
    await act(async () => root.render(<App />));
    await settle();
    await act(async () => button(host, /Leer todo/).click());
    await settle();

    expect(host.textContent).toContain('Sin conexión con el servidor');
    expect(JSON.parse(localStorage.getItem('ekp_outbox_v1') ?? '[]')).toHaveLength(1);
    expect((await serverData()).messages.filter((m) => m.audience === 'staff' && !m.read)).toHaveLength(before);

    offline = false;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await settle();

    expect(localStorage.getItem('ekp_outbox_v1')).toBeNull();
    expect((await serverData()).messages.filter((m) => m.audience === 'staff' && !m.read)).toHaveLength(0);
    expect(host.textContent).not.toContain('Sin conexión con el servidor');
    await act(async () => root.unmount());
    host.remove();
  });
});
