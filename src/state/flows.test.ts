import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildOverlay, createActions, type BookingFormInput, type OverlayInput } from '../context/createActions';
import { DEMO_CLIENT_IDS, createInitialAppData } from '../data/demoData';
import { ROLE_CONFIGS, allowedScreens } from '../data/roles';
import { DEFAULT_RATES } from '../services/currencyService';
import type { AuthSession } from '../types';
import type { AppAction } from './actions';
import { appReducer } from './reducer';
import { bookingsForViewer, ordersForViewer, visibleMessages } from './selectors';
import { parseAppData } from './storage';
import { MAX_OVERLAYS, type AppData } from './types';

const staff = (role: AuthSession['role'], name: string): AuthSession => ({ loggedIn: true, name, contact: '', role, clientId: null });
const ADMIN = staff('admin', 'Admin');
const DEV = staff('developer', 'Dev');
const GERENTE = staff('gerente', 'Gerente');
const OPERADOR = staff('operador', 'Operador');
const JHONATAN: AuthSession = { loggedIn: true, name: 'Jhonatan Gonzalez', contact: '', role: 'cliente', clientId: DEMO_CLIENT_IDS.jhonatan };
const GUEST: AuthSession = { loggedIn: false, name: 'Invitado', contact: '', role: 'cliente', clientId: null };

/** La app real en miniatura: mismo reductor y mismas acciones, sin React ni localStorage. */
function setup(session: AuthSession) {
  let state: AppData = { ...createInitialAppData(new Date()), session };
  const dispatch = (action: AppAction) => {
    const next = appReducer(state, action);
    if (next === state) return false;
    state = next;
    return true;
  };
  const actions = createActions({ dispatch, getState: () => state, getRates: () => DEFAULT_RATES });
  return {
    actions,
    dispatch,
    get state() {
      return state;
    },
    as(s: AuthSession) {
      state = { ...state, session: s };
    },
    client(id: string) {
      const c = state.clients.find((x) => x.id === id);
      if (!c) throw new Error(`Cliente ${id} no existe`);
      return c;
    },
  };
}

const TODAY = '2026-06-15';
const bookingInput = (patch: Partial<BookingFormInput> = {}): BookingFormInput => ({
  clientId: null,
  serviceId: 'srv-01',
  addonIds: [],
  vehicleType: 'sedan',
  plate: 'KPR2B24',
  vehicleModel: 'VW Golf',
  vehicleColor: 'Negro',
  date: TODAY,
  timeSlot: '13:30',
  paymentMethod: 'pix_brl',
  couponCode: null,
  useFreeWash: false,
  notes: '',
  ...patch,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0, 0));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('sellos: solo el administrador, al confirmar el pago', () => {
  it('nadie más puede confirmar el pago ni sumar sellos', () => {
    const h = setup(ADMIN);
    const jhonatan = DEMO_CLIENT_IDS.jhonatan;
    const unpaid = h.state.bookings.find((b) => b.clientId === jhonatan && !b.payment && b.totalBrl > 0);
    expect(unpaid).toBeDefined();
    const before = h.client(jhonatan);

    for (const s of [DEV, GERENTE, OPERADOR, JHONATAN, GUEST]) {
      h.as(s);
      expect(h.actions.confirmPayment(unpaid!.id, 'pix_brl').ok).toBe(false);
    }
    expect(h.client(jhonatan).stamps).toBe(before.stamps);

    h.as(ADMIN);
    const cashBefore = h.state.cashTransactions.length;
    const res = h.actions.confirmPayment(unpaid!.id, 'efectivo_brl');
    expect(res).toMatchObject({ ok: true, stampAwarded: true, completedCard: false });
    expect(h.client(jhonatan).stamps).toBe(before.stamps + 1);
    expect(h.client(jhonatan).totalWashes).toBe(before.totalWashes + 1);
    expect(h.state.cashTransactions).toHaveLength(cashBefore + 1);
    expect(h.state.cashTransactions[0]).toMatchObject({ refId: unpaid!.id, amountBrl: unpaid!.totalBrl, paymentMethod: 'efectivo_brl' });

    // Confirmar dos veces no da dos sellos.
    expect(h.actions.confirmPayment(unpaid!.id, 'efectivo_brl').ok).toBe(false);
    expect(h.client(jhonatan).stamps).toBe(before.stamps + 1);
  });

  it('una acción forjada (rol falso o cliente directo) no pasa el reductor', () => {
    const h = setup(JHONATAN);
    const unpaid = h.state.bookings.find((b) => b.clientId === JHONATAN.clientId && !b.payment)!;
    const meta = { id: 'forjada', now: new Date().toISOString(), today: TODAY };
    const fakeAdmin: AppAction = {
      type: 'payment/confirmBooking',
      payload: { bookingId: unpaid.id, method: 'pix_brl' },
      meta: { ...meta, actor: { name: 'Hacker', role: 'admin', clientId: null } },
    };
    const asClient: AppAction = { ...fakeAdmin, meta: { ...meta, actor: { name: JHONATAN.name, role: 'cliente', clientId: JHONATAN.clientId } } };
    expect(h.dispatch(fakeAdmin)).toBe(false);
    expect(h.dispatch(asClient)).toBe(false);
    expect(h.state.bookings.find((b) => b.id === unpaid.id)?.payment).toBeUndefined();
  });

  it('el décimo sello completa la tarjeta y da un lavado gratis', () => {
    const h = setup(ADMIN);
    const maria = DEMO_CLIENT_IDS.maria;
    expect(h.client(maria).stamps).toBe(9);
    const created = h.actions.createBooking(bookingInput({ clientId: maria, plate: 'MAR1A23' }));
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const res = h.actions.confirmPayment(created.booking.id, 'pix_brl');
    expect(res).toMatchObject({ ok: true, stampAwarded: true, completedCard: true });
    expect(h.client(maria).stamps).toBe(0);
    expect(h.client(maria).freeWashesAvailable).toBe(1);
  });
});

describe('reservas', () => {
  it('reservar no mete dinero en caja; cancelar devuelve cupón y descuento de cumpleaños', () => {
    const h = setup(ADMIN);
    expect(
      h.actions.addCoupon({ code: 'TEST10', description: '', discountType: 'percent', value: 10, serviceScope: 'all', maxUses: 5, expiresAt: '2026-12-31' }).ok
    ).toBe(true);

    h.as(JHONATAN);
    const cashBefore = h.state.cashTransactions.length;
    const res = h.actions.createBooking(bookingInput({ couponCode: 'test10' }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.booking.pricing.birthdayPercent).toBe(15); // Jhonatan cumple hoy en los datos demo
    expect(res.booking.pricing.couponDiscountBrl).toBeGreaterThan(0);
    expect(h.state.cashTransactions).toHaveLength(cashBefore);
    expect(h.state.dynamicCoupons.find((c) => c.code === 'TEST10')?.usedCount).toBe(1);
    expect(h.client(JHONATAN.clientId!).birthdayDiscountUsedYear).toBe(2026);

    expect(h.actions.cancelBooking(res.booking.id).ok).toBe(true);
    expect(h.state.bookings.some((b) => b.id === res.booking.id)).toBe(false);
    expect(h.state.dynamicCoupons.find((c) => c.code === 'TEST10')?.usedCount).toBe(0);
    expect(h.client(JHONATAN.clientId!).birthdayDiscountUsedYear).toBeUndefined();
  });

  it('cancelar devuelve el lavado gratis usado', () => {
    const h = setup(ADMIN);
    const withFree = h.state.clients.find((c) => c.freeWashesAvailable > 0)!;
    const res = h.actions.createBooking(bookingInput({ clientId: withFree.id, useFreeWash: true }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.booking.pricing.freeWashDiscountBrl).toBeGreaterThan(0);
    expect(h.client(withFree.id).freeWashesAvailable).toBe(withFree.freeWashesAvailable - 1);
    expect(h.actions.cancelBooking(res.booking.id).ok).toBe(true);
    expect(h.client(withFree.id).freeWashesAvailable).toBe(withFree.freeWashesAvailable);
  });

  it('no deja reservar un horario que ya pasó', () => {
    const h = setup(JHONATAN);
    const res = h.actions.createBooking(bookingInput({ timeSlot: '08:45' }));
    expect(res).toMatchObject({ ok: false });
  });

  it('un cliente no cancela reservas ajenas ni las que ya empezaron', () => {
    const h = setup(JHONATAN);
    const other = h.state.bookings.find((b) => b.clientId !== JHONATAN.clientId && !b.payment)!;
    const ownStarted = h.state.bookings.find((b) => b.clientId === JHONATAN.clientId && b.stage !== 'en_espera' && !b.payment)!;
    expect(h.actions.cancelBooking(other.id).ok).toBe(false);
    expect(h.actions.cancelBooking(ownStarted.id).ok).toBe(false);
  });
});

describe('privacidad', () => {
  it('un cliente solo ve sus reservas, pedidos y mensajes', () => {
    const h = setup(JHONATAN);
    const s = h.state;
    expect(bookingsForViewer(s.bookings, JHONATAN).every((b) => b.clientId === JHONATAN.clientId)).toBe(true);
    expect(ordersForViewer(s.storeOrders, JHONATAN).every((o) => o.clientId === JHONATAN.clientId)).toBe(true);
    expect(
      visibleMessages(s.messages, JHONATAN).every((m) => m.audience === 'all' || (m.audience === 'client' && m.clientId === JHONATAN.clientId))
    ).toBe(true);
    expect(bookingsForViewer(s.bookings, GUEST)).toHaveLength(0);
  });
});

describe('tienda y caja', () => {
  it('el pedido de un cliente aparta stock sin cobrar; cancelarlo lo devuelve', () => {
    const h = setup(JHONATAN);
    const product = h.state.products.find((p) => p.active && p.stock > 1)!;
    const cashBefore = h.state.cashTransactions.length;
    const res = h.actions.checkout([{ productId: product.id, qty: 1 }]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.order.payment).toBeUndefined();
    expect(h.state.products.find((p) => p.id === product.id)?.stock).toBe(product.stock - 1);
    expect(h.state.cashTransactions).toHaveLength(cashBefore);

    expect(h.actions.cancelOrder(res.order.id).ok).toBe(true);
    expect(h.state.products.find((p) => p.id === product.id)?.stock).toBe(product.stock);
  });

  it('no se vende más de lo que hay en stock', () => {
    const h = setup(JHONATAN);
    const product = h.state.products.find((p) => p.active && p.stock > 0)!;
    expect(h.actions.checkout([{ productId: product.id, qty: product.stock + 1 }]).ok).toBe(false);
  });

  it('la venta en mostrador entra a caja y el cierre la archiva', () => {
    const h = setup(OPERADOR);
    const product = h.state.products.find((p) => p.active && p.stock > 0)!;
    const cashBefore = h.state.cashTransactions.length;
    const res = h.actions.checkout([{ productId: product.id, qty: 1 }], { method: 'pix_brl' });
    expect(res.ok).toBe(true);
    expect(h.state.cashTransactions).toHaveLength(cashBefore + 1);

    expect(h.actions.closeCash().ok).toBe(false); // el operador no cierra caja
    h.as(ADMIN);
    const open = h.state.cashTransactions.length;
    expect(h.actions.closeCash().ok).toBe(true);
    expect(h.state.cashTransactions).toHaveLength(0);
    expect(h.state.cashClosures[0].count).toBe(open);
  });

  it('un abono parcial baja la deuda y entra a caja', () => {
    const h = setup(GERENTE);
    const debtor = h.state.clients.find((c) => c.balanceOwedBrl > 1)!;
    const res = h.actions.payDebt(debtor.id, 1, 'pix_brl');
    expect(res.ok).toBe(true);
    expect(h.client(debtor.id).balanceOwedBrl).toBeCloseTo(debtor.balanceOwedBrl - 1, 2);
    expect(h.state.cashTransactions[0]).toMatchObject({ type: 'abono', amountBrl: 1 });
    expect(h.actions.payDebt(debtor.id, debtor.balanceOwedBrl + 100, 'pix_brl').ok).toBe(false);
  });
});

describe('avisos emergentes', () => {
  const texto = (title: string): OverlayInput => ({
    kind: 'texto',
    title,
    body: 'Mensaje de prueba',
    imageSrc: '',
    linkType: 'ninguno',
    linkUrl: '',
    linkScreen: 'reservas',
    linkLabel: '',
    audience: 'clientes',
    animation: 'zoom',
  });

  it('solo admin y desarrollador publican, y como máximo 3 a la vez', () => {
    const h = setup(ADMIN);
    for (const s of [GERENTE, OPERADOR, JHONATAN, GUEST]) {
      h.as(s);
      expect(h.actions.addOverlay(texto('No debería')).ok).toBe(false);
    }
    h.as(ADMIN);
    expect(h.actions.addOverlay(texto('Uno')).ok).toBe(true);
    expect(h.actions.addOverlay(texto('Dos')).ok).toBe(true);
    h.as(DEV);
    expect(h.actions.addOverlay(texto('Tres')).ok).toBe(true);
    const cuarto = h.actions.addOverlay(texto('Cuatro'));
    expect(cuarto.ok).toBe(false);
    expect(h.state.overlays.map((o) => o.title)).toEqual(['Tres', 'Dos', 'Uno']);
    expect(h.state.auditLog[0].action).toMatch(/aviso emergente/i);

    // Quitar uno libera un lugar; el operador no puede quitar.
    const id = h.state.overlays[1].id;
    h.as(OPERADOR);
    expect(h.actions.removeOverlay(id).ok).toBe(false);
    h.as(ADMIN);
    expect(h.actions.removeOverlay(id).ok).toBe(true);
    expect(h.actions.addOverlay(texto('Cuatro')).ok).toBe(true);
    expect(h.state.overlays).toHaveLength(MAX_OVERLAYS);
  });

  it('un aviso forjado no pasa el reductor aunque se salte las acciones', () => {
    const h = setup(JHONATAN);
    const built = buildOverlay(texto('Forjado'), { id: 'ov-forjado', now: new Date().toISOString(), by: 'Hacker' });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const meta = { id: 'forjada', now: new Date().toISOString(), today: TODAY };
    expect(
      h.dispatch({ type: 'overlay/add', payload: { overlay: built.overlay }, meta: { ...meta, actor: { name: 'Hacker', role: 'gerente', clientId: null } } })
    ).toBe(false);
    expect(h.state.overlays).toHaveLength(0);
  });

  it('valida imagen, textos y enlaces', () => {
    const meta = { id: 'x', now: new Date().toISOString(), by: 'Admin' };
    expect(buildOverlay({ ...texto(''), title: '' }, meta).ok).toBe(false);
    expect(buildOverlay({ ...texto('Hola'), body: '' }, meta).ok).toBe(false);
    expect(buildOverlay({ ...texto('Hola'), body: 'x'.repeat(281) }, meta).ok).toBe(false);
    const imagen = { ...texto('Llavero'), kind: 'imagen' as const, body: '' };
    expect(buildOverlay({ ...imagen, imageSrc: '' }, meta).ok).toBe(false);
    expect(buildOverlay({ ...imagen, imageSrc: 'javascript:alert(1)' }, meta).ok).toBe(false);
    expect(buildOverlay({ ...imagen, imageSrc: 'http://inseguro.com/a.jpg' }, meta).ok).toBe(false);
    expect(buildOverlay({ ...imagen, imageSrc: '/images/keychain.jpeg' }, meta).ok).toBe(true);
    expect(buildOverlay({ ...texto('Hola'), linkType: 'web', linkUrl: 'javascript:alert(1)' }, meta).ok).toBe(false);
    const web = buildOverlay({ ...texto('Hola'), linkType: 'web', linkUrl: 'extremekart.com/promo', linkLabel: '' }, meta);
    expect(web.ok && web.overlay.link).toEqual({ type: 'web', url: 'https://extremekart.com/promo', label: 'Ver más' });
  });

  it('los datos guardados antes de los avisos se abren sin error', () => {
    const { overlays: _omit, ...old } = createInitialAppData(new Date());
    const parsed = parseAppData(JSON.stringify(old));
    expect(parsed?.overlays).toEqual([]);
  });
});

describe('premios: interruptor del panel', () => {
  it('vienen apagados y solo admin o desarrollador los encienden', () => {
    const h = setup(ADMIN);
    expect(h.state.features.rewards).toBe(false);
    expect(allowedScreens(ROLE_CONFIGS.cliente, h.state.features).has('fidelidad')).toBe(false);

    for (const s of [GERENTE, OPERADOR, JHONATAN, GUEST]) {
      h.as(s);
      expect(h.actions.setRewardsEnabled(true).ok).toBe(false);
    }
    expect(h.state.features.rewards).toBe(false);

    h.as(DEV);
    expect(h.actions.setRewardsEnabled(true).ok).toBe(true);
    expect(h.state.features.rewards).toBe(true);
    expect(h.state.auditLog[0].action).toMatch(/Encendió los premios/);
    expect(allowedScreens(ROLE_CONFIGS.cliente, h.state.features).has('fidelidad')).toBe(true);

    h.as(ADMIN);
    expect(h.actions.setRewardsEnabled(false).ok).toBe(true);
    expect(h.state.auditLog[0].action).toMatch(/Apagó los premios/);
    // Repetir el mismo valor no ensucia la bitácora.
    const logs = h.state.auditLog.length;
    expect(h.actions.setRewardsEnabled(false).ok).toBe(true);
    expect(h.state.auditLog).toHaveLength(logs);
  });

  it('una acción forjada no los enciende', () => {
    const h = setup(JHONATAN);
    const meta = { id: 'forjada', now: new Date().toISOString(), today: TODAY, actor: { name: 'Hacker', role: 'gerente' as const, clientId: null } };
    expect(h.dispatch({ type: 'features/setRewards', payload: { enabled: true }, meta })).toBe(false);
    expect(h.state.features.rewards).toBe(false);
  });

  it('los datos guardados antes del interruptor se abren con premios apagados', () => {
    const { features: _omit, ...old } = createInitialAppData(new Date());
    expect(parseAppData(JSON.stringify(old))?.features).toEqual({ rewards: false });
  });
});

describe('roles y navegación', () => {
  it('todos entran al inicio y el personal tiene su botón Panel en el centro', () => {
    for (const role of Object.keys(ROLE_CONFIGS) as Array<keyof typeof ROLE_CONFIGS>) {
      const config = ROLE_CONFIGS[role];
      expect(config.defaultScreen, role).toBe('inicio');
      expect(config.bottomNav, role).toHaveLength(5);
      const center = config.bottomNav[2];
      if (role === 'cliente') expect(center.id).toBe('reservas');
      else expect(center).toMatchObject({ id: 'dashboard', label: 'Panel' });
    }
  });

  it('los ajustes manuales de tasas son solo del desarrollador', () => {
    for (const role of Object.keys(ROLE_CONFIGS) as Array<keyof typeof ROLE_CONFIGS>) {
      expect(ROLE_CONFIGS[role].permissions.canAdjustRatesManually, role).toBe(role === 'developer');
    }
  });
});

describe('pago en caja', () => {
  it('el cliente reserva sin elegir método y el admin lo indica al cobrar', () => {
    const h = setup(JHONATAN);
    const res = h.actions.createBooking(bookingInput({ clientId: DEMO_CLIENT_IDS.jhonatan, paymentMethod: undefined }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.booking.paymentMethod).toBeUndefined();
    h.as(ADMIN);
    expect(h.actions.confirmPayment(res.booking.id, 'pix_brl')).toMatchObject({ ok: true, stampAwarded: true });
    expect(h.state.cashTransactions[0]).toMatchObject({ refId: res.booking.id, paymentMethod: 'pix_brl' });
  });
});
