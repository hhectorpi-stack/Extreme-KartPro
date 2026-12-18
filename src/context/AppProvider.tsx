import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createInitialAppData } from '../data/demoData';
import { ROLE_CONFIGS, allowedScreens, type RolePermission } from '../data/roles';
import { useAlertScheduler } from '../hooks/useAlertScheduler';
import { useNotifications } from '../hooks/useNotifications';
import { useRates } from '../hooks/useRates';
import { minutesOfDay, todayLocal } from '../lib/dates';
import {
  getPushPermission,
  registerServiceWorker,
  requestPushPermission,
  type PushPermissionState,
} from '../services/pushService';
import type { AppAction } from '../state/actions';
import { appReducer } from '../state/reducer';
import { currentClient, isStaffSession, visibleMessages } from '../state/selectors';
import { STORE_KEY, loadAppData, parseAppData, saveAppData } from '../state/storage';
import type { AppData } from '../state/types';
import type { PaymentMethod, ScreenId, StoreCartItem } from '../types';
import { AppContext, type AppContextValue } from './app-context';
import { createActions, type Result } from './createActions';

const SCREEN_IDS: ReadonlySet<string> = new Set<ScreenId>([
  'inicio', 'servicios', 'reservas', 'fidelidad', 'mensajes', 'cola', 'tienda',
  'dashboard', 'clientes', 'tasas', 'roles', 'sistema', 'bitacora', 'operaciones',
]);

/** Pantalla pedida por URL (?tab=mensajes), por ejemplo al tocar una notificación. */
function screenFromUrl(): ScreenId | null {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab && SCREEN_IDS.has(tab) ? (tab as ScreenId) : null;
  } catch {
    return null;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Estado del negocio: un reductor puro. `stateRef` siempre tiene lo último,
  // así dos acciones seguidas en el mismo toque no leen datos viejos.
  const [state, setState] = useState<AppData>(() => loadAppData() ?? createInitialAppData());
  const stateRef = useRef(state);
  const skipSave = useRef(false);

  const dispatch = useCallback((action: AppAction): boolean => {
    const next = appReducer(stateRef.current, action);
    if (next === stateRef.current) return false;
    stateRef.current = next;
    setState(next);
    return true;
  }, []);

  const [storageOk, setStorageOk] = useState(true);
  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    setStorageOk(saveAppData(state));
  }, [state]);

  // Otra pestaña guardó cambios: se toman para no pisarlos.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORE_KEY || !e.newValue) return;
      const parsed = parseAppData(e.newValue);
      if (!parsed) return;
      skipSave.current = true;
      stateRef.current = parsed;
      setState(parsed);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const getState = useCallback(() => stateRef.current, []);
  const ratesRef = useRef<ReturnType<typeof useRates>['rates'] | null>(null);
  const actions = useMemo(
    () => createActions({ dispatch, getState, getRates: () => ratesRef.current! }),
    [dispatch, getState]
  );

  const ratesApi = useRates({
    canEdit: () => {
      const s = stateRef.current.session;
      return isStaffSession(s) && ROLE_CONFIGS[s.role].permissions.canEditRates;
    },
    onAudit: actions.recordAudit,
  });
  useEffect(() => {
    ratesRef.current = ratesApi.rates;
  }, [ratesApi.rates]);
  // Primer render: las acciones pueden necesitar tasas antes del efecto.
  if (ratesRef.current === null) ratesRef.current = ratesApi.rates;

  // Reloj: la fecha y los horarios disponibles cambian solos.
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const today = todayLocal(new Date(clock));
  const nowMinutes = minutesOfDay(new Date(clock));

  // Sesión y permisos
  const { session } = state;
  const role = session.role;
  const roleConfig = ROLE_CONFIGS[role];
  const isStaff = isStaffSession(session);
  const can = useCallback(
    (p: keyof RolePermission) => isStaffSession(session) && ROLE_CONFIGS[session.role].permissions[p],
    [session]
  );
  const me = useMemo(() => currentClient(state), [state]);

  // Navegación: solo pantallas permitidas para el rol actual.
  const allowed = useMemo(() => allowedScreens(roleConfig), [roleConfig]);
  const [requestedScreen, setRequestedScreen] = useState<ScreenId>(() => screenFromUrl() ?? roleConfig.defaultScreen);
  const activeScreen: ScreenId = allowed.has(requestedScreen) ? requestedScreen : roleConfig.defaultScreen;
  useEffect(() => {
    if (window.location.search.includes('tab=')) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [receiptBookingId, setReceiptBookingId] = useState<string | null>(null);
  const [paymentBookingId, setPaymentBookingId] = useState<string | null>(null);
  const [preselectedServiceId, setPreselectedServiceId] = useState<string | null>(null);
  const [cart, setCart] = useState<StoreCartItem[]>([]);

  const navigate = useCallback((screen: ScreenId) => {
    setRequestedScreen(screen);
    setSidebarOpen(false);
  }, []);

  const goToBookingWithService = useCallback((serviceId: string) => {
    setPreselectedServiceId(serviceId);
    setRequestedScreen('reservas');
  }, []);
  const clearPreselectedService = useCallback(() => setPreselectedServiceId(null), []);

  /** Al entrar o salir: menú cerrado, modales cerrados, carrito vacío y pantalla inicial del rol. */
  const resetUi = useCallback(() => {
    const r = stateRef.current.session.role;
    setRequestedScreen(ROLE_CONFIGS[r].defaultScreen);
    setSidebarOpen(false);
    setScannerOpen(false);
    setReceiptBookingId(null);
    setPaymentBookingId(null);
    setPreselectedServiceId(null);
    setCart([]);
  }, []);

  const withReset = useCallback(
    <A extends unknown[], R extends Result>(fn: (...args: A) => R) =>
      (...args: A): R => {
        const res = fn(...args);
        if (res.ok) {
          resetUi();
          setLoginOpen(false);
        }
        return res;
      },
    [resetUi]
  );

  const sessionActions = useMemo(
    () => ({
      loginClient: withReset(actions.loginClient),
      loginStaff: withReset(actions.loginStaff),
      createAdminPin: withReset(actions.createAdminPin),
      logout: () => {
        actions.logout();
        resetUi();
      },
    }),
    [actions, withReset, resetUi]
  );

  // Carrito (limitado al stock disponible)
  const addToCart = useCallback(
    (productId: string): Result => {
      const p = stateRef.current.products.find((x) => x.id === productId);
      if (!p || !p.active) return { ok: false, error: 'Producto no disponible.' };
      const inCart = cart.find((i) => i.productId === productId)?.qty ?? 0;
      if (inCart + 1 > p.stock) return { ok: false, error: p.stock === 0 ? 'Producto agotado.' : `Solo quedan ${p.stock}.` };
      setCart((prev) => {
        const line = prev.find((i) => i.productId === productId);
        if (!line) return [...prev, { productId, qty: 1 }];
        return prev.map((i) => (i.productId === productId ? { ...i, qty: Math.min(p.stock, i.qty + 1) } : i));
      });
      return { ok: true };
    },
    [cart]
  );

  const updateCartQty = useCallback((productId: string, delta: number) => {
    const p = stateRef.current.products.find((x) => x.id === productId);
    const max = p?.active ? p.stock : 0;
    setCart((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, qty: Math.min(max, Math.max(0, i.qty + delta)) } : i))
        .filter((i) => i.qty > 0)
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const checkoutCart = useCallback(
    (opts?: { method?: PaymentMethod; customerName?: string }) => {
      const res = actions.checkout(cart, opts);
      if (res.ok) setCart([]);
      return res;
    },
    [actions, cart]
  );

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  // Mensajes visibles, avisos y alertas automáticas
  const messages = useMemo(() => visibleMessages(state.messages, session), [state.messages, session]);
  const unreadCount = useMemo(() => messages.filter((m) => !m.read).length, [messages]);
  const viewerKey = `${session.role}:${session.clientId ?? '-'}:${session.loggedIn}:${state.demoMode}`;
  const { banner, dismissBanner } = useNotifications(messages, viewerKey);
  useAlertScheduler(can('canRunAlerts'), actions.runDueAlerts);

  const [pushPermission, setPushPermission] = useState<PushPermissionState>(getPushPermission);
  const enablePush = useCallback(async () => {
    const result = await requestPushPermission();
    setPushPermission(result);
    return result;
  }, []);

  useEffect(() => {
    void registerServiceWorker();
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ...actions,
      ...sessionActions,
      ...ratesApi,
      data: state,
      session,
      role,
      roleConfig,
      isStaff,
      can,
      me,
      today,
      nowMinutes,
      messages,
      unreadCount,
      storageOk,
      activeScreen,
      navigate,
      sidebarOpen,
      setSidebarOpen,
      loginOpen,
      setLoginOpen,
      scannerOpen,
      setScannerOpen,
      receiptBookingId,
      setReceiptBookingId,
      paymentBookingId,
      setPaymentBookingId,
      preselectedServiceId,
      goToBookingWithService,
      clearPreselectedService,
      banner,
      dismissBanner,
      pushPermission,
      enablePush,
      cart,
      cartCount,
      addToCart,
      updateCartQty,
      clearCart,
      checkoutCart,
    }),
    [
      actions, sessionActions, ratesApi, state, session, role, roleConfig, isStaff, can, me, today,
      nowMinutes, messages, unreadCount, storageOk, activeScreen, navigate, sidebarOpen, loginOpen,
      scannerOpen, receiptBookingId, paymentBookingId, preselectedServiceId, goToBookingWithService,
      clearPreselectedService, banner, dismissBanner, pushPermission, enablePush, cart, cartCount,
      addToCart, updateCartQty, clearCart, checkoutCart,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
