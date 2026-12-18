import type { ExchangeRates, VenRateMode } from '../types';

const STORAGE_KEY = 'ekp_exchange_rates_v2';

export const DEFAULT_DIVISOR = 4.25;

// Respaldo únicamente si no hay conexión y no existe caché previo.
// Se reemplaza automáticamente por Binance/CoinGecko (USDT/BRL) + ve.dolarapi.com.
export const DEFAULT_RATES: ExchangeRates = {
  vesOficial: 940.7704,
  vesParalelo: 1076.036,
  usdtToBrl: 5.6721,
  vesSource: 'Respaldo local (sin conexión)',
  brlSource: 'Respaldo local (sin conexión)',
  vesUpdatedAt: null,
  brlUpdatedAt: null,
  fetchedAt: 0,
  isLiveVes: false,
  isLiveBrl: false,
  divisor: DEFAULT_DIVISOR,
  venMode: 'oficial',
  manualVesOverride: null,
  manualBrlOverride: null,
};

export function loadCachedRates(): ExchangeRates {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RATES };
    const parsed = JSON.parse(raw) as Partial<ExchangeRates>;
    return {
      ...DEFAULT_RATES,
      ...parsed,
      divisor: typeof parsed.divisor === 'number' && parsed.divisor > 0 ? parsed.divisor : DEFAULT_DIVISOR,
    };
  } catch {
    return { ...DEFAULT_RATES };
  }
}

export function saveCachedRates(rates: ExchangeRates): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rates));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Obtiene la tasa de Bolívares por Dólar desde Dólar API Venezuela:
 * - Oficial (BCV): https://ve.dolarapi.com/v1/dolares/oficial
 * - Paralelo:      https://ve.dolarapi.com/v1/dolares/paralelo
 */
async function fetchVenezuelaRates(): Promise<{
  oficial?: number;
  paralelo?: number;
  updatedAt?: string;
  source: string;
}> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch('https://ve.dolarapi.com/v1/dolares', {
      signal: controller.signal,
    });
    if (res.ok) {
      const list = (await res.json()) as Array<{
        fuente: string;
        nombre: string;
        promedio: number;
        fechaActualizacion: string;
      }>;
      const oficial = list.find((item) => item.fuente === 'oficial')?.promedio;
      const paralelo = list.find((item) => item.fuente === 'paralelo')?.promedio;
      const updatedAt =
        list.find((item) => item.fuente === 'oficial')?.fechaActualizacion ||
        list[0]?.fechaActualizacion;

      if (oficial || paralelo) {
        return {
          oficial: oficial && oficial > 0 ? oficial : undefined,
          paralelo: paralelo && paralelo > 0 ? paralelo : undefined,
          updatedAt,
          source: 've.dolarapi.com',
        };
      }
    }

    const [ofRes, parRes] = await Promise.allSettled([
      fetch('https://ve.dolarapi.com/v1/dolares/oficial', { signal: controller.signal }),
      fetch('https://ve.dolarapi.com/v1/dolares/paralelo', { signal: controller.signal }),
    ]);

    let oficial: number | undefined;
    let paralelo: number | undefined;
    let updatedAt: string | undefined;

    if (ofRes.status === 'fulfilled' && ofRes.value.ok) {
      const data = await ofRes.value.json();
      if (Number(data?.promedio) > 0) {
        oficial = Number(data.promedio);
        updatedAt = data.fechaActualizacion;
      }
    }
    if (parRes.status === 'fulfilled' && parRes.value.ok) {
      const data = await parRes.value.json();
      if (Number(data?.promedio) > 0) {
        paralelo = Number(data.promedio);
        updatedAt = updatedAt || data.fechaActualizacion;
      }
    }

    return { oficial, paralelo, updatedAt, source: 've.dolarapi.com' };
  } finally {
    window.clearTimeout(timeout);
  }
}

/**
 * Obtiene la tasa USDT/BRL (BRL por 1 USDT) desde APIs públicas sin clave:
 * 1) Binance Spot API: https://api.binance.com/api/v3/ticker/price?symbol=USDTBRL
 * 2) CoinGecko API:    https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=brl
 */
async function fetchUsdtBrlRate(): Promise<{
  usdtToBrl: number;
  updatedAt?: string;
  source: string;
} | null> {
  const attempts: Array<() => Promise<{ usdtToBrl: number; updatedAt?: string; source: string }>> = [
    async () => {
      const res = await fetch('https://api.binance.com/api/v3/ticker/price?symbol=USDTBRL');
      if (!res.ok) throw new Error('binance failed');
      const data = await res.json();
      const price = Number(data?.price);
      if (!(price > 0)) throw new Error('invalid binance price');
      return {
        usdtToBrl: price,
        updatedAt: new Date().toISOString(),
        source: 'Binance (USDT/BRL)',
      };
    },
    async () => {
      const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=brl');
      if (!res.ok) throw new Error('coingecko failed');
      const data = await res.json();
      const price = Number(data?.tether?.brl);
      if (!(price > 0)) throw new Error('invalid coingecko price');
      return {
        usdtToBrl: price,
        updatedAt: new Date().toISOString(),
        source: 'CoinGecko (USDT/BRL)',
      };
    },
  ];

  for (const run of attempts) {
    try {
      return await run();
    } catch {
      // Intenta el respaldo siguiente
    }
  }
  return null;
}

/**
 * Consulta las APIs y devuelve SOLO los campos que vienen de ellas.
 * Quien llama lo mezcla con el estado más reciente, así una tasa manual
 * cambiada mientras la consulta estaba en curso no se pierde.
 */
export async function fetchLiveRatePatch(): Promise<Partial<ExchangeRates>> {
  const [venResult, brlResult] = await Promise.allSettled([
    fetchVenezuelaRates(),
    fetchUsdtBrlRate(),
  ]);

  const patch: Partial<ExchangeRates> = { fetchedAt: Date.now() };

  if (venResult.status === 'fulfilled') {
    const v = venResult.value;
    if (v.oficial) patch.vesOficial = v.oficial;
    if (v.paralelo) patch.vesParalelo = v.paralelo;
    if (v.oficial || v.paralelo) {
      patch.isLiveVes = true;
      patch.vesSource = v.source;
      patch.vesUpdatedAt = v.updatedAt || new Date().toISOString();
    }
  }

  if (brlResult.status === 'fulfilled' && brlResult.value) {
    patch.usdtToBrl = brlResult.value.usdtToBrl;
    patch.isLiveBrl = true;
    patch.brlSource = brlResult.value.source;
    patch.brlUpdatedAt = brlResult.value.updatedAt || new Date().toISOString();
  }

  return patch;
}

export function getActiveVesRate(rates: ExchangeRates, mode?: VenRateMode): number {
  if (rates.manualVesOverride && rates.manualVesOverride > 0) {
    return rates.manualVesOverride;
  }
  const activeMode = mode ?? rates.venMode;
  return activeMode === 'paralelo' ? rates.vesParalelo : rates.vesOficial;
}

export function getActiveUsdtBrlRate(rates: ExchangeRates): number {
  if (rates.manualBrlOverride && rates.manualBrlOverride > 0) {
    return rates.manualBrlOverride;
  }
  return rates.usdtToBrl;
}

/**
 * FÓRMULA OFICIAL (visible solo en el panel de Admin/Gerente/Developer):
 * - Bolívares (VES) = (BRL ÷ 4.25) × Dólar API VEN
 * - Dólares/USDT    = BRL ÷ Tasa USDT/BRL (Binance / CoinGecko)
 */
export function convertFromBrl(priceBrl: number, rates: ExchangeRates) {
  const vesRate = getActiveVesRate(rates);
  const usdtBrlRate = getActiveUsdtBrlRate(rates);
  const divisor = rates.divisor > 0 ? rates.divisor : DEFAULT_DIVISOR;

  const usdFromUsdt = usdtBrlRate > 0 ? priceBrl / usdtBrlRate : 0;
  const vesFromFormula = (priceBrl / divisor) * vesRate;

  return {
    brl: priceBrl,
    usd: usdFromUsdt,
    ves: vesFromFormula,
    divisorUsed: divisor,
    vesRateUsed: vesRate,
    usdtBrlRateUsed: usdtBrlRate,
  };
}

export function convertFromUsd(priceUsd: number, rates: ExchangeRates) {
  const usdtBrlRate = getActiveUsdtBrlRate(rates);
  const brl = priceUsd * usdtBrlRate;
  return convertFromBrl(brl, rates);
}

export function convertFromVes(priceVes: number, rates: ExchangeRates) {
  const vesRate = getActiveVesRate(rates);
  const divisor = rates.divisor > 0 ? rates.divisor : DEFAULT_DIVISOR;
  const brl = vesRate > 0 ? (priceVes / vesRate) * divisor : 0;
  return convertFromBrl(brl, rates);
}

export function formatBrl(amount: number): string {
  return `R$ ${amount.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatVes(amount: number): string {
  return `Bs. ${amount.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
