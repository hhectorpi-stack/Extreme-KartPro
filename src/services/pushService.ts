export type PushPermissionState = NotificationPermission | 'unsupported';

export function getPushPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function requestPushPermission(): Promise<PushPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

/**
 * Envía una notificación push nativa del navegador/PWA si el usuario otorgó permiso.
 * Cuando se conecte un backend (Firebase Cloud Messaging / OneSignal / Supabase Edge),
 * este mismo canal de Service Worker (`sw.js`) recibirá push en segundo plano incluso
 * con la app cerrada.
 */
export async function showNativePush(title: string, body: string, tag = 'ekp-ready'): Promise<boolean> {
  // Vibración corta tipo alerta móvil
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate([120, 60, 120]);
    }
  } catch {
    // Ignore vibration errors
  }

  // Sonido suave opcional con Web Audio API (no requiere archivos mp3 externos)
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    }
  } catch {
    // AudioContext blocked until user gesture
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(title, {
        body,
        icon: '/images/logo-dark.jpeg',
        badge: '/images/logo-dark.jpeg',
        tag,
        data: { url: '/?tab=mensajes' },
      });
      return true;
    }

    new Notification(title, {
      body,
      icon: '/images/logo-dark.jpeg',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
