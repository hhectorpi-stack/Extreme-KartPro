import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActions, type BookingFormInput } from '../context/createActions';
import { DEMO_CLIENT_IDS, createInitialAppData } from '../data/demoData';
import { DEFAULT_RATES } from '../services/currencyService';
import type { AuthSession } from '../types';
import type { AppAction } from './actions';
import { appReducer } from './reducer';
import { bookingsForViewer, ordersForViewer, visibleMessages } from './selectors';
import type { AppData } from './types';

const staff = (role: AuthSession['role'], name: string): AuthSession => ({ loggedIn: true, name, contact: '', role, clientId: null });
const ADMIN = staff('admin', 'Admin');
const DEV = staff('developer', 'Dev');
const GERENTE = staff('gerente', 'Gerente');
const OPERADOR = staff('operador', 'Operador');
const CARLOS: AuthSession = { loggedIn: true, name: 'Carlos Mendoza', contact: '', role: 'cliente', clientId: DEMO_CLIENT_IDS.carlos };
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
    const carlos = DEMO_CLIENT_IDS.carlos;
    const unpaid = h.state.bookings.find((b) => b.clientId === carlos && !b.payment && b.totalBrl > 0);
    expect(unpaid).toBeDefined();
    const before = h.client(carlos);

    for (const s of [DEV, GERENTE, OPERADOR, CARLOS, GUEST]) {
      h.as(s);
      expect(h.actions.confirmPayment(unpaid!.id, 'pix_brl').ok).toBe(false);
    }
    expect(h.client(carlos).stamps).toBe(before.stamps);

    h.as(ADMIN);
    const cashBefore = h.state.cashTransactions.length;
    const res = h.actions.confirmPayment(unpaid!.id, 'efectivo_brl');
    expect(res).toMatchObject({ ok: true, stampAwarded: true, completedCard: false });
    expect(h.client(carlos).stamps).toBe(before.stamps + 1);
    expect(h.client(carlos).totalWashes).toBe(before.totalWashes + 1);
    expect(h.state.cashTransactions).toHaveLength(cashBefore + 1);
    expect(h.state.cashTransactions[0]).toMatchObject({ refId: unpaid!.id, amountBrl: unpaid!.totalBrl, paymentMethod: 'efectivo_brl' });

    // Confirmar dos veces no da dos sellos.
    expect(h.actions.confirmPayment(unpaid!.id, 'efectivo_brl').ok).toBe(false);
    expect(h.client(carlos).stamps).toBe(before.stamps + 1);
  });

  it('una acción forjada (rol falso o cliente directo) no pasa el reductor', () => {
    const h = setup(CARLOS);
    const unpaid = h.state.bookings.find((b) => b.clientId === CARLOS.clientId && !b.payment)!;
    const meta = { id: 'forjada', now: new Date().toISOString(), today: TODAY };
    const fakeAdmin: AppAction = {
      type: 'payment/confirmBooking',
      payload: { bookingId: unpaid.id, method: 'pix_brl' },
      meta: { ...meta, actor: { name: 'Hacker', role: 'admin', clientId: null } },
    };
    const asClient: AppAction = { ...fakeAdmin, meta: { ...meta, actor: { name: CARLOS.name, role: 'cliente', clientId: CARLOS.clientId } } };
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

    h.as(CARLOS);
    const cashBefore = h.state.cashTransactions.length;
    const res = h.actions.createBooking(bookingInput({ couponCode: 'test10' }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.booking.pricing.birthdayPercent).toBe(15); // Carlos cumple hoy en los datos demo
    expect(res.booking.pricing.couponDiscountBrl).toBeGreaterThan(0);
    expect(h.state.cashTransactions).toHaveLength(cashBefore);
    expect(h.state.dynamicCoupons.find((c) => c.code === 'TEST10')?.usedCount).toBe(1);
    expect(h.client(CARLOS.clientId!).birthdayDiscountUsedYear).toBe(2026);

    expect(h.actions.cancelBooking(res.booking.id).ok).toBe(true);
    expect(h.state.bookings.some((b) => b.id === res.booking.id)).toBe(false);
    expect(h.state.dynamicCoupons.find((c) => c.code === 'TEST10')?.usedCount).toBe(0);
    expect(h.client(CARLOS.clientId!).birthdayDiscountUsedYear).toBeUndefined();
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
    const h = setup(CARLOS);
    const res = h.actions.createBooking(bookingInput({ timeSlot: '08:45' }));
    expect(res).toMatchObject({ ok: false });
  });

  it('un cliente no cancela reservas ajenas ni las que ya empezaron', () => {
    const h = setup(CARLOS);
    const other = h.state.bookings.find((b) => b.clientId !== CARLOS.clientId && !b.payment)!;
    const ownStarted = h.state.bookings.find((b) => b.clientId === CARLOS.clientId && b.stage !== 'en_espera' && !b.payment)!;
    expect(h.actions.cancelBooking(other.id).ok).toBe(false);
    expect(h.actions.cancelBooking(ownStarted.id).ok).toBe(false);
  });
});

describe('privacidad', () => {
  it('un cliente solo ve sus reservas, pedidos y mensajes', () => {
    const h = setup(CARLOS);
    const s = h.state;
    expect(bookingsForViewer(s.bookings, CARLOS).every((b) => b.clientId === CARLOS.clientId)).toBe(true);
    expect(ordersForViewer(s.storeOrders, CARLOS).every((o) => o.clientId === CARLOS.clientId)).toBe(true);
    expect(
      visibleMessages(s.messages, CARLOS).every((m) => m.audience === 'all' || (m.audience === 'client' && m.clientId === CARLOS.clientId))
    ).toBe(true);
    expect(bookingsForViewer(s.bookings, GUEST)).toHaveLength(0);
  });
});

describe('tienda y caja', () => {
  it('el pedido de un cliente aparta stock sin cobrar; cancelarlo lo devuelve', () => {
    const h = setup(CARLOS);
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
    const h = setup(CARLOS);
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
