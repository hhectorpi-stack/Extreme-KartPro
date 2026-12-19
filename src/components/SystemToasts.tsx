import React, { useEffect, useState } from 'react';
import { CloudOff, RefreshCw, X } from 'lucide-react';
import { useApp } from '../context/app-context';
import { useAdminInvite } from '../hooks/useAdminInvite';
import { isInstalledApp } from '../lib/install';
import { applyUpdate, subscribeToUpdates } from '../services/swUpdate';
import { IconBell, IconPanel } from './icons/PremiumIcons';

const NOTIF_TOAST_KEY = 'ekp_notif_toast_closed_v1';

function readClosed(): boolean {
  try {
    return localStorage.getItem(NOTIF_TOAST_KEY) === '1';
  } catch {
    return false;
  }
}

const Toast: React.FC<{ icon: React.ReactNode; title: string; body: string; action: string; onAction: () => void; onClose?: () => void }> = ({
  icon,
  title,
  body,
  action,
  onAction,
  onClose,
}) => (
  <div role="status" className="toast-in pointer-events-auto rounded-2xl bg-[#141419]/[0.97] backdrop-blur-md border border-red-500/35 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.95)] p-3 flex items-center gap-3">
    <span className="h-9 w-9 rounded-xl bg-red-600/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">{icon}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-[13px] font-bold text-white leading-tight">{title}</span>
      <span className="block text-[11.5px] text-zinc-400 leading-snug mt-0.5">{body}</span>
    </span>
    <button onClick={onAction} className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[12px] font-bold shrink-0">
      {action}
    </button>
    {onClose && (
      <button onClick={onClose} aria-label="Cerrar aviso" className="h-7 w-7 -mr-1 rounded-lg text-zinc-500 hover:text-white flex items-center justify-center shrink-0">
        <X className="w-4 h-4" />
      </button>
    )}
  </div>
);

/**
 * Avisos del sistema sobre la barra inferior:
 * - Activar notificaciones: solo en la app instalada (PWA o Android) y una sola vez.
 *   En Android el navegador lo convierte en el permiso de notificaciones del sistema.
 * - Hay una versión nueva: botón «Actualizar».
 * - Demo pública: a los 4 minutos de uso, invitación a ver el panel administrativo.
 */
export const SystemToasts: React.FC = () => {
  const { session, pushPermission, enablePush, presentation, serverNotice, dismissServerNotice } = useApp();
  const [updateReady, setUpdateReady] = useState(false);
  const [updateLater, setUpdateLater] = useState(false);
  const [notifClosed, setNotifClosed] = useState(readClosed);
  const [installed] = useState(isInstalledApp);
  const invite = useAdminInvite();

  useEffect(() => subscribeToUpdates(setUpdateReady), []);

  const closeNotif = () => {
    setNotifClosed(true);
    try {
      localStorage.setItem(NOTIF_TOAST_KEY, '1');
    } catch {
      // se volverá a ofrecer la próxima vez
    }
  };

  // Los avisos del servidor (cambio rechazado, sesión vencida) se van solos.
  useEffect(() => {
    if (!serverNotice) return;
    const timer = window.setTimeout(dismissServerNotice, 7000);
    return () => window.clearTimeout(timer);
  }, [serverNotice, dismissServerNotice]);

  const showUpdate = updateReady && !updateLater && !presentation;
  const showNotif = installed && session.loggedIn && pushPermission === 'default' && !notifClosed && !presentation;
  const showServer = !!serverNotice && !presentation;
  if (!showUpdate && !showNotif && !showServer && !invite.show) return null;

  return (
    <div className="absolute inset-x-3 bottom-[calc(5.4rem+var(--safe-bottom))] z-40 space-y-2 pointer-events-none">
      {showServer && (
        <Toast
          icon={<CloudOff className="w-[18px] h-[18px]" />}
          title="Aviso del servidor"
          body={serverNotice}
          action="Entendido"
          onAction={dismissServerNotice}
        />
      )}
      {showUpdate && (
        <Toast
          icon={<RefreshCw className="w-[18px] h-[18px]" />}
          title="Nueva versión disponible"
          body="Actualiza para tener las últimas mejoras."
          action="Actualizar"
          onAction={applyUpdate}
          onClose={() => setUpdateLater(true)}
        />
      )}
      {invite.show && (
        <Toast
          icon={<IconPanel className="w-[18px] h-[18px]" />}
          title="¿Te gustaría explorar el panel administrativo?"
          body="Entra con una cuenta de administrador de prueba."
          action="Explorar"
          onAction={invite.accept}
          onClose={invite.dismiss}
        />
      )}
      {showNotif && (
        <Toast
          icon={<IconBell className="w-[18px] h-[18px]" />}
          title="Activa las notificaciones"
          body="Te avisamos cuando tu vehículo esté listo."
          action="Activar"
          onAction={() => {
            void enablePush().finally(closeNotif);
          }}
          onClose={closeNotif}
        />
      )}
    </div>
  );
};
