import { DEFAULT_DIVISOR, DEFAULT_RATES } from '../services/currencyService';
import type { AuditLogEntry, ExchangeRates, VenRateMode } from '../types';

export type RatesAudit = Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'>;

/** Cambios posibles en las tasas (los mismos en la app sin servidor y en el servidor). */
export type RatesEdit =
  | { kind: 'venMode'; mode: VenRateMode }
  | { kind: 'divisor'; value: number }
  | { kind: 'manualVes'; value: number | null }
  | { kind: 'manualBrl'; value: number | null }
  | { kind: 'reset' };

export interface RatesPerms {
  /** Gerente, admin y desarrollador: elegir la fuente oficial o paralela. */
  canEdit: boolean;
  /** Solo desarrollador: divisor y tasas fijadas a mano. */
  canAdjust: boolean;
}

/**
 * Qué cambia y qué se anota en la bitácora. Devuelve null si no hay permiso,
 * el valor no es válido o no cambia nada.
 */
export function planRatesEdit(
  prev: ExchangeRates,
  edit: RatesEdit,
  perms: RatesPerms
): { patch: Partial<ExchangeRates>; audit: RatesAudit } | null {
  if (!perms.canEdit) return null;
  switch (edit.kind) {
    case 'venMode':
      if (edit.mode !== 'oficial' && edit.mode !== 'paralelo') return null;
      if (prev.venMode === edit.mode) return null;
      return {
        patch: { venMode: edit.mode, manualVesOverride: null },
        audit: {
          category: 'tasa',
          action: 'Cambió fuente Dólar API VEN',
          target: 'Tasas internas',
          oldValue: prev.venMode === 'oficial' ? 'BCV Oficial' : 'Paralelo',
          newValue: edit.mode === 'oficial' ? 'BCV Oficial' : 'Paralelo',
        },
      };
    case 'divisor':
      if (!perms.canAdjust) return null;
      if (!(edit.value > 0) || !Number.isFinite(edit.value) || prev.divisor === edit.value) return null;
      return {
        patch: { divisor: edit.value },
        audit: {
          category: 'porcentaje',
          action: 'Cambió factor divisor BRL → Bs.',
          target: 'Fórmula de Bolívares',
          oldValue: `÷ ${prev.divisor}`,
          newValue: `÷ ${edit.value}`,
        },
      };
    case 'manualVes': {
      if (!perms.canAdjust) return null;
      const next = edit.value && edit.value > 0 && Number.isFinite(edit.value) ? edit.value : null;
      if (prev.manualVesOverride === next) return null;
      return {
        patch: { manualVesOverride: next },
        audit: {
          category: 'tasa',
          action: 'Actualizó tasa Bs./USD manual',
          target: 'Dólar API VEN',
          oldValue: prev.manualVesOverride ? `Bs. ${prev.manualVesOverride}` : 'Automático API',
          newValue: next ? `Bs. ${next}` : 'Automático API',
        },
      };
    }
    case 'manualBrl': {
      if (!perms.canAdjust) return null;
      const next = edit.value && edit.value > 0 && Number.isFinite(edit.value) ? edit.value : null;
      if (prev.manualBrlOverride === next) return null;
      return {
        patch: { manualBrlOverride: next },
        audit: {
          category: 'tasa',
          action: 'Actualizó tasa BRL/USDT manual',
          target: 'API BRL/USDT',
          oldValue: prev.manualBrlOverride ? `R$ ${prev.manualBrlOverride}` : 'Automático API',
          newValue: next ? `R$ ${next}` : 'Automático API',
        },
      };
    }
    case 'reset':
      if (!perms.canAdjust) return null;
      return {
        patch: { divisor: DEFAULT_DIVISOR, manualVesOverride: null, manualBrlOverride: null },
        audit: {
          category: 'tasa',
          action: 'Restableció tasas a API automática',
          target: 'Tasas internas',
          newValue: `Divisor ÷ ${DEFAULT_DIVISOR}`,
        },
      };
    default:
      return null;
  }
}

/** Tasas guardadas (en el servidor o en el teléfono) con valores por defecto para lo que falte. */
export function normalizeRates(raw: unknown): ExchangeRates {
  const parsed = raw && typeof raw === 'object' ? (raw as Partial<ExchangeRates>) : {};
  return {
    ...DEFAULT_RATES,
    ...parsed,
    divisor: typeof parsed.divisor === 'number' && parsed.divisor > 0 ? parsed.divisor : DEFAULT_DIVISOR,
  };
}
