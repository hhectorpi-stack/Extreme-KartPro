import React from 'react';
import { useApp } from '../context/app-context';
import { PAYMENT_METHODS } from '../data/catalog';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';
import type { PaymentMethod } from '../types';

interface Props {
  value: PaymentMethod | null;
  onChange: (method: PaymentMethod) => void;
  label?: string;
  /** Monto en R$: al elegir un método en $ o Bs. se muestra cuánto cobrar en esa moneda. */
  amountBrl?: number;
}

/**
 * Los precios de la app se ven solo en reales. El monto en otra moneda aparece
 * únicamente aquí, en caja, cuando se elige cómo paga el cliente.
 */
export const PaymentMethodPicker: React.FC<Props> = ({ value, onChange, label = 'Método de pago', amountBrl }) => {
  const { rates } = useApp();
  const chosen = PAYMENT_METHODS.find((m) => m.id === value);
  const showCharge = chosen && amountBrl !== undefined && amountBrl > 0;
  const c = showCharge ? convertFromBrl(amountBrl, rates) : null;
  const charge = !c || !chosen ? null : chosen.currency === 'USD' ? formatUsd(c.usd) : chosen.currency === 'VES' ? formatVes(c.ves) : formatBrl(c.brl);

  return (
    <fieldset>
      <legend className="block text-[11px] font-semibold text-zinc-400 mb-1.5">{label}</legend>
      <div className="grid grid-cols-2 gap-1.5">
        {PAYMENT_METHODS.map((m) => {
          const active = value === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(m.id)}
              className={`text-left px-2.5 py-2 rounded-xl border transition-colors ${
                active ? 'bg-red-600/15 border-red-500/60' : 'bg-zinc-950 border-zinc-800 hover:border-zinc-600'
              }`}
            >
              <div className={`text-[12px] font-bold ${active ? 'text-white' : 'text-zinc-300'}`}>{m.label}</div>
              <div className="text-[10.5px] text-zinc-500">{m.hint}</div>
            </button>
          );
        })}
      </div>
      {charge && chosen && (
        <div className="mt-2 rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 flex items-center justify-between gap-2" aria-live="polite">
          <span className="text-[11.5px] text-emerald-200">
            A cobrar en {chosen.label}
            {chosen.currency !== 'BRL' && <span className="block text-[10.5px] text-emerald-300/70">Tasa del día · {formatBrl(amountBrl!)}</span>}
          </span>
          <span className="font-display font-bold text-[17px] text-white">{charge}</span>
        </div>
      )}
    </fieldset>
  );
};
