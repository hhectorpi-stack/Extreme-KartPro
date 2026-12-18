// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { DEMO_CLIENT_IDS, createInitialAppData } from './data/demoData';
import { ROLE_CONFIGS, allowedScreens } from './data/roles';
import { STORE_KEY } from './state/storage';
import type { AuthSession, ScreenId, UserRole } from './types';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

const SESSIONS: Array<{ label: string; session: AuthSession }> = [
  { label: 'invitado', session: { loggedIn: false, name: 'Invitado', contact: '', role: 'cliente', clientId: null } },
  { label: 'cliente', session: { loggedIn: true, name: 'Carlos Mendoza', contact: '', role: 'cliente', clientId: DEMO_CLIENT_IDS.carlos } },
  ...(['operador', 'gerente', 'admin', 'developer'] as UserRole[]).map((role) => ({
    label: role,
    session: { loggedIn: true, name: `Prueba ${role}`, contact: '', role, clientId: null },
  })),
];

beforeAll(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  // Sin red en las pruebas: las tasas usan el respaldo guardado.
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('sin red'))));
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
});

afterEach(() => {
  vi.restoreAllMocks();
});

async function renderScreen(session: AuthSession, screen: ScreenId) {
  localStorage.clear();
  localStorage.setItem(STORE_KEY, JSON.stringify({ ...createInitialAppData(new Date()), session }));
  window.history.replaceState(null, '', `/?tab=${screen}`);

  const errors: unknown[] = [];
  const consoleError = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => errors.push(args));
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host, { onUncaughtError: (e) => errors.push(e), onCaughtError: (e) => errors.push(e) });

  await act(async () => {
    root.render(<App />);
  });
  // Deja cargar las pantallas diferidas (lazy) y los efectos iniciales.
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }

  const text = host.textContent ?? '';
  await act(async () => root.unmount());
  host.remove();
  consoleError.mockRestore();
  return { text, errors };
}

describe('cada pantalla abre sin errores para cada rol', () => {
  for (const { label, session } of SESSIONS) {
    const screens = [...allowedScreens(ROLE_CONFIGS[session.role])];
    it.each(screens)(`${label}: %s`, async (screen) => {
      const { text, errors } = await renderScreen(session, screen);
      expect(errors).toEqual([]);
      expect(text.length).toBeGreaterThan(50);
    });
  }
});

describe('tarjeta de miembro', () => {
  it('el inicio del cliente muestra su nombre, su ID y la tarjeta de sellos', async () => {
    const { text, errors } = await renderScreen(SESSIONS[1].session, 'inicio');
    expect(errors).toEqual([]);
    expect(text).toContain(`ID: ${DEMO_CLIENT_IDS.carlos}`);
    expect(text).toContain('Carlos Mendoza');
    expect(text).not.toMatch(/sumar sello/i);
  });
});
