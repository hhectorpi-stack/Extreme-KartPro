import type {
  AuditLogEntry,
  AuthSession,
  AutomatedAlertRule,
  AppMessage,
  AppFeatures,
  AppOverlay,
  BirthdayPromoConfig,
  Booking,
  CashClosure,
  CashTransaction,
  ClientRecord,
  CurrencyCode,
  DynamicCoupon,
  RewardCoupon,
  ServiceItem,
  StaffShift,
  StoreOrder,
  StoreProduct,
  UserRole,
} from '../types';

export const DATA_VERSION = 5;

/** Todo lo que la app guarda. Con backend, cada lista pasa a ser una tabla. */
export interface AppData {
  version: typeof DATA_VERSION;
  demoMode: boolean;
  session: AuthSession;
  displayCurrency: CurrencyCode;
  clients: ClientRecord[];
  services: ServiceItem[];
  birthdayPromo: BirthdayPromoConfig;
  auditLog: AuditLogEntry[];
  dynamicCoupons: DynamicCoupon[];
  rewardCoupons: RewardCoupon[];
  cashTransactions: CashTransaction[];
  cashClosures: CashClosure[];
  staffShifts: StaffShift[];
  alertRules: AutomatedAlertRule[];
  bookings: Booking[];
  messages: AppMessage[];
  products: StoreProduct[];
  storeOrders: StoreOrder[];
  /** Avisos emergentes publicados (máximo MAX_OVERLAYS). */
  overlays: AppOverlay[];
  /** Funciones encendidas o apagadas desde el panel. */
  features: AppFeatures;
}

export const DEFAULT_FEATURES: AppFeatures = { rewards: false };

/** Datos del negocio (lo que cambia al activar/apagar el modo demo). */
export type BusinessData = Omit<AppData, 'version' | 'demoMode' | 'session' | 'displayCurrency'>;

export interface Actor {
  name: string;
  role: UserRole;
  /** ID de miembro cuando el actor es un cliente (para validar que solo toque lo suyo). */
  clientId: string | null;
}

/**
 * Lo que el reductor necesita y no puede inventar sin dejar de ser puro:
 * un ID base, la hora, la fecha local y quién hace la acción.
 */
export interface ActionMeta {
  id: string;
  now: string; // ISO
  today: string; // YYYY-MM-DD local
  actor: Actor;
}

export const GUEST_SESSION: AuthSession = {
  loggedIn: false,
  name: 'Invitado',
  contact: '',
  role: 'cliente',
  clientId: null,
};

export const MAX_AUDIT_ENTRIES = 300;
export const MAX_MESSAGES = 300;
export const MAX_CLOSURES = 60;
export const MAX_OVERLAYS = 3;
