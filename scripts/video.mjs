// Borrador del video promocional vertical (9:16, 1080×1920) grabado con la app real.
//
// Uso:
//   npm run video                          (compila, graba cada escena y arma el MP4)
//   npm run video -- --musica pista.mp3    (con música de fondo; baja al final)
//   node scripts/video.mjs --solo=2,4      (graba solo esas escenas, para probar)
//
// Voz: la genera VoiceStudio en tu computadora (ver scripts/voz.mjs).
//   --voz "female, young adult, moderate pitch"   atributos de la voz (por defecto: male, young adult, low pitch)
//   --perfil "Mi voz"                              una voz guardada en VoiceStudio (clonada o diseñada)
//   --sin-voz                                      solo imagen (y música si se pidió)
//
// Necesita Chrome o Edge (CHROME_PATH para otro) y ffmpeg (en el PATH o FFMPEG_PATH).
// Graba en un navegador aparte con datos de demostración: no toca datos de nadie.
// Guion y textos: Video/guion.md. Para cambiar escenas, edita SCENES más abajo.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { preview } from 'vite';
import { findBrowser } from './browser.mjs';
import { DEFAULT_DESIGN, ensureVoiceStudio, stopVoiceStudio, synthesize } from './voz.mjs';

const args = process.argv.slice(2);
const musicArg = args.indexOf('--musica');
const MUSIC = musicArg >= 0 && args[musicArg + 1] ? resolve(args[musicArg + 1]) : null;
const ONLY = args.find((a) => a.startsWith('--solo='))?.slice(7).split(',').map(Number) ?? null;
const argValue = (name) => (args.indexOf(name) >= 0 ? args[args.indexOf(name) + 1] ?? null : null);
const NO_VOICE = args.includes('--sin-voz');
const VOICE_DESIGN = argValue('--voz') ?? DEFAULT_DESIGN;
const VOICE_PROFILE = argValue('--perfil');
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = FFMPEG.replace(/ffmpeg(\.exe)?$/i, (m) => m.replace(/ffmpeg/i, 'ffprobe'));
/** La voz entra un poco después del corte, cuando ya se ve el título. */
const VOICE_LEAD_MS = 450;

const OUT_DIR = resolve('Video');
const SEG_DIR = join(OUT_DIR, '.escenas');
const OUT_FILE = join(OUT_DIR, 'extreme-kart-pro-9x16.mp4');
const VOICE_DIR = join(OUT_DIR, 'voz');
const POSTER = join(OUT_DIR, 'portada.png');

const STORE_KEY = 'ekp_app_state_v5';
const SEEN_KEY = 'ekp_card_seen_v1';
const W = 1080;
const H = 1920;
/** El teléfono: la app se ve a 390×780 y se agranda 1,72 veces (queda nítida). */
const APP_W = 390;
const APP_H = 780;
const SCALE = 1.72;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const staff = (role, name) => ({ loggedIn: true, name, contact: '', role, clientId: null });
const SESSIONS = {
  invitado: { loggedIn: false, name: 'Invitado', contact: '', role: 'cliente', clientId: null },
  operador: staff('operador', 'Luis (Operador)'),
  admin: staff('admin', 'Administrador'),
};

const PROMO_OVERLAY = (now) => ({
  id: 'ov-video-1',
  kind: 'imagen',
  title: 'Llavero oficial Extreme Kart Pro',
  body: 'Ya disponible en recepción y en la tienda de la app.',
  imageSrc: '/images/keychain.jpeg',
  link: { type: 'pantalla', screen: 'tienda', label: 'Ver en la tienda' },
  audience: 'clientes',
  animation: 'zoom',
  createdAt: now,
  createdBy: 'Administrador',
});

function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ───────────── Escenas ─────────────
// card: tarjeta a pantalla completa · open: cómo abrir la app · act: lo que pasa mientras se graba.

const SCENES = [
  { card: { title: 'Extreme Kart Pro', sub: 'Tu autolavado en el teléfono', logo: true }, ms: 3800, poster: true, voz: '¿Tu carro brillando sin perder tiempo? Extreme Kart Pro.' },
  {
    title: 'Tu tarjeta de miembro',
    voz: 'Cada lavado suma un sello en tu tarjeta. Con diez, el próximo es gratis.',
    sub: 'Cada lavado pagado suma un sello. 10 sellos = 1 lavado gratis',
    open: { view: 'cliente', screen: 'inicio' },
    ms: 6200,
    act: async (c) => {
      await c.wait(1400);
      await c.stamp();
    },
  },
  {
    title: 'Servicios y precios claros',
    voz: 'Todos los servicios y sus precios, claros.',
    sub: 'Todo en reales. En caja pagas en R$, $ o Bs.',
    open: { view: 'cliente', screen: 'servicios' },
    ms: 5000,
    act: async (c) => {
      await c.wait(1000);
      await c.scroll(650, 2800);
    },
  },
  {
    title: 'Reserva en segundos',
    voz: 'Reserva en segundos y recibe tu código al momento.',
    sub: 'Elige servicio, día y hora. Tu código llega al instante',
    open: { view: 'cliente', screen: 'reservas' },
    ms: 9200,
    act: async (c) => {
      await c.wait(800);
      await c.tap({ text: 'SUV' });
      await c.wait(500);
      await c.setInput('#bk-date', tomorrow());
      await c.scrollTo('[aria-label="Horario"]');
      await c.tap({ selector: '[aria-label="Horario"] button:not([disabled])', index: 2 });
      await c.wait(500);
      await c.scrollTo('[data-tour="booking-summary"]');
      await c.wait(700);
      await c.tap({ text: 'Confirmar reserva' });
    },
  },
  {
    title: 'Tu turno en vivo',
    voz: 'Mira tu turno en vivo, sin llamar a nadie.',
    sub: 'Sabes cuántos vehículos hay delante de ti',
    open: { view: 'cliente', screen: 'cola' },
    ms: 4800,
    act: async (c) => {
      await c.wait(1500);
      await c.scroll(320, 1800);
    },
  },
  {
    title: 'Tienda del autolavado',
    voz: 'Y llévate los productos profesionales.',
    sub: 'Productos profesionales, listos para retirar',
    open: { view: 'cliente', screen: 'tienda' },
    ms: 5000,
    act: async (c) => {
      await c.wait(900);
      await c.tap({ text: 'Agregar' });
      await c.wait(500);
      await c.tap({ selector: 'button[aria-label^="Agregar uno de"]' });
      await c.wait(500);
      await c.tap({ text: 'Agregar' });
      await c.wait(600);
      await c.tap({ selector: 'button[aria-label^="Carrito"]' });
    },
  },
  {
    title: 'Avisos al instante',
    voz: 'Te avisamos cuando tu carro esté listo.',
    sub: 'Te avisamos cuando tu vehículo esté listo',
    open: { view: 'cliente', screen: 'mensajes' },
    ms: 4400,
    act: async (c) => {
      await c.wait(1300);
      await c.scroll(260, 1600);
    },
  },
  {
    title: 'Promociones que se ven',
    voz: 'Las promociones te llegan directo a la app.',
    sub: 'Avisos con imagen, texto y enlace directo',
    open: { view: 'cliente', screen: 'inicio' },
    ms: 4800,
    act: async (c) => {
      await c.wait(700);
      await c.patchData((data, now) => {
        data.overlays = [now.overlay];
      });
    },
  },
  { card: { title: 'Y para el negocio…', sub: 'Todo el autolavado en un panel' }, ms: 2600, voz: 'Y para el negocio…' },
  {
    title: 'Panel por módulos',
    voz: 'Un panel ordenado por módulos para cada rol.',
    sub: 'Cada rol ve solo lo que necesita',
    open: { view: 'admin', screen: 'dashboard' },
    ms: 5000,
    act: async (c) => {
      await c.wait(1200);
      await c.scroll(520, 2600);
    },
  },
  {
    title: 'Caja en tres monedas',
    voz: 'Cobra en reales, dólares o bolívares, con la tasa del día.',
    sub: 'Monto en Bs. o $ con la tasa del día. Al confirmar, cae el sello',
    open: { view: 'admin', screen: 'dashboard' },
    ms: 7200,
    act: async (c) => {
      await c.wait(700);
      await c.tap({ text: 'Cobrar' });
      await c.wait(900);
      await c.tap({ text: 'Confirmar pago' });
      await c.wait(1000);
      await c.tap({ text: 'Pago Móvil Bs.' });
    },
  },
  {
    title: 'Cola y bahías',
    voz: 'El equipo avanza cada vehículo con un toque.',
    sub: 'Cada etapa avanza con un toque',
    open: { view: 'operador', screen: 'cola' },
    ms: 4600,
    act: async (c) => {
      await c.wait(1100);
      await c.tap({ text: 'Secado y detalles' });
    },
  },
  {
    title: 'Clientes y saldos',
    voz: 'Tus clientes y sus saldos, en un vistazo.',
    sub: 'Quién está al día y quién debe, en un vistazo',
    open: { view: 'admin', screen: 'clientes' },
    ms: 4400,
    act: async (c) => {
      await c.wait(1100);
      await c.scroll(420, 2200);
    },
  },
  {
    title: 'Tasas automáticas',
    voz: 'Las tasas se actualizan solas.',
    sub: 'BCV o paralelo, y USDT/BRL en vivo',
    open: { view: 'admin', screen: 'tasas' },
    ms: 4400,
    act: async (c) => {
      await c.wait(1100);
      await c.scroll(380, 2200);
    },
  },
  {
    title: 'Todo queda registrado',
    voz: 'Y cada movimiento queda registrado.',
    sub: 'Caja, cupones y bitácora con quién y cuándo',
    open: { view: 'admin', screen: 'operaciones' },
    ms: 4400,
    act: async (c) => {
      await c.wait(1100);
      await c.scroll(480, 2200);
    },
  },
  {
    card: { title: 'Extreme Kart Pro', sub: 'Reserva · Suma sellos · Gana lavados', foot: 'Instálala desde tu navegador', logo: true },
    ms: 4600,
    voz: 'Extreme Kart Pro. Instálala hoy desde tu navegador.',
  },
];

// ───────────── Escenario (página 1080×1920 con el teléfono y los textos) ─────────────

function stageHtml(base) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
  html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #050507; color: #fff; font-family: Inter, system-ui, sans-serif; }
  .bg { position: absolute; inset: 0; background:
    radial-gradient(900px 640px at 50% 14%, rgba(220, 38, 38, .30), transparent 70%),
    radial-gradient(760px 560px at 50% 104%, rgba(220, 38, 38, .20), transparent 70%),
    linear-gradient(#08080b, #050507); }
  .brand { position: absolute; top: 58px; left: 0; right: 0; text-align: center; font: 700 26px 'Chakra Petch'; letter-spacing: .42em; color: #f87171; }
  .title { position: absolute; top: 108px; left: 50px; right: 50px; height: 170px; display: flex; align-items: center; justify-content: center; text-align: center;
    font: 700 66px/1.04 'Chakra Petch', sans-serif; text-transform: uppercase; letter-spacing: .01em; }
  .sub { position: absolute; top: ${300 + APP_H * SCALE + 26}px; left: 80px; right: 80px; text-align: center; font: 500 36px/1.32 Inter, sans-serif; color: #e4e4e7; }
  .title, .sub { transition: opacity .35s ease, transform .45s cubic-bezier(.2, .8, .2, 1); }
  .hide .title, .hide .sub { opacity: 0; transform: translateY(18px); }
  .phone { position: absolute; top: 300px; left: ${(W - APP_W * SCALE) / 2}px; width: ${APP_W}px; height: ${APP_H}px; transform: scale(${SCALE}); transform-origin: 0 0;
    border-radius: 30px; overflow: hidden; box-shadow: 0 0 0 2px #27272a, 0 0 0 6px #0c0c0f, 0 30px 80px -20px rgba(0, 0, 0, .9), 0 0 120px -30px rgba(220, 38, 38, .55); background: #09090b; }
  .phone iframe { border: 0; width: ${APP_W}px; height: ${APP_H}px; display: block; }
  .curtain { position: absolute; inset: 0; background: #09090b; transition: opacity .3s ease; }
  .curtain.off { opacity: 0; }
  .tap { position: absolute; width: 74px; height: 74px; margin: -37px 0 0 -37px; border-radius: 50%; pointer-events: none;
    background: rgba(255, 255, 255, .28); border: 4px solid rgba(255, 255, 255, .85); animation: tap .65s ease-out forwards; }
  @keyframes tap { 0% { transform: scale(.4); opacity: 1; } 70% { opacity: .9; } 100% { transform: scale(1.35); opacity: 0; } }
  .card { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 34px; text-align: center; padding: 0 80px;
    background: radial-gradient(800px 800px at 50% 42%, rgba(220, 38, 38, .32), transparent 70%), #050507; transition: opacity .45s ease; }
  .card.off { opacity: 0; pointer-events: none; }
  .card img { width: 420px; height: 420px; object-fit: cover; border-radius: 48px; box-shadow: 0 0 0 3px rgba(248, 113, 113, .35), 0 0 160px -20px rgba(220, 38, 38, .8);
    transition: transform .9s cubic-bezier(.2, .8, .2, 1), opacity .6s ease; }
  .card h1 { margin: 0; font: 700 92px/1 'Chakra Petch', sans-serif; text-transform: uppercase; transition: transform .7s cubic-bezier(.2, .8, .2, 1) .1s, opacity .6s ease .1s; }
  .card p { margin: 0; font: 500 42px/1.3 Inter, sans-serif; color: #e4e4e7; transition: opacity .6s ease .3s; }
  .card .foot { font: 700 30px 'Chakra Petch', sans-serif; letter-spacing: .2em; text-transform: uppercase; color: #f87171; margin-top: 30px; transition: opacity .6s ease .6s; }
  .card.enter img { transform: scale(.82); opacity: 0; }
  .card.enter h1 { transform: translateY(30px); opacity: 0; }
  .card.enter p, .card.enter .foot { opacity: 0; }
  /* Latido invisible: obliga a Chrome a entregar cuadros nuevos todo el tiempo. Sin él, cada escena empieza con
     el último cuadro de la preparación (la cortina) repetido varios segundos. */
  .pulse { position: absolute; right: 0; bottom: 0; width: 2px; height: 2px; background: #050507; z-index: 99; pointer-events: none;
    animation: pulse 1s linear infinite alternate; }
  @keyframes pulse { from { opacity: .4; } to { opacity: 1; } }
</style></head>
<body class="hide">
  <div class="bg"></div>
  <div class="brand">AUTOLAVADO · EXTREME KART PRO</div>
  <div class="title" id="title"></div>
  <div class="phone" id="phone"><iframe id="app" src="${base}/"></iframe><div class="curtain" id="curtain"></div></div>
  <div class="sub" id="sub"></div>
  <div class="card off" id="card"><img id="card-logo" src="${base}/images/logo-dark.jpeg" alt=""><h1 id="card-title"></h1><p id="card-sub"></p><div class="foot" id="card-foot"></div></div>
  <div class="pulse"></div>
  <div id="taps"></div>
<script>
  const $ = (id) => document.getElementById(id);
  window.stage = {
    caption(title, sub) {
      $('title').textContent = title;
      $('sub').textContent = sub;
      document.body.classList.add('hide');
      requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('hide')));
    },
    clear() { document.body.classList.add('hide'); },
    curtain(on) { $('curtain').classList.toggle('off', !on); },
    card(c) {
      const el = $('card');
      $('card-title').textContent = c.title;
      $('card-sub').textContent = c.sub || '';
      $('card-foot').textContent = c.foot || '';
      $('card-logo').style.display = c.logo ? '' : 'none';
      el.classList.remove('off');
      el.classList.add('enter');
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('enter')));
    },
    hideCard() { $('card').classList.add('off'); },
    tap(x, y) {
      const dot = document.createElement('div');
      dot.className = 'tap';
      dot.style.left = x + 'px';
      dot.style.top = y + 'px';
      $('taps').appendChild(dot);
      setTimeout(() => dot.remove(), 700);
    },
  };
</script>
</body></html>`;
}

// ───────────── App dentro del teléfono ─────────────

async function openApp(frame, base, { view, screen }) {
  await frame.goto(`${base}/`, { waitUntil: 'networkidle0' });
  await frame.evaluate(() => localStorage.clear());
  await frame.goto(`${base}/`, { waitUntil: 'networkidle0' });
  await frame.evaluate(
    ({ STORE_KEY, SEEN_KEY, sessions, view }) => {
      const data = JSON.parse(localStorage.getItem(STORE_KEY));
      const carlos = data.clients.find((c) => c.name === 'Carlos Mendoza');
      data.session =
        view === 'cliente'
          ? { loggedIn: true, name: carlos.name, contact: carlos.phone, role: 'cliente', clientId: carlos.id }
          : sessions[view];
      data.overlays = [];
      localStorage.setItem(STORE_KEY, JSON.stringify(data));
      localStorage.setItem(SEEN_KEY, JSON.stringify({ [carlos.id]: carlos.totalWashes }));
      localStorage.setItem('ekp_notif_toast_closed_v1', '1');
      localStorage.removeItem('ekp_overlays_closed_v1');
    },
    { STORE_KEY, SEEN_KEY, sessions: SESSIONS, view }
  );
  await frame.goto(`${base}/${screen ? `?tab=${screen}` : ''}`, { waitUntil: 'networkidle0' });
  await frame.evaluate(() => document.fonts?.ready);
  await sleep(700);
}

/** Lo que una escena puede hacer mientras se graba. */
function controls(page, frame) {
  const findBox = (spec) =>
    frame.evaluate(({ text, selector, index }) => {
      const pool = Array.from(document.querySelectorAll(selector ?? 'button'));
      const matches = text ? pool.filter((el) => el.textContent?.trim().includes(text)) : pool;
      const el = matches[index ?? 0];
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, spec);

  return {
    wait: sleep,
    async tap(spec) {
      const box = await findBox(spec);
      if (!box) throw new Error(`No encontré ${spec.text ? `«${spec.text}»` : spec.selector}`);
      const origin = await page.evaluate((appW) => {
        const r = document.getElementById('app').getBoundingClientRect();
        return { left: r.left, top: r.top, k: r.width / appW };
      }, APP_W);
      await page.evaluate(({ x, y }) => window.stage.tap(x, y), { x: origin.left + box.x * origin.k, y: origin.top + box.y * origin.k });
      await sleep(180);
      await frame.evaluate(({ text, selector, index }) => {
        const pool = Array.from(document.querySelectorAll(selector ?? 'button'));
        const matches = text ? pool.filter((el) => el.textContent?.trim().includes(text)) : pool;
        matches[index ?? 0]?.click();
      }, spec);
    },
    /** Desplaza el contenido con suavidad (px, ms). */
    async scroll(delta, ms) {
      await frame.evaluate(
        ({ delta, ms }) =>
          new Promise((done) => {
            const el = document.querySelector('main') ?? document.scrollingElement;
            const from = el.scrollTop;
            const start = performance.now();
            const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
            const step = (now) => {
              const t = Math.min(1, (now - start) / ms);
              el.scrollTop = from + delta * ease(t);
              if (t < 1) requestAnimationFrame(step);
              else done();
            };
            requestAnimationFrame(step);
          }),
        { delta, ms }
      );
    },
    async scrollTo(selector) {
      await frame.evaluate((selector) => document.querySelector(selector)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), selector);
      await sleep(700);
    },
    async setInput(selector, value) {
      await frame.evaluate(
        ({ selector, value }) => {
          const input = document.querySelector(selector);
          const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          setter.call(input, value);
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        },
        { selector, value }
      );
      await sleep(250);
    },
    /** Cambia los datos guardados y avisa a la app como si viniera de otro teléfono. */
    async patchData(fn) {
      await frame.evaluate(
        ({ STORE_KEY, fnSource, overlay }) => {
          const data = JSON.parse(localStorage.getItem(STORE_KEY));
          new Function('data', 'now', `(${fnSource})(data, now)`)(data, { overlay });
          const newValue = JSON.stringify(data);
          localStorage.setItem(STORE_KEY, newValue);
          window.dispatchEvent(new StorageEvent('storage', { key: STORE_KEY, newValue }));
        },
        { STORE_KEY, fnSource: fn.toString(), overlay: PROMO_OVERLAY(new Date().toISOString()) }
      );
    },
    /** Un sello nuevo en la tarjeta de Carlos (como al confirmar un pago). */
    async stamp() {
      await frame.evaluate((STORE_KEY) => {
        const data = JSON.parse(localStorage.getItem(STORE_KEY));
        const c = data.clients.find((x) => x.name === 'Carlos Mendoza');
        c.stamps = Math.min(9, c.stamps + 1);
        c.totalWashes += 1;
        const newValue = JSON.stringify(data);
        localStorage.setItem(STORE_KEY, newValue);
        window.dispatchEvent(new StorageEvent('storage', { key: STORE_KEY, newValue }));
      }, STORE_KEY);
    },
  };
}

// ───────────── Grabación ─────────────

/** Duración real de una escena grabada (cuadros a 30 fps); si no hay ffprobe, la medida a mano. */
function segmentSeconds(file, fallback) {
  const res = spawnSync(FFPROBE, ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', file], {
    encoding: 'utf8',
  });
  const frames = Number(res.stdout?.trim());
  return !res.error && frames > 0 ? frames / 30 : fallback;
}

function ffmpeg(argv) {
  const res = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...argv], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (res.error || res.status !== 0) throw new Error(`ffmpeg falló (${res.error?.message ?? `código ${res.status}`})`);
}

async function main() {
  if (!existsSync('dist/index.html')) {
    console.error('Falta dist/. Corre primero: npm run build');
    process.exit(1);
  }
  if (spawnSync(FFMPEG, ['-version']).error) {
    console.error('No encontré ffmpeg. Instálalo o indica la ruta con la variable FFMPEG_PATH.');
    process.exit(1);
  }

  rmSync(SEG_DIR, { recursive: true, force: true });
  mkdirSync(SEG_DIR, { recursive: true });

  // Locución con VoiceStudio (antes de grabar: cada escena dura al menos lo que su frase).
  let voices = new Map();
  if (!NO_VOICE) {
    const vs = await ensureVoiceStudio();
    if (!vs.ok) {
      console.warn(`\n⚠ Sin voz: ${vs.reason}\n  El video se arma igual; vuelve a correrlo cuando VoiceStudio esté listo (o usa --sin-voz).\n`);
    } else {
      try {
        console.log(`Voz con VoiceStudio (${VOICE_PROFILE ? `perfil «${VOICE_PROFILE}»` : VOICE_DESIGN}):`);
        const lines = SCENES.map((sc, i) => ({ n: i + 1, text: sc.voz })).filter((l) => l.text && (!ONLY || ONLY.includes(l.n)));
        voices = await synthesize(lines, { design: VOICE_DESIGN, profile: VOICE_PROFILE, dir: VOICE_DIR });
      } finally {
        if (vs.started) stopVoiceStudio();
      }
    }
  }

  const server = await preview({ preview: { port: 4183, strictPort: false, open: false }, logLevel: 'warn' });
  const base = (server.resolvedUrls?.local[0] ?? 'http://localhost:4183/').replace(/\/$/, '');
  const browser = await puppeteer.launch({
    executablePath: findBrowser(),
    headless: true,
    args: ['--hide-scrollbars', '--lang=es-ES', '--disable-features=Translate', '--force-color-profile=srgb'],
  });

  const segments = [];
  /** Dónde entra cada frase en el video final (ms) y su archivo. */
  const voiceTrack = [];
  let total = 0;
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error('  ✗ Error en la página:', e.message));
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    // El escenario se sirve desde el mismo origen que la app: así el teléfono (iframe) puede usar su almacenamiento.
    const stageUrl = `${base}/__escenario-video`;
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (req.url() === stageUrl) void req.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: stageHtml(base) });
      else void req.continue();
    });
    await page.goto(stageUrl, { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);
    const frame = await (await page.$('#app')).contentFrame();
    const c = controls(page, frame);

    for (const [i, scene] of SCENES.entries()) {
      const n = i + 1;
      if (ONLY && !ONLY.includes(n)) continue;
      const label = scene.card ? scene.card.title : scene.title;

      // Preparación (fuera de la grabación).
      await page.evaluate(() => {
        window.stage.clear();
        window.stage.curtain(true);
        window.stage.hideCard();
      });
      if (scene.open) await openApp(frame, base, scene.open);
      await sleep(scene.card ? 500 : 150);

      const file = join(SEG_DIR, `${String(n).padStart(2, '0')}.webm`);
      const recorder = await page.screencast({ path: file, ffmpegPath: FFMPEG, fps: 30, quality: 8 });
      const started = Date.now();
      await sleep(120);

      if (scene.card) {
        await page.evaluate((card) => window.stage.card(card), scene.card);
        if (scene.poster) {
          await sleep(1300);
          await page.screenshot({ path: POSTER });
        }
      } else {
        await page.evaluate(({ title, sub }) => {
          window.stage.caption(title, sub);
          window.stage.curtain(false);
        }, scene);
        await scene.act?.(c);
      }
      const voice = voices.get(n);
      const target = Math.max(scene.ms, voice ? VOICE_LEAD_MS + voice.ms + 650 : 0);
      const left = target - (Date.now() - started);
      if (left > 0) await sleep(left);
      const measured = (Date.now() - started) / 1000;
      await recorder.stop();
      const secs = segmentSeconds(file, measured);
      if (voice) voiceTrack.push({ file: voice.file, at: Math.round(total * 1000 + VOICE_LEAD_MS) });
      total += secs;
      segments.push(file);
      console.log(`  ✓ ${String(n).padStart(2, '0')} ${label} (${secs.toFixed(1)} s)`);
    }
  } finally {
    await browser.close();
    await server.httpServer.close();
  }

  if (ONLY) {
    console.log(`\nEscenas sueltas en ${SEG_DIR}`);
    return;
  }

  // Todas las escenas en un MP4 (H.264, 30 fps) con la voz y, si se pidió, la música debajo.
  const inputs = [...segments, ...voiceTrack.map((v) => v.file), ...(MUSIC ? [MUSIC] : [])].flatMap((f) => ['-i', f]);
  const graph = [
    ...segments.map((_, i) => `[${i}:v]fps=30,scale=${W}:${H},setsar=1,format=yuv420p[v${i}]`),
    segments.map((_, i) => `[v${i}]`).join('') + `concat=n=${segments.length}:v=1:a=0[v]`,
  ];
  const mixes = [];
  voiceTrack.forEach((v, j) => {
    graph.push(`[${segments.length + j}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${v.at}|${v.at}[a${j}]`);
    mixes.push(`[a${j}]`);
  });
  if (MUSIC) {
    const fadeAt = Math.max(0, total - 2.5).toFixed(2);
    // Con voz, la música queda baja para que se entienda la locución.
    graph.push(`[${inputs.length / 2 - 1}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${voiceTrack.length ? 0.22 : 0.9},afade=t=in:d=0.6,afade=t=out:st=${fadeAt}:d=2.5[am]`);
    mixes.push('[am]');
  }
  const hasAudio = mixes.length > 0;
  if (hasAudio) {
    graph.push(`${mixes.join('')}amix=inputs=${mixes.length}:normalize=0:duration=longest,alimiter=limit=0.95,apad,atrim=0:${total.toFixed(3)}[aout]`);
  }
  ffmpeg([
    '-y',
    ...inputs,
    '-filter_complex',
    graph.join(';'),
    '-map',
    '[v]',
    ...(hasAudio ? ['-map', '[aout]', '-c:a', 'aac', '-b:a', '192k'] : []),
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '18',
    '-movflags',
    '+faststart',
    OUT_FILE,
  ]);
  rmSync(SEG_DIR, { recursive: true, force: true });
  const extras = [voiceTrack.length ? 'con voz' : 'sin voz', MUSIC ? 'con música' : null].filter(Boolean).join(', ');
  console.log(`\nListo: ${OUT_FILE} (${total.toFixed(0)} s, ${extras})\nPortada: ${POSTER}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
