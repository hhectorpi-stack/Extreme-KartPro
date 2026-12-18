import { useCallback, useEffect, useRef, useState } from 'react';
import { playAlertFeedback, showNativePush } from '../services/pushService';
import type { AppMessage, PushBannerPayload } from '../types';

const BANNER_MS = 6000;

/**
 * Muestra un aviso cuando llega un mensaje nuevo PARA QUIEN ESTÁ USANDO LA APP.
 * - Al cambiar de usuario (o de datos) se toma como "ya visto" lo que había,
 *   para no lanzar avisos viejos de golpe.
 * - Los mensajes de chat no generan aviso (ya estás mirando el chat).
 * - Con la app en segundo plano se usa además la notificación nativa.
 */
export function useNotifications(visible: AppMessage[], viewerKey: string) {
  const [banner, setBanner] = useState<PushBannerPayload | null>(null);
  const known = useRef<{ key: string; ids: Set<string> } | null>(null);

  useEffect(() => {
    if (!known.current || known.current.key !== viewerKey) {
      known.current = { key: viewerKey, ids: new Set(visible.map((m) => m.id)) };
      return;
    }
    const seen = known.current.ids;
    const fresh = visible.filter((m) => !seen.has(m.id));
    if (fresh.length === 0) return;
    for (const m of fresh) seen.add(m.id);

    const alert = fresh.find((m) => !m.read && m.category !== 'chat');
    if (!alert) return;
    setBanner({ id: alert.id, title: alert.title, body: alert.body, category: alert.category, timestamp: alert.timestamp });
    playAlertFeedback();
    if (document.hidden) void showNativePush(alert.title, alert.body, `ekp-${alert.category}`);
  }, [visible, viewerKey]);

  useEffect(() => {
    if (!banner) return;
    const timer = window.setTimeout(() => setBanner(null), BANNER_MS);
    return () => window.clearTimeout(timer);
  }, [banner]);

  const dismissBanner = useCallback(() => setBanner(null), []);
  return { banner, dismissBanner };
}
