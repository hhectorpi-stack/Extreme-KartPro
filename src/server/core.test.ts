import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActions, type BookingFormInput } from '../context/createActions';
import { DEMO_CLIENT_IDS } from '../data/demoData';
import { seededRandom, withRandomSource } from '../lib/ids';
import { DEFAULT_RATES } from '../services/currencyService';
import { appReducer } from '../state/reducer';
import type { AppAction } from '../state/actions';
import type { AppData } from '../state/types';
import type { AuthSession, ExchangeRates } from '../types';
import { handle, type Identity, type PushSub, type ServerEnv } from './core';
import { createMemoryStore } from './memoryStore';

const JHONATAN_PHONE = '584145550101'; // como lo entrega Supabase Auth
const SEED = '0123456789abcdef0123456789abcdef';

type Body = Record<string, unknown>;
interface Reply {
  ok: boolean;
  error?: string;
  data?: AppData;
  session?: AuthSession;
  result?: Body;
  token?: string;
  rates?: ExchangeRates;
  roles?: Record<string, boolean>;
  needsRegistration?: boolean;
  sessionExpired?: boolean;
  duplicate?: boolean;
}

function setup(opts: { sendPush?: ServerEnv['sendPush']; fetchRates?: ServerEnv['fetchRates'] } = {}) {
  const mem = createMemoryStore();
  const broadcasts: number[] = [];
  const env: ServerEnv = {
    store: mem.store,
    now: () => new Date(),
    fetchRates: opts.fetchRates ?? (async () => ({ usdtToBrl: 5.5, isLiveBrl: true })),
    sendPush: opts.sendPush,
    broadcast: async (v) => {
      broadcasts.push(v);
    },
    vapidPublicKey: 'BPublicKey',
  };
  const call = async (identity: Identity, body: Body, ip = '10.0.0.1') => {
    const res = await handle(env, { identity, ip, body });
    return { status: res.status, ...(res.body as unknown as Reply) };
  };
  return { mem, env, call, broadcasts };
}

const GUEST: Identity = { kind: 'guest' };
const JHONATAN: Identity = { kind: 'client', phone: JHONATAN_PHONE };
const staff = (token: string): Identity => ({ kind: 'staffToken', token });

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const booking = (patch: Partial<BookingFormInput> = {}): BookingFormInput => ({
  clientId: null,
  serviceId: 'srv-01',
  addonIds: [],
  vehicleType: 'sedan',
  plate: 'AB123CD',
  vehicleModel: 'Toyota Corolla',
  vehicleColor: 'Negro',
  date: tomorrow(),
  timeSlot: '13:30',
  couponCode: null,
  useFreeWash: false,
  notes: '',
  ...patch,
});

async function adminToken(call: ReturnType<typeof setup>['call']): Promise<string> {
  const res = await call(GUEST, { op: 'createAdminPin', name: 'Dueño', pin: '4321', confirm: '4321' });
  expect(res.ok, res.error).toBe(true);
  return res.token!;
}

let n = 0;
const cmd = (name: string, args: unknown[], seed = SEED) => ({ op: 'command', id: `cmd-${++n}`, name, args, seed });

describe('vista según quién pregunta', () => {
  it('el invitado ve lo público y nada privado', async () => {
    const { call } = setup();
    const res = await call(GUEST, { op: 'view' });
    expect(res.ok).toBe(true);
    const data = res.data!;
    expect(data.session.loggedIn).toBe(false);
    expect(data.clients).toEqual([]);
    expect(data.auditLog).toEqual([]);
    expect(data.cashTransactions).toEqual([]);
    expect(data.services.length).toBeGreaterThan(0);
    // Las reservas ajenas llegan sin placa, nombre ni código.
    expect(data.bookings.length).toBeGreaterThan(0);
    for (const b of data.bookings) {
      expect(b.plate).toBe('');
      expect(b.ownerName).toBe('');
      expect(b.id).toMatch(/^otro-/);
    }
  });

  it('el cliente con teléfono verificado ve su tarjeta y solo lo suyo', async () => {
    const { call } = setup();
    const res = await call(JHONATAN, { op: 'view' });
    const data = res.data!;
    expect(res.session).toMatchObject({ loggedIn: true, role: 'cliente', clientId: DEMO_CLIENT_IDS.jhonatan });
    expect(data.clients.map((c) => c.id)).toEqual([DEMO_CLIENT_IDS.jhonatan]);
    for (const b of data.bookings) {
      if (b.clientId !== DEMO_CLIENT_IDS.jhonatan) expect(b.plate).toBe('');
    }
    expect(data.storeOrders.every((o) => o.clientId === DEMO_CLIENT_IDS.jhonatan)).toBe(true);
  });

  it('un teléfono nuevo se registra y queda como cliente', async () => {
    const { call } = setup();
    const phone: Identity = { kind: 'client', phone: '5511999990000' };
    const first = await call(phone, { op: 'view' });
    expect(first.needsRegistration).toBe(true);
    expect((await call(phone, { op: 'registerClient', name: '' })).ok).toBe(false);
    const reg = await call(phone, { op: 'registerClient', name: 'Lucía Prado', plate: 'qwe1234' });
    expect(reg.ok, reg.error).toBe(true);
    expect(reg.session).toMatchObject({ loggedIn: true, role: 'cliente', name: 'Lucía Prado' });
    expect(reg.data!.clients[0]).toMatchObject({ phone: '+5511999990000', plate: 'QWE1234' });
    const again = await call(phone, { op: 'view' });
    expect(again.needsRegistration).toBe(false);
    expect(again.session?.clientId).toBe(reg.session?.clientId);
  });
});

describe('comandos', () => {
  it('la reserva del cliente sale con el mismo código en el teléfono y en el servidor', async () => {
    const { call } = setup();
    const view = await call(JHONATAN, { op: 'view' });

    // Lo que hace la app al instante, sobre lo que recibió del servidor…
    let local = view.data!;
    const dispatch = (a: AppAction) => {
      const next = appReducer(local, a);
      if (next === local) return false;
      local = next;
      return true;
    };
    const actions = createActions({ dispatch, getState: () => local, getRates: () => view.rates! });
    const mine = withRandomSource(seededRandom(SEED), () => actions.createBooking(booking()));
    expect(mine.ok).toBe(true);

    // …y lo que guarda el servidor con la misma semilla.
    const res = await call(JHONATAN, cmd('createBooking', [booking()]));
    expect(res.result).toMatchObject({ ok: true });
    const saved = res.data!.bookings.find((b) => b.plate === 'AB123CD' && b.date === tomorrow());
    expect(saved?.id).toBe(mine.ok ? mine.booking.id : 'x');
    expect(saved?.clientId).toBe(DEMO_CLIENT_IDS.jhonatan);
  });

  it('un cliente no puede confirmar pagos ni tocar datos ajenos', async () => {
    const { call, mem } = setup();
    const admin = await adminToken(call);
    const unpaid = (await call(staff(admin), { op: 'view' })).data!.bookings.find((b) => !b.payment && b.totalBrl > 0)!;
    const before = mem.version;
    const res = await call(JHONATAN, cmd('confirmPayment', [unpaid.id, 'pix_brl']));
    expect(res.result).toMatchObject({ ok: false });
    expect(mem.version).toBe(before);
    const rename = await call(JHONATAN, cmd('updateClient', [DEMO_CLIENT_IDS.jhonatan, { name: 'Hacker' }]));
    expect(rename.result).toMatchObject({ ok: false });
  });

  it('el admin confirma un pago: suma el sello una sola vez aunque el teléfono reenvíe', async () => {
    const { call, broadcasts } = setup();
    const admin = await adminToken(call);
    const data = (await call(staff(admin), { op: 'view' })).data!;
    const unpaid = data.bookings.find((b) => b.clientId === DEMO_CLIENT_IDS.jhonatan && !b.payment && b.totalBrl > 0)!;
    const stamps = data.clients.find((c) => c.id === DEMO_CLIENT_IDS.jhonatan)!.stamps;

    const body = cmd('confirmPayment', [unpaid.id, 'efectivo_brl']);
    const first = await call(staff(admin), body);
    expect(first.result).toMatchObject({ ok: true, stampAwarded: true });
    const second = await call(staff(admin), body);
    expect(second.duplicate).toBe(true);
    const jhonatan = second.data!.clients.find((c) => c.id === DEMO_CLIENT_IDS.jhonatan)!;
    expect(jhonatan.stamps).toBe((stamps + 1) % 10);
    expect(broadcasts.length).toBeGreaterThan(0);

    // El cliente lo ve en su tarjeta.
    const mine = await call(JHONATAN, { op: 'view' });
    expect(mine.data!.clients[0].totalWashes).toBe(jhonatan.totalWashes);
  });

  it('si otro teléfono guardó en el medio, vuelve a aplicar sobre lo último', async () => {
    const { call, mem } = setup();
    const admin = await adminToken(call);
    const save = mem.store.saveState;
    let conflicts = 1;
    mem.store.saveState = async (data, expected) => {
      if (conflicts-- > 0) mem.bumpVersion();
      return save(data, expected);
    };
    const res = await call(staff(admin), cmd('setRewardsEnabled', [true]));
    expect(res.result).toMatchObject({ ok: true });
    expect(res.data!.features.rewards).toBe(true);
  });

  it('acción desconocida o de sesión: rechazada', async () => {
    const { call } = setup();
    expect((await call(GUEST, cmd('loginStaff', [{}]))).ok).toBe(false);
    expect((await call(GUEST, cmd('setRolePin', ['admin', '1111']))).ok).toBe(false);
  });

  it('un cliente no marca como leídos los avisos generales para todos', async () => {
    const { call } = setup();
    const admin = await adminToken(call);
    const all = (await call(staff(admin), { op: 'view' })).data!.messages.filter((m) => m.audience === 'all' && !m.read);
    expect(all.length).toBeGreaterThan(0);
    await call(JHONATAN, cmd('markAllRead', []));
    const after = (await call(staff(admin), { op: 'view' })).data!.messages.filter((m) => m.audience === 'all' && !m.read);
    expect(after.length).toBe(all.length);
    // Los suyos sí quedan leídos.
    const mine = (await call(JHONATAN, { op: 'view' })).data!.messages.filter((m) => m.audience === 'client');
    expect(mine.every((m) => m.read)).toBe(true);
  });
});

describe('acceso del personal', () => {
  it('sin PIN de admin hay que crearlo; después el admin asigna los demás', async () => {
    const { call } = setup();
    expect((await call(GUEST, { op: 'pinStatus' })).roles).toMatchObject({ admin: false });
    const noPin = await call(GUEST, { op: 'staffLogin', role: 'admin', name: 'X', pin: '1234' });
    expect(noPin.error).toMatch(/créalo primero/);
    const admin = await adminToken(call);
    expect((await call(GUEST, { op: 'createAdminPin', name: 'Otro', pin: '9999', confirm: '9999' })).ok).toBe(false);

    expect((await call(staff(admin), { op: 'setRolePin', role: 'operador', pin: '2468' })).ok).toBe(true);
    const op = await call(GUEST, { op: 'staffLogin', role: 'operador', name: 'Luis', pin: '2468' });
    expect(op.ok).toBe(true);
    expect(op.session).toMatchObject({ role: 'operador', name: 'Luis' });
    // El operador no asigna PIN ni confirma pagos.
    expect((await call(staff(op.token!), { op: 'setRolePin', role: 'admin', pin: '0000' })).ok).toBe(false);
    const audit = (await call(staff(admin), { op: 'view' })).data!.auditLog.map((a) => a.action);
    expect(audit).toContain('Asignó PIN de acceso');
    expect(audit).toContain('Creó PIN de administrador');
  });

  it('5 PIN incorrectos bloquean 60 s esa conexión', async () => {
    const { call } = setup();
    await adminToken(call);
    for (let i = 0; i < 4; i++) {
      const r = await call(GUEST, { op: 'staffLogin', role: 'admin', name: 'X', pin: '0000' });
      expect(r.error).toMatch(/Te quedan/);
    }
    expect((await call(GUEST, { op: 'staffLogin', role: 'admin', name: 'X', pin: '0000' })).error).toMatch(/bloqueado/);
    expect((await call(GUEST, { op: 'staffLogin', role: 'admin', name: 'X', pin: '4321' })).error).toMatch(/Espera/);
    // Otra conexión no está bloqueada.
    expect((await call(GUEST, { op: 'staffLogin', role: 'admin', name: 'X', pin: '4321' }, '10.0.0.2')).ok).toBe(true);
  });

  it('un token cerrado o vencido ya no vale', async () => {
    const { call, env } = setup();
    const admin = await adminToken(call);
    await call(staff(admin), { op: 'logout' });
    const res = await call(staff(admin), cmd('setRewardsEnabled', [true]));
    expect(res.status).toBe(401);
    expect(res.sessionExpired).toBe(true);

    const fresh = await adminToken(setup().call); // otro servidor: no sirve aquí
    expect((await call(staff(fresh), { op: 'view' })).sessionExpired).toBe(true);

    const later = await call(GUEST, { op: 'staffLogin', role: 'admin', name: 'Dueño', pin: '4321' });
    env.now = () => new Date(Date.now() + 13 * 3_600_000);
    expect((await call(staff(later.token!), { op: 'view' })).sessionExpired).toBe(true);
  });
});

describe('tasas, push y tareas programadas', () => {
  it('el admin elige la fuente; solo el desarrollador fija el divisor', async () => {
    const { call } = setup();
    const admin = await adminToken(call);
    expect((await call(staff(admin), { op: 'ratesEdit', edit: { kind: 'divisor', value: 5 } })).ok).toBe(false);
    const mode = await call(staff(admin), { op: 'ratesEdit', edit: { kind: 'venMode', mode: 'paralelo' } });
    expect(mode.ok).toBe(true);
    expect((mode.rates as ExchangeRates).venMode).toBe('paralelo');

    await call(staff(admin), { op: 'setRolePin', role: 'developer', pin: '1357' });
    const dev = (await call(GUEST, { op: 'staffLogin', role: 'developer', name: 'Dev', pin: '1357' })).token!;
    const div = await call(staff(dev), { op: 'ratesEdit', edit: { kind: 'divisor', value: 5 } });
    expect((div.rates as ExchangeRates).divisor).toBe(5);
    expect(div.data!.auditLog[0].action).toMatch(/divisor/);
    // Los clientes reciben las mismas tasas.
    expect(((await call(JHONATAN, { op: 'view' })).rates as ExchangeRates).divisor).toBe(5);
  });

  it('las tasas se actualizan desde las APIs como mucho cada 10 minutos', async () => {
    const fetchRates = vi.fn(async () => ({ usdtToBrl: 5.9, isLiveBrl: true }));
    const { call } = setup({ fetchRates });
    const first = await call(GUEST, { op: 'ratesRefresh' });
    expect((first.rates as ExchangeRates).usdtToBrl).toBe(5.9);
    await call(GUEST, { op: 'ratesRefresh' });
    expect(fetchRates).toHaveBeenCalledTimes(1);
    expect((first.rates as ExchangeRates).divisor).toBe(DEFAULT_RATES.divisor);
  });

  it('«¡Listo!» llega por push solo al teléfono de ese cliente', async () => {
    const sent: Array<{ sub: PushSub; title: string }> = [];
    const sendPush = vi.fn(async (sub: PushSub, p: { title: string }) => {
      sent.push({ sub, title: p.title });
      return sub.endpoint.includes('viejo') ? ('gone' as const) : ('ok' as const);
    });
    const { call, mem } = setup({ sendPush });
    const admin = await adminToken(call);
    const keys = { p256dh: 'k', auth: 'a' };
    await call(JHONATAN, { op: 'pushSubscribe', subscription: { endpoint: 'https://push.example/jhonatan', keys } });
    await call(JHONATAN, { op: 'pushSubscribe', subscription: { endpoint: 'https://push.example/jhonatan-viejo', keys } });
    await call(GUEST, { op: 'pushSubscribe', subscription: { endpoint: 'https://push.example/otro', keys } });
    expect((await call(GUEST, { op: 'pushSubscribe', subscription: { endpoint: 'http://inseguro', keys } })).ok).toBe(false);

    const data = (await call(staff(admin), { op: 'view' })).data!;
    const inBay = data.bookings.find((b) => b.clientId === DEMO_CLIENT_IDS.jhonatan && (b.stage === 'en_lavado' || b.stage === 'secado_detalles'))!;
    const res = await call(staff(admin), cmd('markReady', [inBay.id]));
    expect(res.result).toMatchObject({ ok: true });

    const endpoints = sent.map((s) => s.sub.endpoint);
    expect(endpoints).toContain('https://push.example/jhonatan');
    expect(endpoints).not.toContain('https://push.example/otro');
    // La suscripción vencida se borra.
    expect(mem.subs.map((s) => s.endpoint)).not.toContain('https://push.example/jhonatan-viejo');
  });

  it('la tarea programada solo corre con su clave', async () => {
    const { call } = setup();
    expect((await call(GUEST, { op: 'cron' })).status).toBe(401);
    expect((await call({ kind: 'cron' }, { op: 'cron' })).ok).toBe(true);
  });

  it('importar datos de un teléfono pide permiso y confirmación', async () => {
    const { call } = setup();
    const admin = await adminToken(call);
    const mine = (await call(staff(admin), { op: 'view' })).data!;
    const data = { ...mine, clients: mine.clients.slice(0, 1) };
    expect((await call(JHONATAN, { op: 'importData', data, confirm: 'REEMPLAZAR' })).ok).toBe(false);
    expect((await call(staff(admin), { op: 'importData', data })).ok).toBe(false);
    const res = await call(staff(admin), { op: 'importData', data, confirm: 'REEMPLAZAR' });
    expect(res.ok, res.error).toBe(true);
    expect(res.data!.clients).toHaveLength(1);
  });
});

describe('zona horaria del negocio', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(async () => {
    vi.useRealTimers();
    (await import('../lib/dates')).setBusinessTimeZone(null);
  });

  it('a las 02:00 UTC en Caracas todavía es el día anterior', async () => {
    const dates = await import('../lib/dates');
    dates.setBusinessTimeZone('America/Caracas');
    const d = new Date('2026-12-19T02:30:00Z');
    expect(dates.todayLocal(d)).toBe('2026-12-18');
    expect(dates.formatHHMM(d)).toBe('22:30');
    expect(dates.minutesOfDay(d)).toBe(22 * 60 + 30);
  });
});
