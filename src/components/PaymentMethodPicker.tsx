import React from 'react';
import { PAYMENT_METHODS } from '../data/catalog';
import type { PaymentMethod } from '../types';

interface Props {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  label?: string;
}

export const PaymentMethodPicker: React.FC<Props> = ({ value, onChange, label = 'Método de pago' }) => (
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
  </fieldset>
);
