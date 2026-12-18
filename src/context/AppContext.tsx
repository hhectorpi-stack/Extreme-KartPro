import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_BIRTHDAY_PROMO,
  INITIAL_BOOKINGS,
  INITIAL_CLIENTS,
  INITIAL_CUSTOMER,
  INITIAL_MESSAGES,
  INITIAL_STORE_PRODUCTS,
  REWARDS_CATALOG,
  STAGE_LABELS,
  STAGE_ORDER,
  VEHICLE_TYPES,
} from '../data/catalog';
import {
  DEMO_ALERT_RULES,
  DEMO_CASH_TRANSACTIONS,
  DEMO_DYNAMIC_COUPONS,
  DEMO_SERVICES_20,
  DEMO_STAFF_SHIFTS,
  DEMO_STORE_ORDERS,
} from '../data/demoData';
import { ROLE_CONFIGS, type RoleConfig } from '../data/roles';
import {
  DEFAULT_DIVISOR,
  convertFromBrl,
  formatBrl,
  loadCachedRates,
  refreshLiveRates,
  saveCachedRates,
} from '../services/currencyService';
import {
  getPushPermission,
  registerServiceWorker,
  requestPushPermission,
  showNativePush,
  type PushPermissionState,
} from '../services/pushService';
import type {
  AppMessage,
  AuditCategory,
  AuditLogEntry,
  AuthSession,
  AutomatedAlertRule,
  BirthdayPromoConfig,
  Booking,
  CashTransaction,
  ClientRecord,
  CurrencyCode,
  CustomerProfile,
  DynamicCoupon,
  ExchangeRates,
  MessageCategory,
  PaymentMethod,
  PushBannerPayload,
  RedeemedCoupon,
  ScreenId,
  ServiceItem,
  StaffShift,
  StoreCartItem,
  StoreOrder,
  StoreProduct,
  UserRole,
  VehicleTypeId,
  VenRateMode,
  WashStage,
} from '../types';

export function isBirthdayToday(dateStr?: string): boolean {
  if (!dateStr) return false;
  const parts = dateStr.split('-');
  if (parts.length !== 3) return false;
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return parts[1] === mm && parts[2] === dd;
}

interface AppContextValue {
  role: UserRole;
  roleConfig: RoleConfig;
  setRole: (role: UserRole) => void;

  // Modo Demo (Toggle Admin/Developer: 20 servicios + datos en todas las cards vs limpio)
  demoMode: boolean;
  setDemoMode: (enabled: boolean) => void;

  // Autenticación base (lista para JWT / Supabase / Firebase Auth)
  authSession: AuthSession;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  loginAs: (name: string, contact: string, role: UserRole) => void;
  logoutSession: () => void;

  // Modales globales
  qrModalOpen: boolean;
  setQrModalOpen: (open: boolean) => void;
  receiptBookingId: string | null;
  setReceiptBookingId: (id: string | null) => void;

  activeScreen: ScreenId;
  setActiveScreen: (screen: ScreenId) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;

  preselectedServiceId: string | null;
  goToBookingWithService: (serviceId: string) => void;
  clearPreselectedService: () => void;

  displayCurrency: CurrencyCode;
  setDisplayCurrency: (code: CurrencyCode) => void;
  rates: ExchangeRates;
  ratesLoading: boolean;
  updateRatesNow: () => Promise<void>;
  setVenMode: (mode: VenRateMode) => void;
  setDivisor: (value: number) => void;
  setManualVesOverride: (value: number | null) => void;
  setManualBrlOverride: (value: number | null) => void;
  resetRatesToApi: () => Promise<void>;

  services: ServiceItem[];
  updateServicePrice: (serviceId: string, newPriceBrl: number) => void;

  birthdayPromo: BirthdayPromoConfig;
  isCustomerBirthdayToday: boolean;
  updateBirthdayPromo: (patch: Partial<BirthdayPromoConfig>) => void;
  sendBirthdayGreeting: (clientId: string) => void;

  auditLog: AuditLogEntry[];
  clearAuditLog: () => void;

  // Cupones y promociones dinámicas
  dynamicCoupons: DynamicCoupon[];
  addDynamicCoupon: (coupon: Omit<DynamicCoupon, 'id' | 'usedCount'>) => void;
  toggleDynamicCoupon: (id: string) => void;
  deleteDynamicCoupon: (id: string) => void;
  incrementCouponUse: (code: string) => void;

  // Cierre de caja
  cashTransactions: CashTransaction[];
  addCashTransaction: (tx: Omit<CashTransaction, 'id' | 'timestamp'>) => void;
  closeCashRegister: () => void;

  // Turnos y asistencia del staff
  staffShifts: StaffShift[];
  toggleStaffCheckIn: (shiftId: string) => void;
  assignShiftBay: (shiftId: string, bay: number) => void;

  // Alertas automatizadas
  alertRules: AutomatedAlertRule[];
  toggleAlertRule: (id: string) => void;
  runAlertRule: (id: string) => void;

  customer: CustomerProfile;
  addStamp: (reason?: string) => void;
  claimFreeWash: () => void;
  coupons: RedeemedCoupon[];
  redeemReward: (rewardId: string) => { ok: boolean; error?: string; coupon?: RedeemedCoupon };

  clients: ClientRecord[];
  updateClientRecord: (
    clientId: string,
    patch: Partial<Pick<ClientRecord, 'name' | 'phone' | 'plate' | 'vehicleType' | 'vehicleModel' | 'birthday'>>
  ) => void;
  markClientPaid: (clientId: string) => void;
  addClientDebt: (clientId: string, amountBrl: number, note?: string) => void;
  sendPaymentReminder: (clientId: string) => void;

  products: StoreProduct[];
  cart: StoreCartItem[];
  cartCount: number;
  addToCart: (productId: string) => void;
  updateCartQty: (productId: string, delta: number) => void;
  checkoutCart: () => StoreOrder | null;
  toggleProductStock: (productId: string) => void;
  updateProductPrice: (productId: string, newPriceBrl: number) => void;
  storeOrders: StoreOrder[];

  bookings: Booking[];
  createBooking: (booking: Omit<Booking, 'id' | 'createdAt' | 'stage'>) => Booking;
  updateBookingVehicle: (
    bookingId: string,
    patch: Partial<Pick<Booking, 'plate' | 'vehicleModel' | 'vehicleType'>>
  ) => void;
  addWalkInBooking: (data: {
    ownerName: string;
    plate: string;
    vehicleModel: string;
    serviceName: string;
    priceBrl: number;
    durationMin: number;
  }) => Booking;
  advanceBookingStage: (bookingId: string) => void;
  setBookingStage: (bookingId: string, stage: WashStage) => void;
  assignBay: (bookingId: string, bay: number) => void;
  cancelBooking: (bookingId: string) => void;

  messages: AppMessage[];
  unreadCount: number;
  markMessageRead: (id: string) => void;
  markAllMessagesRead: () => void;
  sendChatMessage: (text: string) => void;

  pushPermission: PushPermissionState;
  enablePushNotifications: () => Promise<PushPermissionState>;
  triggerPushAlert: (title: string, body: string, category?: MessageCategory, bookingId?: string) => void;
  activeBanner: PushBannerPayload | null;
  dismissBanner: () => void;

  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORE_KEY = 'ekp_app_state_v4';

interface PersistedState {
  demoMode: boolean;
  role: UserRole;
  authSession: AuthSession;
  customer: CustomerProfile;
  clients: ClientRecord[];
  services: ServiceItem[];
  birthdayPromo: BirthdayPromoConfig;
  auditLog: AuditLogEntry[];
  dynamicCoupons: DynamicCoupon[];
  cashTransactions: CashTransaction[];
  staffShifts: StaffShift[];
  alertRules: AutomatedAlertRule[];
  bookings: Booking[];
  messages: AppMessage[];
  coupons: RedeemedCoupon[];
  products: StoreProduct[];
  storeOrders: StoreOrder[];
  displayCurrency: CurrencyCode;
}

function getDemoState(role: UserRole = 'cliente'): PersistedState {
  return {
    demoMode: true,
    role,
    authSession: {
      loggedIn: true,
      name: actorDisplayName(role, INITIAL_CUSTOMER.name),
      contact: INITIAL_CUSTOMER.phone,
      role,
      provider: 'local-demo',
      tokenPreview: 'eyJhbGciOi...demo-ready',
    },
    customer: INITIAL_CUSTOMER,
    clients: INITIAL_CLIENTS,
    services: DEMO_SERVICES_20,
    birthdayPromo: INITIAL_BIRTHDAY_PROMO,
    auditLog: INITIAL_AUDIT_LOG,
    dynamicCoupons: DEMO_DYNAMIC_COUPONS,
    cashTransactions: DEMO_CASH_TRANSACTIONS,
    staffShifts: DEMO_STAFF_SHIFTS,
    alertRules: DEMO_ALERT_RULES,
    bookings: INITIAL_BOOKINGS,
    messages: INITIAL_MESSAGES,
    coupons: [],
    products: INITIAL_STORE_PRODUCTS,
    storeOrders: DEMO_STORE_ORDERS,
    displayCurrency: 'BRL',
  };
}

function getCleanState(role: UserRole, authSession: AuthSession, displayCurrency: CurrencyCode): PersistedState {
  return {
    demoMode: false,
    role,
    authSession,
    customer: {
      name: authSession.name || 'Cliente',
      phone: authSession.contact || '',
      stamps: 0,
      totalWashes: 0,
      freeWashesAvailable: 0,
      points: 0,
      tier: 'Piloto',
      savedPlates: [],
    },
    clients: [],
    services: [],
    birthdayPromo: INITIAL_BIRTHDAY_PROMO,
    auditLog: [],
    dynamicCoupons: [],
    cashTransactions: [],
    staffShifts: [],
    alertRules: DEMO_ALERT_RULES.map((r) => ({ ...r, enabled: false, lastRun: undefined })),
    bookings: [],
    messages: [],
    coupons: [],
    products: [],
    storeOrders: [],
    displayCurrency,
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return getDemoState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const demo = getDemoState(parsed.role && parsed.role in ROLE_CONFIGS ? parsed.role : 'cliente');
    const isDemo = parsed.demoMode ?? true;
    return {
      demoMode: isDemo,
      role: demo.role,
      authSession: parsed.authSession ?? demo.authSession,
      customer: parsed.customer ?? (isDemo ? demo.customer : getCleanState(demo.role, demo.authSession, 'BRL').customer),
      clients: parsed.clients ?? (isDemo ? demo.clients : []),
      services: parsed.services ?? (isDemo ? demo.services : []),
      birthdayPromo: parsed.birthdayPromo ?? demo.birthdayPromo,
      auditLog: parsed.auditLog ?? (isDemo ? demo.auditLog : []),
      dynamicCoupons: parsed.dynamicCoupons ?? (isDemo ? demo.dynamicCoupons : []),
      cashTransactions: parsed.cashTransactions ?? (isDemo ? demo.cashTransactions : []),
      staffShifts: parsed.staffShifts ?? (isDemo ? demo.staffShifts : []),
      alertRules: parsed.alertRules ?? demo.alertRules,
      bookings: parsed.bookings ?? (isDemo ? demo.bookings : []),
      messages: parsed.messages ?? (isDemo ? demo.messages : []),
      coupons: parsed.coupons ?? [],
      products: parsed.products ?? (isDemo ? demo.products : []),
      storeOrders: parsed.storeOrders ?? (isDemo ? demo.storeOrders : []),
      displayCurrency: parsed.displayCurrency ?? 'BRL',
    };
  } catch {
    return getDemoState();
  }
}

function getTier(totalWashes: number): CustomerProfile['tier'] {
  if (totalWashes >= 30) return 'Campeón Pro';
  if (totalWashes >= 10) return 'Turbo';
  return 'Piloto';
}

function makeCouponCode(prefix = 'EKP'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = `${prefix}-`;
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function vehicleLabel(type?: VehicleTypeId): string {
  return VEHICLE_TYPES.find((v) => v.id === type)?.label || type || 'No definido';
}

function actorDisplayName(role: UserRole, customerName: string): string {
  switch (role) {
    case 'developer':
      return 'Developer Sistema';
    case 'admin':
      return 'Admin Principal';
    case 'gerente':
      return 'Gerente de Sede';
    case 'operador':
      return 'Operador Bahía';
    default:
      return customerName;
  }
}

function buildAutoReply(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('cumple') || lower.includes('descuento')) {
    return '¡Si hoy es tu cumpleaños tienes un descuento especial en tu servicio! Actívalo directo al crear tu reserva.';
  }
  if (lower.includes('cola') || lower.includes('espera')) {
    return 'Puedes ver los vehículos en espera y las bahías ocupadas en tiempo real desde la pestaña "Cola".';
  }
  if (lower.includes('tiempo') || lower.includes('falta') || lower.includes('listo')) {
    return 'Tu vehículo está en seguimiento activo. Apenas pase a "¡Listo para retirar!" recibirás una notificación Push instantánea.';
  }
  if (lower.includes('pix') || lower.includes('pago') || lower.includes('móvil') || lower.includes('movil') || lower.includes('bs')) {
    return 'Sí aceptamos PIX y efectivo en Reais (R$), efectivo/Zelle/USDT en USD ($) y Pago Móvil / Punto de Venta en Bolívares.';
  }
  if (lower.includes('horario') || lower.includes('hora') || lower.includes('abierto')) {
    return 'Nuestro horario es de Lunes a Sábado de 8:00 AM a 6:00 PM, y Domingos de 9:00 AM a 2:00 PM. ¡Te esperamos de la mano de Dios!';
  }
  return '¡Recibido! Un asesor de Extreme Kart Pro revisará tu mensaje en breve. ¡Gracias por tu preferencia!';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadState(), []);

  const [demoMode, setDemoModeState] = useState<boolean>(initial.demoMode);
  const [role, setRoleState] = useState<UserRole>(initial.role);
  const [authSession, setAuthSession] = useState<AuthSession>(initial.authSession);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [receiptBookingId, setReceiptBookingId] = useState<string | null>(null);

  const [activeScreen, setActiveScreen] = useState<ScreenId>(ROLE_CONFIGS[initial.role].defaultScreen);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [preselectedServiceId, setPreselectedServiceId] = useState<string | null>(null);
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(initial.displayCurrency);
  const [rates, setRates] = useState<ExchangeRates>(() => loadCachedRates());
  const [ratesLoading, setRatesLoading] = useState(false);

  const [customer, setCustomer] = useState<CustomerProfile>(initial.customer);
  const [clients, setClients] = useState<ClientRecord[]>(initial.clients);
  const [services, setServices] = useState<ServiceItem[]>(initial.services);
  const [birthdayPromo, setBirthdayPromo] = useState<BirthdayPromoConfig>(initial.birthdayPromo);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(initial.auditLog);
  const [dynamicCoupons, setDynamicCoupons] = useState<DynamicCoupon[]>(initial.dynamicCoupons);
  const [cashTransactions, setCashTransactions] = useState<CashTransaction[]>(initial.cashTransactions);
  const [staffShifts, setStaffShifts] = useState<StaffShift[]>(initial.staffShifts);
  const [alertRules, setAlertRules] = useState<AutomatedAlertRule[]>(initial.alertRules);
  const [bookings, setBookings] = useState<Booking[]>(initial.bookings);
  const [messages, setMessages] = useState<AppMessage[]>(initial.messages);
  const [coupons, setCoupons] = useState<RedeemedCoupon[]>(initial.coupons);
  const [products, setProducts] = useState<StoreProduct[]>(initial.products);
  const [cart, setCart] = useState<StoreCartItem[]>([]);
  const [storeOrders, setStoreOrders] = useState<StoreOrder[]>(initial.storeOrders);

  const [pushPermission, setPushPermission] = useState<PushPermissionState>(() => getPushPermission());
  const [activeBanner, setActiveBanner] = useState<PushBannerPayload | null>(null);

  const roleConfig = ROLE_CONFIGS[role];
  const isCustomerBirthdayToday = useMemo(
    () => birthdayPromo.enabled && isBirthdayToday(customer.birthday),
    [birthdayPromo.enabled, customer.birthday]
  );

  const recordAudit = useCallback(
    (entry: {
      category: AuditCategory;
      action: string;
      target: string;
      oldValue?: string;
      newValue?: string;
    }) => {
      const next: AuditLogEntry = {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        actorName: authSession.name || actorDisplayName(role, customer.name),
        actorRole: role,
        ...entry,
      };
      setAuditLog((prev) => [next, ...prev].slice(0, 200));
    },
    [authSession.name, role, customer.name]
  );

  const clearAuditLog = useCallback(() => {
    setAuditLog([]);
  }, []);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        demoMode,
        role,
        authSession,
        customer,
        clients,
        services,
        birthdayPromo,
        auditLog,
        dynamicCoupons,
        cashTransactions,
        staffShifts,
        alertRules,
        bookings,
        messages,
        coupons,
        products,
        storeOrders,
        displayCurrency,
      };
      localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota
    }
  }, [
    demoMode,
    role,
    authSession,
    customer,
    clients,
    services,
    birthdayPromo,
    auditLog,
    dynamicCoupons,
    cashTransactions,
    staffShifts,
    alertRules,
    bookings,
    messages,
    coupons,
    products,
    storeOrders,
    displayCurrency,
  ]);

  useEffect(() => {
    registerServiceWorker();
  }, []);

  const updateRatesNow = useCallback(async () => {
    setRatesLoading(true);
    try {
      const updated = await refreshLiveRates(rates);
      setRates(updated);
    } finally {
      setRatesLoading(false);
    }
  }, [rates]);

  useEffect(() => {
    let active = true;
    (async () => {
      setRatesLoading(true);
      try {
        const cached = loadCachedRates();
        const updated = await refreshLiveRates(cached);
        if (active) setRates(updated);
      } finally {
        if (active) setRatesLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeBanner) return;
    const timer = window.setTimeout(() => setActiveBanner(null), 5500);
    return () => window.clearTimeout(timer);
  }, [activeBanner]);

  const triggerPushAlert = useCallback(
    (title: string, body: string, category: MessageCategory = 'vehiculo_listo', bookingId?: string) => {
      const now = new Date().toISOString();
      const id = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      setMessages((prev) => [
        {
          id,
          category,
          title,
          body,
          timestamp: now,
          read: false,
          sender: 'sistema',
          bookingId,
        },
        ...prev,
      ]);

      setActiveBanner({ id, title, body, category, timestamp: now });
      void showNativePush(title, body, bookingId || id);
    },
    []
  );

  // TOGGLE MODO DEMO (Admin & Developer):
  // ON  -> 20 servicios + clientes + morosos + reservas + caja + cupones + turnos + alertas
  // OFF -> TODO LIMPIO (mantiene tasas API y sesión actual)
  const setDemoMode = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        const d = getDemoState(role);
        setDemoModeState(true);
        setCustomer(d.customer);
        setClients(d.clients);
        setServices(d.services);
        setBirthdayPromo(d.birthdayPromo);
        setDynamicCoupons(d.dynamicCoupons);
        setCashTransactions(d.cashTransactions);
        setStaffShifts(d.staffShifts);
        setAlertRules(d.alertRules);
        setBookings(d.bookings);
        setMessages(d.messages);
        setCoupons(d.coupons);
        setProducts(d.products);
        setStoreOrders(d.storeOrders);
        setCart([]);
        setAuditLog([
          {
            id: `aud-${Date.now()}`,
            timestamp: new Date().toISOString(),
            actorName: authSession.name || actorDisplayName(role, customer.name),
            actorRole: role,
            category: 'sistema',
            action: 'Activó Modo Demo (20 servicios + datos)',
            target: 'Sistema global',
            oldValue: 'Limpio',
            newValue: '20 servicios / Demo ON',
          },
          ...INITIAL_AUDIT_LOG,
        ]);
        setActiveBanner({
          id: `bn-${Date.now()}`,
          title: 'Modo Demo activado',
          body: 'Se cargaron 20 servicios con precios y datos en todas las cards.',
          category: 'reserva',
          timestamp: new Date().toISOString(),
        });
      } else {
        const clean = getCleanState(role, authSession, displayCurrency);
        setDemoModeState(false);
        setCustomer(clean.customer);
        setClients([]);
        setServices([]);
        setDynamicCoupons([]);
        setCashTransactions([]);
        setStaffShifts([]);
        setAlertRules(clean.alertRules);
        setBookings([]);
        setMessages([]);
        setCoupons([]);
        setProducts([]);
        setStoreOrders([]);
        setCart([]);
        setAuditLog([
          {
            id: `aud-${Date.now()}`,
            timestamp: new Date().toISOString(),
            actorName: authSession.name || actorDisplayName(role, customer.name),
            actorRole: role,
            category: 'sistema',
            action: 'Apagó Modo Demo (todo limpio)',
            target: 'Sistema global',
            oldValue: 'Demo ON',
            newValue: 'Limpio (0 registros)',
          },
        ]);
        setActiveBanner({
          id: `bn-${Date.now()}`,
          title: 'Modo Demo desactivado',
          body: 'Todos los datos y servicios demo fueron limpiados.',
          category: 'reserva',
          timestamp: new Date().toISOString(),
        });
      }
    },
    [role, authSession, displayCurrency, customer.name]
  );

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    setAuthSession((prev) => ({
      ...prev,
      loggedIn: true,
      role: nextRole,
      name: actorDisplayName(nextRole, INITIAL_CUSTOMER.name),
    }));
    setActiveScreen(ROLE_CONFIGS[nextRole].defaultScreen);
    setSidebarOpen(false);
  }, []);

  const loginAs = useCallback(
    (name: string, contact: string, nextRole: UserRole) => {
      setAuthSession({
        loggedIn: true,
        name: name.trim() || actorDisplayName(nextRole, 'Usuario'),
        contact: contact.trim() || 'demo@extremekartpro.app',
        role: nextRole,
        provider: 'supabase-ready',
        tokenPreview: `jwt_${Math.random().toString(36).slice(2, 10)}.ekp`,
      });
      setRoleState(nextRole);
      setActiveScreen(ROLE_CONFIGS[nextRole].defaultScreen);
      setAuthModalOpen(false);
      recordAudit({
        category: 'sistema',
        action: 'Inició sesión',
        target: ROLE_CONFIGS[nextRole].label,
        newValue: name.trim() || contact.trim(),
      });
    },
    [recordAudit]
  );

  const logoutSession = useCallback(() => {
    setAuthSession({
      loggedIn: false,
      name: 'Invitado',
      contact: '',
      role: 'cliente',
      provider: 'local-demo',
      tokenPreview: '—',
    });
    setRoleState('cliente');
    setActiveScreen('inicio');
    setSidebarOpen(false);
  }, []);

  const setVenMode = useCallback(
    (mode: VenRateMode) => {
      setRates((prev) => {
        if (prev.venMode !== mode) {
          recordAudit({
            category: 'tasa',
            action: 'Cambió fuente Dólar API VEN',
            target: 'Tasas internas',
            oldValue: prev.venMode === 'oficial' ? 'BCV Oficial' : 'Paralelo',
            newValue: mode === 'oficial' ? 'BCV Oficial' : 'Paralelo',
          });
        }
        const next = { ...prev, venMode: mode, manualVesOverride: null };
        saveCachedRates(next);
        return next;
      });
    },
    [recordAudit]
  );

  const setDivisor = useCallback(
    (value: number) => {
      if (!(value > 0)) return;
      setRates((prev) => {
        if (prev.divisor !== value) {
          recordAudit({
            category: 'porcentaje',
            action: 'Cambió factor divisor BRL → Bs.',
            target: 'Fórmula de Bolívares',
            oldValue: `÷ ${prev.divisor}`,
            newValue: `÷ ${value}`,
          });
        }
        const next = { ...prev, divisor: value };
        saveCachedRates(next);
        return next;
      });
    },
    [recordAudit]
  );

  const setManualVesOverride = useCallback(
    (value: number | null) => {
      const nextVal = value && value > 0 ? value : null;
      setRates((prev) => {
        if (prev.manualVesOverride !== nextVal) {
          recordAudit({
            category: 'tasa',
            action: 'Actualizó tasa Bs./USD manual',
            target: 'Dólar API VEN',
            oldValue: prev.manualVesOverride ? `Bs. ${prev.manualVesOverride}` : 'Automático API',
            newValue: nextVal ? `Bs. ${nextVal}` : 'Automático API',
          });
        }
        const next = { ...prev, manualVesOverride: nextVal };
        saveCachedRates(next);
        return next;
      });
    },
    [recordAudit]
  );

  const setManualBrlOverride = useCallback(
    (value: number | null) => {
      const nextVal = value && value > 0 ? value : null;
      setRates((prev) => {
        if (prev.manualBrlOverride !== nextVal) {
          recordAudit({
            category: 'tasa',
            action: 'Actualizó tasa BRL/USDT manual',
            target: 'API BRL/USDT',
            oldValue: prev.manualBrlOverride ? `R$ ${prev.manualBrlOverride}` : 'Automático API',
            newValue: nextVal ? `R$ ${nextVal}` : 'Automático API',
          });
        }
        const next = { ...prev, manualBrlOverride: nextVal };
        saveCachedRates(next);
        return next;
      });
    },
    [recordAudit]
  );

  const resetRatesToApi = useCallback(async () => {
    setRatesLoading(true);
    try {
      const cleared: ExchangeRates = {
        ...rates,
        divisor: DEFAULT_DIVISOR,
        manualVesOverride: null,
        manualBrlOverride: null,
      };
      const fresh = await refreshLiveRates(cleared);
      setRates(fresh);
      recordAudit({
        category: 'tasa',
        action: 'Restableció tasas a API automática',
        target: 'Tasas internas',
        newValue: `Divisor ÷ ${DEFAULT_DIVISOR}`,
      });
    } finally {
      setRatesLoading(false);
    }
  }, [rates, recordAudit]);

  // Servicios
  const updateServicePrice = useCallback(
    (serviceId: string, newPriceBrl: number) => {
      if (!(newPriceBrl > 0)) return;
      const target = services.find((s) => s.id === serviceId);
      if (!target || target.priceBrl === newPriceBrl) return;
      setServices((prev) =>
        prev.map((s) => (s.id === serviceId ? { ...s, priceBrl: Number(newPriceBrl.toFixed(2)) } : s))
      );
      recordAudit({
        category: 'precio',
        action: 'Editó precio de servicio',
        target: target.name,
        oldValue: formatBrl(target.priceBrl),
        newValue: formatBrl(newPriceBrl),
      });
    },
    [services, recordAudit]
  );

  // Promo Cumpleaños
  const updateBirthdayPromo = useCallback(
    (patch: Partial<BirthdayPromoConfig>) => {
      setBirthdayPromo((prev) => {
        if (typeof patch.discountPercent === 'number' && patch.discountPercent !== prev.discountPercent) {
          recordAudit({
            category: 'porcentaje',
            action: 'Editó % descuento de cumpleaños',
            target: 'Promo Cumpleaños',
            oldValue: `${prev.discountPercent}%`,
            newValue: `${patch.discountPercent}%`,
          });
        }
        if (typeof patch.enabled === 'boolean' && patch.enabled !== prev.enabled) {
          recordAudit({
            category: 'cumpleanos',
            action: patch.enabled ? 'Activó promo cumpleaños' : 'Pausó promo cumpleaños',
            target: 'Promo Cumpleaños',
            oldValue: prev.enabled ? 'Activa' : 'Pausada',
            newValue: patch.enabled ? 'Activa' : 'Pausada',
          });
        }
        if (typeof patch.messageTemplate === 'string' && patch.messageTemplate !== prev.messageTemplate) {
          recordAudit({
            category: 'cumpleanos',
            action: 'Actualizó mensaje de cumpleaños',
            target: 'Plantilla Feliz Cumpleaños',
            oldValue: 'Mensaje anterior',
            newValue: patch.messageTemplate.slice(0, 60),
          });
        }
        return { ...prev, ...patch };
      });
    },
    [recordAudit]
  );

  const sendBirthdayGreeting = useCallback(
    (clientId: string) => {
      const target = clients.find((c) => c.id === clientId);
      if (!target) return;
      const code = makeCouponCode('BDAY');
      const body = birthdayPromo.messageTemplate
        .replace('{nombre}', target.name.split(' ')[0])
        .replace('{descuento}', String(birthdayPromo.discountPercent));

      setClients((prev) =>
        prev.map((c) =>
          c.id === clientId ? { ...c, birthdayGreetedYear: new Date().getFullYear() } : c
        )
      );

      setCoupons((prev) => [
        {
          id: `cp-bday-${Date.now()}`,
          code,
          rewardId: 'birthday-discount',
          rewardTitle: `Cumpleaños ${birthdayPromo.discountPercent}% OFF (${target.name.split(' ')[0]})`,
          redeemedAt: new Date().toISOString(),
          used: false,
        },
        ...prev,
      ]);

      triggerPushAlert(
        `🎂 ¡Feliz Cumpleaños, ${target.name.split(' ')[0]}!`,
        `${body} Código: ${code}`,
        'cumpleanos'
      );

      recordAudit({
        category: 'cumpleanos',
        action: 'Envió mensaje de Feliz Cumpleaños',
        target: target.name,
        newValue: `${birthdayPromo.discountPercent}% OFF (${code})`,
      });
    },
    [clients, birthdayPromo, triggerPushAlert, recordAudit]
  );

  // Cupones dinámicos (solo Admin y Developer)
  const addDynamicCoupon = useCallback(
    (data: Omit<DynamicCoupon, 'id' | 'usedCount'>) => {
      const cleanCode = data.code.trim().toUpperCase();
      if (!cleanCode) return;
      const scopeLabel = data.serviceScope === 'all' ? 'Todos los servicios' : data.serviceName || 'Servicio específico';
      const usesLabel = data.maxUses === null ? 'Ilimitado' : data.maxUses === 1 ? '1 uso único' : `${data.maxUses} usos`;
      setDynamicCoupons((prev) => [
        {
          ...data,
          code: cleanCode,
          id: `dc-${Date.now()}`,
          usedCount: 0,
          createdBy: authSession.name || actorDisplayName(role, customer.name),
        },
        ...prev,
      ]);
      recordAudit({
        category: 'porcentaje',
        action: 'Creó cupón dinámico',
        target: `${cleanCode} (${scopeLabel} · ${usesLabel})`,
        newValue: data.discountType === 'percent' ? `${data.value}% OFF` : `${formatBrl(data.value)} OFF`,
      });
    },
    [authSession.name, role, customer.name, recordAudit]
  );

  const toggleDynamicCoupon = useCallback(
    (id: string) => {
      const target = dynamicCoupons.find((c) => c.id === id);
      if (!target) return;
      setDynamicCoupons((prev) => prev.map((c) => (c.id === id ? { ...c, active: !c.active } : c)));
      recordAudit({
        category: 'porcentaje',
        action: target.active ? 'Pausó cupón' : 'Activó cupón',
        target: target.code,
        oldValue: target.active ? 'Activo' : 'Pausado',
        newValue: target.active ? 'Pausado' : 'Activo',
      });
    },
    [dynamicCoupons, recordAudit]
  );

  const deleteDynamicCoupon = useCallback(
    (id: string) => {
      const target = dynamicCoupons.find((c) => c.id === id);
      setDynamicCoupons((prev) => prev.filter((c) => c.id !== id));
      if (target) {
        recordAudit({
          category: 'porcentaje',
          action: 'Eliminó cupón',
          target: target.code,
        });
      }
    },
    [dynamicCoupons, recordAudit]
  );

  const incrementCouponUse = useCallback(
    (code: string) => {
      const upper = code.trim().toUpperCase();
      setDynamicCoupons((prev) =>
        prev.map((c) => {
          if (c.code !== upper) return c;
          const nextUses = c.usedCount + 1;
          const exhausted = c.maxUses !== null && nextUses >= c.maxUses;
          return {
            ...c,
            usedCount: nextUses,
            active: exhausted ? false : c.active,
          };
        })
      );
      recordAudit({
        category: 'porcentaje',
        action: 'Registró uso de cupón',
        target: upper,
      });
    },
    [recordAudit]
  );

  // Caja diaria
  const addCashTransaction = useCallback(
    (tx: Omit<CashTransaction, 'id' | 'timestamp'>) => {
      setCashTransactions((prev) => [
        { ...tx, id: `tx-${Date.now()}`, timestamp: new Date().toISOString() },
        ...prev,
      ]);
    },
    []
  );

  const closeCashRegister = useCallback(() => {
    const total = cashTransactions.reduce((s, t) => s + t.amountBrl, 0);
    recordAudit({
      category: 'precio',
      action: 'Ejecutó cierre de caja diario',
      target: `${cashTransactions.length} transacciones`,
      newValue: formatBrl(total),
    });
    triggerPushAlert(
      'Cierre de caja registrado',
      `Total del día: ${formatBrl(total)} en ${cashTransactions.length} movimiento(s).`,
      'cobro'
    );
  }, [cashTransactions, recordAudit, triggerPushAlert]);

  // Turnos staff
  const toggleStaffCheckIn = useCallback(
    (shiftId: string) => {
      const nowTime = new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
      const target = staffShifts.find((s) => s.id === shiftId);
      if (!target) return;
      setStaffShifts((prev) =>
        prev.map((s) =>
          s.id === shiftId
            ? s.active
              ? { ...s, active: false, checkOut: nowTime }
              : { ...s, active: true, checkIn: nowTime, checkOut: null }
            : s
        )
      );
      recordAudit({
        category: 'sistema',
        action: target.active ? 'Registró salida de turno' : 'Registró entrada de turno',
        target: target.staffName,
        newValue: nowTime,
      });
    },
    [staffShifts, recordAudit]
  );

  const assignShiftBay = useCallback((shiftId: string, bay: number) => {
    setStaffShifts((prev) => prev.map((s) => (s.id === shiftId ? { ...s, bay } : s)));
  }, []);

  // Alertas automatizadas
  const toggleAlertRule = useCallback((id: string) => {
    setAlertRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  }, []);

  const runAlertRule = useCallback(
    (id: string) => {
      const rule = alertRules.find((r) => r.id === id);
      if (!rule) return;
      const nowLabel = `Hoy ${new Date().toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })}`;
      setAlertRules((prev) => prev.map((r) => (r.id === id ? { ...r, lastRun: nowLabel } : r)));
      triggerPushAlert(
        `Alerta automática ejecutada`,
        `${rule.title}: notificación enviada a los clientes segmentados.`,
        rule.trigger === 'morosos' ? 'cobro' : 'promo'
      );
      recordAudit({
        category: 'sistema',
        action: 'Ejecutó alerta automatizada',
        target: rule.title,
      });
    },
    [alertRules, triggerPushAlert, recordAudit]
  );

  const enablePushNotifications = useCallback(async () => {
    const result = await requestPushPermission();
    setPushPermission(result);
    if (result === 'granted') {
      triggerPushAlert(
        'Push activado en Extreme Kart Pro',
        'Te avisaremos apenas tu vehículo esté listo para retirar.',
        'reserva'
      );
    }
    return result;
  }, [triggerPushAlert]);

  const goToBookingWithService = useCallback((serviceId: string) => {
    setPreselectedServiceId(serviceId);
    setActiveScreen('reservas');
  }, []);

  const clearPreselectedService = useCallback(() => {
    setPreselectedServiceId(null);
  }, []);

  const addStamp = useCallback(
    (reason = 'Lavado completado') => {
      setCustomer((prev) => {
        const nextTotal = prev.totalWashes + 1;
        const nextStampsRaw = prev.stamps + 1;
        const completedCard = nextStampsRaw >= 10;
        const nextStamps = completedCard ? 0 : nextStampsRaw;
        const nextFree = completedCard ? prev.freeWashesAvailable + 1 : prev.freeWashesAvailable;
        const nextPoints = prev.points + 35;

        if (completedCard) {
          triggerPushAlert(
            '🎉 ¡Completaste 10 lavados!',
            'Ganaste 1 LAVADO GRATIS en Extreme Kart Pro. ¡Gracias por tu preferencia!',
            'premio'
          );
        } else {
          triggerPushAlert(
            `Sello ${nextStamps}/10 acreditado`,
            `${reason}. Sumaste +35 pts (te faltan ${10 - nextStamps} para tu gratis).`,
            'premio'
          );
        }

        return {
          ...prev,
          stamps: nextStamps,
          totalWashes: nextTotal,
          freeWashesAvailable: nextFree,
          points: nextPoints,
          tier: getTier(nextTotal),
        };
      });
    },
    [triggerPushAlert]
  );

  const claimFreeWash = useCallback(() => {
    if (customer.freeWashesAvailable <= 0) return;
    const code = makeCouponCode();
    setCustomer((prev) => ({
      ...prev,
      freeWashesAvailable: Math.max(0, prev.freeWashesAvailable - 1),
    }));
    setCoupons((prev) => [
      {
        id: `cp-${Date.now()}`,
        code,
        rewardId: 'free-wash-10',
        rewardTitle: '1 Lavado Gratis (Tarjeta 10 Sellos)',
        redeemedAt: new Date().toISOString(),
        used: false,
      },
      ...prev,
    ]);
    triggerPushAlert(
      'Cupón de Lavado Gratis generado',
      `Muestra el código ${code} en caja para disfrutar tu lavado gratis.`,
      'premio'
    );
  }, [customer.freeWashesAvailable, triggerPushAlert]);

  const redeemReward = useCallback(
    (rewardId: string): { ok: boolean; error?: string; coupon?: RedeemedCoupon } => {
      const reward = REWARDS_CATALOG.find((r) => r.id === rewardId);
      if (!reward) return { ok: false, error: 'Premio no encontrado.' };
      if (customer.points < reward.pointsCost) {
        return { ok: false, error: `Necesitas ${reward.pointsCost - customer.points} pts adicionales.` };
      }
      const coupon: RedeemedCoupon = {
        id: `cp-${Date.now()}`,
        code: makeCouponCode(),
        rewardId: reward.id,
        rewardTitle: reward.title,
        redeemedAt: new Date().toISOString(),
        used: false,
      };
      setCustomer((prev) => ({ ...prev, points: prev.points - reward.pointsCost }));
      setCoupons((prev) => [coupon, ...prev]);
      triggerPushAlert(
        `¡Canjeado! ${reward.title}`,
        `Tu código es ${coupon.code}. Preséntalo en recepción de Extreme Kart Pro.`,
        'premio'
      );
      return { ok: true, coupon };
    },
    [customer.points, triggerPushAlert]
  );

  // Clientes
  const updateClientRecord = useCallback(
    (
      clientId: string,
      patch: Partial<Pick<ClientRecord, 'name' | 'phone' | 'plate' | 'vehicleType' | 'vehicleModel' | 'birthday'>>
    ) => {
      const target = clients.find((c) => c.id === clientId);
      if (!target) return;

      const normalized: typeof patch = {
        ...patch,
        plate: patch.plate !== undefined ? patch.plate.trim().toUpperCase() : undefined,
        name: patch.name !== undefined ? patch.name.trim() : undefined,
      };

      setClients((prev) => prev.map((c) => (c.id === clientId ? { ...c, ...normalized } : c)));

      if (normalized.name && normalized.name !== target.name) {
        recordAudit({
          category: 'cliente',
          action: 'Cambió nombre de cliente',
          target: target.plate,
          oldValue: target.name,
          newValue: normalized.name,
        });
      }
      if (normalized.plate && normalized.plate !== target.plate) {
        recordAudit({
          category: 'vehiculo',
          action: 'Cambió placa de vehículo',
          target: normalized.name || target.name,
          oldValue: target.plate,
          newValue: normalized.plate,
        });
      }
      if (normalized.vehicleType && normalized.vehicleType !== target.vehicleType) {
        recordAudit({
          category: 'vehiculo',
          action: 'Cambió tipo de vehículo',
          target: normalized.name || target.name,
          oldValue: vehicleLabel(target.vehicleType),
          newValue: vehicleLabel(normalized.vehicleType),
        });
      }
      if (normalized.vehicleModel && normalized.vehicleModel !== target.vehicleModel) {
        recordAudit({
          category: 'vehiculo',
          action: 'Cambió modelo de vehículo',
          target: normalized.name || target.name,
          oldValue: target.vehicleModel,
          newValue: normalized.vehicleModel,
        });
      }
      if (normalized.birthday !== undefined && normalized.birthday !== target.birthday) {
        recordAudit({
          category: 'cumpleanos',
          action: 'Actualizó fecha de cumpleaños',
          target: normalized.name || target.name,
          oldValue: target.birthday || 'Sin fecha',
          newValue: normalized.birthday || 'Sin fecha',
        });
      }
      if (normalized.phone !== undefined && normalized.phone !== target.phone) {
        recordAudit({
          category: 'cliente',
          action: 'Actualizó teléfono de cliente',
          target: normalized.name || target.name,
          oldValue: target.phone,
          newValue: normalized.phone,
        });
      }
    },
    [clients, recordAudit]
  );

  const markClientPaid = useCallback(
    (clientId: string) => {
      const target = clients.find((c) => c.id === clientId);
      if (!target) return;
      setClients((prev) =>
        prev.map((c) =>
          c.id === clientId ? { ...c, balanceOwedBrl: 0, dueDate: undefined, notes: 'Al día' } : c
        )
      );
      addCashTransaction({
        concept: `Abono / liquidación (${target.plate})`,
        clientName: target.name,
        paymentMethod: 'pix_brl' as PaymentMethod,
        amountBrl: target.balanceOwedBrl,
        operatorName: authSession.name,
        type: 'abono',
      });
      recordAudit({
        category: 'precio',
        action: 'Marcó deuda como pagada',
        target: target.name,
        oldValue: formatBrl(target.balanceOwedBrl),
        newValue: 'R$ 0,00',
      });
      triggerPushAlert(
        'Pago registrado',
        `${target.name} (${target.plate}) quedó al día con su cuenta.`,
        'cobro'
      );
    },
    [clients, addCashTransaction, authSession.name, recordAudit, triggerPushAlert]
  );

  const addClientDebt = useCallback(
    (clientId: string, amountBrl: number, note?: string) => {
      if (!(amountBrl > 0)) return;
      const target = clients.find((c) => c.id === clientId);
      if (!target) return;
      const nextBal = Number((target.balanceOwedBrl + amountBrl).toFixed(2));
      setClients((prev) =>
        prev.map((c) =>
          c.id === clientId
            ? {
                ...c,
                balanceOwedBrl: nextBal,
                dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
                notes: note || c.notes,
              }
            : c
        )
      );
      recordAudit({
        category: 'precio',
        action: 'Registró saldo pendiente',
        target: target.name,
        oldValue: formatBrl(target.balanceOwedBrl),
        newValue: formatBrl(nextBal),
      });
    },
    [clients, recordAudit]
  );

  const sendPaymentReminder = useCallback(
    (clientId: string) => {
      const target = clients.find((c) => c.id === clientId);
      if (!target) return;
      const converted = convertFromBrl(target.balanceOwedBrl, rates);
      triggerPushAlert(
        `Recordatorio enviado a ${target.name}`,
        `Saldo pendiente de R$ ${converted.brl.toFixed(2)} (${target.plate}) notificado vía app.`,
        'cobro'
      );
    },
    [clients, rates, triggerPushAlert]
  );

  // Tienda
  const addToCart = useCallback((productId: string) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        return prev.map((i) => (i.productId === productId ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { productId, qty: 1 }];
    });
  }, []);

  const updateCartQty = useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }, []);

  const checkoutCart = useCallback((): StoreOrder | null => {
    if (cart.length === 0) return null;
    const orderItems = cart
      .map((ci) => {
        const prod = products.find((p) => p.id === ci.productId);
        if (!prod) return null;
        return { productId: prod.id, name: prod.name, qty: ci.qty, priceBrl: prod.priceBrl };
      })
      .filter(Boolean) as StoreOrder['items'];

    const totalBrl = Number(
      orderItems.reduce((sum, item) => sum + item.priceBrl * item.qty, 0).toFixed(2)
    );
    const conv = convertFromBrl(totalBrl, rates);

    const order: StoreOrder = {
      id: `TDA-${Math.floor(100 + Math.random() * 900)}`,
      items: orderItems,
      totalBrl: conv.brl,
      totalUsd: conv.usd,
      totalVes: conv.ves,
      createdAt: new Date().toISOString(),
      status: 'pendiente',
      customerName: customer.name,
    };

    setStoreOrders((prev) => [order, ...prev]);
    addCashTransaction({
      concept: `Tienda #${order.id}`,
      clientName: customer.name,
      paymentMethod: 'efectivo_brl',
      amountBrl: conv.brl,
      operatorName: authSession.name,
      type: 'tienda',
    });
    setProducts((prev) =>
      prev.map((p) => {
        const sold = orderItems.find((i) => i.productId === p.id);
        if (!sold) return p;
        const nextStock = Math.max(0, p.stock - sold.qty);
        return { ...p, stock: nextStock, inStock: nextStock > 0 };
      })
    );
    setCart([]);
    triggerPushAlert(
      `Pedido de tienda #${order.id}`,
      `Reservamos ${orderItems.reduce((s, i) => s + i.qty, 0)} artículo(s) para retirar en caja.`,
      'tienda'
    );
    return order;
  }, [cart, products, rates, customer.name, authSession.name, addCashTransaction, triggerPushAlert]);

  const toggleProductStock = useCallback((productId: string) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, inStock: !p.inStock, stock: !p.inStock && p.stock === 0 ? 5 : p.stock }
          : p
      )
    );
  }, []);

  const updateProductPrice = useCallback(
    (productId: string, newPriceBrl: number) => {
      if (!(newPriceBrl > 0)) return;
      const prod = products.find((p) => p.id === productId);
      if (!prod || prod.priceBrl === newPriceBrl) return;
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, priceBrl: Number(newPriceBrl.toFixed(2)) } : p))
      );
      recordAudit({
        category: 'precio',
        action: 'Editó precio de producto (Tienda)',
        target: prod.name,
        oldValue: formatBrl(prod.priceBrl),
        newValue: formatBrl(newPriceBrl),
      });
    },
    [products, recordAudit]
  );

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart]);

  // Reservas & Cola
  const createBooking = useCallback(
    (data: Omit<Booking, 'id' | 'createdAt' | 'stage'>): Booking => {
      const id = `EKP-${Math.floor(1000 + Math.random() * 9000)}`;
      const booking: Booking = {
        ...data,
        id,
        ownerName: data.ownerName || customer.name,
        estimatedMin: data.estimatedMin || 30,
        stage: 'en_espera',
        createdAt: new Date().toISOString(),
      };
      setBookings((prev) => [booking, ...prev]);
      addCashTransaction({
        concept: `${data.serviceName} (${data.plate})`,
        clientName: booking.ownerName || customer.name,
        paymentMethod: data.paymentMethod,
        amountBrl: data.totalBrl,
        operatorName: authSession.name,
        type: 'servicio',
      });
      setCustomer((prev) => ({
        ...prev,
        savedPlates:
          data.plate && !prev.savedPlates.includes(data.plate.toUpperCase())
            ? [data.plate.toUpperCase(), ...prev.savedPlates].slice(0, 5)
            : prev.savedPlates,
      }));
      triggerPushAlert(
        `Reserva confirmada #${id}`,
        `${data.serviceName} para ${data.vehicleModel} (${data.plate}) el ${data.date} a las ${data.timeSlot}.`,
        'reserva',
        id
      );
      return booking;
    },
    [customer.name, authSession.name, addCashTransaction, triggerPushAlert]
  );

  const updateBookingVehicle = useCallback(
    (bookingId: string, patch: Partial<Pick<Booking, 'plate' | 'vehicleModel' | 'vehicleType'>>) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const nextPlate = patch.plate !== undefined ? patch.plate.trim().toUpperCase() : target.plate;
      const nextModel = patch.vehicleModel !== undefined ? patch.vehicleModel.trim() : target.vehicleModel;
      const nextType = patch.vehicleType ?? target.vehicleType;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, plate: nextPlate, vehicleModel: nextModel, vehicleType: nextType } : b
        )
      );

      if (nextPlate !== target.plate) {
        recordAudit({
          category: 'vehiculo',
          action: 'Cambió placa en reserva',
          target: `#${target.id}`,
          oldValue: target.plate,
          newValue: nextPlate,
        });
      }
      if (nextType !== target.vehicleType) {
        recordAudit({
          category: 'vehiculo',
          action: 'Cambió tipo de vehículo en reserva',
          target: `#${target.id}`,
          oldValue: vehicleLabel(target.vehicleType),
          newValue: vehicleLabel(nextType),
        });
      }
      if (nextModel !== target.vehicleModel) {
        recordAudit({
          category: 'vehiculo',
          action: 'Cambió modelo en reserva',
          target: `#${target.id}`,
          oldValue: target.vehicleModel,
          newValue: nextModel,
        });
      }
    },
    [bookings, recordAudit]
  );

  const addWalkInBooking = useCallback(
    (data: {
      ownerName: string;
      plate: string;
      vehicleModel: string;
      serviceName: string;
      priceBrl: number;
      durationMin: number;
    }): Booking => {
      const id = `EKP-${Math.floor(1000 + Math.random() * 9000)}`;
      const conv = convertFromBrl(data.priceBrl, rates);
      const now = new Date();
      const booking: Booking = {
        id,
        serviceId: 'walk-in',
        serviceName: data.serviceName,
        vehicleType: 'sedan',
        plate: data.plate.toUpperCase(),
        ownerName: data.ownerName || 'Cliente en sitio',
        vehicleModel: data.vehicleModel,
        vehicleColor: '—',
        estimatedMin: data.durationMin,
        date: now.toISOString().slice(0, 10),
        timeSlot: now.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' }),
        addonIds: [],
        totalBrl: conv.brl,
        totalUsd: conv.usd,
        totalVes: conv.ves,
        ratesSnapshot: {
          vesRateUsed: conv.vesRateUsed,
          usdtToBrlUsed: conv.usdtBrlRateUsed,
          divisor: conv.divisorUsed,
          venMode: rates.venMode,
        },
        paymentMethod: 'pix_brl',
        stage: 'en_espera',
        isWalkIn: true,
        createdAt: now.toISOString(),
      };
      setBookings((prev) => [...prev, booking]);
      addCashTransaction({
        concept: `${booking.serviceName} (${booking.plate})`,
        clientName: booking.ownerName || 'Walk-in',
        paymentMethod: 'pix_brl',
        amountBrl: conv.brl,
        operatorName: authSession.name,
        type: 'servicio',
      });
      triggerPushAlert(
        `Nuevo carro en cola (#${id})`,
        `${booking.vehicleModel} (${booking.plate}) agregado por orden de llegada.`,
        'reserva',
        id
      );
      return booking;
    },
    [rates, authSession.name, addCashTransaction, triggerPushAlert]
  );

  const setBookingStage = useCallback(
    (bookingId: string, stage: WashStage) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;

      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? {
                ...b,
                stage,
                bay: stage === 'en_lavado' && !b.bay ? Math.floor(Math.random() * 3) + 1 : b.bay,
                notifiedReady: stage === 'listo' ? true : b.notifiedReady,
              }
            : b
        )
      );

      if (stage === 'listo') {
        triggerPushAlert(
          `🚗 ¡Tu ${target.vehicleModel} está listo!`,
          `Placa ${target.plate} (#${target.id}) terminó ${target.serviceName}. Pasa por Extreme Kart Pro a retirarlo.`,
          'vehiculo_listo',
          bookingId
        );
      } else if (stage === 'entregado') {
        addStamp(`${target.serviceName} (${target.plate})`);
      } else {
        const info = STAGE_LABELS[stage];
        triggerPushAlert(
          `Estado actualizado: ${info.label}`,
          `${target.vehicleModel} (${target.plate}): ${info.desc}`,
          'reserva',
          bookingId
        );
      }
    },
    [bookings, triggerPushAlert, addStamp]
  );

  const advanceBookingStage = useCallback(
    (bookingId: string) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) return;
      const idx = STAGE_ORDER.indexOf(target.stage);
      if (idx < 0 || idx >= STAGE_ORDER.length - 1) return;
      setBookingStage(bookingId, STAGE_ORDER[idx + 1]);
    },
    [bookings, setBookingStage]
  );

  const assignBay = useCallback((bookingId: string, bay: number) => {
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, bay } : b)));
  }, []);

  const cancelBooking = useCallback((bookingId: string) => {
    setBookings((prev) => prev.filter((b) => b.id !== bookingId));
  }, []);

  const markMessageRead = useCallback((id: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read: true } : m)));
  }, []);

  const markAllMessagesRead = useCallback(() => {
    setMessages((prev) => prev.map((m) => ({ ...m, read: true })));
  }, []);

  const sendChatMessage = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    setMessages((prev) => [
      {
        id: `chat-user-${Date.now()}`,
        category: 'chat',
        title: 'Tú',
        body: clean,
        timestamp: now,
        read: true,
        sender: 'cliente',
      },
      ...prev,
    ]);

    window.setTimeout(() => {
      setMessages((prev) => [
        {
          id: `chat-staff-${Date.now()}`,
          category: 'chat',
          title: 'Equipo Extreme Kart Pro',
          body: buildAutoReply(clean),
          timestamp: new Date().toISOString(),
          read: false,
          sender: 'staff',
        },
        ...prev,
      ]);
    }, 650);
  }, []);

  const resetDemoData = useCallback(() => {
    setDemoMode(true);
  }, [setDemoMode]);

  const unreadCount = useMemo(() => messages.filter((m) => !m.read).length, [messages]);

  const value: AppContextValue = {
    role,
    roleConfig,
    setRole,
    demoMode,
    setDemoMode,
    authSession,
    authModalOpen,
    setAuthModalOpen,
    loginAs,
    logoutSession,
    qrModalOpen,
    setQrModalOpen,
    receiptBookingId,
    setReceiptBookingId,
    activeScreen,
    setActiveScreen,
    sidebarOpen,
    setSidebarOpen,
    preselectedServiceId,
    goToBookingWithService,
    clearPreselectedService,
    displayCurrency,
    setDisplayCurrency,
    rates,
    ratesLoading,
    updateRatesNow,
    setVenMode,
    setDivisor,
    setManualVesOverride,
    setManualBrlOverride,
    resetRatesToApi,
    services,
    updateServicePrice,
    birthdayPromo,
    isCustomerBirthdayToday,
    updateBirthdayPromo,
    sendBirthdayGreeting,
    auditLog,
    clearAuditLog,
    dynamicCoupons,
    addDynamicCoupon,
    toggleDynamicCoupon,
    deleteDynamicCoupon,
    incrementCouponUse,
    cashTransactions,
    addCashTransaction,
    closeCashRegister,
    staffShifts,
    toggleStaffCheckIn,
    assignShiftBay,
    alertRules,
    toggleAlertRule,
    runAlertRule,
    customer,
    addStamp,
    claimFreeWash,
    coupons,
    redeemReward,
    clients,
    updateClientRecord,
    markClientPaid,
    addClientDebt,
    sendPaymentReminder,
    products,
    cart,
    cartCount,
    addToCart,
    updateCartQty,
    checkoutCart,
    toggleProductStock,
    updateProductPrice,
    storeOrders,
    bookings,
    createBooking,
    updateBookingVehicle,
    addWalkInBooking,
    advanceBookingStage,
    setBookingStage,
    assignBay,
    cancelBooking,
    messages,
    unreadCount,
    markMessageRead,
    markAllMessagesRead,
    sendChatMessage,
    pushPermission,
    enablePushNotifications,
    triggerPushAlert,
    activeBanner,
    dismissBanner: () => setActiveBanner(null),
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
}
