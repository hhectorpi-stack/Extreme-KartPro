// @vitest-environment jsdom
// Demo pública: a los 4 minutos de uso invita a ver el panel con una cuenta de administrador de prueba.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const QUESTION = '¿Te gustaría explorar el panel administrativo?';
const MIN = 60_000;
let host: HTMLDivElement;
let root: Root | null = null;

async function open(demo: boolean) {
  vi.resetModules();
  vi.stubEnv('VITE_PUBLIC_DEMO', demo ? '1' : '');
  const { App } = await import('./App');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<App />));
}

async function close() {
  await act(async () => root?.unmount());
  root = null;
  host.remove();
}

const pass = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const button = (label: string) =>
  Array.from(host.querySelectorAll('button')).find((b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label);
const click = (label: string) => act(async () => button(label)!.click());
const session = () => JSON.parse(localStorage.getItem('ekp_app_state_v5') ?? '{}').session;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('sin red'))));
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  window.scrollTo = (() => undefined) as typeof window.scrollTo;
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

afterEach(async () => {
  if (root) await close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('invitación al panel en la demo pública', () => {
  it('aparece a los 4 minutos, aunque se recargue a la mitad, y entra como administrador', async () => {
    await open(true);
    expect(host.textContent).toContain('Jhonatan Gonzalez');
    await pass(2 * MIN);
    await close();
    await open(true);
    await pass(2 * MIN - 5000);
    expect(host.textContent).not.toContain(QUESTION);
    await pass(6000);
    expect(host.textContent).toContain(QUESTION);

    await click('Explorar');
    await pass(1000);
    expect(session()).toMatchObject({ loggedIn: true, role: 'admin', name: 'Administrador de prueba' });
    expect(host.textContent).not.toContain(QUESTION);
    expect(host.textContent).toContain('Panel');
  }, 20_000);

  it('quien ya había abierto la demo ve al cliente con su nombre nuevo', async () => {
    const { createInitialAppData } = await import('./data/demoData');
    const old = JSON.stringify(createInitialAppData(new Date())).split('Jhonatan Gonzalez').join('Carlos Mendoza');
    localStorage.setItem('ekp_app_state_v5', old);
    await open(true);
    expect(host.textContent).toContain('Jhonatan Gonzalez');
    expect(host.textContent).not.toContain('Carlos');
  }, 20_000);

  it('si se cierra, no vuelve a salir', async () => {
    await open(true);
    await pass(4 * MIN + 1000);
    await click('Cerrar aviso');
    expect(host.textContent).not.toContain(QUESTION);
    await close();
    await open(true);
    await pass(5 * MIN);
    expect(host.textContent).not.toContain(QUESTION);
    expect(session().role).toBe('cliente');
  }, 20_000);

  it('el botón de la web pasa a la cuenta admin y vuelve a la de cliente', async () => {
    await open(true);
    await click('Pasar a cuenta admin');
    await pass(1000);
    expect(session()).toMatchObject({ loggedIn: true, role: 'admin', name: 'Administrador de prueba' });
    expect(host.textContent).toContain('Panel');
    await click('Volver a cuenta cliente');
    await pass(1000);
    expect(session()).toMatchObject({ loggedIn: true, role: 'cliente', name: 'Jhonatan Gonzalez' });
    expect(button('Pasar a cuenta admin')).toBeTruthy();
    // Ya conoce el panel: la invitación de los 4 minutos sobra.
    await pass(5 * MIN);
    expect(host.textContent).not.toContain(QUESTION);
  }, 20_000);

  it('en una computadora, «Ver en teléfono» lleva al panel móvil y se puede volver', async () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes('min-width: 1024px'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
    const phonePanel = () => Array.from(host.querySelectorAll('[role="tab"]')).some((t) => t.textContent === 'Caja');
    await open(true);
    await click('Pasar a cuenta admin');
    await pass(1000);
    await click('Bitácora de cambios');
    await pass(1000);
    await click('Ver en teléfono');
    await pass(1000);
    expect(phonePanel()).toBe(true);
    expect(button('Bitácora de cambios')).toBeUndefined();
    await click('Ver en computadora');
    await pass(1000);
    expect(phonePanel()).toBe(false);
    expect(button('Bitácora de cambios')).toBeTruthy();
  }, 20_000);

  it('el botón no sale en la app instalada', async () => {
    window.matchMedia = ((query: string) => ({ matches: query.includes('standalone'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
    await open(true);
    expect(host.textContent).toContain('Jhonatan Gonzalez');
    expect(button('Pasar a cuenta admin')).toBeUndefined();
  }, 20_000);

  it('en la app real no existe: ni botón, ni aviso, ni entrada sin PIN', async () => {
    await open(false);
    expect(button('Pasar a cuenta admin')).toBeUndefined();
    await pass(6 * MIN);
    expect(host.textContent).not.toContain(QUESTION);
    const { createActions } = await import('./context/createActions');
    const { createInitialAppData } = await import('./data/demoData');
    const dispatch = vi.fn();
    const state = createInitialAppData(new Date());
    const actions = createActions({ getState: () => state, dispatch } as unknown as Parameters<typeof createActions>[0]);
    expect(actions.enterDemoAdmin().ok).toBe(false);
    expect(actions.enterDemoClient().ok).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
  }, 20_000);
});
