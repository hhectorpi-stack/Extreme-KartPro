import React from 'react';
import { useApp } from '../context/app-context';
import { IconBell, IconMenu } from './icons/PremiumIcons';

export const AppHeader: React.FC = () => {
  const { role, roleConfig, unreadCount, navigate, setSidebarOpen, storageOk, server, presentation, webPanel } = useApp();
  const offline = server.enabled && !presentation && !server.online;

  return (
    <header className="relative z-30 shrink-0 bg-[#09090B]/95 backdrop-blur-md border-b border-zinc-800/80 px-3 pt-[calc(0.6rem+var(--safe-top))] pb-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          {!webPanel && (
            <button
              onClick={() => setSidebarOpen(true)}
              data-tour="menu-button"
              aria-label="Abrir menú"
              className="h-9 w-9 rounded-xl bg-zinc-900 border border-zinc-800 hover:border-red-500/45 flex items-center justify-center text-zinc-200 shrink-0 transition-colors"
            >
              <IconMenu className="w-[18px] h-[18px]" />
            </button>
          )}

          <button
            onClick={() => navigate(roleConfig.defaultScreen)}
            aria-label="Ir al inicio"
            className="min-w-0 text-left active:opacity-80 transition-opacity"
          >
            {!webPanel && (
              <span className="block font-display font-bold italic text-[14px] leading-none tracking-wide text-zinc-100 truncate">
                EXTREME KART <span className="text-red-500">PRO</span>
              </span>
            )}
            {role === 'cliente' ? (
              <span className="block text-[10.5px] uppercase tracking-[0.14em] text-zinc-400 truncate mt-1">De la mano de Dios</span>
            ) : (
              <span className={`inline-block text-[10.5px] font-bold uppercase tracking-wider px-1.5 py-px rounded border ${webPanel ? '' : 'mt-1'} ${roleConfig.badgeClass}`}>
                {roleConfig.label}
              </span>
            )}
          </button>
        </div>

        <button
          onClick={() => navigate('mensajes')}
          aria-label={unreadCount > 0 ? `Mensajes: ${unreadCount} sin leer` : 'Mensajes'}
          className="relative h-9 w-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-200 hover:border-red-500/50 hover:text-white transition-colors shrink-0"
        >
          <IconBell className="w-[18px] h-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10.5px] font-bold flex items-center justify-center border border-[#09090B]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </div>
      {offline && (
        <p role="status" className="mt-2 rounded-lg bg-amber-500/10 border border-amber-500/40 px-2.5 py-1.5 text-[11px] text-amber-200">
          Sin conexión con el servidor.{server.pending > 0 ? ` ${server.pending} cambio(s) se enviarán al volver la señal.` : ' Se muestran los últimos datos recibidos.'}
        </p>
      )}
      {!storageOk && (
        <p role="alert" className="mt-2 rounded-lg bg-amber-500/10 border border-amber-500/40 px-2.5 py-1.5 text-[11px] text-amber-200">
          Este navegador no deja guardar datos (¿modo privado?). Los cambios se perderán al cerrar.
        </p>
      )}
    </header>
  );
};
