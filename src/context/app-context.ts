import { createContext, useContext } from 'react';
import type { RoleConfig, RolePermission } from '../data/roles';
import type { RatesApi } from '../hooks/useRates';
import type { PushPermissionState } from '../services/pushService';
import type { AppData } from '../state/types';
import type {
  AppMessage,
  AuthSession,
  ClientRecord,
  PaymentMethod,
  PushBannerPayload,
  ScreenId,
  StoreCartItem,
  StoreOrder,
  UserRole,
} from '../types';
import type { AppActions, Result } from './createActions';

export interface AppContextValue extends AppActions, RatesApi {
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

  activeScreen: ScreenId;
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
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de <AppProvider>');
  return ctx;
}
