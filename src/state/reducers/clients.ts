import { REWARDS_CATALOG, paymentLabel, vehicleLabel } from '../../data/catalog';
import { addDaysLocal, formatDateShort, yearOf } from '../../lib/dates';
import { round2 } from '../../lib/pricing';
import { formatBrl } from '../../services/currencyService';
import type { AuditLogEntry, ClientRecord, DynamicCoupon, RewardCoupon } from '../../types';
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

export function updateClient(state: AppData, a: ActionOf<'client/update'>): AppData {
  const target = state.clients.find((c) => c.id === a.payload.clientId);
  if (!target) return state;
  const p = a.payload.patch;

  const next: ClientRecord = {
    ...target,
    name: p.name !== undefined ? p.name.trim() || target.name : target.name,
    phone: p.phone !== undefined ? p.phone.trim() : target.phone,
    plate: p.plate !== undefined ? p.plate.trim().toUpperCase() : target.plate,
    vehicleType: p.vehicleType ?? target.vehicleType,
    vehicleModel: p.vehicleModel !== undefined ? p.vehicleModel.trim() : target.vehicleModel,
    birthday: p.birthday !== undefined ? p.birthday || undefined : target.birthday,
  };
  if (next.plate && !next.savedPlates.includes(next.plate)) {
    next.savedPlates = [next.plate, ...next.savedPlates].slice(0, 5);
  }

  const audits: AuditLogEntry[] = [];
  const add = (suffix: string, entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'>) =>
    audits.push(auditEntry(a.meta, suffix, entry));

  if (next.name !== target.name) {
    add('name', { category: 'cliente', action: 'Cambió nombre de cliente', target: target.id, oldValue: target.name, newValue: next.name });
  }
  if (next.plate !== target.plate) {
    add('plate', { category: 'vehiculo', action: 'Cambió placa de vehículo', target: next.name, oldValue: target.plate, newValue: next.plate });
  }
  if (next.vehicleType !== target.vehicleType) {
    add('type', {
      category: 'vehiculo',
      action: 'Cambió tipo de vehículo',
      target: next.name,
      oldValue: vehicleLabel(target.vehicleType),
      newValue: vehicleLabel(next.vehicleType),
    });
  }
  if (next.vehicleModel !== target.vehicleModel) {
    add('model', { category: 'vehiculo', action: 'Cambió modelo de vehículo', target: next.name, oldValue: target.vehicleModel, newValue: next.vehicleModel });
  }
  if (next.birthday !== target.birthday) {
    add('bday', {
      category: 'cumpleanos',
      action: 'Actualizó fecha de cumpleaños',
      target: next.name,
      oldValue: target.birthday || 'Sin fecha',
      newValue: next.birthday || 'Sin fecha',
    });
  }
  if (next.phone !== target.phone) {
    add('phone', { category: 'cliente', action: 'Actualizó teléfono de cliente', target: next.name, oldValue: target.phone, newValue: next.phone });
  }
  if (audits.length === 0) return state;

  return {
    ...state,
    clients: mapClient(state.clients, target.id, () => next),
    auditLog: prependAudit(state, audits),
  };
}

export function addDebt(state: AppData, a: ActionOf<'debt/add'>): AppData {
  const target = state.clients.find((c) => c.id === a.payload.clientId);
  const amount = round2(a.payload.amountBrl);
  if (!target || !(amount > 0)) return state;
  const nextBal = round2(target.balanceOwedBrl + amount);
  return {
    ...state,
    clients: mapClient(state.clients, target.id, (c) => ({
      ...c,
      balanceOwedBrl: nextBal,
      dueDate: addDaysLocal(a.meta.today, 7),
      notes: a.payload.note || c.notes,
    })),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'precio',
        action: 'Registró saldo pendiente',
        target: target.name,
        oldValue: formatBrl(target.balanceOwedBrl),
        newValue: formatBrl(nextBal),
      }),
    ]),
  };
}

/** Abono o liquidación de deuda con el método real de pago (queda en caja). */
export function payDebt(state: AppData, a: ActionOf<'debt/pay'>): AppData {
  const target = state.clients.find((c) => c.id === a.payload.clientId);
  if (!target) return state;
  const amount = round2(Math.min(a.payload.amountBrl, target.balanceOwedBrl));
  if (!(amount > 0)) return state;
  const nextBal = round2(target.balanceOwedBrl - amount);
  const settled = nextBal === 0;

  return {
    ...state,
    clients: mapClient(state.clients, target.id, (c) => ({
      ...c,
      balanceOwedBrl: nextBal,
      dueDate: settled ? undefined : c.dueDate,
      notes: settled ? 'Al día' : c.notes,
    })),
    cashTransactions: [
      makeCashTx(a.meta, '1', {
        concept: `${settled ? 'Liquidación' : 'Abono'} de deuda (${target.plate || target.id})`,
        clientName: target.name,
        paymentMethod: a.payload.method,
        amountBrl: amount,
        type: 'abono',
        refId: target.id,
      }),
      ...state.cashTransactions,
    ],
    messages: prependMessages(state, [
      ...clientMessage(a.meta, 'c', target.id, {
        category: 'cobro',
        title: 'Pago registrado',
        body: settled
          ? `Recibimos ${formatBrl(amount)}. ¡Tu cuenta quedó al día!`
          : `Recibimos ${formatBrl(amount)}. Saldo pendiente: ${formatBrl(nextBal)}.`,
      }),
      staffMessage(a.meta, 's', {
        category: 'cobro',
        title: settled ? 'Deuda liquidada' : 'Abono registrado',
        body: `${target.name}: ${formatBrl(amount)} vía ${paymentLabel(a.payload.method)}. Saldo: ${formatBrl(nextBal)}.`,
      }),
    ]),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'pago',
        action: settled ? 'Registró liquidación de deuda' : 'Registró abono de deuda',
        target: target.name,
        oldValue: formatBrl(target.balanceOwedBrl),
        newValue: `${formatBrl(nextBal)} (${paymentLabel(a.payload.method)})`,
      }),
    ]),
  };
}

export function remindDebt(state: AppData, a: ActionOf<'debt/remind'>): AppData {
  const target = state.clients.find((c) => c.id === a.payload.clientId);
  if (!target || target.balanceOwedBrl <= 0) return state;
  const due = target.dueDate ? ` (vence ${formatDateShort(target.dueDate)})` : '';
  return {
    ...state,
    messages: prependMessages(state, [
      ...clientMessage(a.meta, 'c', target.id, {
        category: 'cobro',
        title: 'Recordatorio de pago',
        body: `Tienes un saldo pendiente de ${formatBrl(target.balanceOwedBrl)}${a.payload.equivalents ? ` (${a.payload.equivalents})` : ''}${due}. Puedes pagarlo en caja.`,
      }),
      staffMessage(a.meta, 's', {
        category: 'cobro',
        title: `Recordatorio enviado a ${target.name}`,
        body: `Saldo ${formatBrl(target.balanceOwedBrl)} · ${target.plate || target.id}.`,
      }),
    ]),
  };
}

export function updateBirthdayPromo(state: AppData, a: ActionOf<'birthday/updatePromo'>): AppData {
  const prev = state.birthdayPromo;
  const patch = a.payload.patch;
  const audits: AuditLogEntry[] = [];
  if (typeof patch.discountPercent === 'number' && patch.discountPercent !== prev.discountPercent) {
    audits.push(
      auditEntry(a.meta, 'pct', {
        category: 'porcentaje',
        action: 'Editó % descuento de cumpleaños',
        target: 'Promo Cumpleaños',
        oldValue: `${prev.discountPercent}%`,
        newValue: `${patch.discountPercent}%`,
      })
    );
  }
  if (typeof patch.enabled === 'boolean' && patch.enabled !== prev.enabled) {
    audits.push(
      auditEntry(a.meta, 'on', {
        category: 'cumpleanos',
        action: patch.enabled ? 'Activó promo cumpleaños' : 'Pausó promo cumpleaños',
        target: 'Promo Cumpleaños',
        oldValue: prev.enabled ? 'Activa' : 'Pausada',
        newValue: patch.enabled ? 'Activa' : 'Pausada',
      })
    );
  }
  if (typeof patch.messageTemplate === 'string' && patch.messageTemplate !== prev.messageTemplate) {
    audits.push(
      auditEntry(a.meta, 'tpl', {
        category: 'cumpleanos',
        action: 'Actualizó mensaje de cumpleaños',
        target: 'Plantilla Feliz Cumpleaños',
        oldValue: prev.messageTemplate.slice(0, 60),
        newValue: patch.messageTemplate.slice(0, 60),
      })
    );
  }
  if (audits.length === 0) return state;
  return { ...state, birthdayPromo: { ...prev, ...patch }, auditLog: prependAudit(state, audits) };
}

/** Felicitación (una por año). El descuento se aplica solo al reservar para su cumpleaños. */
export function greetBirthday(state: AppData, a: ActionOf<'birthday/greet'>): AppData {
  const target = state.clients.find((c) => c.id === a.payload.clientId);
  const year = yearOf(a.meta.today);
  if (!target || target.birthdayGreetedYear === year) return state;
  const { discountPercent, messageTemplate } = state.birthdayPromo;
  const body = messageTemplate
    .split('{nombre}')
    .join(firstName(target.name))
    .split('{descuento}')
    .join(String(discountPercent));

  return {
    ...state,
    clients: mapClient(state.clients, target.id, (c) => ({ ...c, birthdayGreetedYear: year })),
    messages: prependMessages(state, [
      ...clientMessage(a.meta, 'c', target.id, {
        category: 'cumpleanos',
        title: `🎂 ¡Feliz Cumpleaños, ${firstName(target.name)}!`,
        body,
        sender: 'staff',
      }),
      staffMessage(a.meta, 's', {
        category: 'cumpleanos',
        title: 'Felicitación enviada',
        body: `${target.name} recibió el saludo con ${discountPercent}% OFF para su servicio de cumpleaños.`,
      }),
    ]),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'cumpleanos',
        action: 'Envió mensaje de Feliz Cumpleaños',
        target: target.name,
        newValue: `${discountPercent}% OFF`,
      }),
    ]),
  };
}

export function redeemReward(state: AppData, a: ActionOf<'reward/redeem'>): AppData {
  const reward = REWARDS_CATALOG.find((r) => r.id === a.payload.rewardId);
  const client = state.clients.find((c) => c.id === a.payload.clientId);
  if (!reward || !client || client.points < reward.pointsCost) return state;
  const { code } = a.payload;

  let dynamicCoupons = state.dynamicCoupons;
  let rewardCoupons = state.rewardCoupons;
  let freeWashBonus = 0;
  let body: string;

  if (reward.grant === 'freeWash') {
    freeWashBonus = 1;
    body = 'Sumamos 1 lavado gratis a tu tarjeta. Actívalo al reservar un servicio Básico.';
  } else if (reward.grant === 'coupon') {
    const coupon: DynamicCoupon = {
      id: `${a.meta.id}:cp`,
      code,
      description: `${reward.title} (premio de ${client.name})`,
      discountType: 'fixed_brl',
      value: reward.couponValueBrl ?? 0,
      serviceScope: 'all',
      maxUses: 1,
      expiresAt: addDaysLocal(a.meta.today, 60),
      active: true,
      usedCount: 0,
      createdBy: 'Canje de puntos',
      ownerClientId: client.id,
    };
    dynamicCoupons = [coupon, ...state.dynamicCoupons];
    body = `Tu cupón personal ${code} (${formatBrl(coupon.value)}) vence el ${formatDateShort(coupon.expiresAt)}. Úsalo al reservar.`;
  } else {
    const rc: RewardCoupon = {
      id: `${a.meta.id}:rw`,
      code,
      clientId: client.id,
      rewardId: reward.id,
      rewardTitle: reward.title,
      redeemedAt: a.meta.now,
      used: false,
    };
    rewardCoupons = [rc, ...state.rewardCoupons];
    body = `Tu código es ${code}. Preséntalo en recepción para retirar tu premio.`;
  }

  return {
    ...state,
    dynamicCoupons,
    rewardCoupons,
    clients: mapClient(state.clients, client.id, (c) => ({
      ...c,
      points: c.points - reward.pointsCost,
      freeWashesAvailable: c.freeWashesAvailable + freeWashBonus,
    })),
    messages: prependMessages(state, clientMessage(a.meta, 'c', client.id, {
      category: 'premio',
      title: `¡Canjeado! ${reward.title}`,
      body,
    })),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'cliente',
        action: 'Canjeó premio con puntos',
        target: client.name,
        newValue: `${reward.title} (-${reward.pointsCost} pts)`,
      }),
    ]),
  };
}

/** Entrega en caja de un premio físico: el código queda usado para siempre. */
export function markRewardUsed(state: AppData, a: ActionOf<'reward/markUsed'>): AppData {
  const rc = state.rewardCoupons.find((r) => r.code === a.payload.code);
  if (!rc || rc.used) return state;
  return {
    ...state,
    rewardCoupons: state.rewardCoupons.map((r) => (r.id === rc.id ? { ...r, used: true, usedAt: a.meta.now } : r)),
    messages: prependMessages(state, clientMessage(a.meta, 'c', rc.clientId, {
      category: 'premio',
      title: 'Premio entregado',
      body: `Retiraste ${rc.rewardTitle} (${rc.code}). ¡Disfrútalo!`,
    })),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'cliente',
        action: 'Entregó premio canjeado',
        target: rc.code,
        newValue: rc.rewardTitle,
      }),
    ]),
  };
}
