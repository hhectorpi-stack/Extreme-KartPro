import { formatBrl } from '../services/currencyService';
import type { AppliedCoupon, DynamicCoupon } from '../types';

export type CouponCheck = { ok: true; coupon: DynamicCoupon } | { ok: false; error: string };

export function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isCouponExhausted(c: DynamicCoupon): boolean {
  return c.maxUses !== null && c.usedCount >= c.maxUses;
}

export function isCouponExpired(c: DynamicCoupon, today: string): boolean {
  return !!c.expiresAt && c.expiresAt < today;
}

/** Cupón usable hoy, sin importar servicio ni cliente (para listados y alertas). */
export function isCouponUsable(c: DynamicCoupon, today: string): boolean {
  return c.active && !isCouponExhausted(c) && !isCouponExpired(c, today);
}

/**
 * Valida un cupón dinámico. Se usa al aplicarlo en el formulario Y otra vez al
 * confirmar la reserva, así un cupón que vence o se agota en el medio no pasa.
 */
export function checkDynamicCoupon(
  coupons: DynamicCoupon[],
  rawCode: string,
  ctx: { today: string; serviceId?: string; clientId?: string | null }
): CouponCheck {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: 'Escribe un código.' };
  const found = coupons.find((c) => c.code === code);
  if (!found) return { ok: false, error: `El cupón "${code}" no existe.` };
  if (found.ownerClientId && found.ownerClientId !== ctx.clientId) {
    return { ok: false, error: `El cupón "${code}" es personal de otro cliente.` };
  }
  if (!found.active) return { ok: false, error: `El cupón "${code}" está pausado.` };
  if (isCouponExpired(found, ctx.today)) return { ok: false, error: `El cupón "${code}" venció el ${found.expiresAt}.` };
  if (isCouponExhausted(found)) {
    return { ok: false, error: `El cupón "${code}" alcanzó su límite (${found.maxUses} uso/s).` };
  }
  if (found.serviceScope === 'single' && ctx.serviceId && found.serviceId !== ctx.serviceId) {
    return { ok: false, error: `Este cupón solo aplica para "${found.serviceName || 'otro servicio'}".` };
  }
  return { ok: true, coupon: found };
}

export function toAppliedCoupon(c: DynamicCoupon): AppliedCoupon {
  return { code: c.code, discountType: c.discountType, value: c.value };
}

export function couponValueLabel(c: { discountType: 'percent' | 'fixed_brl'; value: number }): string {
  return c.discountType === 'percent' ? `${c.value}% OFF` : `-${formatBrl(c.value)}`;
}
