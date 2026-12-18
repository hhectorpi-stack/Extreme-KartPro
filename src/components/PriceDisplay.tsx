import React from 'react';
import { useApp } from '../context/app-context';
import { convertFromBrl, formatBrl, formatUsd, formatVes } from '../services/currencyService';

interface PriceDisplayProps {
  priceBrl: number;
  align?: 'left' | 'right';
  size?: 'sm' | 'md' | 'lg';
  compact?: boolean;
}

export const PriceDisplay: React.FC<PriceDisplayProps> = ({
  priceBrl,
  align = 'right',
  size = 'md',
  compact = false,
}) => {
  const { data, rates } = useApp();
  const displayCurrency = data.displayCurrency;
  const c = convertFromBrl(priceBrl, rates);

  const primary =
    displayCurrency === 'USD'
      ? formatUsd(c.usd)
      : displayCurrency === 'VES'
      ? formatVes(c.ves)
      : formatBrl(c.brl);

  const secondaries = [
    displayCurrency !== 'BRL' ? formatBrl(c.brl) : null,
    displayCurrency !== 'USD' ? formatUsd(c.usd) : null,
    displayCurrency !== 'VES' ? formatVes(c.ves) : null,
  ].filter(Boolean) as string[];

  const primaryClass =
    size === 'lg'
      ? 'text-[22px] font-display font-bold tracking-tight text-white'
      : size === 'sm'
      ? 'text-[14px] font-display font-bold text-white'
      : 'text-[17px] font-display font-bold text-white';

  return (
    <div className={align === 'right' ? 'text-right' : 'text-left'}>
      <div className={`${primaryClass} leading-none`}>{primary}</div>
      {!compact && (
        <div
          className={`flex flex-wrap gap-x-2 gap-y-0.5 mt-1 text-[11px] text-zinc-400 font-medium ${
            align === 'right' ? 'justify-end' : 'justify-start'
          }`}
        >
          <span>{secondaries[0]}</span>
          <span className="text-zinc-600">•</span>
          <span>{secondaries[1]}</span>
        </div>
      )}
    </div>
  );
};
