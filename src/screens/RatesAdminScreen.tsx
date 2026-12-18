import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  RotateCcw,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DEFAULT_DIVISOR,
  convertFromBrl,
  convertFromUsd,
  convertFromVes,
  formatBrl,
  formatUsd,
  formatVes,
  getActiveUsdtBrlRate,
  getActiveVesRate,
} from '../services/currencyService';
import type { CurrencyCode } from '../types';

export const RatesAdminScreen: React.FC = () => {
  const {
    roleConfig,
    rates,
    ratesLoading,
    updateRatesNow,
    setVenMode,
    setDivisor,
    setManualVesOverride,
    setManualBrlOverride,
    resetRatesToApi,
  } = useApp();

  const canView = roleConfig.permissions.canViewRates;
  const canEdit = roleConfig.permissions.canEditRates;

  const [inputAmount, setInputAmount] = useState('42.50');
  const [inputCurrency, setInputCurrency] = useState<CurrencyCode>('BRL');
  const [divisorDraft, setDivisorDraft] = useState(String(rates.divisor));
  const [vesManualDraft, setVesManualDraft] = useState(
    rates.manualVesOverride ? String(rates.manualVesOverride) : ''
  );
  const [brlManualDraft, setBrlManualDraft] = useState(
    rates.manualBrlOverride ? String(rates.manualBrlOverride) : ''
  );

  const conversion = useMemo(() => {
    const val = parseFloat(inputAmount.replace(',', '.')) || 0;
    if (inputCurrency === 'USD') return convertFromUsd(val, rates);
    if (inputCurrency === 'VES') return convertFromVes(val, rates);
    return convertFromBrl(val, rates);
  }, [inputAmount, inputCurrency, rates]);

  if (!canView) {
    return (
      <div className="p-6 text-center space-y-2">
        <Lock className="w-8 h-8 text-red-400 mx-auto" />
        <h1 className="font-display font-bold text-[17px] text-white">Acceso restringido</h1>
        <p className="text-[12px] text-zinc-400">
          Las tasas internas y fórmulas solo están disponibles para Gerente, Admin y Developer.
        </p>
      </div>
    );
  }

  const activeVes = getActiveVesRate(rates);
  const activeUsdtBrl = getActiveUsdtBrlRate(rates);
  const lastSync = rates.fetchedAt
    ? new Date(rates.fetchedAt).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })
    : 'Sin sincronizar';

  return (
    <div className="px-3.5 py-3.5 space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-red-400" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-red-400">
              Solo Dashboard Interno
            </span>
          </div>
          <h1 className="font-display font-bold text-[20px] text-white leading-tight mt-0.5">
            Tasas BRL/USDT & VEN
          </h1>
          <p className="text-[10.5px] text-zinc-400">Última sincronización: {lastSync}</p>
        </div>

        <button
          onClick={() => void updateRatesNow()}
          disabled={ratesLoading}
          className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-60 text-white text-[11px] font-bold flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${ratesLoading ? 'animate-spin' : ''}`} />
          Sincronizar
        </button>
      </div>

      {/* Cards de APIs */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              USDT / BRL
            </span>
            {rates.isLiveBrl ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
            )}
          </div>
          <div className="font-display font-bold text-[21px] text-emerald-400 mt-1">
            R$ {activeUsdtBrl.toFixed(4)}
          </div>
          <div className="text-[9.5px] text-zinc-500 mt-0.5 truncate">
            {rates.manualBrlOverride ? 'Valor manual' : rates.brlSource}
          </div>
        </div>

        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Dólar API VEN
            </span>
            {rates.isLiveVes ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
            )}
          </div>
          <div className="font-display font-bold text-[21px] text-white mt-1">
            Bs. {activeVes.toFixed(2)}
          </div>
          <div className="text-[9.5px] text-zinc-500 mt-0.5 truncate">
            {rates.manualVesOverride
              ? 'Valor manual'
              : `${rates.vesSource} (${rates.venMode === 'oficial' ? 'BCV' : 'Paralelo'})`}
          </div>
        </div>
      </div>

      {/* Selector Oficial / Paralelo */}
      <div className="grid grid-cols-2 gap-1.5 bg-zinc-900 border border-zinc-800 rounded-xl p-1">
        <button
          disabled={!canEdit}
          onClick={() => setVenMode('oficial')}
          className={`py-2 rounded-lg text-[11px] font-bold transition-all ${
            rates.venMode === 'oficial'
              ? 'bg-red-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          BCV Oficial ({rates.vesOficial.toFixed(2)})
        </button>
        <button
          disabled={!canEdit}
          onClick={() => setVenMode('paralelo')}
          className={`py-2 rounded-lg text-[11px] font-bold transition-all ${
            rates.venMode === 'paralelo'
              ? 'bg-red-600 text-white'
              : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Paralelo ({rates.vesParalelo.toFixed(2)})
        </button>
      </div>

      {/* Fórmula */}
      <div className="rounded-2xl bg-red-950/25 border border-red-500/35 p-3.5 space-y-1.5">
        <div className="text-[10px] font-bold uppercase tracking-widest text-red-400">
          Fórmula interna de conversión
        </div>
        <div className="font-mono text-[11.5px] text-zinc-100 bg-black/50 rounded-xl px-3 py-2 border border-red-500/20">
          Bs. = (BRL ÷ <span className="text-red-400 font-bold">{rates.divisor}</span>) ×{' '}
          <span className="text-emerald-400 font-bold">{activeVes.toFixed(2)}</span>
        </div>
        <div className="font-mono text-[11px] text-zinc-300 bg-black/50 rounded-xl px-3 py-2 border border-zinc-800">
          USDT ($) = BRL ÷ <span className="text-emerald-400 font-bold">{activeUsdtBrl.toFixed(4)}</span>
        </div>
      </div>

      {/* Convertidor interactivo */}
      <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
          Calculadora interna
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            value={inputAmount}
            onChange={(e) => setInputAmount(e.target.value)}
            className="flex-1 rounded-xl bg-black/60 border border-zinc-700 px-3 py-2 text-[15px] font-display font-bold text-white focus:outline-none focus:border-red-500"
          />
          <select
            value={inputCurrency}
            onChange={(e) => setInputCurrency(e.target.value as CurrencyCode)}
            className="rounded-xl bg-zinc-800 border border-zinc-700 px-3 py-2 text-[12px] font-bold text-white"
          >
            <option value="BRL">R$ BRL</option>
            <option value="USD">$ USDT</option>
            <option value="VES">Bs. VES</option>
          </select>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-black/45 border border-zinc-800 p-2">
            <div className="text-[9.5px] text-zinc-500">Reais</div>
            <div className="text-[12px] font-bold text-white mt-0.5 truncate">{formatBrl(conversion.brl)}</div>
          </div>
          <div className="rounded-xl bg-black/45 border border-zinc-800 p-2">
            <div className="text-[9.5px] text-zinc-500">USDT / USD</div>
            <div className="text-[12px] font-bold text-emerald-400 mt-0.5 truncate">{formatUsd(conversion.usd)}</div>
          </div>
          <div className="rounded-xl bg-black/45 border border-zinc-800 p-2">
            <div className="text-[9.5px] text-zinc-500">Bolívares</div>
            <div className="text-[12px] font-bold text-red-400 mt-0.5 truncate">{formatVes(conversion.ves)}</div>
          </div>
        </div>
      </div>

      {/* Edición solo para Admin / Developer */}
      {canEdit ? (
        <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-3">
          <div className="text-[11.5px] font-bold text-white">Parámetros avanzados (Admin/Dev)</div>
          <div className="flex items-center gap-2">
            <label className="text-[11px] text-zinc-400 flex-1">
              Divisor BRL → Bs. (defecto {DEFAULT_DIVISOR})
            </label>
            <input
              type="number"
              step="0.01"
              value={divisorDraft}
              onChange={(e) => setDivisorDraft(e.target.value)}
              className="w-20 rounded-lg bg-black/60 border border-zinc-700 px-2 py-1 text-[12px] text-white text-right"
            />
            <button
              onClick={() => {
                const n = parseFloat(divisorDraft.replace(',', '.'));
                if (n > 0) setDivisor(n);
              }}
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold"
            >
              Fijar
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-zinc-500 block mb-1">Bs./USD manual</label>
              <input
                type="number"
                step="0.01"
                placeholder="Automático API"
                value={vesManualDraft}
                onChange={(e) => setVesManualDraft(e.target.value)}
                className="w-full rounded-lg bg-black/60 border border-zinc-700 px-2 py-1.5 text-[12px] text-white"
              />
            </div>
            <div>
              <label className="text-[10px] text-zinc-500 block mb-1">BRL/USDT manual</label>
              <input
                type="number"
                step="0.0001"
                placeholder="Automático API"
                value={brlManualDraft}
                onChange={(e) => setBrlManualDraft(e.target.value)}
                className="w-full rounded-lg bg-black/60 border border-zinc-700 px-2 py-1.5 text-[12px] text-white"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                const v = parseFloat(vesManualDraft.replace(',', '.'));
                const b = parseFloat(brlManualDraft.replace(',', '.'));
                setManualVesOverride(v > 0 ? v : null);
                setManualBrlOverride(b > 0 ? b : null);
              }}
              className="flex-1 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-[11.5px] font-bold"
            >
              Aplicar manual
            </button>
            <button
              onClick={() => {
                setDivisorDraft(String(DEFAULT_DIVISOR));
                setVesManualDraft('');
                setBrlManualDraft('');
                void resetRatesToApi();
              }}
              className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 text-[11.5px] font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Auto API
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 px-3 py-2.5 text-[11px] text-zinc-400">
          Modo <strong>solo lectura</strong> para el rol {roleConfig.label}. Solo Admin y Developer pueden modificar tasas o el divisor.
        </div>
      )}
    </div>
  );
};
