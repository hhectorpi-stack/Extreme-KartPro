import React from 'react';
import { LogOut } from 'lucide-react';
import { useApp } from '../context/app-context';
import { webMenu } from '../data/navigation';
import { assetUrl } from '../lib/assetUrl';
import { IconPresentation, IconScan } from './icons/PremiumIcons';
import { SCREEN_ICONS } from './screenIcons';

const ITEM = 'w-full flex items-center gap-2.5 px-3 h-8 rounded-lg text-[13px] font-medium text-left transition-colors';
const ACTION = 'h-12 rounded-lg flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-zinc-400 hover:bg-zinc-900 hover:text-white transition-colors';

/** Menú lateral fijo del personal en la web de computadora: todas las herramientas, por grupos. */
export const WebSidebar: React.FC = () => {
  const { roleConfig, screens, activeScreen, navigate, session, unreadCount, can, setScannerOpen, startPresentation, logout } = useApp();

  return (
    <aside aria-label="Menú" className="w-[232px] shrink-0 bg-[#0D0D11] border-r border-zinc-800 flex flex-col no-print">
      <div className="p-4 border-b border-zinc-800 flex items-center gap-2.5">
        <div className="h-10 w-12 rounded-lg overflow-hidden bg-black border border-red-600/45 shrink-0">
          <img src={assetUrl('/images/logo-dark.jpeg')} alt="" className="w-full h-full object-cover" />
        </div>
        <div className="min-w-0">
          <div className="font-display font-bold italic text-[13.5px] text-white leading-tight whitespace-nowrap">
            EXTREME KART <span className="text-red-500">PRO</span>
          </div>
          <div className="text-[11.5px] text-zinc-400 truncate mt-0.5">{session.name}</div>
        </div>
      </div>

      <nav aria-label="Secciones" className="flex-1 overflow-y-auto p-3 space-y-3 [scrollbar-width:thin] [scrollbar-color:#3f3f46_transparent]">
        {webMenu(roleConfig, screens).map((group) => (
          <div key={group.title ?? 'principal'} className="space-y-0.5">
            {group.title && <h2 className="px-3 pb-1 text-[11px] font-semibold text-zinc-500">{group.title}</h2>}
            {group.items.map(({ id, label }) => {
              const Icon = SCREEN_ICONS[id];
              const active = activeScreen === id;
              return (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`${ITEM} ${active ? 'bg-red-600/20 text-white' : 'text-zinc-300 hover:bg-zinc-900'}`}
                >
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-red-400' : 'text-zinc-500'}`} />
                  <span className="truncate flex-1">{label}</span>
                  {id === 'mensajes' && unreadCount > 0 && (
                    <span className="px-1.5 rounded-full bg-red-600 text-white text-[10.5px] leading-[18px] font-bold">{unreadCount}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-2 border-t border-zinc-800 grid grid-cols-3 gap-1">
        {can('canUseScanner') && (
          <button onClick={() => setScannerOpen(true)} className={ACTION}>
            <IconScan className="w-[18px] h-[18px]" />
            Escáner
          </button>
        )}
        <button onClick={startPresentation} aria-label="Presentación guiada" className={ACTION}>
          <IconPresentation className="w-[18px] h-[18px]" />
          Presentar
        </button>
        <button onClick={logout} aria-label="Cerrar sesión" className={ACTION}>
          <LogOut className="w-[18px] h-[18px]" />
          Salir
        </button>
      </div>
    </aside>
  );
};
