import React from 'react';
import { Bell, Menu } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { CurrencyCode } from '../types';

const CURRENCIES: Array<{ code: CurrencyCode; label: string }> = [
  { code: 'BRL', label: 'R$' },
  { code: 'USD', label: '$' },
  { code: 'VES', label: 'Bs' },
];

export const AppHeader: React.FC = () => {
  const {
    role,
    roleConfig,
    displayCurrency,
    setDisplayCurrency,
    unreadCount,
    setActiveScreen,
    setSidebarOpen,
  } = useApp();

  return (
    <header className="sticky top-0 z-30 bg-[#09090B]/95 backdrop-blur-md border-b border-zinc-800/80 px-3 pt-[calc(0.6rem+var(--safe-top))] pb-2.5">
      <div className="flex items-center justify-between gap-2">
        {/* Menú hamburguesa + marca */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
            className="h-9 w-9 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/45 flex items-center justify-center text-zinc-200 shrink-0 transition-colors"
          >
            <Menu className="w-4 h-4" />
          </button>

          <button
            onClick={() => setActiveScreen(roleConfig.defaultScreen)}
            className="flex items-center gap-2 min-w-0 text-left active:opacity-80 transition-opacity"
          >
            <div className="h-8 w-10 rounded-lg overflow-hidden bg-black border border-red-600/40 shrink-0 shadow-[0_0_12px_rgba(220,38,38,0.22)]">
              <img
                src="/images/logo-dark.jpeg"
                alt="Extreme Kart Pro"
                className="w-full h-full object-cover scale-105"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-bold italic text-[13px] leading-none tracking-wide text-zinc-100 truncate">
                  EXTREME KART <span className="text-red-500">PRO</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                {role === 'cliente' ? (
                  <span className="text-[9px] uppercase tracking-[0.14em] text-zinc-400 truncate">
                    De la mano de Dios
                  </span>
                ) : (
                  <span
                    className={`text-[8.5px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded border ${roleConfig.badgeClass}`}
                  >
                    {roleConfig.label}
                  </span>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Selector de moneda (sin exponer tasas internas) + notificaciones */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div
            className="flex items-center rounded-lg bg-zinc-900 border border-zinc-800 p-0.5"
            role="group"
            aria-label="Moneda de visualización"
          >
            {CURRENCIES.map((c) => {
              const active = displayCurrency === c.code;
              return (
                <button
                  key={c.code}
                  onClick={() => setDisplayCurrency(c.code)}
                  className={`px-1.5 py-1 rounded-md text-[10px] font-bold transition-all ${
                    active
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setActiveScreen('mensajes')}
            aria-label="Mensajes y notificaciones"
            className="relative h-8 w-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:border-red-500/50 hover:text-white transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center border border-[#09090B]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
