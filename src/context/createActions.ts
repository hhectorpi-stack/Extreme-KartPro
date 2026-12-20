import { REWARDS_CATALOG, STAGE_ORDER, TIME_SLOTS } from '../data/catalog';
import { DEMO_CLIENT_IDS, createCleanBusinessData, createDemoData } from '../data/demoData';
import { ROLE_CONFIGS, type RolePermission } from '../data/roles';
import { normalizeCode } from '../lib/coupons';
import { addDaysLocal, formatHHMM, minutesOfDay, todayLocal, yearOf } from '../lib/dates';
import { generateClientId, newId, uniqueCode } from '../lib/ids';
import { MAX_OVERLAY_IMAGE_CHARS } from '../lib/image';
import { isSafeImageSrc, safeWebUrl } from '../lib/links';
import { publicDemo } from '../lib/publicDemo';
import { PIN_PATTERN, hasStaffPin, setStaffPin, verifyStaffPin } from '../lib/pins';
import { pinLockRemainingMs, registerPinFailure, resetPinFailures } from '../lib/pinLockout';
import { convertWithSnapshot, round2, snapshotFromRates } from '../lib/pricing';
import { BAY_COUNT, freeBays, isInBay, slotState } from '../lib/queue';
import { convertFromBrl } from '../services/currencyService';
import type { ClientPatch } from '../state/actions';
import type { AppAction } from '../state/actions';
import { quoteBooking } from '../state/bookingQuote';
import { autoReply } from '../state/chatBot';
import { stockProblem } from '../state/reducers/commerce';
import { findClientByPhone, isStaffSession, normalizePhone, visibleMessages } from '../state/selectors';
import { MAX_OVERLAYS, type ActionMeta, type AppData } from '../state/types';
import type {
  AppOverlay,
  AuditLogEntry,
  Booking,
  ClientRecord,
  CurrencyCode,
  DynamicCoupon,
  ExchangeRates,
  PaymentMethod,
  RewardGrant,
  StaffRole,
  StoreCartItem,
  OverlayAnimation,
  OverlayAudience,
  OverlayKind,
  OverlayScreen,
  StoreOrder,
  VehicleTypeId,
} from '../types';

export type Result<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const DENIED = fail('No tienes permiso para esta acción.');
const PLATE_PATTERN = /^[A-Z0-9]{5,8}$/;
const MAX_DAYS_AHEAD = 60;

export function normalizePlate(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

export interface ActionDeps {
  /** Aplica la acción; devuelve false si el reductor la rechazó (sin cambios). */
  dispatch: (action: AppAction) => boolean;
  getState: () => AppData;
  getRates: () => ExchangeRates;
}

export interface BookingFormInput {
  clientId: string | null; // personal: cliente elegido (null = sin registro); cliente: se ignora
  ownerName?: string; // para cliente sin registro
  serviceId: string;
  addonIds: string[];
  vehicleType: VehicleTypeId;
  plate: string;
  vehicleModel: string;
  vehicleColor: string;
  date: string;
  timeSlot: string;
  /** Solo si lo indica el personal; al cliente no se le pregunta (lo resuelve caja). */
  paymentMethod?: PaymentMethod;
  couponCode: string | null;
  useFreeWash: boolean;
  notes: string;
}

export interface WalkInInput {
  clientId: string | null;
  ownerName: string;
  plate: string;
  vehicleModel: string;
  vehicleType: VehicleTypeId;
  serviceId: string;
  addonIds: string[];
  useFreeWash: boolean;
}

export interface CouponInput {
  code: string;
  description: string;
  discountType: DynamicCoupon['discountType'];
  value: number;
  serviceScope: DynamicCoupon['serviceScope'];
  serviceId?: string;
  maxUses: number | null;
  expiresAt: string;
}

export interface OverlayInput {
  kind: OverlayKind;
  title: string;
  body: string;
  imageSrc: string;
  linkType: 'ninguno' | 'web' | 'pantalla';
  linkUrl: string;
  linkScreen: OverlayScreen;
  linkLabel: string;
  audience: OverlayAudience;
  animation: OverlayAnimation;
}

export const OVERLAY_SCREENS: Array<{ id: OverlayScreen; label: string }> = [
  { id: 'reservas', label: 'Reservar' },
  { id: 'servicios', label: 'Servicios' },
  { id: 'fidelidad', label: 'Premios' },
  { id: 'tienda', label: 'Tienda' },
  { id: 'cola', label: 'Cola en vivo' },
  { id: 'mensajes', label: 'Mensajes' },
];

/**
 * Valida y arma un aviso emergente. Exportada para usarla también en la vista
 * previa (muestra exactamente lo que se publicaría).
 */
export function buildOverlay(input: OverlayInput, meta: { id: string; now: string; by: string }): Result<{ overlay: AppOverlay }> {
  const title = input.title.trim();
  const body = input.body.trim();
  if (input.kind === 'texto') {
    if (!title) return fail('Escribe el título del aviso.');
    if (!body) return fail('Escribe el mensaje del aviso.');
  } else {
    if (!input.imageSrc) return fail('Sube una imagen o pega su enlace https.');
    if (!isSafeImageSrc(input.imageSrc)) return fail('La imagen debe ser un archivo subido o un enlace https.');
    if (input.imageSrc.length > MAX_OVERLAY_IMAGE_CHARS) return fail('La imagen es demasiado pesada.');
    if (!title) return fail('Describe la imagen en una frase (la leen los lectores de pantalla).');
  }
  if (title.length > 80) return fail('El título admite hasta 80 caracteres.');
  if (body.length > 280) return fail('El mensaje admite hasta 280 caracteres.');

  let link: AppOverlay['link'];
  const label = input.linkLabel.trim().slice(0, 30) || 'Ver más';
  if (input.linkType === 'web') {
    const url = safeWebUrl(input.linkUrl);
    if (!url) return fail('El enlace debe ser una dirección web válida (https://…).');
    link = { type: 'web', url, label };
  } else if (input.linkType === 'pantalla') {
    if (!OVERLAY_SCREENS.some((s) => s.id === input.linkScreen)) return fail('Elige a qué pantalla lleva el botón.');
    link = { type: 'pantalla', screen: input.linkScreen, label };
  }

  return {
    ok: true,
    overlay: {
      id: meta.id,
      kind: input.kind,
      title,
      body: body || undefined,
      imageSrc: input.kind === 'imagen' ? input.imageSrc : undefined,
      link,
      audience: input.audience,
      animation: input.animation,
      createdAt: meta.now,
      createdBy: meta.by,
    },
  };
}

type AuditInput = Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'>;

export function createActions({ dispatch, getState, getRates }: ActionDeps) {
  const meta = (): ActionMeta => {
    const s = getState().session;
    const now = new Date();
    return {
      id: newId(),
      now: now.toISOString(),
      today: todayLocal(now),
      actor: { name: s.name, role: s.role, clientId: s.clientId },
    };
  };

  const can = (p: keyof RolePermission): boolean => {
    const s = getState().session;
    return isStaffSession(s) && ROLE_CONFIGS[s.role].permissions[p];
  };

  const run = (action: AppAction, error = 'No se pudo completar la acción.'): Result =>
    dispatch(action) ? { ok: true } : fail(error);

  const codeTaken = (code: string) => {
    const s = getState();
    return (
      s.bookings.some((b) => b.id === code) ||
      s.storeOrders.some((o) => o.id === code) ||
      s.dynamicCoupons.some((c) => c.code === code) ||
      s.rewardCoupons.some((r) => r.code === code)
    );
  };

  const recordAudit = (entry: AuditInput) => {
    if (isStaffSession(getState().session)) dispatch({ type: 'audit/record', payload: { entry }, meta: meta() });
  };

  // ───────────── Sesión ─────────────

  const loginClient = (input: { name: string; phone: string; plate?: string }): Result<{ isNew: boolean }> => {
    const state = getState();
    if (normalizePhone(input.phone).length < 8) return fail('Escribe un teléfono válido, con código de área.');
    let client = findClientByPhone(state.clients, input.phone);
    let newClient: ClientRecord | undefined;
    if (!client) {
      const name = input.name.trim().replace(/\s+/g, ' ');
      if (name.length < 2) return fail('Escribe tu nombre para crear tu tarjeta.');
      const plate = normalizePlate(input.plate ?? '');
      if (plate && !PLATE_PATTERN.test(plate)) return fail('La placa debe tener de 5 a 8 letras o números.');
      newClient = {
        id: generateClientId((id) => state.clients.some((c) => c.id === id)),
        name,
        phone: input.phone.trim(),
        plate,
        vehicleModel: '',
        stamps: 0,
        freeWashesAvailable: 0,
        totalWashes: 0,
        points: 0,
        tier: 'Piloto',
        savedPlates: plate ? [plate] : [],
        balanceOwedBrl: 0,
        lastVisit: null,
        createdAt: new Date().toISOString(),
      };
      client = newClient;
    }
    dispatch({
      type: 'session/login',
      payload: {
        session: { loggedIn: true, name: client.name, contact: client.phone, role: 'cliente', clientId: client.id },
        newClient,
      },
      meta: meta(),
    });
    return { ok: true, isNew: !!newClient };
  };

  const staffLogin = (name: string, role: StaffRole) => {
    dispatch({
      type: 'session/login',
      payload: {
        session: { loggedIn: true, name: name.trim() || ROLE_CONFIGS[role].label, contact: '', role, clientId: null },
      },
      meta: meta(),
    });
  };

  const loginStaff = (input: { name: string; role: StaffRole; pin: string }): Result => {
    const wait = pinLockRemainingMs();
    if (wait > 0) return fail(`Demasiados intentos. Espera ${Math.ceil(wait / 1000)} s.`);
    if (!input.name.trim()) return fail('Escribe tu nombre (queda en la bitácora).');
    if (!hasStaffPin(input.role)) {
      return fail(
        input.role === 'admin'
          ? 'Todavía no hay PIN de administrador: créalo primero.'
          : 'El administrador aún no asignó un PIN para este rol.'
      );
    }
    if (!verifyStaffPin(input.role, input.pin)) {
      const left = registerPinFailure();
      return fail(left > 0 ? `PIN incorrecto. Te quedan ${left} intento(s).` : 'PIN incorrecto. Acceso bloqueado por 60 s.');
    }
    resetPinFailures();
    staffLogin(input.name, input.role);
    return { ok: true };
  };

  /** Primer uso: crea el PIN del administrador (solo si todavía no existe) y entra. */
  const createAdminPin = (input: { name: string; pin: string; confirm: string }): Result => {
    if (hasStaffPin('admin')) return fail('El PIN de administrador ya existe.');
    if (!input.name.trim()) return fail('Escribe tu nombre.');
    if (!PIN_PATTERN.test(input.pin)) return fail('El PIN debe tener de 4 a 8 dígitos.');
    if (input.pin !== input.confirm) return fail('Los PIN no coinciden.');
    setStaffPin('admin', input.pin);
    staffLogin(input.name, 'admin');
    recordAudit({ category: 'sistema', action: 'Creó PIN de administrador', target: 'Acceso del personal' });
    return { ok: true };
  };

  /** Demo pública: entra con la cuenta de administrador de prueba, sin PIN y solo sobre datos demo. */
  const enterDemoAdmin = (): Result => {
    if (!publicDemo || !getState().demoMode) return fail('Solo está disponible en la demo.');
    staffLogin('Administrador de prueba', 'admin');
    return { ok: true };
  };

  /** Demo pública: vuelve a la cuenta del cliente de ejemplo. */
  const enterDemoClient = (): Result => {
    const state = getState();
    const client = state.clients.find((c) => c.id === DEMO_CLIENT_IDS.jhonatan);
    if (!publicDemo || !state.demoMode || !client) return fail('Solo está disponible en la demo.');
    dispatch({
      type: 'session/login',
      payload: { session: { loggedIn: true, name: client.name, contact: client.phone, role: 'cliente', clientId: client.id } },
      meta: meta(),
    });
    return { ok: true };
  };

  /** Solo el administrador asigna o cambia PIN del personal. */
  const setRolePin = (role: StaffRole, pin: string): Result => {
    const s = getState().session;
    if (!s.loggedIn || s.role !== 'admin') return fail('Solo el administrador asigna PIN.');
    if (!PIN_PATTERN.test(pin)) return fail('El PIN debe tener de 4 a 8 dígitos.');
    setStaffPin(role, pin);
    recordAudit({ category: 'sistema', action: 'Asignó PIN de acceso', target: ROLE_CONFIGS[role].label });
    return { ok: true };
  };

  const logout = () => {
    dispatch({ type: 'session/logout', meta: meta() });
  };

  const setDisplayCurrency = (currency: CurrencyCode) => {
    dispatch({ type: 'prefs/currency', payload: { currency }, meta: meta() });
  };

  const setDemoMode = (enabled: boolean): Result => {
    if (!can('canManageRoles')) return DENIED;
    return run({
      type: 'data/replace',
      payload: {
        data: enabled ? createDemoData() : createCleanBusinessData(),
        demoMode: enabled,
        auditAction: enabled ? 'Activó modo demo' : 'Activó modo limpio',
      },
      meta: meta(),
    });
  };

  const resetBusinessData = (): Result => {
    if (!can('canManageRoles')) return DENIED;
    const demo = getState().demoMode;
    return run({
      type: 'data/replace',
      payload: {
        data: demo ? createDemoData() : createCleanBusinessData(),
        demoMode: demo,
        auditAction: demo ? 'Reinició datos demo' : 'Reinició datos del negocio',
      },
      meta: meta(),
    });
  };

  // ───────────── Servicios, promos y cupones ─────────────

  const updateServicePrice = (serviceId: string, priceBrl: number): Result => {
    if (!can('canEditServices')) return DENIED;
    if (!(priceBrl > 0) || !Number.isFinite(priceBrl)) return fail('Escribe un precio mayor a 0.');
    return run({ type: 'service/updatePrice', payload: { serviceId, priceBrl }, meta: meta() }, 'El precio no cambió.');
  };

  const updateBirthdayPromo = (patch: Partial<AppData['birthdayPromo']>): Result => {
    if (!can('canEditBirthdayPromo')) return DENIED;
    if (patch.discountPercent !== undefined) {
      const p = patch.discountPercent;
      if (!Number.isInteger(p) || p < 0 || p > 100) return fail('El descuento debe ser un número entero de 0 a 100.');
    }
    if (patch.messageTemplate !== undefined && !patch.messageTemplate.trim()) return fail('El mensaje no puede quedar vacío.');
    return run({ type: 'birthday/updatePromo', payload: { patch }, meta: meta() }, 'No hubo cambios.');
  };

  const sendBirthdayGreeting = (clientId: string): Result => {
    if (!can('canManageClients')) return DENIED;
    const c = getState().clients.find((x) => x.id === clientId);
    if (!c) return fail('Cliente no encontrado.');
    if (c.birthdayGreetedYear === yearOf(todayLocal())) return fail(`Ya felicitaste a ${c.name} este año.`);
    return run({ type: 'birthday/greet', payload: { clientId }, meta: meta() });
  };

  const addCoupon = (input: CouponInput): Result<{ code: string }> => {
    if (!can('canManageCoupons')) return DENIED;
    const state = getState();
    const code = normalizeCode(input.code).replace(/\s+/g, '');
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return fail('El código debe tener de 3 a 20 letras o números, sin espacios.');
    if (codeTaken(code)) return fail(`Ya existe un código "${code}".`);
    if (!(input.value > 0)) return fail('El valor debe ser mayor a 0.');
    if (input.discountType === 'percent' && input.value > 100) return fail('El porcentaje no puede pasar de 100.');
    if (input.maxUses !== null && (!Number.isInteger(input.maxUses) || input.maxUses < 1)) {
      return fail('Los usos deben ser un número entero mayor a 0.');
    }
    const today = todayLocal();
    if (!input.expiresAt || input.expiresAt < today) return fail('La fecha de vencimiento no puede ser pasada.');
    let serviceName: string | undefined;
    if (input.serviceScope === 'single') {
      const svc = state.services.find((s) => s.id === input.serviceId);
      if (!svc) return fail('Elige el servicio al que aplica.');
      serviceName = svc.name;
    }
    const coupon: DynamicCoupon = {
      id: newId(),
      code,
      description: input.description.trim() || `Cupón ${code}`,
      discountType: input.discountType,
      value: round2(input.value),
      serviceScope: input.serviceScope,
      serviceId: input.serviceScope === 'single' ? input.serviceId : undefined,
      serviceName,
      maxUses: input.maxUses,
      expiresAt: input.expiresAt,
      active: true,
      usedCount: 0,
      createdBy: state.session.name,
    };
    const res = run({ type: 'coupon/add', payload: { coupon }, meta: meta() });
    return res.ok ? { ok: true, code } : res;
  };

  const toggleCoupon = (id: string): Result =>
    can('canManageCoupons') ? run({ type: 'coupon/toggle', payload: { id }, meta: meta() }) : DENIED;

  const deleteCoupon = (id: string): Result =>
    can('canManageCoupons') ? run({ type: 'coupon/delete', payload: { id }, meta: meta() }) : DENIED;

  // ───────────── Premios ─────────────

  const redeemReward = (rewardId: string, forClientId?: string): Result<{ code: string | null; grant: RewardGrant }> => {
    const state = getState();
    const s = state.session;
    const clientId = isStaffSession(s) ? forClientId : s.clientId;
    if (!clientId) return fail('Inicia sesión para canjear premios.');
    if (isStaffSession(s) && !can('canManageClients')) return DENIED;
    const reward = REWARDS_CATALOG.find((r) => r.id === rewardId);
    const client = state.clients.find((c) => c.id === clientId);
    if (!reward || !client) return fail('Premio o cliente no encontrado.');
    if (client.points < reward.pointsCost) return fail(`Te faltan ${reward.pointsCost - client.points} pts.`);
    const code = reward.grant === 'freeWash' ? '' : uniqueCode('PRM', 6, codeTaken);
    const res = run({ type: 'reward/redeem', payload: { clientId, rewardId, code }, meta: meta() });
    return res.ok ? { ok: true, code: code || null, grant: reward.grant } : res;
  };

  const markRewardUsed = (rawCode: string): Result => {
    if (!can('canUseScanner')) return DENIED;
    const code = normalizeCode(rawCode);
    const rc = getState().rewardCoupons.find((r) => r.code === code);
    if (!rc) return fail('Código de premio no encontrado.');
    if (rc.used) return fail('Ese premio ya fue entregado.');
    return run({ type: 'reward/markUsed', payload: { code }, meta: meta() });
  };

  // ───────────── Reservas y cola ─────────────

  const createBooking = (input: BookingFormInput): Result<{ booking: Booking }> => {
    const state = getState();
    const s = state.session;
    const staff = isStaffSession(s);
    if (staff && !can('canManageQueue')) return DENIED;
    const clientId = staff ? input.clientId : s.clientId;
    if (!staff && !clientId) return fail('Inicia sesión para reservar.');
    const client = clientId ? state.clients.find((c) => c.id === clientId) ?? null : null;
    if (clientId && !client) return fail('Cliente no encontrado.');
    const ownerName = client?.name ?? (input.ownerName ?? '').trim();
    if (!ownerName) return fail('Escribe el nombre del cliente.');

    const now = new Date();
    const today = todayLocal(now);
    if (!input.date || input.date < today) return fail('Elige una fecha de hoy en adelante.');
    if (input.date > addDaysLocal(today, MAX_DAYS_AHEAD)) return fail(`Solo se reserva hasta ${MAX_DAYS_AHEAD} días adelante.`);
    if (!TIME_SLOTS.includes(input.timeSlot)) return fail('Elige un horario.');
    const slot = slotState(state.bookings, input.date, input.timeSlot, today, minutesOfDay(now));
    if (slot === 'past') return fail('Ese horario ya pasó. Elige otro.');
    if (slot === 'full') return fail('Ese horario se llenó. Elige otro.');

    const plate = normalizePlate(input.plate);
    if (!PLATE_PATTERN.test(plate)) return fail('La placa debe tener de 5 a 8 letras o números.');
    const vehicleModel = input.vehicleModel.trim();
    if (!vehicleModel) return fail('Escribe marca y modelo del vehículo.');

    const couponCode = input.couponCode ? normalizeCode(input.couponCode) : null;
    const quote = quoteBooking(
      state,
      { clientId, serviceId: input.serviceId, addonIds: input.addonIds, vehicleType: input.vehicleType, date: input.date, useFreeWash: input.useFreeWash, couponCode },
      today
    );
    if (!quote.service || !quote.pricing) return fail('Elige un servicio.');
    if (couponCode && quote.couponError) return fail(quote.couponError);
    if (input.useFreeWash && !quote.freeWashEligible) return fail('El lavado gratis no aplica a este servicio o ya fue usado.');

    const snapshot = snapshotFromRates(getRates());
    const conv = convertWithSnapshot(quote.pricing.totalBrl, snapshot);
    const booking: Booking = {
      id: uniqueCode('RSV', 6, codeTaken),
      clientId: clientId ?? '',
      serviceId: quote.service.id,
      serviceName: quote.service.name,
      vehicleType: input.vehicleType,
      plate,
      ownerName,
      vehicleModel,
      vehicleColor: input.vehicleColor.trim(),
      estimatedMin: quote.estimatedMin,
      date: input.date,
      timeSlot: input.timeSlot,
      addonIds: [...input.addonIds],
      pricing: quote.pricing,
      totalBrl: quote.pricing.totalBrl,
      totalUsd: conv.usd,
      totalVes: conv.ves,
      ratesSnapshot: snapshot,
      paymentMethod: input.paymentMethod,
      stage: 'en_espera',
      notes: input.notes.trim() || undefined,
      createdAt: now.toISOString(),
      usedFreeWash: quote.pricing.freeWashDiscountBrl > 0 || undefined,
    };
    const res = run({ type: 'booking/create', payload: { booking }, meta: meta() });
    return res.ok ? { ok: true, booking } : res;
  };

  const addWalkIn = (input: WalkInInput): Result<{ booking: Booking }> => {
    if (!can('canManageQueue')) return DENIED;
    const state = getState();
    const client = input.clientId ? state.clients.find((c) => c.id === input.clientId) ?? null : null;
    const ownerName = client?.name ?? input.ownerName.trim();
    if (!ownerName) return fail('Escribe el nombre del cliente.');
    const plate = normalizePlate(input.plate);
    if (!PLATE_PATTERN.test(plate)) return fail('La placa debe tener de 5 a 8 letras o números.');
    const vehicleModel = input.vehicleModel.trim();
    if (!vehicleModel) return fail('Escribe marca y modelo del vehículo.');

    const now = new Date();
    const today = todayLocal(now);
    const quote = quoteBooking(
      state,
      { clientId: client?.id ?? null, serviceId: input.serviceId, addonIds: input.addonIds, vehicleType: input.vehicleType, date: today, useFreeWash: input.useFreeWash, couponCode: null },
      today
    );
    if (!quote.service || !quote.pricing) return fail('Elige un servicio.');
    if (input.useFreeWash && !quote.freeWashEligible) return fail('El lavado gratis no aplica a este servicio o ya fue usado.');

    const snapshot = snapshotFromRates(getRates());
    const conv = convertWithSnapshot(quote.pricing.totalBrl, snapshot);
    const booking: Booking = {
      id: uniqueCode('RSV', 6, codeTaken),
      clientId: client?.id ?? '',
      serviceId: quote.service.id,
      serviceName: quote.service.name,
      vehicleType: input.vehicleType,
      plate,
      ownerName,
      vehicleModel,
      vehicleColor: '',
      estimatedMin: quote.estimatedMin,
      date: today,
      timeSlot: formatHHMM(now),
      addonIds: [...input.addonIds],
      pricing: quote.pricing,
      totalBrl: quote.pricing.totalBrl,
      totalUsd: conv.usd,
      totalVes: conv.ves,
      ratesSnapshot: snapshot,
      paymentMethod: 'efectivo_brl',
      stage: 'en_espera',
      createdAt: now.toISOString(),
      isWalkIn: true,
      usedFreeWash: quote.pricing.freeWashDiscountBrl > 0 || undefined,
    };
    const res = run({ type: 'booking/create', payload: { booking }, meta: meta() });
    return res.ok ? { ok: true, booking } : res;
  };

  const updateBookingVehicle = (
    bookingId: string,
    patch: { plate: string; vehicleModel: string; vehicleType: VehicleTypeId }
  ): Result => {
    if (!can('canManageQueue')) return DENIED;
    const b = getState().bookings.find((x) => x.id === bookingId);
    if (!b) return fail('Reserva no encontrada.');
    if (b.stage === 'entregado') return fail('El vehículo ya fue entregado.');
    const plate = normalizePlate(patch.plate);
    if (!PLATE_PATTERN.test(plate)) return fail('La placa debe tener de 5 a 8 letras o números.');
    if (!patch.vehicleModel.trim()) return fail('Escribe marca y modelo del vehículo.');
    if (b.payment && patch.vehicleType !== b.vehicleType) {
      return fail('El pago ya fue confirmado: no se puede cambiar el tipo de vehículo.');
    }
    return run({ type: 'booking/updateVehicle', payload: { bookingId, ...patch, plate }, meta: meta() }, 'No hubo cambios.');
  };

  const advanceStage = (bookingId: string): Result => {
    if (!can('canManageQueue')) return DENIED;
    const state = getState();
    const b = state.bookings.find((x) => x.id === bookingId);
    if (!b) return fail('Reserva no encontrada.');
    if (b.date > todayLocal()) return fail('Es una reserva de otro día.');
    const next = STAGE_ORDER[STAGE_ORDER.indexOf(b.stage) + 1];
    if (!next) return fail('El vehículo ya fue entregado.');
    if ((next === 'en_lavado' || next === 'secado_detalles') && !isInBay(b) && freeBays(state.bookings, b.id).length === 0) {
      return fail(`Las ${BAY_COUNT} bahías están ocupadas.`);
    }
    return run({ type: 'booking/setStage', payload: { bookingId, stage: next }, meta: meta() });
  };

  /** Desde la bahía se puede saltar directo a "¡Listo!" (avisa al cliente). */
  const markReady = (bookingId: string): Result => {
    if (!can('canManageQueue')) return DENIED;
    const b = getState().bookings.find((x) => x.id === bookingId);
    if (!b) return fail('Reserva no encontrada.');
    if (!isInBay(b)) return fail('Solo un vehículo en bahía puede pasar a ¡Listo!.');
    return run({ type: 'booking/setStage', payload: { bookingId, stage: 'listo' }, meta: meta() });
  };

  const assignBay = (bookingId: string, bay: number): Result =>
    can('canManageQueue')
      ? run({ type: 'booking/assignBay', payload: { bookingId, bay }, meta: meta() }, 'Esa bahía está ocupada.')
      : DENIED;

  const cancelBooking = (bookingId: string): Result => {
    const state = getState();
    const b = state.bookings.find((x) => x.id === bookingId);
    if (!b) return fail('Reserva no encontrada.');
    if (b.payment) return fail('El pago ya fue confirmado: no se puede cancelar.');
    if (b.stage === 'entregado') return fail('El vehículo ya fue entregado.');
    if (isStaffSession(state.session)) {
      if (!can('canManageQueue')) return DENIED;
    } else if (b.clientId !== state.session.clientId || b.stage !== 'en_espera') {
      return fail('Solo puedes cancelar tus reservas que aún no empezaron.');
    }
    return run({ type: 'booking/cancel', payload: { bookingId }, meta: meta() });
  };

  /** Confirmar pago (solo Admin): es lo único que suma un sello a la tarjeta del cliente. */
  const confirmPayment = (
    bookingId: string,
    method: PaymentMethod
  ): Result<{ stampAwarded: boolean; completedCard: boolean }> => {
    if (!can('canConfirmPayments')) return fail('Solo el administrador confirma pagos.');
    const before = getState();
    const b = before.bookings.find((x) => x.id === bookingId);
    if (!b) return fail('Reserva no encontrada.');
    if (b.payment) return fail('Ese pago ya fue confirmado.');
    const freeBefore = before.clients.find((c) => c.id === b.clientId)?.freeWashesAvailable ?? 0;
    const res = run({ type: 'payment/confirmBooking', payload: { bookingId, method }, meta: meta() });
    if (!res.ok) return res;
    const after = getState();
    const paid = after.bookings.find((x) => x.id === bookingId);
    const freeAfter = after.clients.find((c) => c.id === b.clientId)?.freeWashesAvailable ?? 0;
    return { ok: true, stampAwarded: !!paid?.payment?.stampAwarded, completedCard: freeAfter > freeBefore };
  };

  // ───────────── Clientes y cobranza ─────────────

  const updateClient = (clientId: string, patch: ClientPatch): Result => {
    if (!can('canManageClients')) return DENIED;
    const state = getState();
    if (patch.name !== undefined && !patch.name.trim()) return fail('El nombre no puede quedar vacío.');
    if (patch.phone !== undefined) {
      if (normalizePhone(patch.phone).length < 8) return fail('Escribe un teléfono válido.');
      const other = findClientByPhone(state.clients, patch.phone);
      if (other && other.id !== clientId) return fail(`Ese teléfono ya es de ${other.name}.`);
    }
    if (patch.plate !== undefined && patch.plate.trim()) {
      const plate = normalizePlate(patch.plate);
      if (!PLATE_PATTERN.test(plate)) return fail('La placa debe tener de 5 a 8 letras o números.');
      patch = { ...patch, plate };
    }
    if (patch.birthday && !/^\d{4}-\d{2}-\d{2}$/.test(patch.birthday)) return fail('Fecha de cumpleaños inválida.');
    return run({ type: 'client/update', payload: { clientId, patch }, meta: meta() }, 'No hubo cambios.');
  };

  const addDebt = (clientId: string, amountBrl: number, note?: string): Result => {
    if (!can('canManageDebts')) return DENIED;
    if (!(amountBrl > 0) || !Number.isFinite(amountBrl)) return fail('Escribe un monto mayor a 0.');
    return run({ type: 'debt/add', payload: { clientId, amountBrl, note: note?.trim() || undefined }, meta: meta() });
  };

  const payDebt = (clientId: string, amountBrl: number, method: PaymentMethod): Result => {
    if (!can('canManageDebts')) return DENIED;
    const c = getState().clients.find((x) => x.id === clientId);
    if (!c) return fail('Cliente no encontrado.');
    if (!(amountBrl > 0) || !Number.isFinite(amountBrl)) return fail('Escribe un monto mayor a 0.');
    if (round2(amountBrl) > c.balanceOwedBrl) return fail('El monto es mayor que la deuda.');
    return run({ type: 'debt/pay', payload: { clientId, amountBrl, method }, meta: meta() });
  };

  const remindDebt = (clientId: string): Result => {
    if (!can('canManageDebts')) return DENIED;
    const c = getState().clients.find((x) => x.id === clientId);
    if (!c || c.balanceOwedBrl <= 0) return fail('Ese cliente no tiene deuda.');
    return run({ type: 'debt/remind', payload: { clientId }, meta: meta() });
  };

  // ───────────── Tienda y caja ─────────────

  /**
   * Cliente: crea un pedido pendiente (paga y retira en caja).
   * Personal: venta en mostrador, cobrada al momento con el método indicado.
   */
  const checkout = (
    cart: StoreCartItem[],
    opts: { method?: PaymentMethod; customerName?: string } = {}
  ): Result<{ order: StoreOrder }> => {
    const state = getState();
    const s = state.session;
    const staff = isStaffSession(s);
    if (staff && !can('canDispatchStore')) return DENIED;
    if (!staff && !s.clientId) return fail('Inicia sesión para pedir.');
    if (staff && !opts.method) return fail('Elige el método de pago.');
    if (cart.length === 0) return fail('El carrito está vacío.');

    const items: StoreOrder['items'] = [];
    for (const line of cart) {
      const p = state.products.find((x) => x.id === line.productId);
      if (!p) return fail('Un producto del carrito ya no existe.');
      items.push({ productId: p.id, name: p.name, qty: line.qty, priceBrl: p.priceBrl });
    }
    const problem = stockProblem(state.products, items);
    if (problem) return fail(problem);

    const totalBrl = round2(items.reduce((sum, i) => sum + i.priceBrl * i.qty, 0));
    const conv = convertFromBrl(totalBrl, getRates());
    const now = new Date().toISOString();
    const client = !staff ? state.clients.find((c) => c.id === s.clientId) : undefined;
    const order: StoreOrder = {
      id: uniqueCode('TDA', 6, codeTaken),
      clientId: staff ? null : s.clientId,
      customerName: staff ? opts.customerName?.trim() || 'Venta en mostrador' : client?.name ?? s.name,
      items,
      totalBrl,
      totalUsd: round2(conv.usd),
      totalVes: round2(conv.ves),
      createdAt: now,
      status: 'pendiente',
      payment: staff && opts.method ? { method: opts.method, paidAt: now, confirmedBy: s.name } : undefined,
    };
    const res = run({ type: 'store/checkout', payload: { order }, meta: meta() });
    return res.ok ? { ok: true, order } : res;
  };

  const collectOrder = (orderId: string, method: PaymentMethod): Result =>
    can('canDispatchStore')
      ? run({ type: 'store/collect', payload: { orderId, method }, meta: meta() }, 'El pedido ya no está pendiente.')
      : DENIED;

  const cancelOrder = (orderId: string): Result =>
    run({ type: 'store/cancel', payload: { orderId }, meta: meta() }, 'No se pudo cancelar el pedido.');

  const toggleProductActive = (productId: string): Result =>
    can('canManageStore') ? run({ type: 'store/toggleActive', payload: { productId }, meta: meta() }) : DENIED;

  const setProductStock = (productId: string, stock: number): Result => {
    if (!can('canManageStore')) return DENIED;
    if (!Number.isInteger(stock) || stock < 0) return fail('El stock debe ser un número entero de 0 en adelante.');
    return run({ type: 'store/setStock', payload: { productId, stock }, meta: meta() }, 'El stock no cambió.');
  };

  const updateProductPrice = (productId: string, priceBrl: number): Result => {
    if (!can('canManageStore')) return DENIED;
    if (!(priceBrl > 0) || !Number.isFinite(priceBrl)) return fail('Escribe un precio mayor a 0.');
    return run({ type: 'store/updatePrice', payload: { productId, priceBrl }, meta: meta() }, 'El precio no cambió.');
  };

  const closeCash = (): Result => {
    if (!can('canManageCash')) return DENIED;
    if (getState().cashTransactions.length === 0) return fail('No hay movimientos para cerrar.');
    return run({ type: 'cash/close', meta: meta() });
  };

  // ───────────── Personal y alertas ─────────────

  const addStaff = (name: string, role: StaffRole): Result => {
    if (!can('canManageCash')) return DENIED;
    if (!name.trim()) return fail('Escribe el nombre.');
    return run({ type: 'staff/add', payload: { name, role }, meta: meta() });
  };

  const removeStaff = (shiftId: string): Result =>
    can('canManageCash') ? run({ type: 'staff/remove', payload: { shiftId }, meta: meta() }) : DENIED;

  const toggleCheckIn = (shiftId: string): Result =>
    isStaffSession(getState().session) ? run({ type: 'staff/toggleCheckIn', payload: { shiftId }, meta: meta() }) : DENIED;

  /** Sin bahía: undefined (o null, que es como llega por JSON desde la cola del servidor). */
  const assignStaffBay = (shiftId: string, bay: number | undefined | null): Result =>
    can('canManageCash')
      ? run({ type: 'staff/assignBay', payload: { shiftId, bay: typeof bay === 'number' ? bay : undefined }, meta: meta() })
      : DENIED;

  const toggleAlert = (id: string): Result =>
    can('canRunAlerts') ? run({ type: 'alert/toggle', payload: { id }, meta: meta() }) : DENIED;

  const runAlert = (id: string): Result =>
    can('canRunAlerts') ? run({ type: 'alert/run', payload: { id, auto: false }, meta: meta() }) : DENIED;

  /** Lo llama el programador cada minuto; el reductor ignora lo que no toca. */
  const runDueAlerts = () => {
    if (!can('canRunAlerts')) return;
    for (const rule of getState().alertRules) {
      if (rule.enabled) dispatch({ type: 'alert/run', payload: { id: rule.id, auto: true }, meta: meta() });
    }
  };

  // ───────────── Mensajes ─────────────

  const markMessageRead = (id: string) => {
    dispatch({ type: 'message/markRead', payload: { id }, meta: meta() });
  };

  const markAllRead = () => {
    const state = getState();
    const ids = visibleMessages(state.messages, state.session).filter((m) => !m.read).map((m) => m.id);
    if (ids.length > 0) dispatch({ type: 'message/markAllRead', payload: { ids }, meta: meta() });
  };

  const sendChat = (text: string): Result => {
    const state = getState();
    const clientId = state.session.clientId;
    if (isStaffSession(state.session) || !clientId) return fail('Inicia sesión como cliente para usar el chat.');
    if (!text.trim()) return fail('Escribe un mensaje.');
    const reply = autoReply(state, clientId, text, todayLocal());
    return run({ type: 'chat/send', payload: { clientId, text: text.slice(0, 500), reply }, meta: meta() });
  };

  const clearAuditLog = (): Result =>
    can('canViewSystemTools') ? run({ type: 'audit/clear', meta: meta() }) : DENIED;

  // ───────────── Avisos emergentes ─────────────

  const addOverlay = (input: OverlayInput): Result<{ overlay: AppOverlay }> => {
    if (!can('canManageOverlays')) return DENIED;
    if (getState().overlays.length >= MAX_OVERLAYS) {
      return fail(`Ya hay ${MAX_OVERLAYS} avisos publicados. Quita uno para publicar otro.`);
    }
    const m = meta();
    const built = buildOverlay(input, { id: m.id, now: m.now, by: m.actor.name });
    if (!built.ok) return built;
    const res = run({ type: 'overlay/add', payload: { overlay: built.overlay }, meta: m });
    return res.ok ? built : res;
  };

  // ───────────── Funciones del negocio ─────────────

  const setRewardsEnabled = (enabled: boolean): Result => {
    if (!can('canManageRewards')) return DENIED;
    if (getState().features.rewards === enabled) return { ok: true };
    return run({ type: 'features/setRewards', payload: { enabled }, meta: meta() });
  };

  const removeOverlay = (id: string): Result =>
    can('canManageOverlays') ? run({ type: 'overlay/remove', payload: { id }, meta: meta() }, 'Ese aviso ya no existe.') : DENIED;

  return {
    recordAudit,
    loginClient,
    loginStaff,
    createAdminPin,
    enterDemoAdmin,
    enterDemoClient,
    setRolePin,
    logout,
    setDisplayCurrency,
    setDemoMode,
    resetBusinessData,
    updateServicePrice,
    updateBirthdayPromo,
    sendBirthdayGreeting,
    addCoupon,
    toggleCoupon,
    deleteCoupon,
    redeemReward,
    markRewardUsed,
    createBooking,
    addWalkIn,
    updateBookingVehicle,
    advanceStage,
    markReady,
    assignBay,
    cancelBooking,
    confirmPayment,
    updateClient,
    addDebt,
    payDebt,
    remindDebt,
    checkout,
    collectOrder,
    cancelOrder,
    toggleProductActive,
    setProductStock,
    updateProductPrice,
    closeCash,
    addStaff,
    removeStaff,
    toggleCheckIn,
    assignStaffBay,
    toggleAlert,
    runAlert,
    runDueAlerts,
    markMessageRead,
    markAllRead,
    sendChat,
    clearAuditLog,
    addOverlay,
    removeOverlay,
    setRewardsEnabled,
  };
}

export type AppActions = ReturnType<typeof createActions>;
