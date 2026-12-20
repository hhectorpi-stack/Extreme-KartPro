import { createContext, useContext } from 'react';
import type { RoleConfig, RolePermission } from '../data/roles';
import type { RatesApi } from '../hooks/useRates';
import type { PushPermissionState } from '../services/pushService';
import type { AppData } from '../state/types';
import type {
  AppMessage,
  AppOverlay,
  AuthSession,
  ClientRecord,
  PaymentMethod,
  PushBannerPayload,
  ScreenId,
  StaffRole,
  StoreCartItem,
  StoreOrder,
  UserRole,
} from '../types';
import type { AppActions, Result } from './createActions';

/** Desde qué punto de vista se muestra la app en la presentación guiada. */
export type PresentationView = 'invitado' | 'cliente' | StaffRole;

/** Entrar y salir: con servidor pasan por la red, por eso devuelven una promesa. */
type SessionActionName = 'loginClient' | 'loginStaff' | 'createAdminPin' | 'enterDemoAdmin' | 'enterDemoClient' | 'setRolePin' | 'logout';

export interface ServerState {
  /** La app trabaja con servidor (Supabase configurado en la compilación). */
  enabled: boolean;
  online: boolean;
  /** Cambios hechos en el teléfono que el servidor todavía no confirmó. */
  pending: number;
  /** Ya llegaron datos del servidor en esta apertura. */
  ready: boolean;
  /** Teléfono verificado que todavía no tiene tarjeta de miembro. */
  needsRegistration: boolean;
}

export interface AppContextValue extends Omit<AppActions, SessionActionName>, RatesApi {
  loginClient: (input: { name: string; phone: string; plate?: string }) => Promise<Result<{ isNew: boolean }>>;
  loginStaff: (input: { name: string; role: StaffRole; pin: string }) => Promise<Result>;
  createAdminPin: (input: { name: string; pin: string; confirm: string }) => Promise<Result>;
  /** Solo en la demo pública: cuenta de administrador de prueba, sin PIN. */
  enterDemoAdmin: () => Promise<Result>;
  /** Solo en la demo pública: vuelve a la cuenta del cliente de ejemplo. */
  enterDemoClient: () => Promise<Result>;
  setRolePin: (role: StaffRole, pin: string) => Promise<Result>;
  logout: () => void;
  /** Qué roles del personal tienen PIN asignado. */
  getPinStatus: () => Promise<Record<StaffRole, boolean>>;
  /** Con servidor: el cliente entra con un código que llega por SMS. */
  requestClientCode: (phone: string) => Promise<Result<{ phone: string }>>;
  verifyClientCode: (phone: string, code: string) => Promise<Result<{ needsRegistration: boolean }>>;
  registerClient: (input: { name: string; plate?: string }) => Promise<Result>;

  server: ServerState;
  /** Aviso del servidor para mostrar una vez (cambio rechazado, sesión vencida…). */
  serverNotice: string | null;
  dismissServerNotice: () => void;
  /** Hay datos del modo sin servidor guardados en este teléfono. */
  localBackupAvailable: boolean;
  /** Sube esos datos al servidor y reemplaza los de allí (solo quien gestiona roles). */
  importLocalData: () => Promise<Result>;

  data: AppData;
  session: AuthSession;
  role: UserRole;
  roleConfig: RoleConfig;
  isStaff: boolean;
  can: (permission: keyof RolePermission) => boolean;
  /** Ficha del cliente con sesión abierta (null para invitado o personal). */
  me: ClientRecord | null;
  /** Fecha local y minuto del día, se actualizan solos cada 30 s. */
  today: string;
  nowMinutes: number;
  /** Mensajes que puede ver quien usa la app. */
  messages: AppMessage[];
  unreadCount: number;
  storageOk: boolean;

  /** Personal en la web de computadora: menú lateral fijo y pantalla ancha. */
  webPanel: boolean;
  /** Falso para el personal en el teléfono: las herramientas fuertes son solo de la web. */
  fullTools: boolean;
  /** Demo en una computadora: ver el panel como en el teléfono. */
  phoneView: boolean;
  setPhoneView: (on: boolean) => void;

  activeScreen: ScreenId;
  /** Pantallas que puede abrir quien usa la app (según rol y funciones encendidas). */
  screens: ReadonlySet<ScreenId>;
  navigate: (screen: ScreenId) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  loginOpen: boolean;
  setLoginOpen: (open: boolean) => void;
  scannerOpen: boolean;
  setScannerOpen: (open: boolean) => void;
  receiptBookingId: string | null;
  setReceiptBookingId: (id: string | null) => void;
  paymentBookingId: string | null;
  setPaymentBookingId: (id: string | null) => void;
  preselectedServiceId: string | null;
  goToBookingWithService: (serviceId: string) => void;
  clearPreselectedService: () => void;

  banner: PushBannerPayload | null;
  dismissBanner: () => void;
  pushPermission: PushPermissionState;
  enablePush: () => Promise<PushPermissionState>;

  cart: StoreCartItem[];
  cartCount: number;
  addToCart: (productId: string) => Result;
  updateCartQty: (productId: string, delta: number) => void;
  clearCart: () => void;
  checkoutCart: (opts?: { method?: PaymentMethod; customerName?: string }) => Result<{ order: StoreOrder }>;

  /** Aviso que el admin está previsualizando (se muestra solo en su pantalla). */
  overlayPreview: AppOverlay | null;
  setOverlayPreview: (overlay: AppOverlay | null) => void;

  /** Presentación guiada: corre sobre datos demo aparte y al salir vuelve todo como estaba. */
  presentation: boolean;
  startPresentation: () => void;
  endPresentation: () => void;
  presentAs: (view: PresentationView) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return ctx;
}
