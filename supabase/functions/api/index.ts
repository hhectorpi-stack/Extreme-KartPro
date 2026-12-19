// Función `api` de Extreme Kart Pro (Supabase Edge Function, Deno).
//
// Recibe { op, ... } por POST y delega en el núcleo compartido (src/server/core.ts,
// empaquetado en ../_shared/core.js con `npm run server:build`). El núcleo usa el
// mismo reductor y las mismas validaciones que la app: aquí solo se resuelve quién
// llama, se conecta con la base de datos y se envían push y avisos en tiempo real.
//
// Variables (supabase secrets set …):
//   EKP_CRON_SECRET     clave que debe enviar la tarea programada (pg_cron) en `x-ekp-cron`
//   EKP_TIME_ZONE       zona horaria del negocio (por defecto America/Caracas)
//   EKP_INITIAL_DATA    demo | limpio: con qué datos arranca el servidor la primera vez (demo)
//   EKP_ALLOWED_ORIGINS orígenes permitidos para CORS, separados por coma (por defecto *)
//   VAPID_KEYS_JSON     claves VAPID exportadas (npm run server:vapid) para Web Push
//   VAPID_SUBJECT       contacto para los servicios push (mailto:…)
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY las pone Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';
import { fetchLiveRatePatch, handle, setBusinessTimeZone, type Identity, type PushSub } from '../_shared/core.js';
import { createSupabaseStore } from './store.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CRON_SECRET = Deno.env.get('EKP_CRON_SECRET') ?? '';
const ALLOWED = (Deno.env.get('EKP_ALLOWED_ORIGINS') ?? '*').split(',').map((s) => s.trim()).filter(Boolean);

setBusinessTimeZone(Deno.env.get('EKP_TIME_ZONE') || 'America/Caracas');

const db = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const store = createSupabaseStore(db);

// Web Push (opcional: sin claves VAPID la app funciona igual, sin notificaciones en segundo plano).
let pushServer: webpush.ApplicationServer | null = null;
let vapidPublicKey: string | undefined;
const vapidJson = Deno.env.get('VAPID_KEYS_JSON');
if (vapidJson) {
  const keys = await webpush.importVapidKeys(JSON.parse(vapidJson), { extractable: false });
  pushServer = await webpush.ApplicationServer.new({
    contactInformation: Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com',
    vapidKeys: keys,
  });
  vapidPublicKey = await webpush.exportApplicationServerKey(keys);
}

async function sendPush(sub: PushSub, payload: unknown): Promise<'ok' | 'gone' | 'error'> {
  if (!pushServer) return 'error';
  try {
    const subscriber = pushServer.subscribe({ endpoint: sub.endpoint, keys: sub.keys });
    await subscriber.pushTextMessage(JSON.stringify(payload), { ttl: 6 * 3600 } as webpush.PushMessageOptions);
    return 'ok';
  } catch (err) {
    if (err instanceof webpush.PushMessageError && err.isGone()) return 'gone';
    console.error('push', err);
    return 'error';
  }
}

/** Aviso sin datos («hay versión nueva»): cada teléfono vuelve a pedir lo que le corresponde. */
async function broadcast(version: number): Promise<void> {
  await fetch(`${SUPABASE_URL}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` },
    body: JSON.stringify({ messages: [{ topic: 'ekp-state', event: 'changed', payload: { version } }] }),
  }).catch((err) => console.error('broadcast', err));
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allow = ALLOWED.includes('*') ? '*' : origin && ALLOWED.includes(origin) ? origin : ALLOWED[0] ?? '';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-ekp-staff',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

/** ¿Quién llama? Personal (token de PIN), cliente (sesión de Supabase Auth con teléfono), tarea programada o invitado. */
async function identify(req: Request): Promise<Identity> {
  if (CRON_SECRET && req.headers.get('x-ekp-cron') === CRON_SECRET) return { kind: 'cron' };
  const staff = req.headers.get('x-ekp-staff');
  if (staff) return { kind: 'staffToken', token: staff };
  const auth = req.headers.get('authorization') ?? '';
  const jwt = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (jwt && jwt.split('.').length === 3) {
    const { data } = await db.auth.getUser(jwt);
    if (data.user?.phone) return { kind: 'client', phone: data.user.phone };
  }
  return { kind: 'guest' };
}

Deno.serve(async (req) => {
  const cors = corsHeaders(req.headers.get('origin'));
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Método no permitido', { status: 405, headers: cors });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: 'Petición inválida.' }, { status: 400, headers: cors });
  }

  try {
    const identity = await identify(req);
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'desconocida';
    const res = await handle(
      {
        store,
        now: () => new Date(),
        fetchRates: fetchLiveRatePatch,
        sendPush,
        broadcast,
        vapidPublicKey,
        initialData: Deno.env.get('EKP_INITIAL_DATA') === 'limpio' ? 'limpio' : 'demo',
      },
      { identity, ip, body }
    );
    return Response.json(res.body, { status: res.status, headers: cors });
  } catch (err) {
    console.error(err);
    return Response.json({ ok: false, error: 'Error del servidor. Intenta de nuevo.' }, { status: 500, headers: cors });
  }
});
