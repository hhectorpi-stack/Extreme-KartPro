import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/app-context';
import { hasStaffPin } from '../lib/pins';
import { ADMIN_INVITE_AFTER_MS, publicDemo } from '../lib/publicDemo';

const USED_KEY = 'ekp_demo_used_ms_v1';
const DONE_KEY = 'ekp_demo_admin_invite_v1';
const TICK_MS = 1000;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // sin almacenamiento: se cuenta solo en esta apertura
  }
}

/**
 * Demo pública: después de 4 minutos de uso, invita una sola vez a ver el panel administrativo.
 * Cuenta solo el tiempo con la app a la vista y sigue donde iba si se recarga la página.
 */
export function useAdminInvite(): { show: boolean; accept: () => void; dismiss: () => void } {
  const { isStaff, presentation, enterDemoAdmin, navigate } = useApp();
  const [done, setDone] = useState(() => !publicDemo || read(DONE_KEY) === '1' || hasStaffPin('admin'));
  const [due, setDue] = useState(() => Number(read(USED_KEY)) >= ADMIN_INVITE_AFTER_MS);

  const counting = !done && !due && !isStaff && !presentation;
  useEffect(() => {
    if (!counting) return;
    let used = Number(read(USED_KEY)) || 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      used += TICK_MS;
      write(USED_KEY, String(used));
      if (used >= ADMIN_INVITE_AFTER_MS) setDue(true);
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [counting]);

  const dismiss = useCallback(() => {
    setDone(true);
    write(DONE_KEY, '1');
  }, []);

  // Quien ya entró al panel (p. ej. con el botón de la demo) no necesita la invitación.
  if (!done && isStaff) setDone(true);
  useEffect(() => {
    if (publicDemo && isStaff) write(DONE_KEY, '1');
  }, [isStaff]);

  const accept = useCallback(() => {
    void enterDemoAdmin().then((res) => {
      if (res.ok) navigate('dashboard');
    });
    dismiss();
  }, [enterDemoAdmin, navigate, dismiss]);

  return { show: due && !done && !isStaff && !presentation, accept, dismiss };
}
