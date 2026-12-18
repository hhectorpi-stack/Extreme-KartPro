import React from 'react';
import { formatBrl } from '../services/currencyService';

interface PriceDisplayProps {
  priceBrl: number;
  align?: 'left' | 'right';
  size?: 'sm' | 'md' | 'lg';
}

/** Los precios se muestran solo en reales; $ y Bs. aparecen en caja al elegir el método de pago. */
export const PriceDisplay: React.FC<PriceDisplayProps> = ({ priceBrl, align = 'right', size = 'md' }) => {
  const cls =
    size === 'lg'
      ? 'text-[22px] font-display font-bold tracking-tight text-white'
      : size === 'sm'
        ? 'text-[14px] font-display font-bold text-white'
        : 'text-[17px] font-display font-bold text-white';
  return (
    <div className={align === 'right' ? 'text-right' : 'text-left'}>
      <div className={`${cls} leading-none`}>{formatBrl(priceBrl)}</div>
    </div>
  );
};
