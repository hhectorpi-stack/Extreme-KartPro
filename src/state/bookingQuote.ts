import { addonsTotal, vehicleMultiplier } from '../data/catalog';
import { checkDynamicCoupon, toAppliedCoupon } from '../lib/coupons';
import { canUseFreeWash } from '../lib/loyalty';
import { computePrice } from '../lib/pricing';
import type { ClientRecord, DynamicCoupon, PriceBreakdown, ServiceItem, VehicleTypeId } from '../types';
import { birthdayDiscountAvailable } from './reducers/bookings';
import type { AppData } from './types';

export interface BookingDraft {
  clientId: string | null;
  serviceId: string;
  addonIds: string[];
  vehicleType: VehicleTypeId;
  date: string;
  useFreeWash: boolean;
  couponCode: string | null;
}

export interface BookingQuote {
  service: ServiceItem | null;
  client: ClientRecord | null;
  pricing: PriceBreakdown | null;
  estimatedMin: number;
  freeWashEligible: boolean;
  birthdayEligible: boolean;
  coupon: DynamicCoupon | null;
  couponError: string | null;
}

type QuoteData = Pick<AppData, 'services' | 'clients' | 'dynamicCoupons' | 'birthdayPromo'>;

/**
 * Precio de una reserva con todos los beneficios del cliente validados.
 * La usa el formulario (precio en vivo) y otra vez la acción de confirmar,
 * así nada que cambie entre medio (cupón agotado, lavado ya usado) se cuela.
 */
export function quoteBooking(data: QuoteData, draft: BookingDraft, today: string): BookingQuote {
  const service = data.services.find((s) => s.id === draft.serviceId) ?? null;
  const client = draft.clientId ? data.clients.find((c) => c.id === draft.clientId) ?? null : null;
  const addons = addonsTotal(draft.addonIds);

  const freeWashEligible = canUseFreeWash(client, service ?? undefined);
  const birthdayEligible = birthdayDiscountAvailable(data, client, draft.date);

  let coupon: DynamicCoupon | null = null;
  let couponError: string | null = null;
  if (draft.couponCode) {
    const check = checkDynamicCoupon(data.dynamicCoupons, draft.couponCode, {
      today,
      serviceId: draft.serviceId,
      clientId: draft.clientId,
    });
    if (check.ok) coupon = check.coupon;
    else couponError = check.error;
  }

  const pricing = service
    ? computePrice({
        unitPriceBrl: service.priceBrl,
        multiplier: vehicleMultiplier(draft.vehicleType),
        addonsBrl: addons.brl,
        useFreeWash: draft.useFreeWash && freeWashEligible,
        birthdayPercent: birthdayEligible ? data.birthdayPromo.discountPercent : 0,
        coupon: coupon ? toAppliedCoupon(coupon) : null,
      })
    : null;

  return {
    service,
    client,
    pricing,
    estimatedMin: (service?.durationMin ?? 0) + addons.minutes,
    freeWashEligible,
    birthdayEligible,
    coupon,
    couponError,
  };
}
