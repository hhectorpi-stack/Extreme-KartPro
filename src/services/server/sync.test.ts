import { describe, expect, it, vi } from 'vitest';
import type { BookingFormInput } from '../../context/createActions';
import { handle, type Identity, type ServerEnv } from '../../server/core';
import { createMemoryStore } from '../../server/memoryStore';
import type { AppData } from '../../state/types';
import { OfflineError, toE164, type ApiReply, type Json } from './api';
import { applyCommand, replayPending, type PendingCommand } from './replay';
import { OUTBOX_KEY, createServerSync, type ServerView, type SyncHandlers } from './sync';

const JHONATAN: Identity = { kind: 'client', phone: '584145550101' };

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

/** Servidor real (núcleo + almacenamiento en memoria) visto como lo ve el teléfono. */
function server(identity: Identity = JHONATAN) {
  const mem = createMemoryStore();
  const env: ServerEnv = { store: mem.store, now: () => new Date(), fetchRates: async () => ({}) };
  let offline = false;
  let calls = 0;
  const call = async (body: Json): Promise<ApiReply> => {
    calls++;
    if (offline) throw new OfflineError();
    const res = await handle(env, { identity, ip: '10.0.0.9', body });
    // Como por la red: el teléfono recibe una copia, nunca el objeto del servidor.
    return { status: res.status, body: JSON.parse(JSON.stringify(res.body)) as Json };
  };
  return {
    mem,
    call,
    setOffline: (v: boolean) => {
      offline = v;
    },
    calls: () => calls,
  };
}

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    map,
  };
}

/** Temporizador manual: los reintentos solo corren cuando la prueba lo pide. */
function manualTimers() {
  const queue: Array<{ fn: () => void; ms: number }> = [];
  return {
    schedule: (fn: () => void, ms: number) => {
      const entry = { fn, ms };
      queue.push(entry);
      return () => {
        const i = queue.indexOf(entry);
        if (i >= 0) queue.splice(i, 1);
      };
    },
    runAll: () => queue.splice(0).forEach((e) => e.fn()),
    delays: () => queue.map((e) => e.ms),
  };
}

function handlers() {
  const views: ServerView[] = [];
  const rejected: string[] = [];
  let expired = 0;
  const h: SyncHandlers = {
    onView: (v) => views.push(v),
    onRejected: (_i, e) => rejected.push(e),
    onSessionExpired: () => {
      expired++;
    },
    onStatus: () => undefined,
  };
  return { h, views, rejected, expired: () => expired };
}

const SEED = 'fedcba9876543210fedcba9876543210';

describe('sincronización con el servidor', () => {
  it('la reserva hecha sin esperar al servidor queda igual en el servidor (mismo código)', async () => {
    const srv = server();
    const reg = await srv.call({ op: 'registerClient', name: 'Jhonatan Gonzalez', plate: 'AB123CD' });
    expect(reg.body.ok).toBe(true);
    const start = reg.body as unknown as ServerView;

    // El teléfono la aplica al instante con una semilla…
    const cmd: PendingCommand = { id: 'c-1', name: 'createBooking', args: [booking({ clientId: start.session.clientId })], seed: SEED };
    const local = applyCommand({ ...start.data, session: start.session }, start.rates, cmd);
    const localResult = local.result as { ok: boolean; booking: { id: string } };
    expect(localResult.ok).toBe(true);

    // …y el servidor la repite con la misma semilla.
    const t = handlers();
    const sync = createServerSync({ call: srv.call, storage: memoryStorage() }, t.h);
    sync.enqueue(cmd);
    await sync.flush();

    expect(t.rejected).toEqual([]);
    const last = t.views.at(-1)!;
    expect(last.data.bookings.some((b) => b.id === localResult.booking.id)).toBe(true);
    expect(sync.pending()).toHaveLength(0);
  });

  it('sin red guarda la cola, reintenta con espera y envía al volver la señal', async () => {
    const srv = server();
    await srv.call({ op: 'registerClient', name: 'Jhonatan Gonzalez' });
    const storage = memoryStorage();
    const timers = manualTimers();
    const statuses: boolean[] = [];
    const t = handlers();
    const sync = createServerSync(
      { call: srv.call, storage, schedule: timers.schedule, retryDelays: [100, 200] },
      { ...t.h, onStatus: (s) => statuses.push(s.online) }
    );

    srv.setOffline(true);
    sync.enqueue({ id: 'c-2', name: 'sendChat', args: ['¿A qué hora abren?'], seed: SEED });
    await sync.flush();
    expect(sync.status()).toMatchObject({ online: false, pending: 1 });
    expect(JSON.parse(storage.map.get(OUTBOX_KEY)!)).toHaveLength(1);
    expect(timers.delays()).toEqual([100]);

    // Al cerrar y volver a abrir la app la cola sigue ahí.
    const reopened = createServerSync({ call: srv.call, storage, schedule: timers.schedule }, t.h);
    expect(reopened.pending().map((c) => c.id)).toEqual(['c-2']);

    srv.setOffline(false);
    timers.runAll();
    await sync.flush();
    expect(sync.status()).toMatchObject({ online: true, pending: 0 });
    expect(storage.map.has(OUTBOX_KEY)).toBe(false);
    expect(statuses).toContain(false);
    expect(t.views.at(-1)!.data.messages.some((m) => m.body === '¿A qué hora abren?')).toBe(true);
  });

  it('si la respuesta se perdió, reenviar no duplica (el servidor recuerda el comando)', async () => {
    const srv = server();
    const reg = await srv.call({ op: 'registerClient', name: 'Jhonatan Gonzalez' });
    const clientId = (reg.body as unknown as ServerView).session.clientId;
    const cmd: PendingCommand = { id: 'c-3', name: 'createBooking', args: [booking({ clientId, timeSlot: '15:00' })], seed: SEED };
    await srv.call({ op: 'command', ...cmd }); // llegó, pero el teléfono no recibió la respuesta

    const t = handlers();
    const sync = createServerSync({ call: srv.call, storage: memoryStorage() }, t.h);
    sync.enqueue(cmd);
    await sync.flush();
    const mine = t.views.at(-1)!.data.bookings.filter((b) => b.clientId === clientId && b.timeSlot === '15:00');
    expect(mine).toHaveLength(1);
  });

  it('avisa cuando el servidor rechaza un cambio y sigue con el resto', async () => {
    const calls: Json[] = [];
    const call = async (body: Json): Promise<ApiReply> => {
      calls.push(body);
      const rejected = body.id === 'a';
      return {
        status: 200,
        body: { ok: true, result: rejected ? { ok: false, error: 'Ese horario ya se llenó.' } : { ok: true }, ...fakeView(calls.length) },
      };
    };
    const t = handlers();
    const sync = createServerSync({ call, storage: null }, t.h);
    sync.enqueue({ id: 'a', name: 'createBooking', args: [], seed: SEED });
    sync.enqueue({ id: 'b', name: 'sendChat', args: ['hola'], seed: SEED });
    await sync.flush();
    expect(t.rejected).toEqual(['Ese horario ya se llenó.']);
    expect(calls.map((c) => c.id)).toEqual(['a', 'b']);
    expect(sync.pending()).toHaveLength(0);
  });

  it('con la sesión vencida descarta la cola de esa sesión y vuelve a pedir la vista', async () => {
    const bodies: Json[] = [];
    const call = async (body: Json): Promise<ApiReply> => {
      bodies.push(body);
      if (body.op === 'command') return { status: 401, body: { ok: false, error: 'Tu sesión venció.', sessionExpired: true } };
      return { status: 200, body: { ok: true, ...fakeView(9) } };
    };
    const t = handlers();
    const sync = createServerSync({ call, storage: null }, t.h);
    sync.enqueue({ id: 'x', name: 'advanceStage', args: ['RSV-1'], seed: SEED });
    sync.enqueue({ id: 'y', name: 'advanceStage', args: ['RSV-2'], seed: SEED });
    await sync.flush();
    expect(t.expired()).toBe(1);
    expect(bodies.map((b) => b.op)).toEqual(['command', 'view']);
    expect(sync.pending()).toHaveLength(0);
    expect(t.views.at(-1)!.version).toBe(9);
  });

  it('tras varios errores del servidor deja de insistir con ese cambio', async () => {
    const timers = manualTimers();
    const call = vi.fn(async (): Promise<ApiReply> => ({ status: 500, body: { ok: false, error: 'Error del servidor.' } }));
    const t = handlers();
    const sync = createServerSync({ call, storage: null, schedule: timers.schedule, retryDelays: [1] }, t.h);
    sync.enqueue({ id: 'z', name: 'sendChat', args: ['hola'], seed: SEED });
    for (let i = 0; i < 6; i++) {
      await sync.flush();
      timers.runAll();
    }
    await sync.flush();
    expect(call).toHaveBeenCalledTimes(5);
    expect(t.rejected).toEqual(['Error del servidor.']);
    expect(sync.pending()).toHaveLength(0);
  });

  it('no retrocede a una vista vieja, salvo al cambiar de sesión', () => {
    const t = handlers();
    const sync = createServerSync({ call: async () => ({ status: 200, body: {} }), storage: null }, t.h);
    sync.applyView(fakeView(5));
    sync.applyView(fakeView(3));
    expect(t.views.map((v) => v.version)).toEqual([5]);
    sync.applyView(fakeView(3), true);
    expect(t.views.map((v) => v.version)).toEqual([5, 3]);
  });

  it('el aviso en tiempo real solo pide la vista si hay una versión más nueva', async () => {
    const timers = manualTimers();
    const call = vi.fn(async (): Promise<ApiReply> => ({ status: 200, body: { ok: true, ...fakeView(8) } }));
    const t = handlers();
    const sync = createServerSync({ call, storage: null, schedule: timers.schedule }, t.h);
    sync.applyView(fakeView(7));
    sync.notifyVersion(7);
    expect(timers.delays()).toEqual([]);
    sync.notifyVersion(8);
    sync.notifyVersion(8);
    expect(timers.delays()).toEqual([250]);
    timers.runAll();
    await vi.waitFor(() => expect(t.views.at(-1)!.version).toBe(8));
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('los cambios en camino se ven encima de la vista del servidor', async () => {
    const srv = server();
    const reg = await srv.call({ op: 'registerClient', name: 'Jhonatan Gonzalez' });
    const view = reg.body as unknown as ServerView;
    const pending: PendingCommand[] = [{ id: 'p', name: 'sendChat', args: ['¿Tienen cera?'], seed: SEED }];
    const shown = replayPending({ ...view.data, session: view.session }, view.rates, pending);
    expect(shown.messages.some((m) => m.body === '¿Tienen cera?')).toBe(true);
    expect(view.data.messages.some((m) => m.body === '¿Tienen cera?')).toBe(false);
  });
});

describe('teléfono internacional para el código por SMS', () => {
  it.each([
    ['+58 414 555 0101', '+584145550101'],
    ['0058 414-555-0101', '+584145550101'],
    ['+55 (95) 99123-4567', '+5595991234567'],
  ])('%s → %s', (raw, e164) => expect(toE164(raw)).toBe(e164));

  it.each(['0414 555 0101', '555 0101', '+12'])('rechaza %s (sin código de país o muy corto)', (raw) => expect(toE164(raw)).toBeNull());
});

function fakeView(version: number): ServerView {
  return {
    version,
    session: { loggedIn: false, name: '', contact: '', role: 'cliente', clientId: null },
    rates: {} as ServerView['rates'],
    data: { messages: [] } as unknown as AppData,
  };
}
