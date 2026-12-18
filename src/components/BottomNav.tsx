import React from 'react';
import { useApp } from '../context/app-context';
import { isInQueue } from '../lib/queue';
import { SCREEN_ICONS } from './screenIcons';

const CENTER = 2;

/**
 * Barra inferior: cinco accesos del rol y, al centro, el botón principal más
 * grande (Reservar para clientes, Panel para el personal).
 */
export const BottomNav: React.FC = () => {
  const { roleConfig, activeScreen, navigate, unreadCount, cartCount, data, today, screens } = useApp();

  const items = roleConfig.bottomNav.filter((item) => screens.has(item.id));
  const queueCount = data.bookings.filter((b) => isInQueue(b, today)).length;
  const center = items.length === 5 ? CENTER : -1;

  return (
    <nav
      aria-label="Navegación principal"
      data-tour="bottom-nav"
      className="relative z-30 shrink-0 bg-[#0A0A0D]/95 backdrop-blur-md border-t border-zinc-800/90 px-1.5 pb-[calc(0.4rem+var(--safe-bottom))] pt-1"
    >
      <div className="grid grid-cols-5 items-end">
        {items.map(({ id, label }, idx) => {
          const Icon = SCREEN_ICONS[id];
          const active = activeScreen === id;

          if (idx === center) {
            return (
              <button
                key={id}
                onClick={() => navigate(id)}
                aria-current={active ? 'page' : undefined}
                data-tour="nav-center"
                className="group relative -mt-8 flex flex-col items-center"
              >
                <span
                  className={`h-[60px] w-[60px] rounded-full flex items-center justify-center text-white ring-[5px] ring-[#0A0A0D] transition-transform group-active:scale-95 bg-[radial-gradient(circle_at_30%_25%,#f87171,#dc2626_55%,#991b1b)] ${
                    active
                      ? 'shadow-[0_0_0_2px_rgba(248,113,113,0.55),0_12px_28px_-6px_rgba(220,38,38,0.95)]'
                      : 'shadow-[0_12px_26px_-8px_rgba(220,38,38,0.85)]'
                  }`}
                >
                  <Icon className="w-[28px] h-[28px]" />
                </span>
                <span className={`text-[11px] mt-1 font-bold tracking-tight ${active ? 'text-white' : 'text-zinc-300'}`}>{label}</span>
              </button>
            );
          }

          const badge =
            id === 'mensajes' && unreadCount > 0
              ? unreadCount
              : id === 'tienda' && cartCount > 0
                ? cartCount
                : id === 'cola' && queueCount > 0
                  ? queueCount
                  : 0;

          return (
            <button
              key={id}
              onClick={() => navigate(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
                active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {active && <span className="absolute -top-1 w-7 h-0.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)]" />}
              <div className="relative">
                <Icon className={`w-[22px] h-[22px] ${active ? 'text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.55)]' : ''}`} />
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-[10.5px] font-bold text-white flex items-center justify-center border border-[#0A0A0D]">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <span className={`text-[10.5px] mt-1 font-medium tracking-tight truncate max-w-full px-0.5 ${active ? 'text-zinc-100' : 'text-zinc-500'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
