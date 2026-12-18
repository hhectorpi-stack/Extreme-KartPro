import React from 'react';
import {
  Award,
  CalendarClock,
  Clock,
  History,
  Home,
  LayoutDashboard,
  MessageSquare,
  Shield,
  ShoppingBag,
  Sparkles,
  Terminal,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ScreenId } from '../types';

const ICON_MAP: Record<ScreenId, React.ComponentType<{ className?: string }>> = {
  inicio: Home,
  servicios: Sparkles,
  reservas: CalendarClock,
  fidelidad: Award,
  mensajes: MessageSquare,
  cola: Clock,
  tienda: ShoppingBag,
  dashboard: LayoutDashboard,
  clientes: Users,
  tasas: TrendingUp,
  roles: Shield,
  sistema: Terminal,
  bitacora: History,
  operaciones: Wallet,
};

export const BottomNav: React.FC = () => {
  const { roleConfig, activeScreen, setActiveScreen, unreadCount, cartCount, bookings } = useApp();

  const items = roleConfig.bottomNav;
  const colsClass = items.length === 4 ? 'grid-cols-4' : 'grid-cols-5';
  const queueCount = bookings.filter((b) => b.stage !== 'entregado').length;

  return (
    <nav className="sticky bottom-0 z-30 bg-[#0A0A0D]/95 backdrop-blur-md border-t border-zinc-800/90 px-1.5 pb-[calc(0.35rem+var(--safe-bottom))] pt-1">
      <div className={`grid ${colsClass} gap-0.5`}>
        {items.map(({ id, label }) => {
          const Icon = ICON_MAP[id];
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
              onClick={() => setActiveScreen(id)}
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
                  <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-red-600 text-[8.5px] font-bold text-white flex items-center justify-center border border-[#0A0A0D]">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] mt-1 font-medium tracking-tight truncate max-w-full px-0.5 ${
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
