import React from 'react';
import { useApp } from '../context/app-context';
import { isInQueue } from '../lib/queue';
import { SCREEN_ICONS } from './screenIcons';

export const BottomNav: React.FC = () => {
  const { roleConfig, activeScreen, navigate, unreadCount, cartCount, data, today } = useApp();

  const items = roleConfig.bottomNav;
  const colsClass = items.length === 4 ? 'grid-cols-4' : 'grid-cols-5';
  const queueCount = data.bookings.filter((b) => isInQueue(b, today)).length;

  return (
    <nav aria-label="Navegación principal" className="sticky bottom-0 z-30 bg-[#0A0A0D]/95 backdrop-blur-md border-t border-zinc-800/90 px-1.5 pb-[calc(0.35rem+var(--safe-bottom))] pt-1">
      <div className={`grid ${colsClass} gap-0.5`}>
        {items.map(({ id, label }) => {
          const Icon = SCREEN_ICONS[id];
          const active = activeScreen === id;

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
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all ${
                active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {active && (
                <span className="absolute -top-1 w-7 h-0.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.9)]" />
              )}
              <div className="relative">
                <Icon className={`w-[19px] h-[19px] ${active ? 'text-red-500' : ''}`} />
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-[10.5px] font-bold text-white flex items-center justify-center border border-[#0A0A0D]">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10.5px] mt-1 font-medium tracking-tight truncate max-w-full px-0.5 ${
                  active ? 'text-zinc-100' : 'text-zinc-500'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
