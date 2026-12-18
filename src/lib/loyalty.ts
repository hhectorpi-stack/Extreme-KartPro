import type { ClientRecord, ServiceItem, Tier } from '../types';

export const STAMPS_PER_CARD = 10;
export const POINTS_PER_STAMP = 35;

/** El lavado gratis (tarjeta completa o premio) cubre servicios de esta categoría. */
export const FREE_WASH_CATEGORY: ServiceItem['category'] = 'basico';

export function getTier(totalWashes: number): Tier {
  if (totalWashes >= 30) return 'Campeón Pro';
  if (totalWashes >= 10) return 'Turbo';
  return 'Piloto';
}

export function tierProgress(totalWashes: number): { next: Tier | null; target: number; percent: number } {
  if (totalWashes >= 30) return { next: null, target: 30, percent: 100 };
  const target = totalWashes < 10 ? 10 : 30;
  return {
    next: target === 10 ? 'Turbo' : 'Campeón Pro',
    target,
    percent: Math.min(100, Math.round((totalWashes / target) * 100)),
  };
}

/**
 * Suma un sello. Única vía para acreditar sellos: la llama el reductor
 * cuando el administrador confirma el pago de un servicio.
 */
export function applyStamp(client: ClientRecord): { client: ClientRecord; completedCard: boolean } {
  const totalWashes = client.totalWashes + 1;
  const raw = client.stamps + 1;
  const completedCard = raw >= STAMPS_PER_CARD;
  return {
    completedCard,
    client: {
      ...client,
      stamps: completedCard ? 0 : raw,
      totalWashes,
      freeWashesAvailable: client.freeWashesAvailable + (completedCard ? 1 : 0),
      points: client.points + POINTS_PER_STAMP,
      tier: getTier(totalWashes),
    },
  };
}

export function canUseFreeWash(client: ClientRecord | null, service: ServiceItem | undefined): boolean {
  return !!client && !!service && client.freeWashesAvailable > 0 && service.category === FREE_WASH_CATEGORY;
}
