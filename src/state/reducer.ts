import { ROLE_CONFIGS, type RolePermission } from '../data/roles';
import type { AppAction } from './actions';
import * as bookings from './reducers/bookings';
import * as clients from './reducers/clients';
import * as commerce from './reducers/commerce';
import * as overlays from './reducers/overlays';
import * as features from './reducers/features';
import * as system from './reducers/system';
import type { AppData } from './types';

/** Permiso necesario para cada acción exclusiva del personal. */
const REQUIRED: Partial<Record<AppAction['type'], keyof RolePermission>> = {
  'data/replace': 'canManageRoles',
  'audit/clear': 'canViewSystemTools',
  'service/updatePrice': 'canEditServices',
  'birthday/updatePromo': 'canEditBirthdayPromo',
  'birthday/greet': 'canManageClients',
  'coupon/add': 'canManageCoupons',
  'coupon/toggle': 'canManageCoupons',
  'coupon/delete': 'canManageCoupons',
  'reward/markUsed': 'canUseScanner',
  'booking/updateVehicle': 'canManageQueue',
  'booking/setStage': 'canManageQueue',
  'booking/assignBay': 'canManageQueue',
  'payment/confirmBooking': 'canConfirmPayments',
  'client/update': 'canManageClients',
  'debt/add': 'canManageDebts',
  'debt/pay': 'canManageDebts',
  'debt/remind': 'canManageDebts',
  'store/collect': 'canDispatchStore',
  'store/toggleActive': 'canManageStore',
  'store/setStock': 'canManageStore',
  'store/updatePrice': 'canManageStore',
  'cash/close': 'canManageCash',
  'staff/add': 'canManageCash',
  'staff/remove': 'canManageCash',
  'staff/assignBay': 'canManageCash',
  'alert/toggle': 'canRunAlerts',
  'alert/run': 'canRunAlerts',
  'overlay/add': 'canManageOverlays',
  'overlay/remove': 'canManageOverlays',
  'features/setRewards': 'canManageRewards',
};

const OPEN_TO_ALL = new Set<AppAction['type']>([
  'session/login',
  'session/logout',
  'prefs/currency',
  'message/markRead',
  'message/markAllRead',
]);

/**
 * ¿Quien firma la acción puede hacerla? Es la misma regla que aplica la interfaz,
 * repetida aquí para que ningún botón olvidado (o una llamada directa) la salte.
 * Con backend, esta validación se mueve al servidor.
 */
export function isAuthorized(state: AppData, action: AppAction): boolean {
  if (OPEN_TO_ALL.has(action.type)) return true;

  const { actor } = action.meta;
  const { session } = state;
  if (actor.role !== session.role || actor.clientId !== session.clientId) return false;

  const perms = ROLE_CONFIGS[actor.role].permissions;
  const isStaff = actor.role !== 'cliente' && session.loggedIn;
  const required = REQUIRED[action.type];
  if (required) return isStaff && perms[required];

  const own = (clientId: string | null | undefined) => !!actor.clientId && clientId === actor.clientId;

  switch (action.type) {
    case 'audit/record':
    case 'staff/toggleCheckIn':
      return isStaff;
    case 'booking/create':
      return isStaff
        ? perms.canManageQueue
        : own(action.payload.booking.clientId) && !action.payload.newClient && !action.payload.booking.isWalkIn;
    case 'booking/cancel': {
      if (isStaff) return perms.canManageQueue;
      const b = state.bookings.find((x) => x.id === action.payload.bookingId);
      return !!b && own(b.clientId) && b.stage === 'en_espera';
    }
    case 'reward/redeem':
      return isStaff ? perms.canManageClients : own(action.payload.clientId);
    case 'store/checkout':
      return isStaff ? perms.canDispatchStore : own(action.payload.order.clientId) && !action.payload.order.payment;
    case 'store/cancel': {
      if (isStaff) return perms.canDispatchStore;
      const o = state.storeOrders.find((x) => x.id === action.payload.orderId);
      return !!o && own(o.clientId);
    }
    case 'chat/send':
      return !isStaff && own(action.payload.clientId);
    default:
      return false;
  }
}

function apply(state: AppData, action: AppAction): AppData {
  switch (action.type) {
    case 'session/login':
      return system.login(state, action);
    case 'session/logout':
      return system.logout(state);
    case 'data/replace':
      return system.replaceData(state, action);
    case 'prefs/currency':
      return state.displayCurrency === action.payload.currency
        ? state
        : { ...state, displayCurrency: action.payload.currency };
    case 'audit/record':
      return system.recordAudit(state, action);
    case 'audit/clear':
      return system.clearAudit(state, action);

    case 'service/updatePrice':
      return commerce.updateServicePrice(state, action);
    case 'birthday/updatePromo':
      return clients.updateBirthdayPromo(state, action);
    case 'birthday/greet':
      return clients.greetBirthday(state, action);
    case 'coupon/add':
      return commerce.couponAdd(state, action);
    case 'coupon/toggle':
      return commerce.couponToggle(state, action);
    case 'coupon/delete':
      return commerce.couponDelete(state, action);
    case 'reward/redeem':
      return clients.redeemReward(state, action);
    case 'reward/markUsed':
      return clients.markRewardUsed(state, action);

    case 'booking/create':
      return bookings.createBooking(state, action);
    case 'booking/updateVehicle':
      return bookings.updateBookingVehicle(state, action);
    case 'booking/setStage':
      return bookings.setBookingStage(state, action);
    case 'booking/assignBay':
      return bookings.assignBay(state, action);
    case 'booking/cancel':
      return bookings.cancelBooking(state, action);
    case 'payment/confirmBooking':
      return bookings.confirmBookingPayment(state, action);

    case 'client/update':
      return clients.updateClient(state, action);
    case 'debt/add':
      return clients.addDebt(state, action);
    case 'debt/pay':
      return clients.payDebt(state, action);
    case 'debt/remind':
      return clients.remindDebt(state, action);

    case 'store/checkout':
      return commerce.storeCheckout(state, action);
    case 'store/collect':
      return commerce.storeCollect(state, action);
    case 'store/cancel':
      return commerce.storeCancel(state, action);
    case 'store/toggleActive':
      return commerce.storeToggleActive(state, action);
    case 'store/setStock':
      return commerce.storeSetStock(state, action);
    case 'store/updatePrice':
      return commerce.storeUpdatePrice(state, action);
    case 'cash/close':
      return commerce.cashClose(state, action);

    case 'staff/add':
      return system.addStaff(state, action);
    case 'staff/remove':
      return system.removeStaff(state, action);
    case 'staff/toggleCheckIn':
      return system.toggleCheckIn(state, action);
    case 'staff/assignBay':
      return system.assignStaffBay(state, action);
    case 'alert/toggle':
      return system.toggleAlert(state, action);
    case 'alert/run':
      return system.runAlert(state, action);

    case 'message/markRead':
      return system.markRead(state, action);
    case 'message/markAllRead':
      return system.markAllRead(state, action);
    case 'chat/send':
      return system.chatSend(state, action);

    case 'overlay/add':
      return overlays.addOverlay(state, action);
    case 'overlay/remove':
      return overlays.removeOverlay(state, action);
    case 'features/setRewards':
      return features.setRewards(state, action);

    default: {
      const unreachable: never = action;
      return unreachable;
    }
  }
}

export function appReducer(state: AppData, action: AppAction): AppData {
  return isAuthorized(state, action) ? apply(state, action) : state;
}
