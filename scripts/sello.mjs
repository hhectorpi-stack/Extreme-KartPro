// Demo: muestra cómo entra un sello nuevo en la tarjeta de miembro.
//
// Uso:
//   npm run demo:sello                 (levanta Vite y abre una ventana de Chrome/Edge)
//   npm run demo:sello -- 5            (un sello cada 5 segundos; por defecto 3.5)
//   npm run demo:sello -- http://localhost:4173   (usa una app que ya esté corriendo)
//
// En la terminal: Enter = sellar ahora · Ctrl+C = salir. Cerrar la ventana también termina.
// Los cambios viven en el localStorage de esa ventana temporal: no tocan datos reales.
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';
import { findBrowser } from './browser.mjs';

const STORE_KEY = 'ekp_app_state_v5';
const SEEN_KEY = 'ekp_card_seen_v1';
const STAMPS_PER_CARD = 10;

const args = process.argv.slice(2);
const urlArg = args.find((a) => /^https?:\/\//.test(a));
const seconds = Math.max(1.5, Number(args.find((a) => /^\d+(\.\d+)?$/.test(a)) ?? 3.5));
// Tras completar la tarjeta se espera más: dura la celebración.
const CELEBRATION_EXTRA_MS = 2600;

let server = null;
let browser = null;
let timer = null;
let closing = false;

async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  clearTimeout(timer);
  process.stdin.pause();
  await browser?.close().catch(() => {});
  await server?.close().catch(() => {});
  process.exit(code);
}
process.on('SIGINT', () => void shutdown(0));

let base = urlArg;
if (!base) {
  server = await createServer({ server: { port: 5180, strictPort: false, open: false }, logLevel: 'warn' });
  await server.listen();
  base = server.resolvedUrls?.local[0] ?? 'http://localhost:5180/';
}
base = base.replace(/\/$/, '');

browser = await puppeteer.launch({
  executablePath: findBrowser(),
  headless: false,
  defaultViewport: null,
  ignoreDefaultArgs: ['--enable-automation'],
  args: ['--window-size=440,940', '--autoplay-policy=no-user-gesture-required', '--no-first-run'],
});
browser.on('disconnected', () => void shutdown(0));

const [page] = await browser.pages();
await page.goto(`${base}/`, { waitUntil: 'networkidle0' });

// Datos demo frescos, sesión de Jhonatan (cliente), sin avisos encima y la tarjeta ya "vista".
await page.evaluate(() => localStorage.clear());
await page.goto(`${base}/`, { waitUntil: 'networkidle0' });
const client = await page.evaluate(
  ({ STORE_KEY, SEEN_KEY }) => {
    const data = JSON.parse(localStorage.getItem(STORE_KEY));
    const jhonatan = data.clients.find((c) => c.name === 'Jhonatan Gonzalez') ?? data.clients[0];
    data.session = { loggedIn: true, name: jhonatan.name, contact: jhonatan.phone, role: 'cliente', clientId: jhonatan.id };
    data.overlays = [];
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
    localStorage.setItem(SEEN_KEY, JSON.stringify({ [jhonatan.id]: jhonatan.totalWashes }));
    localStorage.setItem('ekp_notif_toast_closed_v1', '1');
    return { id: jhonatan.id, name: jhonatan.name, stamps: jhonatan.stamps };
  },
  { STORE_KEY, SEEN_KEY }
);
await page.goto(`${base}/?tab=inicio`, { waitUntil: 'networkidle0' });
await page.waitForSelector('.member-card', { timeout: 15000 });

/** Suma un sello igual que el reductor al confirmar un pago y avisa a la app con un evento storage. */
async function addStamp() {
  return page.evaluate(
    ({ STORE_KEY, id, perCard }) => {
      const data = JSON.parse(localStorage.getItem(STORE_KEY));
      const c = data.clients.find((x) => x.id === id);
      const raw = c.stamps + 1;
      const complete = raw >= perCard;
      c.stamps = complete ? 0 : raw;
      c.totalWashes += 1;
      if (complete) c.freeWashesAvailable += 1;
      const newValue = JSON.stringify(data);
      localStorage.setItem(STORE_KEY, newValue);
      // El mismo documento no recibe su propio evento storage: se lanza a mano.
      window.dispatchEvent(new StorageEvent('storage', { key: STORE_KEY, newValue }));
      return { stamps: complete ? perCard : raw, complete };
    },
    { STORE_KEY, id: client.id, perCard: STAMPS_PER_CARD }
  );
}

async function tick() {
  clearTimeout(timer);
  if (closing) return;
  try {
    const { stamps, complete } = await addStamp();
    console.log(complete ? `  ★ Sello ${stamps}/${STAMPS_PER_CARD}: ¡tarjeta completa!` : `  ● Sello ${stamps}/${STAMPS_PER_CARD}`);
    timer = setTimeout(tick, seconds * 1000 + (complete ? CELEBRATION_EXTRA_MS : 0));
  } catch (err) {
    if (!closing) {
      console.error('No pude sumar el sello:', err.message);
      void shutdown(1);
    }
  }
}

console.log(`\nDemo del sello · ${client.name} (${client.id}) · empieza con ${client.stamps}/${STAMPS_PER_CARD}`);
console.log(`App: ${base}/?tab=inicio`);
console.log(`Un sello cada ${seconds}s · Enter = sellar ahora · Ctrl+C = salir\n`);

process.stdin.setEncoding('utf8');
process.stdin.on('data', () => void tick());
process.stdin.resume();

timer = setTimeout(tick, 1500);
