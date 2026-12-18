import { getActiveUsdtBrlRate, getActiveVesRate } from '../services/currencyService';
import type { AppliedCoupon, ExchangeRates, PriceBreakdown, RatesSnapshot } from '../types';

/** Redondeo a 2 decimales sin errores de coma flotante (1.005 → 1.01). */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export interface PriceInput {
  unitPriceBrl: number;
  multiplier: number;
  addonsBrl: number;
  /** El lavado gratis cubre el servicio principal; los extras se cobran. */
  useFreeWash: boolean;
  /** 0 = sin descuento de cumpleaños. */
  birthdayPercent: number;
  coupon: AppliedCoupon | null;
}

/**
 * Precio de una reserva. Orden: servicio × vehículo + extras − lavado gratis,
 * y sobre ese monto se calculan cumpleaños y cupón (se suman, nunca bajan de 0).
 */
export function computePrice(input: PriceInput): PriceBreakdown {
  const baseBrl = round2(input.unitPriceBrl * input.multiplier);
  const addonsBrl = round2(input.addonsBrl);
  const subtotalBrl = round2(baseBrl + addonsBrl);
  const freeWashDiscountBrl = input.useFreeWash ? baseBrl : 0;
  const discountable = round2(subtotalBrl - freeWashDiscountBrl);

  const birthdayPercent = clamp(input.birthdayPercent, 0, 100);
  const birthdayDiscountBrl = birthdayPercent > 0 ? round2((discountable * birthdayPercent) / 100) : 0;

  let couponDiscountBrl = 0;
  if (input.coupon) {
    couponDiscountBrl =
      input.coupon.discountType === 'percent'
        ? round2((discountable * clamp(input.coupon.value, 0, 100)) / 100)
        : round2(clamp(input.coupon.value, 0, discountable));
  }

  const totalBrl = round2(Math.max(0, discountable - birthdayDiscountBrl - couponDiscountBrl));

  return {
    unitPriceBrl: input.unitPriceBrl,
    multiplier: input.multiplier,
    baseBrl,
    addonsBrl,
    subtotalBrl,
    freeWashDiscountBrl,
    birthdayPercent,
    birthdayDiscountBrl,
    coupon: input.coupon ?? undefined,
    couponDiscountBrl,
    totalBrl,
  };
}

export function snapshotFromRates(rates: ExchangeRates): RatesSnapshot {
  return {
    vesRateUsed: getActiveVesRate(rates),
    usdtToBrlUsed: getActiveUsdtBrlRate(rates),
    divisor: rates.divisor,
    venMode: rates.venMode,
  };
}

/** Convierte con las tasas congeladas de una reserva (misma fórmula que el panel de tasas). */
export function convertWithSnapshot(brl: number, snap: RatesSnapshot): { brl: number; usd: number; ves: number } {
  return {
    brl: round2(brl),
    usd: snap.usdtToBrlUsed > 0 ? round2(brl / snap.usdtToBrlUsed) : 0,
    ves: snap.divisor > 0 ? round2((brl / snap.divisor) * snap.vesRateUsed) : 0,
  };
}
