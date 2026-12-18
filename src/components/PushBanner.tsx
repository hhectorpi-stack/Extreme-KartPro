import React from 'react';
import { BellRing, X } from 'lucide-react';
import { useApp } from '../context/app-context';

export const PushBanner: React.FC = () => {
  const { banner: activeBanner, dismissBanner, navigate } = useApp();

  if (!activeBanner) return null;

  const isReady = activeBanner.category === 'vehiculo_listo';

  return (
    <div
      className="fixed top-3 left-1/2 z-50 w-[min(92vw,390px)] animate-push-in"
      role="status"
      aria-live="polite"
    >
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            dismissBanner();
            navigate('mensajes');
          }
        }}
        onClick={() => {
          dismissBanner();
          navigate('mensajes');
        }}
        className={`cursor-pointer rounded-2xl border p-3 shadow-2xl backdrop-blur-xl flex items-start gap-2.5 ${
          isReady
            ? 'bg-zinc-950/95 border-red-500/70 shadow-[0_12px_36px_rgba(220,38,38,0.4)]'
            : 'bg-zinc-950/95 border-zinc-700/80'
        }`}
      >
        <div
          className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
            isReady ? 'bg-red-600 text-white' : 'bg-zinc-800 text-red-400'
          }`}
        >
          <BellRing className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-widest text-red-400">
              Extreme Kart Pro · Ahora
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                dismissBanner();
              }}
              aria-label="Cerrar aviso"
              className="text-zinc-500 hover:text-zinc-200 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[13px] font-semibold text-white leading-snug mt-0.5">
            {activeBanner.title}
          </p>
          <p className="text-[12px] text-zinc-300 leading-snug mt-0.5 line-clamp-2">
            {activeBanner.body}
          </p>
        </div>
      </div>
    </div>
  );
};
