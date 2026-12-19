import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { planRatesEdit, type RatesAudit, type RatesEdit } from '../lib/ratesEdit';
import { fetchLiveRatePatch, loadCachedRates, saveCachedRates } from '../services/currencyService';
import type { ExchangeRates, VenRateMode } from '../types';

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

/** Con servidor, las tasas viven allí: el proveedor pasa las últimas recibidas y cómo pedir cambios. */
export interface ServerRatesBridge {
  rates: ExchangeRates;
  setRates: (rates: ExchangeRates) => void;
  /** Consulta el servidor (que a su vez consulta las APIs si pasaron 10 min). */
  refresh: () => Promise<void>;
  /** Pide un cambio; el servidor valida el permiso y anota la bitácora. */
  edit: (edit: RatesEdit) => Promise<void>;
}

export interface RatesOptions {
  canEdit: () => boolean;
  /** Divisor y tasas fijas a mano: solo desarrollador. */
  canAdjust: () => boolean;
  onAudit: (entry: RatesAudit) => void;
  server?: ServerRatesBridge;
}

/** Consulta al abrir, cada 15 min y al volver a la app si pasaron más de 15 min. */
function usePeriodicRefresh(refresh: () => Promise<void>, fetchedAt: () => number): void {
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, REFRESH_MS);
    const onVisible = () => {
      if (!document.hidden && Date.now() - fetchedAt() > REFRESH_MS) void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh, fetchedAt]);
}

function useRatesSetters(edit: (e: RatesEdit) => void, afterReset: () => Promise<void>) {
  const setVenMode = useCallback((mode: VenRateMode) => edit({ kind: 'venMode', mode }), [edit]);
  const setDivisor = useCallback((value: number) => edit({ kind: 'divisor', value }), [edit]);
  const setManualVesOverride = useCallback((value: number | null) => edit({ kind: 'manualVes', value }), [edit]);
  const setManualBrlOverride = useCallback((value: number | null) => edit({ kind: 'manualBrl', value }), [edit]);
  const resetRatesToApi = useCallback(async () => {
    edit({ kind: 'reset' });
    await afterReset();
  }, [edit, afterReset]);
  return useMemo(
    () => ({ setVenMode, setDivisor, setManualVesOverride, setManualBrlOverride, resetRatesToApi }),
    [setVenMode, setDivisor, setManualVesOverride, setManualBrlOverride, resetRatesToApi]
  );
}

/**
 * Tasas de cambio sin servidor: se consultan desde el teléfono. Lo que llega de la API
 * se mezcla con el estado más reciente, así un ajuste manual hecho durante la
 * consulta no se pierde.
 */
export function useRates(opts: RatesOptions): RatesApi {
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

  const fetchedAt = useCallback(() => ratesRef.current.fetchedAt, []);
  usePeriodicRefresh(updateRatesNow, fetchedAt);

  /** Cambio manual: valida permiso, aplica y deja constancia en la bitácora (fuera del actualizador de estado). */
  const edit = useCallback((e: RatesEdit) => {
    const o = optsRef.current;
    const plan = planRatesEdit(ratesRef.current, e, { canEdit: o.canEdit(), canAdjust: o.canAdjust() });
    if (!plan) return;
    ratesRef.current = { ...ratesRef.current, ...plan.patch };
    setRates((prev) => ({ ...prev, ...plan.patch }));
    o.onAudit(plan.audit);
  }, []);

  const afterReset = useCallback(async () => {
    const o = optsRef.current;
    if (o.canEdit() && o.canAdjust()) await updateRatesNow();
  }, [updateRatesNow]);

  const setters = useRatesSetters(edit, afterReset);
  return useMemo(() => ({ rates, ratesLoading, updateRatesNow, ...setters }), [rates, ratesLoading, updateRatesNow, setters]);
}

/**
 * Tasas con servidor: todos ven las mismas. El cambio se ve al instante y el
 * servidor lo confirma (o lo revierte si no hay permiso).
 */
export function useServerRates(opts: RatesOptions): RatesApi {
  const bridge = opts.server;
  if (!bridge) throw new Error('useServerRates necesita el puente con el servidor');
  const [ratesLoading, setRatesLoading] = useState(false);
  const bridgeRef = useRef(bridge);
  const optsRef = useRef(opts);
  const inFlight = useRef(false);

  useEffect(() => {
    bridgeRef.current = bridge;
    optsRef.current = opts;
  });

  const updateRatesNow = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setRatesLoading(true);
    try {
      await bridgeRef.current.refresh();
    } finally {
      inFlight.current = false;
      setRatesLoading(false);
    }
  }, []);

  const fetchedAt = useCallback(() => bridgeRef.current.rates.fetchedAt, []);
  usePeriodicRefresh(updateRatesNow, fetchedAt);

  const edit = useCallback((e: RatesEdit) => {
    const o = optsRef.current;
    const b = bridgeRef.current;
    const plan = planRatesEdit(b.rates, e, { canEdit: o.canEdit(), canAdjust: o.canAdjust() });
    if (!plan) return;
    b.setRates({ ...b.rates, ...plan.patch });
    void b.edit(e);
  }, []);

  const afterReset = useCallback(async () => undefined, []);
  const setters = useRatesSetters(edit, afterReset);
  return useMemo(
    () => ({ rates: bridge.rates, ratesLoading, updateRatesNow, ...setters }),
    [bridge.rates, ratesLoading, updateRatesNow, setters]
  );
}
