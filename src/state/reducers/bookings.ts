import { STAGE_LABELS, STAGE_ORDER, paymentLabel, vehicleLabel, vehicleMultiplier } from '../../data/catalog';
import { isBirthdayOn, yearOf } from '../../lib/dates';
import { applyStamp, STAMPS_PER_CARD } from '../../lib/loyalty';
import { computePrice, convertWithSnapshot } from '../../lib/pricing';
import { BAYS, freeBays, isInBay } from '../../lib/queue';
import { formatBrl } from '../../services/currencyService';
import type { AuditLogEntry, Booking } from '../../types';
import type { ActionOf } from '../actions';
import {
  auditEntry,
  clientMessage,
  firstName,
  makeCashTx,
  mapClient,
  prependAudit,
  prependMessages,
  staffMessage,
} from '../helpers';
import type { AppData } from '../types';

function replaceBooking(state: AppData, next: Booking): Booking[] {
  return state.bookings.map((b) => (b.id === next.id ? next : b));
}

export function createBooking(state: AppData, a: ActionOf<'booking/create'>): AppData {
  const { booking, newClient } = a.payload;
  if (state.bookings.some((b) => b.id === booking.id)) return state;

  const baseClients = newClient && !state.clients.some((c) => c.id === newClient.id)
    ? [newClient, ...state.clients]
    : state.clients;

  const clients = mapClient(baseClients, booking.clientId, (c) => ({
    ...c,
    freeWashesAvailable: booking.usedFreeWash ? Math.max(0, c.freeWashesAvailable - 1) : c.freeWashesAvailable,
    birthdayDiscountUsedYear: booking.pricing.birthdayPercent > 0 ? yearOf(booking.date) : c.birthdayDiscountUsedYear,
    savedPlates: booking.plate && !c.savedPlates.includes(booking.plate)
      ? [booking.plate, ...c.savedPlates].slice(0, 5)
      : c.savedPlates,
    plate: c.plate || booking.plate,
    vehicleModel: c.vehicleModel || booking.vehicleModel,
    vehicleType: c.vehicleType ?? booking.vehicleType,
  }));

  const couponCode = booking.pricing.coupon?.code;
  const dynamicCoupons = couponCode
    ? state.dynamicCoupons.map((c) => (c.code === couponCode ? { ...c, usedCount: c.usedCount + 1 } : c))
    : state.dynamicCoupons;

  const when = booking.isWalkIn ? 'por orden de llegada' : `el ${booking.date} a las ${booking.timeSlot}`;
  const messages = prependMessages(state, [
    ...clientMessage(a.meta, 'c', booking.clientId, {
      category: 'reserva',
      title: booking.isWalkIn ? `Estás en la cola (#${booking.id})` : `Reserva confirmada #${booking.id}`,
      body: `${booking.serviceName} para ${booking.vehicleModel} (${booking.plate}) ${when}.`,
      bookingId: booking.id,
    }),
    staffMessage(a.meta, 's', {
      category: 'reserva',
      title: booking.isWalkIn ? `Ingreso sin cita #${booking.id}` : `Nueva reserva #${booking.id}`,
      body: `${booking.ownerName} · ${booking.serviceName} · ${booking.plate} · ${when}.`,
      bookingId: booking.id,
    }),
  ]);

  return {
    ...state,
    clients,
    dynamicCoupons,
    bookings: [booking, ...state.bookings],
    messages,
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'reserva',
        action: booking.isWalkIn ? 'Registró ingreso sin cita' : 'Creó reserva',
        target: `#${booking.id} · ${booking.ownerName}`,
        newValue: `${booking.serviceName} · ${formatBrl(booking.totalBrl)}`,
      }),
    ]),
  };
}

export function updateBookingVehicle(state: AppData, a: ActionOf<'booking/updateVehicle'>): AppData {
  const b = state.bookings.find((x) => x.id === a.payload.bookingId);
  if (!b || b.stage === 'entregado') return state;

  const plate = a.payload.plate.trim().toUpperCase() || b.plate;
  const vehicleModel = a.payload.vehicleModel.trim() || b.vehicleModel;
  // Una reserva pagada no puede cambiar de tipo: su precio ya quedó cobrado.
  const vehicleType = b.payment ? b.vehicleType : a.payload.vehicleType;

  let next: Booking = { ...b, plate, vehicleModel, vehicleType };
  const audits: AuditLogEntry[] = [];

  if (vehicleType !== b.vehicleType) {
    const pricing = computePrice({
      unitPriceBrl: b.pricing.unitPriceBrl,
      multiplier: vehicleMultiplier(vehicleType),
      addonsBrl: b.pricing.addonsBrl,
      useFreeWash: !!b.usedFreeWash,
      birthdayPercent: b.pricing.birthdayPercent,
      coupon: b.pricing.coupon ?? null,
    });
    const conv = convertWithSnapshot(pricing.totalBrl, b.ratesSnapshot);
    next = { ...next, pricing, totalBrl: pricing.totalBrl, totalUsd: conv.usd, totalVes: conv.ves };
    audits.push(
      auditEntry(a.meta, 'type', {
        category: 'vehiculo',
        action: 'Cambió tipo de vehículo en reserva',
        target: `#${b.id}`,
        oldValue: vehicleLabel(b.vehicleType),
        newValue: vehicleLabel(vehicleType),
      })
    );
    if (pricing.totalBrl !== b.totalBrl) {
      audits.push(
        auditEntry(a.meta, 'price', {
          category: 'precio',
          action: 'Recalculó total por tipo de vehículo',
          target: `#${b.id}`,
          oldValue: formatBrl(b.totalBrl),
          newValue: formatBrl(pricing.totalBrl),
        })
      );
    }
  }
  if (plate !== b.plate) {
    audits.push(
      auditEntry(a.meta, 'plate', {
        category: 'vehiculo',
        action: 'Cambió placa en reserva',
        target: `#${b.id}`,
        oldValue: b.plate,
        newValue: plate,
      })
    );
  }
  if (vehicleModel !== b.vehicleModel) {
    audits.push(
      auditEntry(a.meta, 'model', {
        category: 'vehiculo',
        action: 'Cambió modelo en reserva',
        target: `#${b.id}`,
        oldValue: b.vehicleModel,
        newValue: vehicleModel,
      })
    );
  }
  if (audits.length === 0) return state;

  return { ...state, bookings: replaceBooking(state, next), auditLog: prependAudit(state, audits) };
}

export function setBookingStage(state: AppData, a: ActionOf<'booking/setStage'>): AppData {
  const b = state.bookings.find((x) => x.id === a.payload.bookingId);
  if (!b) return state;
  const { stage } = a.payload;
  // Las etapas solo avanzan.
  if (STAGE_ORDER.indexOf(stage) <= STAGE_ORDER.indexOf(b.stage)) return state;

  let bay = b.bay;
  const entersBay = (stage === 'en_lavado' || stage === 'secado_detalles') && !isInBay(b);
  if (entersBay) {
    const free = freeBays(state.bookings, b.id);
    if (free.length === 0) return state; // sin bahía libre no se puede pasar a lavado
    if (!bay || !free.includes(bay)) bay = free[0];
  }

  const next: Booking = {
    ...b,
    stage,
    bay,
    deliveredAt: stage === 'entregado' ? a.meta.now : b.deliveredAt,
  };

  const first = firstName(b.ownerName);
  const info = STAGE_LABELS[stage];
  const msgs =
    stage === 'listo'
      ? clientMessage(a.meta, 'c', b.clientId, {
          category: 'vehiculo_listo',
          title: `🚗 ¡Tu ${b.vehicleModel} está listo!`,
          body: `Placa ${b.plate} (#${b.id}) terminó ${b.serviceName}. Pasa por Extreme Kart Pro a retirarlo.`,
          bookingId: b.id,
        })
      : stage === 'entregado'
        ? clientMessage(a.meta, 'c', b.clientId, {
            category: 'reserva',
            title: `¡Gracias, ${first}!`,
            body: `Entregamos tu ${b.vehicleModel} (${b.plate}). ¡Te esperamos pronto!`,
            bookingId: b.id,
          })
        : clientMessage(a.meta, 'c', b.clientId, {
            category: 'reserva',
            title: `Estado actualizado: ${info.label}`,
            body: `${b.vehicleModel} (${b.plate})${bay ? ` · Bahía ${bay}` : ''}: ${info.desc}`,
            bookingId: b.id,
          });

  if (stage === 'entregado' && !b.payment) {
    msgs.push(
      staffMessage(a.meta, 's', {
        category: 'cobro',
        title: `Entregado sin pago confirmado #${b.id}`,
        body: `${b.ownerName} (${b.plate}) · ${formatBrl(b.totalBrl)}. El administrador debe confirmar el pago.`,
        bookingId: b.id,
      })
    );
  }

  const staffShifts =
    stage === 'entregado' && b.bay
      ? state.staffShifts.map((s) =>
          s.active && s.bay === b.bay ? { ...s, washesCompleted: s.washesCompleted + 1 } : s
        )
      : state.staffShifts;

  const clients =
    stage === 'entregado'
      ? mapClient(state.clients, b.clientId, (c) => ({ ...c, lastVisit: a.meta.today }))
      : state.clients;

  return {
    ...state,
    bookings: replaceBooking(state, next),
    staffShifts,
    clients,
    messages: prependMessages(state, msgs),
  };
}

export function assignBay(state: AppData, a: ActionOf<'booking/assignBay'>): AppData {
  const b = state.bookings.find((x) => x.id === a.payload.bookingId);
  const { bay } = a.payload;
  if (!b || !BAYS.includes(bay) || b.bay === bay) return state;
  if (!freeBays(state.bookings, b.id).includes(bay)) return state;
  return { ...state, bookings: replaceBooking(state, { ...b, bay }) };
}

export function cancelBooking(state: AppData, a: ActionOf<'booking/cancel'>): AppData {
  const b = state.bookings.find((x) => x.id === a.payload.bookingId);
  if (!b || b.payment || b.stage === 'entregado') return state;

  // Devuelve todo lo que la reserva había consumido.
  const couponCode = b.pricing.coupon?.code;
  const dynamicCoupons = couponCode
    ? state.dynamicCoupons.map((c) => (c.code === couponCode ? { ...c, usedCount: Math.max(0, c.usedCount - 1) } : c))
    : state.dynamicCoupons;

  const clients = mapClient(state.clients, b.clientId, (c) => ({
    ...c,
    freeWashesAvailable: c.freeWashesAvailable + (b.usedFreeWash ? 1 : 0),
    birthdayDiscountUsedYear:
      b.pricing.birthdayPercent > 0 && c.birthdayDiscountUsedYear === yearOf(b.date)
        ? undefined
        : c.birthdayDiscountUsedYear,
  }));

  return {
    ...state,
    bookings: state.bookings.filter((x) => x.id !== b.id),
    dynamicCoupons,
    clients,
    messages: prependMessages(state, [
      ...clientMessage(a.meta, 'c', b.clientId, {
        category: 'reserva',
        title: `Reserva cancelada #${b.id}`,
        body: `${b.serviceName} del ${b.date} a las ${b.timeSlot} fue cancelada.`,
      }),
      staffMessage(a.meta, 's', {
        category: 'reserva',
        title: `Reserva cancelada #${b.id}`,
        body: `${b.ownerName} · ${b.serviceName} · ${b.date} ${b.timeSlot}.`,
      }),
    ]),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'reserva',
        action: 'Canceló reserva',
        target: `#${b.id} · ${b.ownerName}`,
        oldValue: formatBrl(b.totalBrl),
      }),
    ]),
  };
}

/**
 * Confirmación de pago (solo Admin). Es el ÚNICO lugar donde se acredita un sello:
 * un pago confirmado de un servicio con monto > 0 = +1 sello y +35 pts al dueño de la reserva.
 */
export function confirmBookingPayment(state: AppData, a: ActionOf<'payment/confirmBooking'>): AppData {
  const b = state.bookings.find((x) => x.id === a.payload.bookingId);
  if (!b || b.payment) return state;
  const { method } = a.payload;
  const amount = b.totalBrl;
  const client = state.clients.find((c) => c.id === b.clientId);

  let clients = state.clients;
  let stampAwarded = false;
  let completedCard = false;
  let stampsNow = 0;
  if (client && amount > 0) {
    const result = applyStamp(client);
    stampAwarded = true;
    completedCard = result.completedCard;
    stampsNow = result.client.stamps;
    clients = mapClient(state.clients, client.id, () => ({ ...result.client, lastVisit: a.meta.today }));
  }

  const next: Booking = {
    ...b,
    paymentMethod: method,
    payment: { method, amountBrl: amount, paidAt: a.meta.now, confirmedBy: a.meta.actor.name, stampAwarded },
  };

  const cashTransactions =
    amount > 0
      ? [
          makeCashTx(a.meta, '1', {
            concept: `${b.serviceName} (${b.plate})`,
            clientName: b.ownerName,
            paymentMethod: method,
            amountBrl: amount,
            type: 'servicio',
            refId: b.id,
          }),
          ...state.cashTransactions,
        ]
      : state.cashTransactions;

  const clientMsgs = clientMessage(a.meta, 'c', b.clientId, stampAwarded
    ? completedCard
      ? {
          category: 'premio',
          title: '🎉 ¡Completaste tu tarjeta!',
          body: `Pago de ${b.serviceName} confirmado. Ganaste 1 LAVADO GRATIS en Extreme Kart Pro. ¡Gracias por tu preferencia!`,
          bookingId: b.id,
        }
      : {
          category: 'premio',
          title: `Sello ${stampsNow}/${STAMPS_PER_CARD} acreditado`,
          body: `Pago de ${b.serviceName} confirmado. Te faltan ${STAMPS_PER_CARD - stampsNow} sello(s) para tu lavado gratis.`,
          bookingId: b.id,
        }
    : {
        category: 'reserva',
        title: `Pago confirmado #${b.id}`,
        body: `${b.serviceName} · ${formatBrl(amount)} · ${paymentLabel(method)}.`,
        bookingId: b.id,
      });

  const staffMsg = staffMessage(a.meta, 's', {
    category: 'cobro',
    title: `Pago confirmado #${b.id}`,
    body: `${b.ownerName} · ${formatBrl(amount)} · ${paymentLabel(method)}${
      stampAwarded ? ` · +1 sello (${completedCard ? 'tarjeta completa' : `${stampsNow}/${STAMPS_PER_CARD}`})` : ''
    }.`,
    bookingId: b.id,
  });

  return {
    ...state,
    clients,
    cashTransactions,
    bookings: replaceBooking(state, next),
    messages: prependMessages(state, [...clientMsgs, staffMsg]),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'pago',
        action: 'Confirmó pago de servicio',
        target: `#${b.id} · ${b.ownerName}`,
        newValue: `${formatBrl(amount)} · ${paymentLabel(method)}${stampAwarded ? ' · +1 sello' : ''}`,
      }),
    ]),
  };
}

/** ¿Aplica el descuento de cumpleaños a una reserva de este cliente en esa fecha? */
export function birthdayDiscountAvailable(
  state: Pick<AppData, 'birthdayPromo'>,
  client: { birthday?: string; birthdayDiscountUsedYear?: number } | null,
  date: string
): boolean {
  return (
    !!client &&
    state.birthdayPromo.enabled &&
    isBirthdayOn(client.birthday, date) &&
    client.birthdayDiscountUsedYear !== yearOf(date)
  );
}
