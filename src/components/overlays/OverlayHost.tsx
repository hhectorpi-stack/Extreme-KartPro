import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/app-context';
import { closedOverlays, markOverlayClosed, overlayViewerKey } from '../../lib/overlaySeen';
import type { AppOverlay } from '../../types';
import { OverlayCard } from './OverlayCard';

/**
 * Muestra los avisos emergentes publicados (máx. 3) como una pila de tarjetas:
 * se ve el de arriba y asoman los siguientes. Cada uno se cierra con su X,
 * tocando afuera o con Escape; el que se cierra ya no vuelve a salir para esa persona.
 */
export const OverlayHost: React.FC = () => {
  const { data, session, isStaff, overlayPreview, setOverlayPreview, presentation, loginOpen, navigate } = useApp();
  const viewer = overlayViewerKey(session);
  const [closedVersion, setClosedVersion] = useState(0);
  // En la presentación los avisos son de la copia demo: lo cerrado se recuerda solo en memoria.
  const [tourClosed, setTourClosed] = useState<string[]>([]);

  const queue = useMemo<AppOverlay[]>(() => {
    if (overlayPreview) return [overlayPreview];
    void closedVersion; // se recalcula al cerrar uno
    const closed = new Set(presentation ? tourClosed : closedOverlays(viewer));
    return data.overlays.filter(
      (o) => !closed.has(o.id) && (o.audience === 'todos' || (o.audience === 'personal' ? isStaff : !isStaff))
    );
  }, [overlayPreview, presentation, tourClosed, data.overlays, viewer, isStaff, closedVersion]);

  const top = queue[0];

  const close = useCallback(
    (overlay: AppOverlay) => {
      if (overlayPreview && overlay.id === overlayPreview.id) {
        setOverlayPreview(null);
        return;
      }
      if (presentation) {
        setTourClosed((prev) => [...prev, overlay.id]);
        return;
      }
      markOverlayClosed(
        viewer,
        overlay.id,
        data.overlays.map((o) => o.id)
      );
      setClosedVersion((v) => v + 1);
    },
    [overlayPreview, setOverlayPreview, presentation, viewer, data.overlays]
  );

  const openLink = useCallback(
    (overlay: AppOverlay) => {
      const link = overlay.link;
      if (!link) return;
      if (link.type === 'web') window.open(link.url, '_blank', 'noopener,noreferrer');
      else navigate(link.screen);
      close(overlay);
    },
    [close, navigate]
  );

  const hidden = !top || (loginOpen && !overlayPreview);

  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close(top);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [hidden, top, close]);

  if (hidden) return null;

  const behind = queue.slice(1, 3);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-6 py-10" onClick={() => close(top)}>
      <div className="absolute inset-0 bg-black/75 backdrop-blur-[3px] overlay-backdrop" aria-hidden />
      {/* `isolate`: la pila queda detrás del aviso pero delante del fondo oscuro. */}
      <div className="relative isolate w-full max-w-[360px]" data-overlays={queue.length}>
        {/* Los avisos que siguen asoman por debajo, como una pila de tarjetas. */}
        {behind.map((o, i) => (
          <div
            key={o.id}
            aria-hidden
            className="absolute inset-0 rounded-3xl bg-zinc-900 border border-zinc-700/70 transition-transform duration-300"
            style={{
              transform: `translateY(${(i + 1) * 10}px) scale(${1 - (i + 1) * 0.05})`,
              transformOrigin: 'center bottom',
              zIndex: -1 - i,
              opacity: 0.85 - i * 0.25,
            }}
          />
        ))}
        <OverlayCard key={top.id} overlay={top} onClose={() => close(top)} onOpenLink={() => openLink(top)} />
      </div>
    </div>
  );
};
