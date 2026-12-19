import type { AppActions } from '../context/createActions';

/**
 * Acciones de la app que, con servidor, se envían como comandos. El teléfono las
 * aplica al instante (con una semilla) y el servidor las repite con la misma semilla
 * y la sesión que él comprobó. Sesión, PIN y tasas tienen sus propias operaciones.
 */
export const SERVER_COMMANDS = [
  'updateServicePrice',
  'updateBirthdayPromo',
  'sendBirthdayGreeting',
  'addCoupon',
  'toggleCoupon',
  'deleteCoupon',
  'redeemReward',
  'markRewardUsed',
  'createBooking',
  'addWalkIn',
  'updateBookingVehicle',
  'advanceStage',
  'markReady',
  'assignBay',
  'cancelBooking',
  'confirmPayment',
  'updateClient',
  'addDebt',
  'payDebt',
  'remindDebt',
  'checkout',
  'collectOrder',
  'cancelOrder',
  'toggleProductActive',
  'setProductStock',
  'updateProductPrice',
  'closeCash',
  'addStaff',
  'removeStaff',
  'toggleCheckIn',
  'assignStaffBay',
  'toggleAlert',
  'runAlert',
  'markMessageRead',
  'markAllRead',
  'sendChat',
  'clearAuditLog',
  'addOverlay',
  'removeOverlay',
  'setRewardsEnabled',
  'setDemoMode',
  'resetBusinessData',
] as const satisfies ReadonlyArray<keyof AppActions>;

export type ServerCommand = (typeof SERVER_COMMANDS)[number];
