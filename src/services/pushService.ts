import { assetUrl } from '../lib/assetUrl';
import { watchForUpdates } from './swUpdate';

export type PushPermissionState = NotificationPermission | 'unsupported';

const ICON = assetUrl('/icons/icon-192.png');

export function getPushPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestPushPermission(): Promise<PushPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * El Service Worker solo se registra en producción: en desarrollo cachearía
 * archivos de Vite y mostraría versiones viejas. Si quedó uno de antes, se quita.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    if (!import.meta.env.PROD) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
      return null;
    }
    const reg = await navigator.serviceWorker.register(assetUrl('/sw.js'));
    watchForUpdates(reg);
    return reg;
  } catch {
    return null;
  }
}

let audioCtx: AudioContext | null = null;

/** Un solo AudioContext para toda la app (el navegador limita cuántos se pueden crear). */
function getAudio(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function vibrate(pattern: number | number[]): void {
  try {
    // El navegador bloquea la vibración hasta que la persona toca la pantalla.
    const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (activation && !activation.hasBeenActive) return;
    if ('vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    // sin vibración
  }
}

/** Aviso corto (vibración + tono) cuando llega un mensaje nuevo. */
export function playAlertFeedback(): void {
  vibrate([120, 60, 120]);
  const ctx = getAudio();
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(980, t + 0.14);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  } catch {
    // audio bloqueado hasta que el usuario toque la pantalla
  }
}

/** Golpe seco de sello: tono grave que cae + un chasquido corto de ruido. */
export function playStampFeedback(): void {
  vibrate(40);
  const ctx = getAudio();
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);

    const length = Math.floor(ctx.sampleRate * 0.05);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    const noise = ctx.createBufferSource();
    const noiseGain = ctx.createGain();
    noise.buffer = buffer;
    noiseGain.gain.setValueAtTime(0.12, t);
    noise.connect(noiseGain).connect(ctx.destination);
    noise.start(t);
  } catch {
    // audio bloqueado
  }
}

/**
 * Notificación nativa del sistema (solo si el usuario dio permiso).
 * Hoy solo se dispara con la app abierta en segundo plano; con un servidor de
 * push (FCM / OneSignal) llegará también con la app cerrada por este mismo `sw.js`.
 */
export async function showNativePush(title: string, body: string, tag = 'ekp-alert'): Promise<boolean> {
  if (getPushPermission() !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, icon: ICON, badge: ICON, tag, data: { url: '/?tab=mensajes' } });
      return true;
    }
    new Notification(title, { body, icon: ICON, tag });
    return true;
  } catch {
    return false;
  }
}
