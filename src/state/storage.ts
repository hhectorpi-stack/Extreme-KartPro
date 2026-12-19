import { DATA_VERSION, DEFAULT_FEATURES, GUEST_SESSION, type AppData } from './types';

export const STORE_KEY = 'ekp_app_state_v5';
const LEGACY_KEYS = ['ekp_app_state_v4'];

const ARRAY_KEYS = [
  'clients',
  'services',
  'auditLog',
  'dynamicCoupons',
  'rewardCoupons',
  'cashTransactions',
  'cashClosures',
  'staffShifts',
  'alertRules',
  'bookings',
  'messages',
  'products',
  'storeOrders',
] as const satisfies ReadonlyArray<keyof AppData>;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Acepta solo datos de esta versión y con la forma esperada; si no, se arranca de cero. */
export function parseAppData(raw: string | null): AppData | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.version !== DATA_VERSION) return null;
    if (!ARRAY_KEYS.every((k) => Array.isArray(data[k]))) return null;
    if (!isRecord(data.birthdayPromo) || !isRecord(data.session)) return null;
    if (!['BRL', 'USD', 'VES'].includes(String(data.displayCurrency))) return null;
    const parsed = data as unknown as AppData;
    return {
      ...parsed,
      // Datos guardados antes de existir los avisos emergentes.
      overlays: Array.isArray(data.overlays) ? parsed.overlays : [],
      features: { ...DEFAULT_FEATURES, ...(isRecord(data.features) ? parsed.features : {}) },
      // Ya no hay selector de moneda: los precios se muestran solo en R$ ($ y Bs. aparecen en caja).
      displayCurrency: 'BRL',
      session: { ...GUEST_SESSION, ...parsed.session },
    };
  } catch {
    return null;
  }
}

/** El cliente de ejemplo se llamaba Carlos: los teléfonos que ya abrieron la demo lo ven con su nombre nuevo. */
function renameDemoClient(raw: string | null): string | null {
  return raw && raw.includes('"demoMode":true') ? raw.split('Carlos Mendoza').join('Jhonatan Gonzalez') : raw;
}

export function loadAppData(): AppData | null {
  try {
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
    return parseAppData(renameDemoClient(localStorage.getItem(STORE_KEY)));
  } catch {
    return null;
  }
}

/** Devuelve false si el navegador no dejó guardar (modo privado o almacenamiento lleno). */
export function saveAppData(data: AppData): boolean {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
