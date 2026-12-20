import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_CLIENT_IDS, createInitialAppData } from '../data/demoData';
import { WEB_ONLY_PERMISSIONS, WEB_QUERY } from '../data/navigation';
import { ROLE_CONFIGS, allowedScreens, type RolePermission } from '../data/roles';
import { useAlertScheduler } from '../hooks/useAlertScheduler';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useNotifications } from '../hooks/useNotifications';
import { useRates, useServerRates, type RatesOptions, type ServerRatesBridge } from '../hooks/useRates';
import { resetPresentationSeen } from '../hooks/useStampTimeline';
import { minutesOfDay, todayLocal } from '../lib/dates';
import { newId, randomHex, seededRandom, withRandomSource } from '../lib/ids';
import { STAFF_ROLES, staffPinStatus } from '../lib/pins';
import type { RatesEdit } from '../lib/ratesEdit';
import {
  getPushPermission,
  registerServiceWorker,
  requestPushPermission,
  type PushPermissionState,
} from '../services/pushService';
import { OfflineError, callApi, getSupabase, signOutClient, staffToken, subscribeToChanges, toE164, type ApiReply } from '../services/server/api';
import { serverEnabled } from '../services/server/config';
import {
  clearCachedView,
  initialServerRates,
  loadCachedView,
  placeholderState,
  rememberReadAll,
  saveCachedView,
  stateFromView,
} from '../services/server/localView';
import { syncPushSubscription } from '../services/server/push';
import { createServerSync, isServerView, type ServerSync, type ServerView, type SyncHandlers, type SyncStatus } from '../services/server/sync';
import type { AppAction } from '../state/actions';
import { SERVER_COMMANDS } from '../state/commands';
import { appReducer } from '../state/reducer';
import { currentClient, isStaffSession, visibleMessages } from '../state/selectors';
import { STORE_KEY, loadAppData, parseAppData, saveAppData } from '../state/storage';
import { GUEST_SESSION, type AppData } from '../state/types';
import type { AppOverlay, AuthSession, ExchangeRates, PaymentMethod, ScreenId, StaffRole, StoreCartItem } from '../types';
import { AppContext, type AppContextValue, type PresentationView, type ServerState } from './app-context';
import { createActions, type AppActions, type Result } from './createActions';

/** Con servidor, las tasas las da el servidor; sin él, el teléfono las consulta. Se decide al compilar. */
const useRatesImpl: (opts: RatesOptions) => ReturnType<typeof useRates> = serverEnabled ? useServerRates : useRates;

const SCREEN_IDS: ReadonlySet<string> = new Set<ScreenId>([
  'inicio', 'servicios', 'reservas', 'fidelidad', 'mensajes', 'cola', 'tienda',
  'dashboard', 'clientes', 'tasas', 'roles', 'sistema', 'bitacora', 'operaciones', 'avisos', 'premios',
]);

const OFFLINE_TEXT = 'Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.';
const TOUR_TEXT = 'Durante la presentación esto no se guarda. Sal de la presentación para hacerlo.';
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** Sesiones de ejemplo que usa la presentación guiada (solo dentro de su copia de datos). */
function presentationSession(view: PresentationView): AuthSession {
  if (view === 'invitado') return GUEST_SESSION;
  if (view === 'cliente') {
    return { loggedIn: true, name: 'Jhonatan Gonzalez', contact: '+58 414 555 0101', role: 'cliente', clientId: DEMO_CLIENT_IDS.jhonatan };
  }
  return { loggedIn: true, name: `${ROLE_CONFIGS[view].label} (demo)`, contact: '', role: view, clientId: null };
}

function wantsPresentation(): boolean {
  try {
    return new URLSearchParams(window.location.search).has('presentacion');
  } catch {
    return false;
  }
}

/** Pantalla pedida por URL (?tab=mensajes), por ejemplo al tocar una notificación. */
function screenFromUrl(): ScreenId | null {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab && SCREEN_IDS.has(tab) ? (tab as ScreenId) : null;
  } catch {
    return null;
  }
}

const sameViewer = (a: AuthSession, b: AuthSession) => a.loggedIn === b.loggedIn && a.role === b.role && a.clientId === b.clientId;

/** Llama a la función y convierte la falta de red en un resultado con error. */
async function ask(body: Record<string, unknown>): Promise<ApiReply | { ok: false; error: string }> {
  try {
    return await callApi(body);
  } catch (err) {
    if (err instanceof OfflineError) return fail(OFFLINE_TEXT);
    throw err;
  }
}

const replied = (r: ApiReply | { ok: false; error: string }): r is ApiReply => 'status' in r;

/**
 * Argumentos de una acción listos para viajar por JSON. Un botón como
 * `onClick={markAllRead}` pasa el evento del clic: no es un dato y no se envía.
 */
function commandArgs(args: unknown[]): unknown[] | null {
  const isEvent = (a: unknown) =>
    typeof a === 'object' && a !== null && ('nativeEvent' in a || (typeof Event !== 'undefined' && a instanceof Event));
  const clean = args.map((a) => (isEvent(a) ? undefined : a));
  while (clean.length > 0 && clean[clean.length - 1] === undefined) clean.pop();
  try {
    return JSON.parse(JSON.stringify(clean)) as unknown[];
  } catch {
    return null;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // ───────────── Servidor (solo si está configurado) ─────────────
  const syncHandlers = useRef<SyncHandlers | null>(null);
  const [sync] = useState<ServerSync | null>(() =>
    serverEnabled
      ? createServerSync(
          { call: callApi },
          {
            onView: (v, p) => syncHandlers.current?.onView(v, p),
            onRejected: (i, e) => syncHandlers.current?.onRejected(i, e),
            onSessionExpired: () => syncHandlers.current?.onSessionExpired(),
            onStatus: (s) => syncHandlers.current?.onStatus(s),
          }
        )
      : null
  );
  const [bootView] = useState<ServerView | null>(() => (serverEnabled ? loadCachedView() : null));
  const latestView = useRef<ServerView | null>(bootView);
  const [serverRates, setServerRates] = useState<ExchangeRates>(() => initialServerRates(bootView));
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() => sync?.status() ?? { online: true, pending: 0, ready: true });
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [serverNotice, setServerNotice] = useState<string | null>(null);
  const dismissServerNotice = useCallback(() => setServerNotice(null), []);

  // Estado del negocio: un reductor puro. `stateRef` siempre tiene lo último,
  // así dos acciones seguidas en el mismo toque no leen datos viejos.
  const [state, setState] = useState<AppData>(() => {
    if (!sync) return loadAppData() ?? createInitialAppData();
    return bootView ? stateFromView(bootView, sync.pending(), bootView.data.displayCurrency) : placeholderState();
  });
  const stateRef = useRef(state);
  const skipSave = useRef(false);
  /** Presentación guiada: trabaja sobre una copia demo que nunca se guarda ni se envía. */
  const sandbox = useRef(false);
  const [presentation, setPresentation] = useState(false);

  const dispatch = useCallback((action: AppAction): boolean => {
    const next = appReducer(stateRef.current, action);
    if (next === stateRef.current) return false;
    stateRef.current = next;
    setState(next);
    return true;
  }, []);

  const setAll = useCallback((next: AppData) => {
    stateRef.current = next;
    setState(next);
  }, []);

  // Sin servidor, todo se guarda en el teléfono.
  const [storageOk, setStorageOk] = useState(true);
  useEffect(() => {
    if (serverEnabled || sandbox.current) return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    setStorageOk(saveAppData(state));
  }, [state]);

  // Otra pestaña guardó cambios: se toman para no pisarlos.
  useEffect(() => {
    if (serverEnabled) return;
    const onStorage = (e: StorageEvent) => {
      if (sandbox.current || e.key !== STORE_KEY || !e.newValue) return;
      const parsed = parseAppData(e.newValue);
      if (!parsed) return;
      skipSave.current = true;
      setAll(parsed);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [setAll]);

  const getState = useCallback(() => stateRef.current, []);
  const ratesRef = useRef<ExchangeRates | null>(null);
  const actions = useMemo(
    () => createActions({ dispatch, getState, getRates: () => ratesRef.current! }),
    [dispatch, getState]
  );

  /** Con servidor: cada acción del negocio se aplica al instante y se encola con su semilla. */
  const businessActions = useMemo((): AppActions => {
    if (!sync) return actions;
    const wrapped: Record<string, unknown> = { ...actions };
    for (const name of SERVER_COMMANDS) {
      const fn = actions[name] as (...a: unknown[]) => unknown;
      wrapped[name] = (...args: unknown[]) => {
        if (sandbox.current) return fn(...args);
        const before = stateRef.current;
        const seed = randomHex(16);
        const result = withRandomSource(seededRandom(seed), () => fn(...args));
        const after = stateRef.current;
        if (after === before) return result;
        if (name === 'markMessageRead' || name === 'markAllRead') {
          const unread = new Set(before.messages.filter((m) => m.audience === 'all' && !m.read).map((m) => m.id));
          rememberReadAll(after.messages.filter((m) => m.read && unread.has(m.id)).map((m) => m.id));
        }
        const payload = commandArgs(args);
        if (payload) sync.enqueue({ id: newId(), name, args: payload, seed });
        else setServerNotice('Este cambio no se pudo enviar al servidor.');
        return result;
      };
    }
    return wrapped as AppActions;
  }, [actions, sync]);

  // ───────────── Tasas ─────────────
  const ratesBridge = useMemo<ServerRatesBridge | undefined>(() => {
    if (!sync) return undefined;
    return {
      rates: serverRates,
      setRates: setServerRates,
      refresh: async () => {
        const r = await ask({ op: 'ratesRefresh' });
        if (replied(r) && r.body.ok === true && r.body.rates && typeof r.body.rates === 'object') {
          setServerRates(r.body.rates as ExchangeRates);
        }
      },
      edit: async (edit: RatesEdit) => {
        if (sandbox.current) return; // la presentación no cambia las tasas reales
        const r = await ask({ op: 'ratesEdit', edit });
        if (replied(r) && isServerView(r.body)) sync.applyView(r.body);
        else {
          if (replied(r) && r.body.rates && typeof r.body.rates === 'object') setServerRates(r.body.rates as ExchangeRates);
          else if (latestView.current) setServerRates(latestView.current.rates);
          setServerNotice(`No se guardó el cambio de tasa: ${replied(r) ? String(r.body.error ?? 'sin permiso') : r.error}`);
        }
      },
    };
  }, [sync, serverRates]);

  const ratesApi = useRatesImpl({
    canEdit: () => {
      const s = stateRef.current.session;
      return isStaffSession(s) && ROLE_CONFIGS[s.role].permissions.canEditRates;
    },
    canAdjust: () => {
      const s = stateRef.current.session;
      return isStaffSession(s) && ROLE_CONFIGS[s.role].permissions.canAdjustRatesManually;
    },
    onAudit: actions.recordAudit,
    server: ratesBridge,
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
  /** Lo que el rol puede hacer, sin importar dónde esté. */
  const permitted = useCallback(
    (p: keyof RolePermission) => isStaffSession(session) && ROLE_CONFIGS[session.role].permissions[p],
    [session]
  );
  // El teléfono lleva lo de todos los días; la presentación muestra todo, con el marco del teléfono.
  const [phoneView, setPhoneView] = useState(false);
  const desktop = useMediaQuery(WEB_QUERY) && !phoneView;
  const webPanel = isStaff && desktop && !presentation;
  const fullTools = !isStaff || desktop || presentation;
  const can = useCallback(
    (p: keyof RolePermission) => permitted(p) && (fullTools || !WEB_ONLY_PERMISSIONS.has(p)),
    [permitted, fullTools]
  );
  const me = useMemo(() => currentClient(state), [state]);

  // Navegación: solo pantallas permitidas para el rol actual.
  const allowed = useMemo(() => allowedScreens(roleConfig, state.features, fullTools), [roleConfig, state.features, fullTools]);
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

  // Botón atrás (Android y navegador): primero cierra lo que esté encima; si no hay nada, vuelve a la pantalla anterior.
  const currentScreen = useRef(activeScreen);
  const somethingOpen = useRef(false);
  useEffect(() => {
    currentScreen.current = activeScreen;
    somethingOpen.current = sidebarOpen || loginOpen || scannerOpen || !!receiptBookingId || !!paymentBookingId;
  });
  useEffect(() => {
    const onBack = (e: PopStateEvent) => {
      if (sandbox.current) return;
      if (somethingOpen.current) {
        window.history.pushState({ screen: currentScreen.current }, '');
        setSidebarOpen(false);
        setLoginOpen(false);
        setScannerOpen(false);
        setReceiptBookingId(null);
        setPaymentBookingId(null);
        return;
      }
      const screen = (e.state as { screen?: string } | null)?.screen;
      setRequestedScreen(screen && SCREEN_IDS.has(screen) ? (screen as ScreenId) : 'inicio');
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  const [cart, setCart] = useState<StoreCartItem[]>([]);

  const navigate = useCallback((screen: ScreenId) => {
    // Cada pantalla deja su huella en el historial: el botón atrás vuelve a la anterior.
    if (!sandbox.current && screen !== currentScreen.current) window.history.pushState({ screen }, '');
    setRequestedScreen(screen);
    setSidebarOpen(false);
  }, []);

  const goToBookingWithService = useCallback(
    (serviceId: string) => {
      setPreselectedServiceId(serviceId);
      navigate('reservas');
    },
    [navigate]
  );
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

  // ───────────── Vistas del servidor ─────────────
  useEffect(() => {
    syncHandlers.current = {
      onView: (view, pending) => {
        latestView.current = view;
        saveCachedView(view);
        setServerRates(view.rates);
        setNeedsRegistration((view as ServerView & { needsRegistration?: boolean }).needsRegistration === true);
        if (sandbox.current) return;
        const prev = stateRef.current.session;
        setAll(stateFromView(view, pending, stateRef.current.displayCurrency));
        if (!sameViewer(prev, view.session)) resetUi();
      },
      onRejected: (_item, error) => setServerNotice(`No se guardó un cambio: ${error}`),
      onSessionExpired: () => {
        staffToken.set(null);
        setServerNotice('Tu sesión venció. Vuelve a entrar.');
      },
      onStatus: setSyncStatus,
    };
  }, [setAll, resetUi]);

  // Al abrir: pedir la vista, escuchar avisos en tiempo real y revisar al volver a la app.
  useEffect(() => {
    if (!sync) return;
    void sync.refresh();
    let stopListening: (() => void) | null = null;
    let cancelled = false;
    void subscribeToChanges((v) => sync.notifyVersion(v)).then((stop) => {
      if (cancelled) stop();
      else stopListening = stop;
    });
    const onVisible = () => {
      if (!document.hidden) void sync.refresh();
    };
    const onOnline = () => void sync.refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    const poll = window.setInterval(() => {
      if (!document.hidden) void sync.refresh();
    }, 60_000);
    return () => {
      cancelled = true;
      stopListening?.();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.clearInterval(poll);
      sync.dispose();
    };
  }, [sync]);

  /** Respuesta de entrar o salir: otra sesión, se toma tal cual. */
  const takeView = useCallback(
    (body: unknown): boolean => {
      if (!sync || !isServerView(body)) return false;
      sync.applyView(body, true);
      return true;
    },
    [sync]
  );

  const finishLogin = useCallback(() => {
    resetUi();
    setLoginOpen(false);
  }, [resetUi]);

  const withReset = useCallback(
    <A extends unknown[], R extends Result>(fn: (...args: A) => R) =>
      async (...args: A): Promise<R> => {
        const res = fn(...args);
        if (res.ok) finishLogin();
        return res;
      },
    [finishLogin]
  );

  const sessionActions = useMemo(() => {
    if (!sync) {
      return {
        loginClient: withReset(actions.loginClient),
        loginStaff: withReset(actions.loginStaff),
        createAdminPin: async (input: { name: string; pin: string; confirm: string }): Promise<Result> =>
          sandbox.current ? fail(TOUR_TEXT) : withReset(actions.createAdminPin)(input),
        enterDemoAdmin: async (): Promise<Result> => (sandbox.current ? fail(TOUR_TEXT) : withReset(actions.enterDemoAdmin)()),
        enterDemoClient: async (): Promise<Result> => (sandbox.current ? fail(TOUR_TEXT) : withReset(actions.enterDemoClient)()),
        setRolePin: async (r: StaffRole, pin: string): Promise<Result> => (sandbox.current ? fail(TOUR_TEXT) : actions.setRolePin(r, pin)),
        getPinStatus: async () => staffPinStatus(),
        requestClientCode: async (): Promise<Result<{ phone: string }>> => fail('El código por SMS necesita el servidor.'),
        verifyClientCode: async (): Promise<Result<{ needsRegistration: boolean }>> => fail('El código por SMS necesita el servidor.'),
        registerClient: async (): Promise<Result> => fail('El registro con código necesita el servidor.'),
        logout: () => {
          actions.logout();
          resetUi();
        },
      };
    }

    /** Antes de cambiar de sesión, se envía lo pendiente (o se avisa de lo que se pierde). */
    const settleOutbox = async () => {
      await sync.flush().catch(() => undefined);
      const lost = sync.clear();
      if (lost > 0) setServerNotice(`${lost} cambio(s) no se enviaron porque no había conexión.`);
    };

    const staffEntry = async (body: Record<string, unknown>): Promise<Result> => {
      if (sandbox.current) return fail(TOUR_TEXT);
      const r = await ask(body);
      if (!replied(r)) return r;
      if (r.body.ok !== true || typeof r.body.token !== 'string') return fail(String(r.body.error ?? 'No se pudo entrar.'));
      await settleOutbox();
      await signOutClient();
      staffToken.set(r.body.token);
      takeView(r.body);
      finishLogin();
      return { ok: true };
    };

    return {
      loginClient: async (): Promise<Result<{ isNew: boolean }>> => fail('Con servidor se entra con el código por SMS.'),
      loginStaff: (input: { name: string; role: StaffRole; pin: string }) => staffEntry({ op: 'staffLogin', ...input }),
      createAdminPin: (input: { name: string; pin: string; confirm: string }) => staffEntry({ op: 'createAdminPin', ...input }),
      enterDemoAdmin: async (): Promise<Result> => fail('Solo está disponible en la demo.'),
      enterDemoClient: async (): Promise<Result> => fail('Solo está disponible en la demo.'),
      setRolePin: async (r: StaffRole, pin: string): Promise<Result> => {
        if (sandbox.current) return fail(TOUR_TEXT);
        const res = await ask({ op: 'setRolePin', role: r, pin });
        if (!replied(res)) return res;
        if (res.body.ok !== true) return fail(String(res.body.error ?? 'No se pudo guardar el PIN.'));
        if (isServerView(res.body)) sync.applyView(res.body);
        return { ok: true };
      },
      getPinStatus: async (): Promise<Record<StaffRole, boolean>> => {
        const res = await ask({ op: 'pinStatus' });
        const roles = replied(res) && res.body.roles && typeof res.body.roles === 'object' ? (res.body.roles as Record<string, unknown>) : null;
        if (!roles) throw new Error(OFFLINE_TEXT);
        return Object.fromEntries(STAFF_ROLES.map((r) => [r, roles[r] === true])) as Record<StaffRole, boolean>;
      },
      requestClientCode: async (raw: string): Promise<Result<{ phone: string }>> => {
        if (sandbox.current) return fail(TOUR_TEXT);
        const phone = toE164(raw);
        if (!phone) return fail('Escribe tu teléfono con el código del país, por ejemplo +58 414 555 0101.');
        try {
          const sb = await getSupabase();
          const { error } = await sb.auth.signInWithOtp({ phone });
          if (error) return fail(error.status === 429 ? 'Pediste muchos códigos. Espera un momento.' : 'No se pudo enviar el código. Revisa el número.');
          return { ok: true, phone };
        } catch {
          return fail(OFFLINE_TEXT);
        }
      },
      verifyClientCode: async (phone: string, code: string): Promise<Result<{ needsRegistration: boolean }>> => {
        if (!/^\d{6}$/.test(code.trim())) return fail('El código tiene 6 dígitos.');
        try {
          const sb = await getSupabase();
          const { error } = await sb.auth.verifyOtp({ phone, token: code.trim(), type: 'sms' });
          if (error) return fail('Código incorrecto o vencido.');
        } catch {
          return fail(OFFLINE_TEXT);
        }
        await settleOutbox();
        staffToken.set(null);
        const r = await ask({ op: 'view' });
        if (!replied(r)) return r;
        if (!isServerView(r.body)) return fail(String(r.body.error ?? 'No se pudo entrar.'));
        takeView(r.body);
        if (r.body && (r.body as { needsRegistration?: unknown }).needsRegistration === true) return { ok: true, needsRegistration: true };
        finishLogin();
        return { ok: true, needsRegistration: false };
      },
      registerClient: async (input: { name: string; plate?: string }): Promise<Result> => {
        const r = await ask({ op: 'registerClient', name: input.name, plate: input.plate ?? '' });
        if (!replied(r)) return r;
        if (r.body.ok !== true) return fail(String(r.body.error ?? 'No se pudo crear la tarjeta.'));
        takeView(r.body);
        finishLogin();
        return { ok: true };
      },
      logout: () => {
        if (sandbox.current) {
          setAll({ ...stateRef.current, session: GUEST_SESSION });
          resetUi();
          return;
        }
        void (async () => {
          clearCachedView();
          await settleOutbox();
          const wasStaff = !!staffToken.get();
          const r = wasStaff ? await ask({ op: 'logout' }) : null;
          staffToken.set(null);
          await signOutClient();
          const shown = r && replied(r) && takeView(r.body);
          if (!shown) {
            setAll({ ...stateRef.current, session: GUEST_SESSION });
            void sync.refresh(true);
          }
          resetUi();
        })();
      },
    };
  }, [sync, actions, withReset, resetUi, finishLogin, takeView, setAll]);

  // Datos del modo sin servidor que quedaron en este teléfono (para subirlos una vez).
  const [localBackupAvailable] = useState(() => serverEnabled && loadAppData() !== null);
  const importLocalData = useCallback(async (): Promise<Result> => {
    if (!sync) return fail('Esto solo se usa con servidor.');
    if (sandbox.current) return fail(TOUR_TEXT);
    const local = loadAppData();
    if (!local) return fail('No hay datos guardados en este teléfono.');
    await sync.flush().catch(() => undefined);
    const r = await ask({ op: 'importData', confirm: 'REEMPLAZAR', data: local });
    if (!replied(r)) return r;
    if (r.body.ok !== true) return fail(String(r.body.error ?? 'No se pudieron subir los datos.'));
    if (isServerView(r.body)) sync.applyView(r.body);
    return { ok: true };
  }, [sync]);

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
      const res = businessActions.checkout(cart, opts);
      if (res.ok) setCart([]);
      return res;
    },
    [businessActions, cart]
  );

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  // Vista previa de un aviso emergente (no se publica ni cuenta como cerrado).
  const [overlayPreview, setOverlayPreview] = useState<AppOverlay | null>(null);

  // Presentación guiada para dueños y socios
  const closeAllUi = useCallback(() => {
    setSidebarOpen(false);
    setLoginOpen(false);
    setScannerOpen(false);
    setReceiptBookingId(null);
    setPaymentBookingId(null);
    setPreselectedServiceId(null);
    setOverlayPreview(null);
    setCart([]);
  }, []);

  const startPresentation = useCallback(() => {
    if (sandbox.current) return;
    sandbox.current = true;
    resetPresentationSeen();
    setAll({
      ...createInitialAppData(new Date()),
      session: GUEST_SESSION,
      displayCurrency: stateRef.current.displayCurrency,
    });
    closeAllUi();
    setRequestedScreen('inicio');
    setPresentation(true);
  }, [closeAllUi, setAll]);

  const endPresentation = useCallback(() => {
    if (!sandbox.current) return;
    sandbox.current = false;
    // Se vuelve a lo real, que la presentación nunca tocó.
    let real: AppData;
    if (sync) {
      const view = latestView.current;
      real = view ? stateFromView(view, sync.pending(), stateRef.current.displayCurrency) : placeholderState();
      if (view) setServerRates(view.rates);
    } else {
      real = loadAppData() ?? createInitialAppData();
      skipSave.current = true;
    }
    setAll(real);
    closeAllUi();
    resetUi();
    setPresentation(false);
  }, [sync, closeAllUi, resetUi, setAll]);

  const presentAs = useCallback(
    (view: PresentationView) => {
      if (!sandbox.current) return;
      const next = presentationSession(view);
      if (sameViewer(stateRef.current.session, next)) return;
      setAll({ ...stateRef.current, session: next });
      setPaymentBookingId(null);
      setReceiptBookingId(null);
    },
    [setAll]
  );

  useEffect(() => {
    if (!wantsPresentation()) return;
    window.history.replaceState(null, '', window.location.pathname);
    startPresentation();
  }, [startPresentation]);

  // Mensajes visibles, avisos y alertas automáticas (con servidor, las corre su tarea programada)
  const messages = useMemo(() => visibleMessages(state.messages, session), [state.messages, session]);
  const unreadCount = useMemo(() => messages.filter((m) => !m.read).length, [messages]);
  const viewerKey = `${presentation ? 'tour:' : ''}${session.role}:${session.clientId ?? '-'}:${session.loggedIn}:${state.demoMode}`;
  const { banner, dismissBanner } = useNotifications(messages, viewerKey);
  useAlertScheduler(!serverEnabled && permitted('canRunAlerts'), actions.runDueAlerts);

  const [pushPermission, setPushPermission] = useState<PushPermissionState>(getPushPermission);
  const enablePush = useCallback(async () => {
    const result = await requestPushPermission();
    setPushPermission(result);
    return result;
  }, []);

  useEffect(() => {
    void registerServiceWorker();
  }, []);

  // Con servidor: el teléfono queda suscrito a nombre de quien lo usa ahora.
  const pushViewer = `${session.role}:${session.clientId ?? '-'}:${session.loggedIn}`;
  useEffect(() => {
    if (!serverEnabled || presentation || pushPermission !== 'granted') return;
    void syncPushSubscription();
  }, [pushViewer, pushPermission, presentation]);

  const server = useMemo<ServerState>(
    () => ({ enabled: serverEnabled, ...syncStatus, needsRegistration }),
    [syncStatus, needsRegistration]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ...businessActions,
      ...sessionActions,
      ...ratesApi,
      server,
      serverNotice,
      dismissServerNotice,
      localBackupAvailable,
      importLocalData,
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
      webPanel,
      fullTools,
      phoneView,
      setPhoneView,
      activeScreen,
      screens: allowed,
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
      overlayPreview,
      setOverlayPreview,
      presentation,
      startPresentation,
      endPresentation,
      presentAs,
    }),
    [
      businessActions, sessionActions, ratesApi, server, serverNotice, dismissServerNotice, localBackupAvailable,
      importLocalData, state, session, role, roleConfig, isStaff, can, me, today, nowMinutes, messages, unreadCount,
      storageOk, webPanel, fullTools, phoneView, activeScreen, allowed, navigate, sidebarOpen, loginOpen, scannerOpen, receiptBookingId,
      paymentBookingId, preselectedServiceId, goToBookingWithService, clearPreselectedService, banner, dismissBanner,
      pushPermission, enablePush, cart, cartCount, addToCart, updateCartQty, clearCart, checkoutCart, overlayPreview,
      presentation, startPresentation, endPresentation, presentAs,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
