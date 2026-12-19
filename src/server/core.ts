/**
 * Núcleo del servidor de Extreme Kart Pro.
 *
 * Corre en la función `api` de Supabase (Deno) y en las pruebas (Node). No sabe
 * nada de HTTP ni de la base de datos: recibe quién llama, un cuerpo `{ op, … }` y
 * un almacenamiento. Aplica las mismas validaciones (createActions) y el mismo
 * reductor que la app, con la sesión que el servidor comprobó, nunca la que diga
 * el teléfono.
 */
import { createActions, type Result } from '../context/createActions';
import { createCleanBusinessData, createInitialAppData } from '../data/demoData';
import { ROLE_CONFIGS, type RolePermission } from '../data/roles';
import { todayLocal } from '../lib/dates';
import { newId, randomHex, seededRandom, withRandomSource } from '../lib/ids';
import { PIN_PATTERN, STAFF_ROLES, checkPin, createPinRecord, type PinRecord } from '../lib/pins';
import { normalizeRates, planRatesEdit, type RatesEdit } from '../lib/ratesEdit';
import { sha256Hex } from '../lib/sha256';
import type { AppAction } from '../state/actions';
import { SERVER_COMMANDS } from '../state/commands';
import { viewFor } from '../state/projection';
import { appReducer } from '../state/reducer';
import { findClientByPhone, isStaffSession, normalizePhone } from '../state/selectors';
import { parseAppData } from '../state/storage';
import { GUEST_SESSION, type ActionMeta, type AppData } from '../state/types';
import type { AppMessage, AuthSession, ExchangeRates, StaffRole, UserRole } from '../types';

export { setBusinessTimeZone } from '../lib/dates';
export { fetchLiveRatePatch } from '../services/currencyService';

// ───────────── Contratos con el exterior ─────────────

export interface StaffSessionRecord {
  role: StaffRole;
  name: string;
  expiresAt: string;
}

export interface PushSub {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  role: UserRole;
  clientId: string | null;
}

export interface PushPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
}

export interface ServerStore {
  loadState(): Promise<{ data: unknown; version: number } | null>;
  /** Guarda si la versión sigue siendo `expected` (0 = crear). Devuelve la versión nueva, o null si otro guardó antes. */
  saveState(data: AppData, expected: number): Promise<number | null>;
  loadRates(): Promise<unknown | null>;
  saveRates(rates: ExchangeRates): Promise<void>;
  getPins(): Promise<Partial<Record<StaffRole, PinRecord>>>;
  setPin(role: StaffRole, record: PinRecord): Promise<void>;
  createSession(tokenHash: string, rec: StaffSessionRecord): Promise<void>;
  getSession(tokenHash: string): Promise<StaffSessionRecord | null>;
  deleteSession(tokenHash: string): Promise<void>;
  getAttempts(key: string): Promise<{ failures: number; lockedUntil: string | null } | null>;
  setAttempts(key: string, value: { failures: number; lockedUntil: string | null } | null): Promise<void>;
  findCommand(id: string): Promise<{ ok: boolean; result: unknown } | null>;
  logCommand(entry: { id: string; actor: unknown; name: string; args: unknown; ok: boolean; result: unknown }): Promise<void>;
  listPushSubs(): Promise<PushSub[]>;
  savePushSub(sub: PushSub): Promise<void>;
  deletePushSub(endpoint: string): Promise<void>;
}

export interface ServerEnv {
  store: ServerStore;
  now: () => Date;
  fetchRates: () => Promise<Partial<ExchangeRates>>;
  sendPush?: (sub: PushSub, payload: PushPayload) => Promise<'ok' | 'gone' | 'error'>;
  broadcast?: (version: number) => Promise<void>;
  vapidPublicKey?: string;
  /** Con qué datos arranca el servidor la primera vez. */
  initialData?: 'demo' | 'limpio';
}

export type Identity =
  | { kind: 'guest' }
  /** Teléfono verificado por Supabase Auth (código por SMS o WhatsApp). */
  | { kind: 'client'; phone: string }
  /** Token que el servidor entregó al personal tras validar el PIN. */
  | { kind: 'staffToken'; token: string }
  /** Tarea programada (pg_cron). */
  | { kind: 'cron' };

export interface ServerRequest {
  identity: Identity;
  ip: string;
  body: unknown;
}

export interface ServerResponse {
  status: number;
  body: Record<string, unknown>;
}

// ───────────── Reglas ─────────────

/** Acciones de la app que se pueden pedir al servidor. Las de sesión, PIN y tasas tienen su propia operación. */
export const COMMANDS: Set<string> = new Set(SERVER_COMMANDS);

export const STAFF_SESSION_HOURS = 12;
const PIN_MAX_FAILURES = 5;
const PIN_LOCK_MS = 60_000;
const RATES_REFRESH_MS = 10 * 60_000;
const SAVE_ATTEMPTS = 4;

const SYSTEM_SESSION: AuthSession = { loggedIn: true, name: 'Sistema', contact: '', role: 'admin', clientId: null };

type Json = Record<string, unknown>;
const isRecord = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 200): string => (typeof v === 'string' ? v.slice(0, max) : '');

const reply = (body: Json, status = 200): ServerResponse => ({ status, body });
const fail = (error: string, status = 400, extra: Json = {}): ServerResponse => reply({ ok: false, error, ...extra }, status);

function can(session: AuthSession, p: keyof RolePermission): boolean {
  return isStaffSession(session) && ROLE_CONFIGS[session.role].permissions[p];
}

function staffSession(role: StaffRole, name: string): AuthSession {
  return { loggedIn: true, name, contact: '', role, clientId: null };
}

/** El teléfono de Supabase llega sin «+» (584145550101); se guarda con «+» para que se lea bien. */
function displayPhone(phone: string): string {
  const digits = normalizePhone(phone);
  return digits ? `+${digits}` : '';
}

// ───────────── Estado ─────────────

function initialState(kind: ServerEnv['initialData']): AppData {
  const base = createInitialAppData();
  return kind === 'limpio' ? { ...base, ...createCleanBusinessData(), demoMode: false, session: GUEST_SESSION } : { ...base, session: GUEST_SESSION };
}

async function loadState(env: ServerEnv): Promise<{ data: AppData; version: number }> {
  const row = await env.store.loadState();
  if (!row) return { data: initialState(env.initialData), version: 0 };
  const parsed = parseAppData(JSON.stringify(row.data));
  if (!parsed) throw new Error('Los datos guardados en el servidor no tienen la forma esperada.');
  return { data: parsed, version: row.version };
}

async function loadRates(env: ServerEnv): Promise<ExchangeRates> {
  return normalizeRates(await env.store.loadRates());
}

interface Context {
  session: AuthSession;
  tokenHash?: string;
  /** El token del personal ya no vale (venció o se cerró la sesión). */
  expired?: boolean;
  /** Teléfono verificado que todavía no tiene tarjeta de miembro. */
  unregisteredPhone?: string;
}

async function resolve(env: ServerEnv, identity: Identity, data: AppData): Promise<Context> {
  switch (identity.kind) {
    case 'cron':
      return { session: SYSTEM_SESSION };
    case 'staffToken': {
      const tokenHash = sha256Hex(identity.token);
      const rec = await env.store.getSession(tokenHash);
      if (!rec || rec.expiresAt <= env.now().toISOString() || !STAFF_ROLES.includes(rec.role)) {
        return { session: GUEST_SESSION, expired: true };
      }
      return { session: staffSession(rec.role, rec.name), tokenHash };
    }
    case 'client': {
      const client = findClientByPhone(data.clients, identity.phone);
      if (!client) return { session: GUEST_SESSION, unregisteredPhone: displayPhone(identity.phone) };
      return {
        session: { loggedIn: true, name: client.name, contact: client.phone, role: 'cliente', clientId: client.id },
      };
    }
    default:
      return { session: GUEST_SESSION };
  }
}

/** Lo que recibe el teléfono después de cada operación. */
function viewPayload(env: ServerEnv, data: AppData, version: number, session: AuthSession, rates: ExchangeRates): Json {
  return { version, session, rates, data: viewFor(data, session, todayLocal(env.now())) };
}

/**
 * Las marcas de leído compartidas solo cambian si son de quien las toca: un cliente,
 * sus mensajes; el personal, los del personal. Los avisos generales («all») los marca
 * cada teléfono para sí mismo.
 */
function keepSharedReads(before: AppData, after: AppData): AppData {
  if (after.messages === before.messages) return after;
  const prev = new Map(before.messages.map((m) => [m.id, m]));
  const session = after.session;
  const messages = after.messages.map((m) => {
    const old = prev.get(m.id);
    if (!old || old.read === m.read) return m;
    const allowed = isStaffSession(session)
      ? m.audience === 'staff'
      : m.audience === 'client' && !!session.clientId && m.clientId === session.clientId;
    return allowed ? m : { ...m, read: old.read };
  });
  return { ...after, messages };
}

function sameReads(a: AppMessage[], b: AppMessage[]): boolean {
  return a.length === b.length && a.every((m, i) => m === b[i] || (m.id === b[i].id && m.read === b[i].read && JSON.stringify(m) === JSON.stringify(b[i])));
}

interface Tools {
  actions: ReturnType<typeof createActions>;
  getState: () => AppData;
  dispatch: (action: AppAction) => boolean;
  meta: () => ActionMeta;
}

interface Mutation<T> {
  result: T;
  before: AppData;
  data: AppData;
  version: number;
  changed: boolean;
}

/**
 * Carga, aplica y guarda con control de versión. Si otro teléfono guardó en el medio,
 * se vuelve a aplicar sobre lo último (las validaciones se repiten con datos frescos).
 */
async function mutate<T>(env: ServerEnv, session: AuthSession, rates: ExchangeRates, run: (tools: Tools) => T): Promise<Mutation<T>> {
  for (let attempt = 0; attempt < SAVE_ATTEMPTS; attempt++) {
    const loaded = await loadState(env);
    const before: AppData = { ...loaded.data, session };
    let state = before;
    const dispatch = (action: AppAction): boolean => {
      const next = appReducer(state, action);
      if (next === state) return false;
      state = next;
      return true;
    };
    const getState = () => state;
    const actions = createActions({ dispatch, getState, getRates: () => rates });
    const meta = (): ActionMeta => {
      const now = env.now();
      const s = state.session;
      return { id: newId(), now: now.toISOString(), today: todayLocal(now), actor: { name: s.name, role: s.role, clientId: s.clientId } };
    };
    const result = run({ actions, getState, dispatch, meta });
    state = keepSharedReads(before, state);

    const { session: _s, ...restAfter } = state;
    const { session: _b, ...restBefore } = before;
    const unchanged =
      loaded.version !== 0 &&
      Object.keys(restAfter).every((k) =>
        k === 'messages'
          ? sameReads(state.messages, before.messages)
          : (restAfter as Json)[k] === (restBefore as Json)[k]
      );
    if (unchanged) return { result, before, data: state, version: loaded.version, changed: false };

    const saved = await env.store.saveState({ ...state, session: GUEST_SESSION }, loaded.version);
    if (saved !== null) return { result, before, data: state, version: saved, changed: true };
  }
  throw new Error('Hay mucha actividad al mismo tiempo. Intenta de nuevo.');
}

/** Push para los mensajes nuevos y aviso en tiempo real de que hay versión nueva. */
async function notify(env: ServerEnv, before: AppData, after: AppData, version: number): Promise<void> {
  const known = new Set(before.messages.map((m) => m.id));
  const fresh = after.messages.filter((m) => !known.has(m.id) && m.category !== 'chat' && m.sender !== 'cliente');
  if (fresh.length > 0 && env.sendPush) {
    const subs = await env.store.listPushSubs();
    const gone = new Set<string>();
    for (const m of fresh) {
      const targets = subs.filter((s) =>
        m.audience === 'all' ? true : m.audience === 'staff' ? s.role !== 'cliente' : !!m.clientId && s.clientId === m.clientId
      );
      for (const sub of targets) {
        if (gone.has(sub.endpoint)) continue;
        // Misma etiqueta que el aviso local (useNotifications): si llegan los dos, el segundo reemplaza al primero.
        const res = await env.sendPush(sub, { title: m.title, body: m.body, tag: `ekp-${m.category}`, url: '/?tab=mensajes' });
        if (res === 'gone') gone.add(sub.endpoint);
      }
    }
    for (const endpoint of gone) await env.store.deletePushSub(endpoint);
  }
  await env.broadcast?.(version);
}

/** La bitácora de comandos no guarda imágenes enteras. */
function argsForLog(name: string, args: unknown[]): unknown[] {
  if (name !== 'addOverlay' || !isRecord(args[0])) return args;
  const input = args[0];
  return [{ ...input, imageSrc: typeof input.imageSrc === 'string' && input.imageSrc.startsWith('data:') ? '[imagen subida]' : input.imageSrc }];
}

async function issueStaffToken(env: ServerEnv, role: StaffRole, name: string): Promise<string> {
  const token = randomHex(32);
  const expiresAt = new Date(env.now().getTime() + STAFF_SESSION_HOURS * 3_600_000).toISOString();
  await env.store.createSession(sha256Hex(token), { role, name, expiresAt });
  return token;
}

async function refreshRatesIfStale(env: ServerEnv, rates: ExchangeRates, force = false): Promise<ExchangeRates> {
  if (!force && env.now().getTime() - rates.fetchedAt < RATES_REFRESH_MS) return rates;
  try {
    const patch = await env.fetchRates();
    const next = { ...rates, ...patch, fetchedAt: env.now().getTime() };
    await env.store.saveRates(next);
    return next;
  } catch {
    return rates;
  }
}

// ───────────── Operaciones ─────────────

export async function handle(env: ServerEnv, req: ServerRequest): Promise<ServerResponse> {
  const body = isRecord(req.body) ? req.body : {};
  const op = str(body.op, 40);
  const { identity } = req;

  switch (op) {
    case 'view': {
      const [{ data, version }, rates] = await Promise.all([loadState(env), loadRates(env)]);
      const ctx = await resolve(env, identity, data);
      return reply({
        ok: true,
        sessionExpired: !!ctx.expired,
        needsRegistration: !!ctx.unregisteredPhone,
        ...viewPayload(env, data, version, ctx.session, rates),
      });
    }

    case 'command': {
      const id = str(body.id, 80);
      const name = str(body.name, 60);
      const args = Array.isArray(body.args) ? body.args : [];
      const seed = /^[0-9a-f]{32}$/.test(str(body.seed, 64)) ? str(body.seed, 64) : randomHex(16);
      if (!id || !COMMANDS.has(name)) return fail('Acción no válida.');

      const [{ data }, rates] = await Promise.all([loadState(env), loadRates(env)]);
      const ctx = await resolve(env, identity, data);
      if (ctx.expired) return fail('Tu sesión venció. Vuelve a entrar.', 401, { sessionExpired: true });

      const done = await env.store.findCommand(id);
      if (done) {
        const fresh = await loadState(env);
        return reply({ ok: true, duplicate: true, result: done.result, ...viewPayload(env, fresh.data, fresh.version, ctx.session, rates) });
      }

      const m = await mutate(env, ctx.session, rates, ({ actions }) =>
        withRandomSource(seededRandom(seed), () => {
          const fn = (actions as unknown as Record<string, (...a: unknown[]) => unknown>)[name];
          return fn(...args) as Result | undefined;
        })
      );
      const result: Json = isRecord(m.result) ? m.result : { ok: true };
      const ok = result.ok !== false;
      await env.store.logCommand({
        id,
        actor: { name: ctx.session.name, role: ctx.session.role, clientId: ctx.session.clientId },
        name,
        args: argsForLog(name, args),
        ok,
        result,
      });
      if (m.changed) await notify(env, m.before, m.data, m.version);
      return reply({ ok: true, result, ...viewPayload(env, m.data, m.version, ctx.session, rates) });
    }

    case 'registerClient': {
      if (identity.kind !== 'client') return fail('Primero verifica tu teléfono con el código.', 401);
      const rates = await loadRates(env);
      const { data, version } = await loadState(env);
      const ctx = await resolve(env, identity, data);
      if (!ctx.unregisteredPhone) return reply({ ok: true, isNew: false, ...viewPayload(env, data, version, ctx.session, rates) });
      const m = await mutate(env, GUEST_SESSION, rates, ({ actions }) =>
        actions.loginClient({ name: str(body.name, 80), phone: ctx.unregisteredPhone!, plate: str(body.plate, 12) })
      );
      if (!m.result.ok) return fail(m.result.error);
      if (m.changed) await notify(env, m.before, m.data, m.version);
      return reply({ ok: true, isNew: true, ...viewPayload(env, m.data, m.version, m.data.session, rates) });
    }

    case 'pinStatus': {
      const pins = await env.store.getPins();
      return reply({ ok: true, roles: Object.fromEntries(STAFF_ROLES.map((r) => [r, !!pins[r]])) });
    }

    case 'staffLogin': {
      const role = str(body.role, 20) as StaffRole;
      const name = str(body.name, 60).trim();
      const pin = str(body.pin, 12);
      if (!STAFF_ROLES.includes(role)) return fail('Rol no válido.');
      const key = `pin:${req.ip}`;
      const now = env.now();
      const attempts = await env.store.getAttempts(key);
      if (attempts?.lockedUntil && attempts.lockedUntil > now.toISOString()) {
        const wait = Math.ceil((new Date(attempts.lockedUntil).getTime() - now.getTime()) / 1000);
        return fail(`Demasiados intentos. Espera ${wait} s.`, 429);
      }
      if (!name) return fail('Escribe tu nombre (queda en la bitácora).');
      const pins = await env.store.getPins();
      if (!pins[role]) {
        return fail(role === 'admin' ? 'Todavía no hay PIN de administrador: créalo primero.' : 'El administrador aún no asignó un PIN para este rol.');
      }
      if (!checkPin(pins[role], pin)) {
        const failures = (attempts?.failures ?? 0) + 1;
        if (failures >= PIN_MAX_FAILURES) {
          await env.store.setAttempts(key, { failures: 0, lockedUntil: new Date(now.getTime() + PIN_LOCK_MS).toISOString() });
          return fail('PIN incorrecto. Acceso bloqueado por 60 s.', 401);
        }
        await env.store.setAttempts(key, { failures, lockedUntil: null });
        return fail(`PIN incorrecto. Te quedan ${PIN_MAX_FAILURES - failures} intento(s).`, 401);
      }
      await env.store.setAttempts(key, null);
      const token = await issueStaffToken(env, role, name);
      const session = staffSession(role, name);
      const [{ data, version }, rates] = await Promise.all([loadState(env), loadRates(env)]);
      return reply({ ok: true, token, ...viewPayload(env, data, version, session, rates) });
    }

    case 'createAdminPin': {
      const name = str(body.name, 60).trim();
      const pin = str(body.pin, 12);
      if ((await env.store.getPins()).admin) return fail('El PIN de administrador ya existe.');
      if (!name) return fail('Escribe tu nombre.');
      if (!PIN_PATTERN.test(pin)) return fail('El PIN debe tener de 4 a 8 dígitos.');
      if (pin !== str(body.confirm, 12)) return fail('Los PIN no coinciden.');
      await env.store.setPin('admin', createPinRecord(pin));
      const token = await issueStaffToken(env, 'admin', name);
      const session = staffSession('admin', name);
      const rates = await loadRates(env);
      const m = await mutate(env, session, rates, ({ actions }) =>
        actions.recordAudit({ category: 'sistema', action: 'Creó PIN de administrador', target: 'Acceso del personal' })
      );
      return reply({ ok: true, token, ...viewPayload(env, m.data, m.version, session, rates) });
    }

    case 'setRolePin': {
      const { data } = await loadState(env);
      const ctx = await resolve(env, identity, data);
      if (ctx.expired) return fail('Tu sesión venció. Vuelve a entrar.', 401, { sessionExpired: true });
      if (ctx.session.role !== 'admin' || !ctx.session.loggedIn) return fail('Solo el administrador asigna PIN.', 403);
      const role = str(body.role, 20) as StaffRole;
      const pin = str(body.pin, 12);
      if (!STAFF_ROLES.includes(role)) return fail('Rol no válido.');
      if (!PIN_PATTERN.test(pin)) return fail('El PIN debe tener de 4 a 8 dígitos.');
      await env.store.setPin(role, createPinRecord(pin));
      const rates = await loadRates(env);
      const m = await mutate(env, ctx.session, rates, ({ actions }) =>
        actions.recordAudit({ category: 'sistema', action: 'Asignó PIN de acceso', target: ROLE_CONFIGS[role].label })
      );
      if (m.changed) await env.broadcast?.(m.version);
      return reply({ ok: true, ...viewPayload(env, m.data, m.version, ctx.session, rates) });
    }

    case 'logout': {
      if (identity.kind === 'staffToken') await env.store.deleteSession(sha256Hex(identity.token));
      const [{ data, version }, rates] = await Promise.all([loadState(env), loadRates(env)]);
      return reply({ ok: true, ...viewPayload(env, data, version, GUEST_SESSION, rates) });
    }

    case 'ratesRefresh': {
      const rates = await refreshRatesIfStale(env, await loadRates(env), false);
      return reply({ ok: true, rates });
    }

    case 'ratesEdit': {
      const { data } = await loadState(env);
      const ctx = await resolve(env, identity, data);
      if (ctx.expired) return fail('Tu sesión venció. Vuelve a entrar.', 401, { sessionExpired: true });
      const edit = (isRecord(body.edit) ? body.edit : {}) as RatesEdit;
      let rates = await loadRates(env);
      const plan = planRatesEdit(rates, edit, { canEdit: can(ctx.session, 'canEditRates'), canAdjust: can(ctx.session, 'canAdjustRatesManually') });
      if (!plan) return fail('No tienes permiso o no hay cambios.', 403, { rates });
      rates = { ...rates, ...plan.patch };
      await env.store.saveRates(rates);
      if (edit.kind === 'reset') rates = await refreshRatesIfStale(env, rates, true);
      const m = await mutate(env, ctx.session, rates, ({ actions }) => actions.recordAudit(plan.audit));
      if (m.changed) await env.broadcast?.(m.version);
      return reply({ ok: true, ...viewPayload(env, m.data, m.version, ctx.session, rates) });
    }

    case 'pushKey':
      return reply({ ok: true, key: env.vapidPublicKey ?? null });

    case 'pushSubscribe': {
      const sub = isRecord(body.subscription) ? body.subscription : {};
      const keys = isRecord(sub.keys) ? sub.keys : {};
      const endpoint = str(sub.endpoint, 1000);
      if (!/^https:\/\//.test(endpoint) || !str(keys.p256dh) || !str(keys.auth)) return fail('Suscripción no válida.');
      const { data } = await loadState(env);
      const ctx = await resolve(env, identity, data);
      await env.store.savePushSub({
        endpoint,
        keys: { p256dh: str(keys.p256dh), auth: str(keys.auth) },
        role: ctx.session.loggedIn ? ctx.session.role : 'cliente',
        clientId: ctx.session.loggedIn ? ctx.session.clientId : null,
      });
      return reply({ ok: true });
    }

    case 'pushUnsubscribe': {
      const endpoint = str(body.endpoint, 1000);
      if (endpoint) await env.store.deletePushSub(endpoint);
      return reply({ ok: true });
    }

    case 'cron': {
      if (identity.kind !== 'cron') return fail('No autorizado.', 401);
      const rates = await refreshRatesIfStale(env, await loadRates(env));
      const m = await mutate(env, SYSTEM_SESSION, rates, ({ actions }) => actions.runDueAlerts());
      if (m.changed) await notify(env, m.before, m.data, m.version);
      return reply({ ok: true, changed: m.changed });
    }

    case 'importData': {
      const { data } = await loadState(env);
      const ctx = await resolve(env, identity, data);
      if (ctx.expired) return fail('Tu sesión venció. Vuelve a entrar.', 401, { sessionExpired: true });
      if (!can(ctx.session, 'canManageRoles')) return fail('No tienes permiso para esta acción.', 403);
      if (body.confirm !== 'REEMPLAZAR') return fail('Falta confirmar el reemplazo de los datos.');
      const incoming = parseAppData(JSON.stringify(body.data ?? null));
      if (!incoming) return fail('El archivo no tiene datos válidos de la app.');
      const rates = await loadRates(env);
      const { version: _v, demoMode, session: _s, displayCurrency: _c, ...business } = incoming;
      const m = await mutate(env, ctx.session, rates, ({ dispatch, meta }) =>
        dispatch({ type: 'data/replace', payload: { data: business, demoMode, auditAction: 'Importó datos de un teléfono al servidor' }, meta: meta() })
      );
      if (m.changed) await notify(env, m.before, m.data, m.version);
      return reply({ ok: true, ...viewPayload(env, m.data, m.version, ctx.session, rates) });
    }

    default:
      return fail('Operación desconocida.');
  }
}
