import { callApi } from './api';

/** Clave VAPID (base64url) → bytes para PushManager.subscribe. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * Suscribe este teléfono a las notificaciones del servidor (llegan con la app cerrada)
 * y le dice al servidor quién lo usa ahora (cliente, personal o invitado). Se repite
 * al entrar o salir para que los avisos lleguen a quien corresponde.
 */
export async function syncPushSubscription(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !('pushManager' in reg)) return false;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { body } = await callApi({ op: 'pushKey' });
      if (typeof body.key !== 'string' || !body.key) return false;
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(body.key) });
    }
    const res = await callApi({ op: 'pushSubscribe', subscription: sub.toJSON() });
    return res.body.ok === true;
  } catch {
    return false;
  }
}
