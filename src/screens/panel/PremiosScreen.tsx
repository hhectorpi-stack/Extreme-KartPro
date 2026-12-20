import React from 'react';
import { IconGift } from '../../components/icons/PremiumIcons';
import { FlashMessage } from '../../components/ui';
import { useApp } from '../../context/app-context';
import { useFlash } from '../../hooks/useFlash';

/** Premios: la función se enciende o apaga para todo el negocio. Solo en la web. */
export const PremiosScreen: React.FC = () => {
  const { data, setRewardsEnabled, navigate } = useApp();
  const { flash, report } = useFlash();
  const on = data.features.rewards;

  return (
    <div className="px-3.5 py-3.5 space-y-3">
      <h1 className="font-display font-bold text-[20px] text-white leading-tight">Premios</h1>
      <div className="rounded-2xl bg-[#121216] border border-zinc-800 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${on ? 'bg-pink-500/15 border-pink-500/35 text-pink-300' : 'bg-zinc-800 border-zinc-700 text-zinc-300'}`}>
              <IconGift className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold text-white">Canje de premios</div>
              <div className={`text-[11.5px] font-semibold ${on ? 'text-emerald-400' : 'text-zinc-500'}`}>{on ? 'Encendido' : 'Apagado'}</div>
            </div>
          </div>
          <button
            role="switch"
            aria-checked={on}
            aria-label="Encender o apagar los premios"
            onClick={() => report(setRewardsEnabled(!on), on ? 'Premios apagados.' : 'Premios encendidos.')}
            className={`relative h-7 w-12 rounded-full border transition-colors shrink-0 ${on ? 'bg-emerald-600 border-emerald-500' : 'bg-zinc-800 border-zinc-700'}`}
          >
            <span className={`absolute top-0.5 h-[22px] w-[22px] rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        </div>
        <p className="text-[12px] text-zinc-400 leading-snug">
          {on
            ? 'Los clientes ven la pantalla «Premios» y pueden canjear sus puntos. Los códigos se validan con el escáner.'
            : 'Mientras esté apagado, los clientes no ven puntos ni premios. La tarjeta de sellos (10 sellos = 1 lavado gratis) sigue funcionando igual.'}
        </p>
        {on && (
          <button onClick={() => navigate('fidelidad')} className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-[12.5px] font-bold text-zinc-100">
            Ver premios
          </button>
        )}
        <FlashMessage flash={flash} />
      </div>
    </div>
  );
};
