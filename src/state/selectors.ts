import { round2 } from '../lib/pricing';
import type {
  AppMessage,
  AuthSession,
  Booking,
  CashTransaction,
  ClientRecord,
  PaymentMethod,
  RewardCoupon,
  StoreOrder,
} from '../types';
import type { AppData } from './types';

export function isStaffSession(session: AuthSession): boolean {
  return session.loggedIn && session.role !== 'cliente';
}

/**
 * Quién ve cada mensaje:
 * - invitado: solo avisos generales;
 * - cliente: avisos generales + los suyos;
 * - personal: avisos generales + los del personal.
 */
export function isMessageVisible(m: AppMessage, session: AuthSession): boolean {
  if (m.audience === 'all') return true;
  if (isStaffSession(session)) return m.audience === 'staff';
  return m.audience === 'client' && !!session.clientId && m.clientId === session.clientId;
}

export function visibleMessages(messages: AppMessage[], session: AuthSession): AppMessage[] {
  return messages.filter((m) => isMessageVisible(m, session));
}

export function currentClient(state: Pick<AppData, 'clients' | 'session'>): ClientRecord | null {
  const { session } = state;
  if (session.role !== 'cliente' || !session.clientId) return null;
  return state.clients.find((c) => c.id === session.clientId) ?? null;
}

/** El personal ve todas las reservas; un cliente solo las suyas; un invitado ninguna. */
export function bookingsForViewer(bookings: Booking[], session: AuthSession): Booking[] {
  if (isStaffSession(session)) return bookings;
  if (!session.clientId) return [];
  return bookings.filter((b) => b.clientId === session.clientId);
}

export function ordersForViewer(orders: StoreOrder[], session: AuthSession): StoreOrder[] {
  if (isStaffSession(session)) return orders;
  if (!session.clientId) return [];
  return orders.filter((o) => o.clientId === session.clientId);
}

export function rewardsForClient(rewards: RewardCoupon[], clientId: string | null): RewardCoupon[] {
  return clientId ? rewards.filter((r) => r.clientId === clientId) : [];
}

const paymentUrgency = (b: Booking) => (b.stage === 'entregado' ? 0 : b.stage === 'listo' ? 1 : 2);

/** Servicios de hoy o anteriores sin pago confirmado: primero los ya entregados, luego los listos. */
export function pendingPayments(bookings: Booking[], today: string): Booking[] {
  return bookings
    .filter((b) => !b.payment && b.date <= today)
    .sort((a, b) => paymentUrgency(a) - paymentUrgency(b) || a.createdAt.localeCompare(b.createdAt));
}

export interface CashSummary {
  totalBrl: number;
  count: number;
  byMethod: Partial<Record<PaymentMethod, number>>;
  byType: Record<CashTransaction['type'], number>;
}

export function summarizeCash(txs: CashTransaction[]): CashSummary {
  const byMethod: CashSummary['byMethod'] = {};
  const byType: CashSummary['byType'] = { servicio: 0, tienda: 0, abono: 0 };
  let total = 0;
  for (const t of txs) {
    total += t.amountBrl;
    byMethod[t.paymentMethod] = round2((byMethod[t.paymentMethod] ?? 0) + t.amountBrl);
    byType[t.type] = round2(byType[t.type] + t.amountBrl);
  }
  return { totalBrl: round2(total), count: txs.length, byMethod, byType };
}

export function findClientByPlate(clients: ClientRecord[], plate: string): ClientRecord | null {
  const p = plate.trim().toUpperCase();
  if (!p) return null;
  return clients.find((c) => c.plate === p || c.savedPlates.includes(p)) ?? null;
}

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function findClientByPhone(clients: ClientRecord[], phone: string): ClientRecord | null {
  const p = normalizePhone(phone);
  if (p.length < 8) return null;
  return clients.find((c) => normalizePhone(c.phone) === p) ?? null;
}
