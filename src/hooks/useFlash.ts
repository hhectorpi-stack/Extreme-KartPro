import { useCallback, useEffect, useState } from 'react';

export type FlashTone = 'ok' | 'error' | 'info';
export interface Flash {
  text: string;
  tone: FlashTone;
  key: number;
}

/** Mensaje corto de resultado que se borra solo. */
export function useFlash(durationMs = 3800) {
  const [flash, setFlash] = useState<Flash | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), durationMs);
    return () => window.clearTimeout(timer);
  }, [flash, durationMs]);

  const show = useCallback((text: string, tone: FlashTone = 'ok') => {
    setFlash({ text, tone, key: Date.now() });
  }, []);

  /** Muestra el error de un resultado fallido o el texto de éxito indicado. */
  const report = useCallback(
    (res: { ok: true } | { ok: false; error: string }, okText?: string) => {
      if (!res.ok) setFlash({ text: res.error, tone: 'error', key: Date.now() });
      else if (okText) setFlash({ text: okText, tone: 'ok', key: Date.now() });
      return res.ok;
    },
    []
  );

  const clear = useCallback(() => setFlash(null), []);
  return { flash, show, report, clear };
}
