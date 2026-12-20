// Genera capturas de pantalla de la app para mostrar (móvil, web y presentación guiada).
//
// Uso:
//   npm run build
//   npm run preview            (en otra terminal; sirve en http://localhost:4173)
//   npm run capturas           (o: node scripts/capturas.mjs [url] [carpeta] [partes])
//                              partes: movil,web,presentacion-web,presentacion-movil (todas si se omite)
//
// Usa Chrome o Edge ya instalados (variable CHROME_PATH para otro navegador).
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { findBrowser } from './browser.mjs';

const BASE = (process.argv[2] ?? 'http://localhost:4173').replace(/\/$/, '');
const OUT = resolve(process.argv[3] ?? 'Capturas');
const ALL_PARTS = ['movil', 'web', 'presentacion-web', 'presentacion-movil'];
const PARTS = process.argv[4]?.split(',') ?? ALL_PARTS;
const STORE_KEY = 'ekp_app_state_v5';
const SEEN_KEY = 'ekp_card_seen_v1';

const executablePath = findBrowser();

const MOBILE = { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 };

const staff = (role, name) => ({ loggedIn: true, name, contact: '', role, clientId: null });
const SESSIONS = {
  invitado: { loggedIn: false, name: 'Invitado', contact: '', role: 'cliente', clientId: null },
  cliente: null, // se arma con el ID real de Jhonatan en los datos demo
  operador: staff('operador', 'Luis (Operador)'),
  gerente: staff('gerente', 'Andrea (Gerente)'),
  admin: staff('admin', 'Administrador'),
  developer: staff('developer', 'Desarrollador'),
};

const DEMO_OVERLAYS = (now) => [
  {
    id: 'ov-captura-1',
    kind: 'imagen',
    title: 'Llavero oficial Extreme Kart Pro',
    body: 'Ya disponible en recepción y en la tienda de la app.',
    imageSrc: '/images/keychain.jpeg',
    link: { type: 'pantalla', screen: 'tienda', label: 'Ver en la tienda' },
    audience: 'clientes',
    animation: 'zoom',
    createdAt: now,
    createdBy: 'Administrador',
  },
  {
    id: 'ov-captura-2',
    kind: 'texto',
    title: 'Martes de cera: 20 % OFF',
    body: 'Todos los martes, el encerado premium con 20 % de descuento mostrando tu tarjeta de miembro.',
    link: { type: 'pantalla', screen: 'reservas', label: 'Reservar mi turno' },
    audience: 'clientes',
    animation: 'deslizar',
    createdAt: now,
    createdBy: 'Administrador',
  },
  {
    id: 'ov-captura-3',
    kind: 'texto',
    title: 'Horario especial de fin de año',
    body: 'El 24 y el 31 de diciembre abrimos de 8:00 a 14:00.',
    audience: 'clientes',
    animation: 'giro',
    createdAt: now,
    createdBy: 'Administrador',
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function settle(page, ms = 700) {
  await page.evaluate(() => document.fonts?.ready);
  await sleep(ms);
}

/** Abre la app con datos demo frescos, la sesión indicada y (opcional) avisos publicados. */
async function open(page, { view = 'invitado', screen, overlays = false, seen = 'all', rewards = false }) {
  // Datos demo frescos en cada captura.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(
    ({ STORE_KEY, SEEN_KEY, sessions, view, overlays, seen, demoOverlays, rewards }) => {
      const data = JSON.parse(localStorage.getItem(STORE_KEY));
      const jhonatan = data.clients.find((c) => c.name === 'Jhonatan Gonzalez');
      data.session =
        view === 'cliente'
          ? { loggedIn: true, name: jhonatan.name, contact: jhonatan.phone, role: 'cliente', clientId: jhonatan.id }
          : sessions[view];
      data.overlays = overlays ? demoOverlays : [];
      data.features = { ...(data.features ?? {}), rewards };
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
      // Tarjeta ya vista (sin animación de entrada) o con el último sello por caer.
      const washes = seen === 'all' ? jhonatan.totalWashes : jhonatan.totalWashes - 1;
      localStorage.setItem(SEEN_KEY, JSON.stringify({ [jhonatan.id]: washes }));
      localStorage.removeItem('ekp_overlays_closed_v1');
      localStorage.setItem('ekp_notif_toast_closed_v1', '1');
    },
    { STORE_KEY, SEEN_KEY, sessions: SESSIONS, view, overlays, seen, demoOverlays: DEMO_OVERLAYS(new Date().toISOString()), rewards }
  );
  await page.goto(`${BASE}/${screen ? `?tab=${screen}` : ''}`, { waitUntil: 'networkidle0' });
  await settle(page);
}

async function shot(page, dir, name) {
  const file = join(OUT, dir, `${name}.png`);
  await page.screenshot({ path: file });
  console.log('  ✓', join(dir, `${name}.png`));
}

async function clickText(page, text, selector = 'button') {
  const ok = await page.evaluate(
    (text, selector) => {
      const el = Array.from(document.querySelectorAll(selector)).find((b) => b.textContent?.trim().includes(text));
      if (!el) return false;
      el.click();
      return true;
    },
    text,
    selector
  );
  if (!ok) throw new Error(`No encontré el botón «${text}»`);
}

async function scrollTo(page, selector) {
  await page.evaluate((selector) => {
    document.querySelector(selector)?.scrollIntoView({ block: 'start' });
  }, selector);
  await sleep(300);
}

/** Pantallas sueltas, iguales para móvil y web. */
const SCREENS = [
  { name: '01-visitante-inicio', view: 'invitado' },
  { name: '02-cliente-tarjeta-de-miembro', view: 'cliente', screen: 'inicio' },
  { name: '02c-cliente-puntos-cuando-se-encienden', view: 'cliente', screen: 'inicio', rewards: true },
  { name: '03-cliente-cola-en-vivo', view: 'cliente', screen: 'cola' },
  { name: '04-cliente-reservar', view: 'cliente', screen: 'reservas' },
  { name: '05-cliente-premios-cuando-se-encienden', view: 'cliente', screen: 'fidelidad', rewards: true },
  { name: '06-cliente-tienda', view: 'cliente', screen: 'tienda' },
  { name: '07-cliente-mensajes', view: 'cliente', screen: 'mensajes' },
  { name: '08-cliente-servicios', view: 'cliente', screen: 'servicios' },
  { name: '09-operador-cola-y-bahias', view: 'operador', screen: 'cola' },
  { name: '10-admin-inicio', view: 'admin', screen: 'inicio' },
  { name: '10b-admin-panel', view: 'admin', screen: 'dashboard' },
  { name: '10c-operador-panel', view: 'operador', screen: 'dashboard' },
  { name: '12-admin-caja-y-cupones', view: 'admin', screen: 'operaciones' },
  { name: '13-admin-clientes', view: 'admin', screen: 'clientes' },
  // Herramientas fuertes: solo existen en la web.
  { name: '14-admin-tasas-del-dia', view: 'admin', screen: 'tasas', web: true },
  { name: '14b-desarrollador-tasas-ajustes-manuales', view: 'developer', screen: 'tasas', web: true },
  { name: '15-admin-avisos-emergentes', view: 'admin', screen: 'avisos', web: true },
  { name: '11c-admin-activar-premios', view: 'admin', screen: 'premios', web: true },
  { name: '17-admin-bitacora', view: 'admin', screen: 'bitacora', web: true },
  { name: '18-desarrollador-roles-y-permisos', view: 'developer', screen: 'roles', web: true },
  { name: '19-desarrollador-sistema', view: 'developer', screen: 'sistema', web: true },
];

async function captureScreens(page, dir) {
  for (const s of SCREENS.filter((x) => !x.web || dir === 'web')) {
    await open(page, s);
    await shot(page, dir, s.name);
  }

  // Reserva: el resumen con el total en reales.
  await open(page, { view: 'cliente', screen: 'reservas' });
  await scrollTo(page, '[data-tour="booking-summary"]');
  await shot(page, dir, '04b-cliente-reservar-resumen');

  // Cobros: el módulo y la confirmación (lo único que suma sello).
  await open(page, { view: 'admin', screen: 'dashboard' });
  await clickText(page, 'Cobrar');
  await settle(page, 500);
  await shot(page, dir, '11-admin-modulo-cobros');
  await clickText(page, 'Confirmar pago');
  await settle(page, 500);
  await clickText(page, 'Pago Móvil Bs.');
  await settle(page, 300);
  await shot(page, dir, '11b-admin-confirmar-pago-en-bolivares');

  // Avisos emergentes como los ve el cliente (3 apilados).
  await open(page, { view: 'cliente', screen: 'inicio', overlays: true });
  await settle(page, 600);
  await shot(page, dir, '16-cliente-aviso-emergente-imagen');
  await page.keyboard.press('Escape');
  await settle(page, 700);
  await shot(page, dir, '16b-cliente-aviso-emergente-texto');

  // El sello cayendo en la tarjeta.
  await open(page, { view: 'cliente', screen: 'inicio', seen: 'one-less' });
  await shot(page, dir, '02b-cliente-sello-nuevo');

  if (dir === 'web') return; // en la web el menú siempre está a la vista
  // Caja y menú del administrador en el teléfono.
  await open(page, { view: 'admin', screen: 'dashboard' });
  await clickText(page, 'Caja', '[role="tab"]');
  await settle(page, 500);
  await shot(page, dir, '12b-admin-panel-caja');
  await open(page, { view: 'admin', screen: 'dashboard' });
  await page.click('[data-tour="menu-button"]');
  await settle(page, 400);
  await shot(page, dir, '20-admin-menu-lateral');
}

/** Cada paso de la presentación guiada. */
async function capturePresentation(page, dir, only) {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/?presentacion=1`, { waitUntil: 'networkidle0' });
  await settle(page, 900);
  for (let i = 1; ; i++) {
    const info = await page.evaluate(() => ({
      title: document.getElementById('tour-title')?.textContent ?? null,
      last: Array.from(document.querySelectorAll('button')).some((b) => b.textContent?.trim().startsWith('Terminar')),
    }));
    if (!info.title) break;
    // Deja terminar desplazamientos y animaciones (el sello tarda un poco más).
    await sleep(/sello nuevo/i.test(info.title) ? 1500 : 900);
    if (!only || only.includes(i)) {
      const slug = info.title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      await shot(page, dir, `${String(i).padStart(2, '0')}-${slug}`);
    }
    await clickText(page, info.last ? 'Terminar' : 'Siguiente');
    await sleep(250);
    if (info.last) break;
  }
}

async function main() {
  const unknown = PARTS.filter((p) => !ALL_PARTS.includes(p));
  if (unknown.length) throw new Error(`Parte desconocida: ${unknown.join(', ')}. Usa: ${ALL_PARTS.join(', ')}`);
  for (const dir of PARTS) {
    rmSync(join(OUT, dir), { recursive: true, force: true });
    mkdirSync(join(OUT, dir), { recursive: true });
  }

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--hide-scrollbars', '--lang=es-ES', '--disable-features=Translate'],
  });
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('  ✗ Error en la página:', e.message));
    page.on('console', (m) => m.type() === 'error' && console.error('  ✗ consola:', m.text()));
    // Notificaciones y sonidos fuera.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

    for (const part of PARTS) {
      const phone = part.endsWith('movil');
      console.log(`${part} (${phone ? '390×844' : '1440×900'}):`);
      await page.setViewport(phone ? MOBILE : DESKTOP);
      if (part.startsWith('presentacion')) await capturePresentation(page, part);
      else await captureScreens(page, part);
    }
  } finally {
    await browser.close();
  }
  console.log(`\nListo: ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
