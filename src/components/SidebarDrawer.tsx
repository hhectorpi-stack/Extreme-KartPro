import React from 'react';
import {
  Award,
  BellRing,
  CalendarClock,
  ChevronRight,
  Clock,
  History,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  QrCode,
  Shield,
  ShoppingBag,
  Sparkles,
  Terminal,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ROLE_CONFIGS, ROLE_ORDER } from '../data/roles';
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

export const SidebarDrawer: React.FC = () => {
  const {
    sidebarOpen,
    setSidebarOpen,
    role,
    roleConfig,
    setRole,
    activeScreen,
    setActiveScreen,
    customer,
    unreadCount,
    cartCount,
    pushPermission,
    enablePushNotifications,
    authSession,
    setAuthModalOpen,
    logoutSession,
    setQrModalOpen,
  } = useApp();

  if (!sidebarOpen) return null;

  const navigate = (screen: ScreenId) => {
    setActiveScreen(screen);
    setSidebarOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        onClick={() => setSidebarOpen(false)}
        className="flex-1 bg-black/75 backdrop-blur-sm"
      />

      {/* Drawer lateral */}
      <aside className="absolute left-0 top-0 bottom-0 w-[84%] max-w-[320px] bg-[#0D0D11] border-r border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="carbon-surface p-4 border-b border-zinc-800/90 relative">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-11 w-14 rounded-xl overflow-hidden bg-black border border-red-600/45 shrink-0">
                <img
                  src="/images/logo-dark.jpeg"
                  alt="Extreme Kart Pro"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="font-display font-bold italic text-[14px] text-white leading-tight">
                  EXTREME KART <span className="text-red-500">PRO</span>
                </div>
                <div className="text-[10px] text-zinc-400 mt-0.5">De la mano de Dios</div>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              aria-label="Cerrar menú"
              className="h-8 w-8 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Usuario / Rol actual */}
          <div className="mt-3 pt-3 border-t border-zinc-800/70 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[12.5px] font-bold text-white truncate">
                {role === 'cliente' ? customer.name : `Sesión ${roleConfig.label}`}
              </div>
              <div className="text-[10px] text-zinc-400 truncate">
                {role === 'cliente'
                  ? `Nivel ${customer.tier} · ${customer.points} pts`
                  : roleConfig.description}
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border shrink-0 ${roleConfig.badgeClass}`}
            >
              {roleConfig.shortLabel}
            </span>
          </div>
        </div>

        {/* Navegación del rol */}
        <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-4">
          <div className="space-y-1">
            <div className="px-2 pb-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-zinc-500">
              Navegación · {roleConfig.label}
            </div>
            {roleConfig.sidebarScreens.map(({ id, label }) => {
              const Icon = ICON_MAP[id];
              const active = activeScreen === id;
              const badge =
                id === 'mensajes' && unreadCount > 0
                  ? unreadCount
                  : id === 'tienda' && cartCount > 0
                  ? cartCount
                  : 0;

              return (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[12.5px] font-medium transition-all ${
                    active
                      ? 'bg-red-600/20 text-white border border-red-500/40'
                      : 'text-zinc-300 hover:bg-zinc-900 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-red-400' : 'text-zinc-500'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold">
                      {badge}
                    </span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Push quick status */}
          <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BellRing
                className={`w-4 h-4 shrink-0 ${
                  pushPermission === 'granted' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white truncate">
                  {pushPermission === 'granted' ? 'Push activo' : 'Activar Push'}
                </div>
                <div className="text-[9.5px] text-zinc-500 truncate">Aviso de vehículo listo</div>
              </div>
            </div>
            {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
              <button
                onClick={() => void enablePushNotifications()}
                className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold shrink-0"
              >
                Permitir
              </button>
            )}
          </div>

          {/* Herramientas rápidas: Escáner QR + Login/Logout */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                setSidebarOpen(false);
                setQrModalOpen(true);
              }}
              className="py-2 px-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-[11px] font-bold text-zinc-200 flex items-center justify-center gap-1.5"
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-400" />
              Escáner QR
            </button>
            {authSession.loggedIn ? (
              <button
                onClick={() => {
                  setSidebarOpen(false);
                  setAuthModalOpen(true);
                }}
                className="py-2 px-2.5 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-[11px] font-bold text-zinc-200 flex items-center justify-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5 text-sky-400" />
                Sesión
              </button>
            ) : (
              <button
                onClick={() => {
                  setSidebarOpen(false);
                  setAuthModalOpen(true);
                }}
                className="py-2 px-2.5 rounded-xl bg-red-600 text-[11px] font-bold text-white flex items-center justify-center gap-1.5"
              >
                <LogIn className="w-3.5 h-3.5" />
                Entrar
              </button>
            )}
          </div>

          {authSession.loggedIn && (
            <button
              onClick={logoutSession}
              className="w-full py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[10.5px] font-semibold text-zinc-400 hover:text-red-300 flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Cerrar sesión ({authSession.name})
            </button>
          )}

          {/* Selector de rol demo */}
          <div className="space-y-1.5 pt-2 border-t border-zinc-800/80">
            <div className="px-2 flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-zinc-500">
              <UserCog className="w-3.5 h-3.5 text-red-400" />
              Cambiar vista por rol (Demo)
            </div>
            <div className="grid grid-cols-1 gap-1">
              {ROLE_ORDER.map((rId) => {
                const cfg = ROLE_CONFIGS[rId];
                const isCurrent = role === rId;
                return (
                  <button
                    key={rId}
                    onClick={() => setRole(rId)}
                    className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between transition-all ${
                      isCurrent
                        ? 'bg-zinc-900 border-red-500/50 text-white'
                        : 'bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    <span className="text-[11.5px] font-bold">{cfg.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold uppercase border ${cfg.badgeClass}`}
                    >
                      {isCurrent ? 'Activo' : 'Entrar'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
