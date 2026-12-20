import React, { useEffect } from 'react';
import { ChevronRight, LogIn, LogOut, X } from 'lucide-react';
import { useApp } from '../context/app-context';
import { IconPresentation, IconScan } from './icons/PremiumIcons';
import { SCREEN_ICONS } from './screenIcons';
import { phoneMenu } from '../data/navigation';
import { assetUrl } from '../lib/assetUrl';

export const SidebarDrawer: React.FC = () => {
  const {
    sidebarOpen,
    setSidebarOpen,
    roleConfig,
    session,
    isStaff,
    me,
    activeScreen,
    navigate,
    unreadCount,
    cartCount,
    setLoginOpen,
    logout,
    setScannerOpen,
    can,
    startPresentation,
    presentation,
    screens,
    fullTools,
  } = useApp();
  // El personal ve aquí solo lo que no está en la barra de abajo; el cliente, todo.
  const items = isStaff ? phoneMenu(roleConfig, screens) : roleConfig.sidebarScreens.filter(({ id }) => screens.has(id));

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sidebarOpen, setSidebarOpen]);

  if (!sidebarOpen) return null;

  return (
    <div className="absolute inset-0 z-50 flex">
      <div onClick={() => setSidebarOpen(false)} className="flex-1 bg-black/75 backdrop-blur-sm" aria-hidden="true" />

      <aside
        aria-label="Menú"
        className="absolute left-0 top-0 bottom-0 w-[84%] max-w-[320px] bg-[#0D0D11] border-r border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="carbon-surface p-4 pt-[calc(1rem+var(--safe-top))] border-b border-zinc-800/90 relative">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-11 w-14 rounded-xl overflow-hidden bg-black border border-red-600/45 shrink-0">
                <img src={assetUrl('/images/logo-dark.jpeg')} alt="" className="w-full h-full object-cover" />
              </div>
              <div>
                <div className="font-display font-bold italic text-[15px] text-white leading-tight">
                  EXTREME KART <span className="text-red-500">PRO</span>
                </div>
                <div className="text-[11px] text-zinc-400 mt-0.5">De la mano de Dios</div>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              aria-label="Cerrar menú"
              className="h-9 w-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-zinc-800/70 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13px] font-bold text-white truncate">
                {session.loggedIn ? session.name : 'Invitado'}
              </div>
              {!isStaff && (
                <div className="text-[11px] text-zinc-400 truncate">{me ? `ID ${me.id}` : 'Entra para ver tu tarjeta'}</div>
              )}
            </div>
            {isStaff && (
              <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase tracking-wider border shrink-0 ${roleConfig.badgeClass}`}>
                {roleConfig.shortLabel}
              </span>
            )}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-4" aria-label="Secciones">
          <div className="space-y-1">
            {items.map(({ id, label }) => {
              const Icon = SCREEN_ICONS[id];
              const active = activeScreen === id;
              const badge = id === 'mensajes' ? unreadCount : id === 'tienda' ? cartCount : 0;
              return (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 ${isStaff ? 'py-3.5 text-[14px]' : 'py-2.5 text-[13px]'} rounded-xl font-medium transition-all ${
                    active ? 'bg-red-600/20 text-white border border-red-500/40' : 'text-zinc-300 hover:bg-zinc-900 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-red-400' : 'text-zinc-500'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {badge > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10.5px] font-bold">{badge}</span>
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            {!fullTools && roleConfig.permissions.canViewDashboard && (
              <p className="px-3 pb-1 text-[12px] leading-snug text-zinc-500">Para precios, tasas y ajustes, entra desde una computadora.</p>
            )}
            {session.loggedIn && !presentation && (
              <button
                onClick={startPresentation}
                className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-red-950/70 to-zinc-900 border border-red-500/35 hover:border-red-400/60 text-[12px] font-bold text-white flex items-center justify-center gap-2"
              >
                <IconPresentation className="w-[18px] h-[18px] text-red-400" />
                Presentación guiada de la app
              </button>
            )}
            {can('canUseScanner') && (
              <button
                onClick={() => {
                  setSidebarOpen(false);
                  setScannerOpen(true);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-[12px] font-bold text-zinc-200 flex items-center justify-center gap-2"
              >
                <IconScan className="w-[18px] h-[18px] text-emerald-400" />
                Escáner de IDs, placas y códigos
              </button>
            )}

            {session.loggedIn ? (
              <button
                onClick={logout}
                className="w-full py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[12px] font-semibold text-zinc-300 hover:text-red-300 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Cerrar sesión
              </button>
            ) : (
              <button
                onClick={() => {
                  setSidebarOpen(false);
                  setLoginOpen(true);
                }}
                className="w-full py-2.5 rounded-xl bg-red-600 text-[12px] font-bold text-white flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                Entrar
              </button>
            )}
          </div>
        </nav>
      </aside>
    </div>
  );
};
