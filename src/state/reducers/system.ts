import { daysBetween, formatHHMM, minutesOfDay, timeToMinutes } from '../../lib/dates';
import { STAMPS_PER_CARD } from '../../lib/loyalty';
import { formatBrl } from '../../services/currencyService';
import type { AppMessage, AutomatedAlertRule, Booking, ClientRecord } from '../../types';
import type { ActionOf } from '../actions';
import {
  auditEntry,
  clientMessage,
  firstName,
  makeMessage,
  prependAudit,
  prependMessages,
  staffMessage,
} from '../helpers';
import { GUEST_SESSION, type AppData } from '../types';

export function login(state: AppData, a: ActionOf<'session/login'>): AppData {
  const { session, newClient } = a.payload;
  const isNew = !!newClient && !state.clients.some((c) => c.id === newClient.id);
  const clients = isNew ? [newClient, ...state.clients] : state.clients;

  const welcome = isNew
    ? clientMessage(a.meta, 'w', newClient.id, {
        category: 'promo',
        title: `¡Bienvenido, ${firstName(newClient.name)}!`,
        body: `Tu ID de miembro es ${newClient.id}. Cada servicio pagado suma 1 sello: con ${STAMPS_PER_CARD} sellos tu próximo lavado es gratis.`,
      })
    : [];

  const audits =
    session.role !== 'cliente'
      ? [
          auditEntry(a.meta, '1', {
            category: 'sistema',
            action: 'Inició sesión de personal',
            target: session.name,
            newValue: session.role,
          }),
        ]
      : isNew
        ? [
            auditEntry(a.meta, '1', {
              category: 'cliente',
              action: 'Registró cliente nuevo',
              target: `${newClient.name} · ${newClient.id}`,
            }),
          ]
        : [];

  return {
    ...state,
    session,
    clients,
    messages: prependMessages(state, welcome),
    auditLog: prependAudit(state, audits),
  };
}

export function logout(state: AppData): AppData {
  return { ...state, session: GUEST_SESSION };
}

/** Cambia todos los datos del negocio (activar/apagar demo, reiniciar). La sesión se conserva si sigue siendo válida. */
export function replaceData(state: AppData, a: ActionOf<'data/replace'>): AppData {
  const { data, demoMode, auditAction } = a.payload;
  const session =
    state.session.role === 'cliente' && state.session.clientId && !data.clients.some((c) => c.id === state.session.clientId)
      ? GUEST_SESSION
      : state.session;
  const next: AppData = { ...state, ...data, demoMode, session };
  return {
    ...next,
    auditLog: prependAudit(next, [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: auditAction,
        target: 'Datos del negocio',
        newValue: demoMode ? 'Modo demo' : 'Modo limpio',
      }),
    ]),
  };
}

export function addStaff(state: AppData, a: ActionOf<'staff/add'>): AppData {
  const name = a.payload.name.trim();
  if (!name) return state;
  return {
    ...state,
    staffShifts: [
      ...state.staffShifts,
      {
        id: `${a.meta.id}:shift`,
        staffName: name,
        role: a.payload.role,
        checkIn: null,
        checkOut: null,
        washesCompleted: 0,
        active: false,
      },
    ],
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', { category: 'sistema', action: 'Agregó personal', target: name, newValue: a.payload.role }),
    ]),
  };
}

export function removeStaff(state: AppData, a: ActionOf<'staff/remove'>): AppData {
  const s = state.staffShifts.find((x) => x.id === a.payload.shiftId);
  if (!s) return state;
  return {
    ...state,
    staffShifts: state.staffShifts.filter((x) => x.id !== s.id),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', { category: 'sistema', action: 'Quitó personal', target: s.staffName, oldValue: s.role }),
    ]),
  };
}

export function toggleCheckIn(state: AppData, a: ActionOf<'staff/toggleCheckIn'>): AppData {
  const s = state.staffShifts.find((x) => x.id === a.payload.shiftId);
  if (!s) return state;
  const time = formatHHMM(new Date(a.meta.now));
  return {
    ...state,
    staffShifts: state.staffShifts.map((x) => {
      if (x.id !== s.id) return x;
      if (x.active) return { ...x, active: false, checkOut: time };
      const newDay = x.shiftDate !== a.meta.today;
      return {
        ...x,
        active: true,
        checkIn: newDay ? time : x.checkIn ?? time,
        checkOut: null,
        shiftDate: a.meta.today,
        washesCompleted: newDay ? 0 : x.washesCompleted,
      };
    }),
  };
}

export function assignStaffBay(state: AppData, a: ActionOf<'staff/assignBay'>): AppData {
  const s = state.staffShifts.find((x) => x.id === a.payload.shiftId);
  if (!s || s.bay === a.payload.bay) return state;
  return {
    ...state,
    staffShifts: state.staffShifts.map((x) => (x.id === s.id ? { ...x, bay: a.payload.bay } : x)),
  };
}

export function toggleAlert(state: AppData, a: ActionOf<'alert/toggle'>): AppData {
  const rule = state.alertRules.find((r) => r.id === a.payload.id);
  if (!rule) return state;
  return {
    ...state,
    alertRules: state.alertRules.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r)),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: rule.enabled ? 'Desactivó alerta automática' : 'Activó alerta automática',
        target: rule.title,
      }),
    ]),
  };
}

/** Reservas de hoy cuyo turno empieza dentro de la próxima hora y aún no recibieron aviso. */
export function dueReminders(bookings: Booking[], today: string, nowMinutes: number): Booking[] {
  return bookings.filter((b) => {
    if (b.date !== today || b.isWalkIn || b.reminderSent || b.stage !== 'en_espera') return false;
    const diff = timeToMinutes(b.timeSlot) - nowMinutes;
    return diff >= 0 && diff <= 60;
  });
}

export function inactiveClients(clients: ClientRecord[], today: string): ClientRecord[] {
  return clients.filter((c) => c.lastVisit && daysBetween(c.lastVisit, today) >= 20);
}

/**
 * Ejecuta una regla de alerta.
 * - auto: la llama el programador cada minuto; solo corre si la regla está activa,
 *   las diarias corren una vez por día y si no hay nada que avisar no cambia nada.
 * - manual: el personal la ejecuta desde Operaciones y recibe un resumen.
 */
export function runAlert(state: AppData, a: ActionOf<'alert/run'>): AppData {
  const rule = state.alertRules.find((r) => r.id === a.payload.id);
  if (!rule) return state;
  const { auto } = a.payload;
  const { meta } = a;
  if (auto && !rule.enabled) return state;
  const daily = rule.trigger !== 'turno_1h';
  if (auto && daily && rule.lastRunDate === meta.today) return state;

  let bookings = state.bookings;
  const msgs: AppMessage[] = [];
  let summary = '';

  if (rule.trigger === 'turno_1h') {
    const due = dueReminders(state.bookings, meta.today, minutesOfDay(new Date(meta.now)));
    const dueIds = new Set(due.map((b) => b.id));
    due.forEach((b, i) => {
      msgs.push(
        ...clientMessage(meta, `r${i}`, b.clientId, {
          category: 'reserva',
          title: `⏰ Tu turno es a las ${b.timeSlot}`,
          body: `${b.serviceName} para ${b.vehicleModel} (${b.plate}). ¡Te esperamos en Extreme Kart Pro!`,
          bookingId: b.id,
        })
      );
    });
    if (due.length > 0) bookings = state.bookings.map((b) => (dueIds.has(b.id) ? { ...b, reminderSent: true } : b));
    summary = `${due.length} recordatorio/s de turno enviados.`;
    if (auto && due.length === 0) return state;
  } else if (rule.trigger === 'morosos') {
    const debtors = state.clients.filter((c) => c.balanceOwedBrl > 0);
    debtors.forEach((c, i) => {
      msgs.push(
        ...clientMessage(meta, `d${i}`, c.id, {
          category: 'cobro',
          title: 'Recordatorio de saldo pendiente',
          body: `Hola ${firstName(c.name)}, tienes un saldo de ${formatBrl(c.balanceOwedBrl)}. Puedes pagarlo en caja con PIX, efectivo o Pago Móvil.`,
        })
      );
    });
    summary = `${debtors.length} aviso/s de cobro enviados.`;
  } else {
    const inactive = inactiveClients(state.clients, meta.today);
    inactive.forEach((c, i) => {
      msgs.push(
        ...clientMessage(meta, `i${i}`, c.id, {
          category: 'promo',
          title: `¡Te extrañamos, ${firstName(c.name)}!`,
          body: `Hace ${daysBetween(c.lastVisit!, meta.today)} días de tu último lavado. Reserva hoy y suma un sello más a tu tarjeta.`,
        })
      );
    });
    summary = `${inactive.length} invitación/es a clientes inactivos.`;
  }

  if (!auto) {
    msgs.push(staffMessage(meta, 'sum', { category: 'promo', title: rule.title, body: summary, read: true }));
  }

  const alertRules: AutomatedAlertRule[] = state.alertRules.map((r) =>
    r.id === rule.id ? { ...r, lastRun: meta.now, lastRunDate: meta.today } : r
  );

  return {
    ...state,
    bookings,
    alertRules,
    messages: prependMessages(state, msgs),
    auditLog: auto
      ? state.auditLog
      : prependAudit(state, [
          auditEntry(meta, '1', { category: 'sistema', action: 'Ejecutó alerta', target: rule.title, newValue: summary }),
        ]),
  };
}

export function markRead(state: AppData, a: ActionOf<'message/markRead'>): AppData {
  const m = state.messages.find((x) => x.id === a.payload.id);
  if (!m || m.read) return state;
  return { ...state, messages: state.messages.map((x) => (x.id === m.id ? { ...x, read: true } : x)) };
}

export function markAllRead(state: AppData, a: ActionOf<'message/markAllRead'>): AppData {
  const ids = new Set(a.payload.ids);
  if (!state.messages.some((m) => ids.has(m.id) && !m.read)) return state;
  return { ...state, messages: state.messages.map((m) => (ids.has(m.id) ? { ...m, read: true } : m)) };
}

/** Chat de ayuda: el cliente pregunta y el asistente automático responde (el chat con personas necesita servidor). */
export function chatSend(state: AppData, a: ActionOf<'chat/send'>): AppData {
  const text = a.payload.text.trim();
  if (!text || !state.clients.some((c) => c.id === a.payload.clientId)) return state;
  const question = makeMessage(a.meta, 'q', {
    category: 'chat',
    title: 'Tú',
    body: text,
    audience: 'client',
    clientId: a.payload.clientId,
    sender: 'cliente',
    read: true,
  });
  const reply = makeMessage(a.meta, 'a', {
    category: 'chat',
    title: 'Asistente automático',
    body: a.payload.reply,
    audience: 'client',
    clientId: a.payload.clientId,
    sender: 'sistema',
    read: true,
  });
  return { ...state, messages: prependMessages(state, [reply, question]) };
}

export function recordAudit(state: AppData, a: ActionOf<'audit/record'>): AppData {
  return { ...state, auditLog: prependAudit(state, [auditEntry(a.meta, '1', a.payload.entry)]) };
}

export function clearAudit(state: AppData, a: ActionOf<'audit/clear'>): AppData {
  return {
    ...state,
    auditLog: [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: 'Vació la bitácora',
        target: 'Bitácora',
        oldValue: `${state.auditLog.length} registro/s`,
      }),
    ],
  };
}
