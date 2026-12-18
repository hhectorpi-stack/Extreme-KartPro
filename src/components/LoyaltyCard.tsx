import React from 'react';
import { Check, Flag, Sparkles } from 'lucide-react';

interface LoyaltyCardProps {
  stamps: number;
  tier?: string;
  compact?: boolean;
  onClick?: () => void;
}

/**
 * Réplica digital fiel a la tarjeta física de Extreme Kart Pro:
 * "ACUMULA 10 LAVADOS Y OBTÉN 1 GRATIS" — "¡GRACIAS POR TU PREFERENCIA!"
 */
export const LoyaltyCard: React.FC<LoyaltyCardProps> = ({
  stamps,
  tier = 'Turbo',
  compact = false,
  onClick,
}) => {
  const slots = Array.from({ length: 10 }, (_, idx) => idx + 1);
  const clamped = Math.max(0, Math.min(10, stamps));
  const remaining = Math.max(0, 10 - clamped);

  return (
    <div
      onClick={onClick}
      className={`carbon-surface led-red-glow relative overflow-hidden rounded-2xl border border-red-600/35 ${
        onClick ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''
      } ${compact ? 'p-3.5' : 'p-4'}`}
    >
      {/* Líneas rojas racing en los bordes */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-red-600/80 via-red-500/20 to-red-600/80" />

      {/* Encabezado */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-display font-bold italic text-[11px] tracking-[0.14em] text-red-400 uppercase">
            Tarjeta de Fidelidad · Nivel {tier}
          </div>
          <h3 className={`font-display font-bold uppercase text-white leading-tight mt-0.5 ${compact ? 'text-[14px]' : 'text-[16px]'}`}>
            Acumula 10 lavados y obtén <span className="text-red-500">1 gratis</span>
          </h3>
        </div>
        <div className="px-2 py-0.5 rounded-full bg-red-600/20 border border-red-500/40 text-[10px] font-bold text-red-300 shrink-0">
          {clamped}/10
        </div>
      </div>

      {/* Grilla 5x2 idéntica a la tarjeta física */}
      <div className={`grid grid-cols-5 gap-2.5 ${compact ? 'mt-3' : 'mt-4'}`}>
        {slots.map((num) => {
          const isFreeSlot = num === 10;
          const isStamped = num <= clamped;

          if (isFreeSlot) {
            return (
              <div
                key={num}
                className={`relative aspect-square rounded-full flex flex-col items-center justify-center border-2 transition-all ${
                  isStamped
                    ? 'bg-red-600 border-white text-white shadow-[0_0_16px_rgba(239,68,68,0.85)]'
                    : 'bg-zinc-900/90 border-dashed border-red-500/70 text-red-400'
                }`}
              >
                <Flag className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                <span className="text-[7.5px] font-display font-bold uppercase tracking-wider leading-none mt-0.5">
                  Gratis
                </span>
              </div>
            );
          }

          return (
            <div
              key={num}
              className={`relative aspect-square rounded-full flex items-center justify-center font-display font-bold transition-all ${
                isStamped
                  ? 'bg-gradient-to-br from-white via-zinc-200 to-zinc-400 text-zinc-950 shadow-[0_0_14px_rgba(255,255,255,0.3)] border-2 border-red-500/80'
                  : 'bg-zinc-900/80 text-zinc-400 border border-zinc-700/80'
              }`}
            >
              {isStamped ? (
                <Check className={compact ? 'w-4 h-4 stroke-[3]' : 'w-5 h-5 stroke-[3]'} />
              ) : (
                <span className={compact ? 'text-[12px]' : 'text-[14px]'}>{num}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Pie de tarjeta */}
      <div className="flex items-center justify-between gap-2 mt-3.5 pt-2.5 border-t border-zinc-800/80">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-red-400">
          <Sparkles className="w-3 h-3" />
          ¡Gracias por tu preferencia!
        </div>
        <span className="text-[10.5px] text-zinc-400 font-medium">
          {remaining === 0 ? '¡Listo para canjear!' : `Faltan ${remaining}`}
        </span>
      </div>
    </div>
  );
};
