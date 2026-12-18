import React, { useEffect } from 'react';
import { BellRing, ChevronRight, LogIn, LogOut, ScanLine, X } from 'lucide-react';
import { useApp } from '../context/app-context';
import { SCREEN_ICONS } from './screenIcons';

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
    pushPermission,
    enablePush,
    setLoginOpen,
    logout,
    setScannerOpen,
    can,
  } = useApp();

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
    <div className="fixed inset-0 z-50 flex">
      <div onClick={() => setSidebarOpen(false)} className="flex-1 bg-black/75 backdrop-blur-sm" aria-hidden="true" />

      <aside
        aria-label="Menú"
        className="absolute left-0 top-0 bottom-0 w-[84%] max-w-[320px] bg-[#0D0D11] border-r border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="carbon-surface p-4 pt-[calc(1rem+var(--safe-top))] border-b border-zinc-800/90 relative">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-11 w-14 rounded-xl overflow-hidden bg-black border border-red-600/45 shrink-0">
                <img src="/images/logo-dark.jpeg" alt="" className="w-full h-full object-cover" />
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
              <div className="text-[11px] text-zinc-400 truncate">
                {me ? `${me.id} · Nivel ${me.tier} · ${me.points} pts` : isStaff ? roleConfig.description : 'Entra para ver tu tarjeta'}
              </div>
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
            {roleConfig.sidebarScreens.map(({ id, label }) => {
              const Icon = SCREEN_ICONS[id];
              const active = activeScreen === id;
              const badge = id === 'mensajes' ? unreadCount : id === 'tienda' ? cartCount : 0;
              return (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                    active ? 'bg-red-600/20 text-white border border-red-500/40' : 'text-zinc-300 hover:bg-zinc-900 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-red-400' : 'text-zinc-500'}`} />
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

          <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <BellRing className={`w-4 h-4 shrink-0 ${pushPermission === 'granted' ? 'text-emerald-400' : 'text-amber-400'}`} />
              <div className="min-w-0">
                <div className="text-[12px] font-bold text-white truncate">
                  {pushPermission === 'granted'
                    ? 'Notificaciones activas'
                    : pushPermission === 'unsupported'
                      ? 'Notificaciones no disponibles'
                      : 'Activar notificaciones'}
                </div>
                <div className="text-[11px] text-zinc-500 truncate">Aviso cuando tu vehículo está listo</div>
              </div>
            </div>
            {pushPermission === 'default' && (
              <button onClick={() => void enablePush()} className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold shrink-0">
                Permitir
              </button>
            )}
          </div>

          <div className="space-y-2">
            {can('canUseScanner') && (
              <button
                onClick={() => {
                  setSidebarOpen(false);
                  setScannerOpen(true);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/40 text-[12px] font-bold text-zinc-200 flex items-center justify-center gap-2"
              >
                <ScanLine className="w-4 h-4 text-emerald-400" />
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
