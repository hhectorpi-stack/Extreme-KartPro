import React, { useEffect, useId, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { IconMegaphone } from '../icons/PremiumIcons';
import type { AppOverlay } from '../../types';
import { assetUrl } from '../../lib/assetUrl';

interface Props {
  overlay: AppOverlay;
  onClose: () => void;
  onOpenLink: () => void;
}

/** Un aviso: imagen (con enlace opcional) o texto. Entra animado y tiene su propia X. */
export const OverlayCard: React.FC<Props> = ({ overlay, onClose, onOpenLink }) => {
  const titleId = useId();
  const isImage = overlay.kind === 'imagen' && !!overlay.imageSrc;
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, [overlay.id]);

  const closeButton = (
    <button
      ref={closeRef}
      onClick={onClose}
      aria-label="Cerrar aviso"
      className="absolute top-2.5 right-2.5 z-10 h-8 w-8 rounded-full bg-black/55 backdrop-blur-sm border border-white/15 text-white/90 flex items-center justify-center hover:bg-red-600 hover:border-red-500 transition-colors before:absolute before:-inset-1.5 before:content-['']"
    >
      <X className="w-4 h-4" />
    </button>
  );

  const linkButton = overlay.link ? (
    <button
      onClick={onOpenLink}
      className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.98] text-white text-[13.5px] font-bold flex items-center justify-center gap-1.5 transition-all"
    >
      {overlay.link.label}
      {overlay.link.type === 'web' && <ExternalLink className="w-4 h-4" aria-hidden />}
    </button>
  ) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isImage ? overlay.title : undefined}
      aria-labelledby={isImage ? undefined : titleId}
      onClick={(e) => e.stopPropagation()}
      className={`relative overlay-in-${overlay.animation}`}
    >
      {closeButton}
      {isImage ? (
        <figure className="rounded-3xl overflow-hidden bg-zinc-950 border border-zinc-700/80 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.95),0_0_0_1px_rgba(220,38,38,0.25)]">
          {overlay.link ? (
            <button onClick={onOpenLink} className="block w-full" aria-label={`${overlay.title}. ${overlay.link.label}`}>
              <img src={assetUrl(overlay.imageSrc ?? '')} alt="" className="block w-full max-h-[62vh] object-contain bg-black" />
            </button>
          ) : (
            <img src={assetUrl(overlay.imageSrc ?? '')} alt={overlay.title} className="block w-full max-h-[62vh] object-contain bg-black" />
          )}
          {(overlay.body || overlay.link) && (
            <figcaption className="p-3 space-y-2.5">
              {overlay.body && <p className="text-[13px] text-zinc-200 leading-snug">{overlay.body}</p>}
              {linkButton}
            </figcaption>
          )}
        </figure>
      ) : (
        <div className="rounded-3xl overflow-hidden border border-red-500/45 bg-gradient-to-br from-[#1a0b0d] via-[#121216] to-[#0b0b0e] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.95)]">
          <div className="h-1.5 bg-gradient-to-r from-red-700 via-red-500 to-amber-400" />
          <div className="p-5 space-y-3">
            <div className="h-11 w-11 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400">
              <IconMegaphone className="w-[22px] h-[22px]" />
            </div>
            <h2 id={titleId} className="font-display font-bold text-[21px] leading-tight text-white pr-8">
              {overlay.title}
            </h2>
            {overlay.body && <p className="text-[14px] text-zinc-300 leading-relaxed whitespace-pre-line">{overlay.body}</p>}
            {linkButton}
          </div>
        </div>
      )}
    </div>
  );
};
