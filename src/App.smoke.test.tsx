// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { DEMO_CLIENT_IDS, createInitialAppData } from './data/demoData';
import { ROLE_CONFIGS, allowedScreens } from './data/roles';
import { TOUR_STEPS } from './presentation/tourSteps';
import { STORE_KEY } from './state/storage';
import type { AppData } from './state/types';
import type { AuthSession, ScreenId, UserRole } from './types';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}

const SESSIONS: Array<{ label: string; session: AuthSession }> = [
  { label: 'invitado', session: { loggedIn: false, name: 'Invitado', contact: '', role: 'cliente', clientId: null } },
  { label: 'cliente', session: { loggedIn: true, name: 'Jhonatan Gonzalez', contact: '', role: 'cliente', clientId: DEMO_CLIENT_IDS.jhonatan } },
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

async function renderScreen(session: AuthSession, screen: ScreenId, patch: Partial<AppData> = {}) {
  localStorage.clear();
  localStorage.setItem(STORE_KEY, JSON.stringify({ ...createInitialAppData(new Date()), session, ...patch }));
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
    expect(text).toContain(`ID ${DEMO_CLIENT_IDS.jhonatan}`);
    expect(text).toContain('Jhonatan Gonzalez');
    expect(text).not.toMatch(/sumar sello/i);
    // Sin chip, sin nivel en la tarjeta, sin tarjetas de puntos debajo ni el texto de los sellos.
    expect(text).not.toMatch(/Turbo|Cada servicio pagado|puntos/i);
    expect(text).toContain('Reserva hoy cualquier servicio con');
  });
});

const sessionOf = (label: string) => SESSIONS.find((s) => s.label === label)!.session;

describe('premios (apagados por defecto)', () => {
  it('apagados: el cliente no ve Premios y el enlace directo vuelve al inicio', async () => {
    const { text, errors } = await renderScreen(sessionOf('cliente'), 'fidelidad');
    expect(errors).toEqual([]);
    expect(text).toContain('Tu tarjeta Extreme');
    expect(text).not.toMatch(/Canjear/i);
  });

  it('encendidos: la pantalla de premios abre para el cliente', async () => {
    const { text, errors } = await renderScreen(sessionOf('cliente'), 'fidelidad', { features: { rewards: true } });
    expect(errors).toEqual([]);
    expect(text).not.toContain('Tu tarjeta Extreme');
  });

  it.each(['operador', 'gerente', 'admin', 'developer'])('%s con premios encendidos abre todas sus pantallas', async (label) => {
    const session = sessionOf(label);
    for (const screen of allowedScreens(ROLE_CONFIGS[session.role], { rewards: true })) {
      const { errors } = await renderScreen(session, screen, { features: { rewards: true } });
      expect(errors, screen).toEqual([]);
    }
  });
});

describe('panel por módulos', () => {
  it('el admin ve el panel por secciones, sin "Control total" ni ajustes manuales', async () => {
    const { text, errors } = await renderScreen(sessionOf('admin'), 'dashboard');
    expect(errors).toEqual([]);
    for (const section of ['Operación del día', 'Negocio', 'Marketing', 'Control']) expect(text).toContain(section);
    expect(text).toContain('Premios');
    expect(text).not.toMatch(/Control total/i);
  });

  it('las tasas: el admin no ve ajustes manuales, el desarrollador sí', async () => {
    const admin = await renderScreen(sessionOf('admin'), 'tasas');
    expect(admin.errors).toEqual([]);
    expect(admin.text).not.toContain('Ajustes manuales');
    const dev = await renderScreen(sessionOf('developer'), 'tasas');
    expect(dev.errors).toEqual([]);
    expect(dev.text).toContain('Ajustes manuales');
  });

  it('Clientes: un solo listado con filtro de morosos y al día', async () => {
    const { text, errors } = await renderScreen(sessionOf('admin'), 'clientes');
    expect(errors).toEqual([]);
    expect(text).toContain('Morosos');
    expect(text).toContain('Al día');
    expect(text).not.toContain('Clientes y morosos');
  });
});

describe('cola del cliente', () => {
  it('solo dice cuántos vehículos tiene delante, sin datos de otros vehículos', async () => {
    const data = createInitialAppData(new Date());
    const { text, errors } = await renderScreen(sessionOf('cliente'), 'cola');
    expect(errors).toEqual([]);
    expect(text).toMatch(/delante de ti|Tu vehículo está en la bahía/);
    const others = data.bookings.filter((b) => b.clientId !== DEMO_CLIENT_IDS.jhonatan && b.plate);
    expect(others.length).toBeGreaterThan(0);
    for (const b of others) expect(text, b.plate).not.toContain(b.plate!);
  });
});

describe('reservar', () => {
  it('al cliente no se le piden métodos de pago', async () => {
    const { text, errors } = await renderScreen(sessionOf('cliente'), 'reservas');
    expect(errors).toEqual([]);
    expect(text).toContain('El pago se hace en caja');
    expect(text).not.toMatch(/PIX \(Reais\)|Zelle|Pago Móvil/);
  });
});

describe('precios en reais', () => {
  // «$ 12» o «Bs. 1.234» fuera de «R$»: precios en otra moneda.
  const OTHER_CURRENCY = /(?<!R)\$\s?\d|Bs\.\s?\d/;

  it.each(['inicio', 'servicios', 'reservas', 'tienda'] as ScreenId[])('el cliente ve %s solo en R$', async (screen) => {
    const { text, errors } = await renderScreen(sessionOf('cliente'), screen);
    expect(errors).toEqual([]);
    expect(text).toMatch(/R\$\s?\d/);
    expect(text).not.toMatch(OTHER_CURRENCY);
  });

  it('el admin ve el panel, clientes y caja solo en R$', async () => {
    for (const screen of ['dashboard', 'clientes', 'operaciones'] as ScreenId[]) {
      const { text, errors } = await renderScreen(sessionOf('admin'), screen);
      expect(errors, screen).toEqual([]);
      expect(text, screen).not.toMatch(OTHER_CURRENCY);
    }
  });

  it('al cobrar, el monto en Bs. aparece solo cuando se elige un método en Bs.', async () => {
    localStorage.clear();
    localStorage.setItem(STORE_KEY, JSON.stringify({ ...createInitialAppData(new Date()), session: sessionOf('admin') }));
    window.history.replaceState(null, '', '/?tab=dashboard');
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const tick = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));
    const click = async (label: string) => {
      for (let i = 0; i < 20 && !findButton(label); i++) await tick();
      const b = findButton(label);
      expect(b, label).toBeTruthy();
      await act(async () => b!.click());
      await tick();
    };
    const findButton = (label: string) => Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes(label));
    await act(async () => root.render(<App />));
    await click('Cobrar');
    await click('Confirmar pago');
    const dialog = () => document.querySelector('[role="dialog"]')?.textContent ?? '';
    await click('Efectivo R$');
    expect(dialog()).not.toMatch(OTHER_CURRENCY);
    await click('Pago Móvil Bs.');
    expect(dialog()).toContain('A cobrar en Pago Móvil Bs.');
    expect(dialog()).toMatch(/Bs\.\s?\d/);
    await click('Zelle / USDT');
    expect(dialog()).toMatch(/(?<!R)\$\s?\d/);
    await act(async () => root.unmount());
    host.remove();
  });
});

describe('tarjeta de puntos', () => {
  it('con premios apagados no aparece; encendidos muestra los puntos canjeables', async () => {
    const off = await renderScreen(sessionOf('cliente'), 'inicio');
    expect(off.text).not.toContain('puntos canjeables');
    expect(off.text).not.toMatch(/Titular/i);
    const on = await renderScreen(sessionOf('cliente'), 'inicio', { features: { rewards: true } });
    expect(on.errors).toEqual([]);
    expect(on.text).toContain('puntos canjeables');
  });
});

describe('presentación guiada', () => {
  const wait = (ms: number) =>
    act(async () => {
      await new Promise((r) => setTimeout(r, ms));
    });

  it('recorre todos los pasos sin errores y al salir deja los datos reales como estaban', async () => {
    localStorage.clear();
    // Sesión real de visitante: no corre alertas automáticas, así lo guardado solo cambiaría si la demo se filtrara.
    localStorage.setItem(STORE_KEY, JSON.stringify({ ...createInitialAppData(new Date()), session: SESSIONS[0].session }));
    window.history.replaceState(null, '', '/?presentacion=1');
    const demoJhonatan = createInitialAppData(new Date()).clients.find((c) => c.id === DEMO_CLIENT_IDS.jhonatan)!;

    const errors: unknown[] = [];
    const consoleError = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => errors.push(args));
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host, { onUncaughtError: (e) => errors.push(e), onCaughtError: (e) => errors.push(e) });
    await act(async () => {
      root.render(<App />);
    });
    await wait(60);
    const saved = localStorage.getItem(STORE_KEY);

    const title = () => document.getElementById('tour-title')?.textContent;
    const button = (label: string) =>
      Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim().startsWith(label));
    const overlayDialogs = () => host.querySelectorAll('[role="dialog"][aria-label="Llavero oficial Extreme Kart Pro"]').length;
    const stackSize = () => host.querySelector('[data-overlays]')?.getAttribute('data-overlays');

    expect(TOUR_STEPS.length).toBeGreaterThanOrEqual(12);
    for (let i = 0; i < TOUR_STEPS.length; i++) {
      const step = TOUR_STEPS[i];
      expect(title()).toBe(step.title);
      expect(host.textContent).toContain(`Paso ${i + 1} de ${TOUR_STEPS.length}`);
      if (step.target) {
        // El elemento que se explica existe en la pantalla de ese paso (las pantallas del personal cargan aparte).
        for (let t = 0; t < 40 && !host.querySelector(`[data-tour="${step.target}"]`); t++) await wait(50);
        expect(host.querySelector(`[data-tour="${step.target}"]`), step.id).not.toBeNull();
      }
      if (step.id === 'sello') {
        const card = host.querySelector('[aria-label^="Tarjeta de miembro de Jhonatan"]');
        expect(card?.getAttribute('aria-label')).toContain(`${demoJhonatan.stamps + 1} de 10 sellos`);
      }
      if (step.id === 'avisos-cliente') {
        expect(overlayDialogs()).toBe(1);
        expect(stackSize()).toBe('3');
        // Ir y volver no duplica ni deja avisos colgados.
        await act(async () => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
        });
        await wait(30);
        expect(overlayDialogs()).toBe(0);
        await act(async () => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        });
        await wait(30);
        expect(overlayDialogs()).toBe(1);
        expect(stackSize()).toBe('3');
      }
      if (step.id === 'bitacora') {
        expect(overlayDialogs()).toBe(0);
        expect(host.textContent).toMatch(/aviso emergente/i);
      }
      const next = button(i === TOUR_STEPS.length - 1 ? 'Terminar' : 'Siguiente');
      expect(next, step.id).toBeTruthy();
      await act(async () => {
        next!.click();
      });
      await wait(30);
    }

    // Terminó: vuelve la sesión real y nada de la demo quedó guardado.
    expect(document.getElementById('tour-title')).toBeNull();
    expect(host.textContent).toContain('Crea tu tarjeta de miembro');
    // La presentación solo se ofrece con sesión iniciada.
    expect(host.textContent).not.toMatch(/presentación/i);
    // Ni el pago confirmado, ni los avisos, ni la bitácora de la demo llegaron a lo guardado.
    expect(JSON.parse(localStorage.getItem(STORE_KEY)!)).toEqual(JSON.parse(saved!));
    expect(errors).toEqual([]);

    await act(async () => root.unmount());
    host.remove();
    consoleError.mockRestore();
  });
});
