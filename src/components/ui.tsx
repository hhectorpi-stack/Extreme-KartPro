import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import type { Flash } from '../hooks/useFlash';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}

/** Diálogo accesible: se cierra con Escape o tocando afuera y devuelve el foco al salir. */
export const Modal: React.FC<ModalProps> = ({ open, onClose, title, subtitle, icon, children, footer, wide }) => {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative w-full ${wide ? 'sm:max-w-[440px]' : 'sm:max-w-[400px]'} max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#111115] border border-zinc-800 shadow-2xl outline-none overflow-hidden`}
      >
        <div className="carbon-surface px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon}
            <div className="min-w-0">
              <h2 id={titleId} className="font-display font-bold text-[16px] text-white leading-tight truncate">
                {title}
              </h2>
              {subtitle && <p className="text-[11px] text-zinc-400 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="h-9 w-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto no-scrollbar">{children}</div>
        {footer && <div className="px-4 pb-[calc(1rem+var(--safe-bottom))] pt-1 shrink-0">{footer}</div>}
      </div>
    </div>
  );
};

const TONE_STYLE = {
  ok: { cls: 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200', Icon: CheckCircle2 },
  error: { cls: 'bg-red-950/40 border-red-500/45 text-red-200', Icon: AlertTriangle },
  info: { cls: 'bg-zinc-900 border-zinc-700 text-zinc-200', Icon: Info },
} as const;

/** Aviso de resultado (lo anuncia el lector de pantalla). */
export const FlashMessage: React.FC<{ flash: Flash | null; className?: string }> = ({ flash, className = '' }) => {
  if (!flash) return <div role="status" aria-live="polite" className="sr-only" />;
  const { cls, Icon } = TONE_STYLE[flash.tone];
  return (
    <div
      key={flash.key}
      role={flash.tone === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-3 py-2 text-[12px] flex items-start gap-2 ${cls} ${className}`}
    >
      <Icon className="w-4 h-4 shrink-0 mt-px" />
      <span>{flash.text}</span>
    </div>
  );
};

/** Etiqueta de estado de pago de una reserva. */
export const PaymentBadge: React.FC<{ paid: boolean }> = ({ paid }) => (
  <span
    className={`px-1.5 py-0.5 rounded-md border text-[10.5px] font-bold uppercase tracking-wide ${
      paid ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300' : 'bg-amber-500/10 border-amber-500/40 text-amber-300'
    }`}
  >
    {paid ? 'Pagado' : 'Pago pendiente'}
  </span>
);

export const EmptyState: React.FC<{ icon?: React.ReactNode; title: string; hint?: string; action?: React.ReactNode }> = ({
  icon,
  title,
  hint,
  action,
}) => (
  <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-950/40 px-4 py-6 text-center">
    {icon && <div className="flex justify-center text-zinc-600 mb-2">{icon}</div>}
    <p className="text-[13px] font-semibold text-zinc-300">{title}</p>
    {hint && <p className="text-[11.5px] text-zinc-500 mt-1">{hint}</p>}
    {action && <div className="mt-3 flex justify-center">{action}</div>}
  </div>
);
