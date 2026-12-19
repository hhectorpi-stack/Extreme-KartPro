import { addDaysLocal } from '../lib/dates';
import type { AuthSession, Booking, PriceBreakdown } from '../types';
import { isStaffSession, visibleMessages } from './selectors';
import type { AppData } from './types';

const ZERO_PRICE: PriceBreakdown = {
  unitPriceBrl: 0,
  multiplier: 1,
  baseBrl: 0,
  addonsBrl: 0,
  subtotalBrl: 0,
  freeWashDiscountBrl: 0,
  birthdayPercent: 0,
  birthdayDiscountBrl: 0,
  couponDiscountBrl: 0,
  totalBrl: 0,
};

/**
 * Reserva ajena tal como la ve un cliente: lo justo para la cola y los horarios
 * ocupados (fecha, hora, etapa, bahía, duración). Sin placa, nombre, vehículo,
 * precio ni código de reserva.
 */
export function anonymizeBooking(b: Booking, index: number): Booking {
  return {
    id: `otro-${index}`,
    clientId: '',
    serviceId: b.serviceId,
    serviceName: '',
    vehicleType: b.vehicleType,
    plate: '',
    ownerName: '',
    vehicleModel: '',
    vehicleColor: '',
    bay: b.bay,
    estimatedMin: b.estimatedMin,
    date: b.date,
    timeSlot: b.timeSlot,
    addonIds: [],
    pricing: ZERO_PRICE,
    totalBrl: 0,
    totalUsd: 0,
    totalVes: 0,
    ratesSnapshot: b.ratesSnapshot,
    stage: b.stage,
    createdAt: b.createdAt,
    isWalkIn: b.isWalkIn,
  };
}

/**
 * Lo que el servidor le entrega a cada quien. El personal (entra con PIN) ve el
 * negocio completo; un cliente solo lo suyo más lo público; un invitado, lo público.
 * Tiene la misma forma que AppData para que la app lo use tal cual.
 */
export function viewFor(data: AppData, session: AuthSession, today: string): AppData {
  if (isStaffSession(session)) return { ...data, session };

  const clientId = session.loggedIn && session.role === 'cliente' ? session.clientId : null;
  const mine = (id: string | null | undefined) => !!clientId && id === clientId;
  // De las reservas ajenas solo interesan las que pesan en la cola o en los horarios.
  const since = addDaysLocal(today, -1);
  let other = 0;
  const bookings = data.bookings.flatMap((b) => {
    if (mine(b.clientId)) return [b];
    const relevant = b.date >= today || (b.date >= since && b.stage !== 'entregado');
    return relevant ? [anonymizeBooking(b, other++)] : [];
  });

  return {
    ...data,
    session,
    clients: data.clients.filter((c) => mine(c.id)),
    auditLog: [],
    // Cupones promocionales activos: la app calcula el precio con ellos antes de enviar la reserva.
    dynamicCoupons: data.dynamicCoupons.filter((c) => c.active),
    rewardCoupons: data.rewardCoupons.filter((r) => mine(r.clientId)),
    cashTransactions: [],
    cashClosures: [],
    staffShifts: [],
    alertRules: [],
    bookings,
    messages: visibleMessages(data.messages, session),
    storeOrders: data.storeOrders.filter((o) => mine(o.clientId)),
    overlays: data.overlays.filter((o) => o.audience !== 'personal'),
  };
}
