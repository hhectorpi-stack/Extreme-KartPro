import type {
  AppOverlay,
  AuditLogEntry,
  AuthSession,
  BirthdayPromoConfig,
  Booking,
  ClientRecord,
  CurrencyCode,
  DynamicCoupon,
  PaymentMethod,
  StaffRole,
  StoreOrder,
  VehicleTypeId,
  WashStage,
} from '../types';
import type { ActionMeta, BusinessData } from './types';

type Act<T extends string, P = undefined> = P extends undefined
  ? { type: T; meta: ActionMeta }
  : { type: T; payload: P; meta: ActionMeta };

export type ClientPatch = Partial<
  Pick<ClientRecord, 'name' | 'phone' | 'plate' | 'vehicleType' | 'vehicleModel' | 'birthday'>
>;

export type AppAction =
  // Sesión y sistema
  | Act<'session/login', { session: AuthSession; newClient?: ClientRecord }>
  | Act<'session/logout'>
  | Act<'data/replace', { data: BusinessData; demoMode: boolean; auditAction: string }>
  | Act<'prefs/currency', { currency: CurrencyCode }>
  | Act<'audit/record', { entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'> }>
  | Act<'audit/clear'>
  // Servicios y promociones
  | Act<'service/updatePrice', { serviceId: string; priceBrl: number }>
  | Act<'birthday/updatePromo', { patch: Partial<BirthdayPromoConfig> }>
  | Act<'birthday/greet', { clientId: string }>
  | Act<'coupon/add', { coupon: DynamicCoupon }>
  | Act<'coupon/toggle', { id: string }>
  | Act<'coupon/delete', { id: string }>
  | Act<'reward/redeem', { clientId: string; rewardId: string; code: string }>
  | Act<'reward/markUsed', { code: string }>
  // Reservas y cola
  | Act<'booking/create', { booking: Booking; newClient?: ClientRecord }>
  | Act<'booking/updateVehicle', { bookingId: string; plate: string; vehicleModel: string; vehicleType: VehicleTypeId }>
  | Act<'booking/setStage', { bookingId: string; stage: WashStage }>
  | Act<'booking/assignBay', { bookingId: string; bay: number }>
  | Act<'booking/cancel', { bookingId: string }>
  | Act<'payment/confirmBooking', { bookingId: string; method: PaymentMethod }>
  // Clientes y cobranza
  | Act<'client/update', { clientId: string; patch: ClientPatch }>
  | Act<'debt/add', { clientId: string; amountBrl: number; note?: string }>
  | Act<'debt/pay', { clientId: string; amountBrl: number; method: PaymentMethod }>
  | Act<'debt/remind', { clientId: string }>
  // Tienda y caja
  | Act<'store/checkout', { order: StoreOrder }>
  | Act<'store/collect', { orderId: string; method: PaymentMethod }>
  | Act<'store/cancel', { orderId: string }>
  | Act<'store/toggleActive', { productId: string }>
  | Act<'store/setStock', { productId: string; stock: number }>
  | Act<'store/updatePrice', { productId: string; priceBrl: number }>
  | Act<'cash/close'>
  // Personal y alertas
  | Act<'staff/add', { name: string; role: StaffRole }>
  | Act<'staff/remove', { shiftId: string }>
  | Act<'staff/toggleCheckIn', { shiftId: string }>
  | Act<'staff/assignBay', { shiftId: string; bay: number | undefined }>
  | Act<'alert/toggle', { id: string }>
  | Act<'alert/run', { id: string; auto: boolean }>
  // Mensajes
  | Act<'message/markRead', { id: string }>
  | Act<'message/markAllRead', { ids: string[] }>
  | Act<'chat/send', { clientId: string; text: string; reply: string }>
  // Avisos emergentes
  | Act<'overlay/add', { overlay: AppOverlay }>
  | Act<'overlay/remove', { id: string }>
  | Act<'features/setRewards', { enabled: boolean }>;

export type ActionOf<T extends AppAction['type']> = Extract<AppAction, { type: T }>;
