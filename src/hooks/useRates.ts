import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_DIVISOR,
  fetchLiveRatePatch,
  loadCachedRates,
  saveCachedRates,
} from '../services/currencyService';
import type { AuditLogEntry, ExchangeRates, VenRateMode } from '../types';

type AuditInput = Omit<AuditLogEntry, 'id' | 'timestamp' | 'actorName' | 'actorRole'>;

const REFRESH_MS = 15 * 60_000;

export interface RatesApi {
  rates: ExchangeRates;
  ratesLoading: boolean;
  updateRatesNow: () => Promise<void>;
  setVenMode: (mode: VenRateMode) => void;
  setDivisor: (value: number) => void;
  setManualVesOverride: (value: number | null) => void;
  setManualBrlOverride: (value: number | null) => void;
  resetRatesToApi: () => Promise<void>;
}

/**
 * Tasas de cambio: se consultan al abrir, cada 15 min y al volver a la app si
 * pasaron más de 15 min. Lo que llega de la API se mezcla con el estado más
 * reciente, así un ajuste manual hecho durante la consulta no se pierde.
 */
export function useRates(opts: {
  canEdit: () => boolean;
  /** Divisor y tasas fijas a mano: solo desarrollador. */
  canAdjust: () => boolean;
  onAudit: (entry: AuditInput) => void;
}): RatesApi {
  const [rates, setRates] = useState<ExchangeRates>(loadCachedRates);
  const [ratesLoading, setRatesLoading] = useState(false);
  const ratesRef = useRef(rates);
  const optsRef = useRef(opts);
  const inFlight = useRef(false);

  useEffect(() => {
    optsRef.current = opts;
  });

  useEffect(() => {
    ratesRef.current = rates;
    saveCachedRates(rates);
  }, [rates]);

  const updateRatesNow = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRatesLoading(true);
    try {
      const patch = await fetchLiveRatePatch();
      setRates((prev) => ({ ...prev, ...patch }));
    } finally {
      inFlight.current = false;
      setRatesLoading(false);
    }
  }, []);

  useEffect(() => {
    void updateRatesNow();
    const timer = window.setInterval(() => {
      if (!document.hidden) void updateRatesNow();
    }, REFRESH_MS);
    const onVisible = () => {
      if (!document.hidden && Date.now() - ratesRef.current.fetchedAt > REFRESH_MS) void updateRatesNow();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [updateRatesNow]);

  /** Cambio manual: valida permiso, aplica y deja constancia en la bitácora (fuera del actualizador de estado). */
  const edit = useCallback((patch: Partial<ExchangeRates>, audit: AuditInput | null, manual = true) => {
    if (!optsRef.current.canEdit()) return;
    if (manual && !optsRef.current.canAdjust()) return;
    setRates((prev) => ({ ...prev, ...patch }));
    if (audit) optsRef.current.onAudit(audit);
  }, []);

  const setVenMode = useCallback(
    (mode: VenRateMode) => {
      const prev = ratesRef.current;
      if (prev.venMode === mode) return;
      edit(
        { venMode: mode, manualVesOverride: null },
        {
          category: 'tasa',
          action: 'Cambió fuente Dólar API VEN',
          target: 'Tasas internas',
          oldValue: prev.venMode === 'oficial' ? 'BCV Oficial' : 'Paralelo',
          newValue: mode === 'oficial' ? 'BCV Oficial' : 'Paralelo',
        },
        false
      );
    },
    [edit]
  );

  const setDivisor = useCallback(
    (value: number) => {
      const prev = ratesRef.current;
      if (!(value > 0) || !Number.isFinite(value) || prev.divisor === value) return;
      edit(
        { divisor: value },
        {
          category: 'porcentaje',
          action: 'Cambió factor divisor BRL → Bs.',
          target: 'Fórmula de Bolívares',
          oldValue: `÷ ${prev.divisor}`,
          newValue: `÷ ${value}`,
        }
      );
    },
    [edit]
  );

  const setManualVesOverride = useCallback(
    (value: number | null) => {
      const next = value && value > 0 ? value : null;
      const prev = ratesRef.current;
      if (prev.manualVesOverride === next) return;
      edit(
        { manualVesOverride: next },
        {
          category: 'tasa',
          action: 'Actualizó tasa Bs./USD manual',
          target: 'Dólar API VEN',
          oldValue: prev.manualVesOverride ? `Bs. ${prev.manualVesOverride}` : 'Automático API',
          newValue: next ? `Bs. ${next}` : 'Automático API',
        }
      );
    },
    [edit]
  );

  const setManualBrlOverride = useCallback(
    (value: number | null) => {
      const next = value && value > 0 ? value : null;
      const prev = ratesRef.current;
      if (prev.manualBrlOverride === next) return;
      edit(
        { manualBrlOverride: next },
        {
          category: 'tasa',
          action: 'Actualizó tasa BRL/USDT manual',
          target: 'API BRL/USDT',
          oldValue: prev.manualBrlOverride ? `R$ ${prev.manualBrlOverride}` : 'Automático API',
          newValue: next ? `R$ ${next}` : 'Automático API',
        }
      );
    },
    [edit]
  );

  const resetRatesToApi = useCallback(async () => {
    if (!optsRef.current.canEdit() || !optsRef.current.canAdjust()) return;
    edit(
      { divisor: DEFAULT_DIVISOR, manualVesOverride: null, manualBrlOverride: null },
      {
        category: 'tasa',
        action: 'Restableció tasas a API automática',
        target: 'Tasas internas',
        newValue: `Divisor ÷ ${DEFAULT_DIVISOR}`,
      }
    );
    await updateRatesNow();
  }, [edit, updateRatesNow]);

  return useMemo(
    () => ({
      rates,
      ratesLoading,
      updateRatesNow,
      setVenMode,
      setDivisor,
      setManualVesOverride,
      setManualBrlOverride,
      resetRatesToApi,
    }),
    [rates, ratesLoading, updateRatesNow, setVenMode, setDivisor, setManualVesOverride, setManualBrlOverride, resetRatesToApi]
  );
}
