import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Hand, Lightbulb, Presentation, X } from 'lucide-react';
import { useApp } from '../context/app-context';
import { TOUR_STEPS, VIEW_LABELS } from './tourSteps';

type Rect = { top: number; left: number; width: number; height: number };
interface Layout {
  hole: Rect | null;
  cardH: number;
  vw: number;
  vh: number;
  /** Borde derecho del marco de teléfono (vista de escritorio). */
  frameRight: number | null;
}

/** Margen del resaltado alrededor del elemento. */
const PAD = 8;
/** Ancho de la tarjeta cuando va al costado del teléfono (escritorio). */
const SIDE_W = 360;
const GAP = 32;

const raf: (cb: () => void) => number =
  typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function'
    ? (cb) => window.requestAnimationFrame(cb)
    : (cb) => window.setTimeout(cb, 16);
const cancelRaf = (id: number) =>
  typeof window.cancelAnimationFrame === 'function' ? window.cancelAnimationFrame(id) : window.clearTimeout(id);

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Parte visible del elemento, con un margen y recortada a la ventana. */
function visibleRect(el: Element, vw: number, vh: number): Rect | null {
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  const top = Math.max(r.top - PAD, 6);
  const left = Math.max(r.left - PAD, 6);
  const bottom = Math.min(r.bottom + PAD, vh - 6);
  const right = Math.min(r.right + PAD, vw - 6);
  if (bottom - top < 12 || right - left < 12) return null;
  return { top, left, width: right - left, height: bottom - top };
}

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b ||
  (!!a &&
    !!b &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5);

/**
 * Presentación guiada para dueños y socios: recorre la app paso a paso
 * resaltando cada parte, con «para qué sirve» y «qué hacer». Cambia sola de
 * usuario (visitante, cliente, operador, admin) sobre una copia demo de los datos.
 */
export const PresentationTour: React.FC = () => {
  const app = useApp();
  const appRef = useRef(app);
  useLayoutEffect(() => {
    appRef.current = app;
  });
  const { endPresentation } = app;

  const [index, setIndex] = useState(0);
  const step = TOUR_STEPS[index];
  const total = TOUR_STEPS.length;
  const last = index === total - 1;

  const exiting = useRef(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [layout, setLayout] = useState<Layout>(() => ({
    hole: null,
    cardH: 0,
    vw: window.innerWidth,
    vh: window.innerHeight,
    frameRight: null,
  }));

  const exit = useCallback(() => {
    exiting.current = true;
    endPresentation();
  }, [endPresentation]);

  // Al entrar a cada paso: se prepara la escena, se cambia de usuario y de pantalla.
  useEffect(() => {
    const s = TOUR_STEPS[index];
    const current = appRef.current;
    s.enter?.(current);
    current.presentAs(s.view);
    current.navigate(s.screen);
    current.setSidebarOpen(false);
    return () => {
      if (!exiting.current) s.leave?.(appRef.current);
    };
  }, [index]);

  // Sigue al elemento resaltado (carga diferida, desplazamiento, cambios de tamaño).
  useEffect(() => {
    let id = 0;
    let scrolled = false;
    const tick = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const el = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
      if (el && !scrolled) {
        scrolled = true;
        const side = vw >= 900;
        if (el instanceof HTMLElement) el.style.scrollMarginTop = '14px';
        el.scrollIntoView?.({ block: side ? 'center' : 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
      const hole = el ? visibleRect(el, vw, vh) : null;
      const cardH = cardRef.current?.offsetHeight ?? 0;
      const frame = document.querySelector('[data-app-frame]')?.getBoundingClientRect();
      const frameRight = frame ? frame.right : null;
      setLayout((prev) =>
        sameRect(prev.hole, hole) && prev.cardH === cardH && prev.vw === vw && prev.vh === vh && prev.frameRight === frameRight
          ? prev
          : { hole, cardH, vw, vh, frameRight }
      );
      id = raf(tick);
    };
    id = raf(tick);
    return () => cancelRaf(id);
  }, [step.target]);

  const go = useCallback((delta: number) => {
    setIndex((i) => Math.min(TOUR_STEPS.length - 1, Math.max(0, i + delta)));
  }, []);

  const next = useCallback(() => {
    if (last) exit();
    else go(1);
  }, [last, exit, go]);

  // Teclado: flechas para avanzar o volver, Escape para salir.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        go(-1);
      } else if (e.key === 'Escape' && !step.passThrough) {
        exit();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [next, go, exit, step.passThrough]);

  useEffect(() => {
    nextRef.current?.focus({ preventScroll: true });
  }, [index]);

  // Dónde va la tarjeta: al costado del teléfono si hay espacio; si no, arriba o abajo.
  const { hole, cardH, vw, vh, frameRight } = layout;
  const side = frameRight !== null && vw >= 900 && vw - frameRight >= SIDE_W + GAP * 2;
  let cardStyle: React.CSSProperties;
  if (side) {
    const h = cardH || 320;
    const center = hole ? hole.top + hole.height / 2 : vh / 2;
    cardStyle = {
      left: frameRight! + GAP,
      width: SIDE_W,
      top: Math.round(Math.min(Math.max(center - h / 2, 16), Math.max(16, vh - h - 16))),
    };
  } else {
    const edge = 'max(10px, calc(50% - 230px))';
    const below = !hole
      ? step.prefer !== 'top'
      : step.prefer === 'top'
        ? false
        : step.prefer === 'bottom'
          ? true
          : hole.top + hole.height / 2 < vh * 0.55;
    if (!hole && !step.prefer && !step.passThrough) {
      cardStyle = { left: edge, right: edge, top: Math.max(16, Math.round((vh - (cardH || 320)) / 2)) };
    } else if (below) {
      cardStyle = { left: edge, right: edge, bottom: 'calc(10px + var(--safe-bottom, 0px))' };
    } else {
      cardStyle = { left: edge, right: edge, top: 'calc(10px + var(--safe-top, 0px))' };
    }
  }
  const compact = !!step.passThrough && !side;

  return (
    <div className="fixed inset-0 z-[80] pointer-events-none">
      {!step.passThrough && (
        <>
          {/* Bloquea la app mientras se explica: solo se usa la tarjeta. */}
          <div className="absolute inset-0 pointer-events-auto" aria-hidden />
          {hole ? (
            <div className="tour-hole" style={hole} aria-hidden />
          ) : (
            <div className="absolute inset-0 tour-dim" aria-hidden />
          )}
        </>
      )}

      <div
        key={step.id}
        ref={cardRef}
        role="dialog"
        aria-modal={!step.passThrough}
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="tour-card fixed pointer-events-auto rounded-2xl border border-red-500/40 bg-[#101015]/[0.97] backdrop-blur-md shadow-[0_24px_60px_-12px_rgba(0,0,0,0.95),0_0_0_1px_rgba(220,38,38,0.15)] p-4"
        style={cardStyle}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Presentation className="w-3.5 h-3.5 text-red-400 shrink-0" aria-hidden />
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-red-300 whitespace-nowrap">
              Paso {index + 1} de {total}
            </span>
            <span className="ml-1 px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-[10.5px] font-bold text-zinc-200 truncate">
              Vista: {VIEW_LABELS[step.view]}
            </span>
          </div>
          <button
            onClick={exit}
            aria-label="Salir de la presentación"
            className="h-8 w-8 -mr-1 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <h2 id="tour-title" className="mt-2 font-display font-bold text-[17px] leading-snug text-white">
          {step.title}
        </h2>

        <div id="tour-body" className={`mt-2 space-y-2 overflow-y-auto no-scrollbar ${compact ? 'max-h-[22vh]' : 'max-h-[38vh]'}`}>
          {!compact && (
            <div>
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                <Lightbulb className="w-3 h-3 text-amber-400" aria-hidden />
                Para qué sirve
              </p>
              <p className="text-[13px] text-zinc-200 leading-snug mt-0.5">{step.why}</p>
            </div>
          )}
          <div className="rounded-xl bg-red-600/10 border border-red-500/25 px-2.5 py-2">
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-red-300 flex items-center gap-1">
              <Hand className="w-3 h-3" aria-hidden />
              Qué hacer
            </p>
            <p className="text-[13px] text-zinc-100 leading-snug mt-0.5">{step.what}</p>
          </div>
        </div>

        <div className="mt-3 h-1 rounded-full bg-zinc-800 overflow-hidden" aria-hidden>
          <div className="h-full bg-red-500 transition-[width] duration-300" style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={() => go(-1)}
            disabled={index === 0}
            className="px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[12.5px] font-bold text-zinc-200 disabled:opacity-40 flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden />
            Anterior
          </button>
          <button
            ref={nextRef}
            onClick={next}
            className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.98] transition-all text-white text-[13px] font-bold flex items-center justify-center gap-1.5"
          >
            {last ? (
              <>
                Terminar
                <Check className="w-4 h-4" aria-hidden />
              </>
            ) : (
              <>
                Siguiente
                <ArrowRight className="w-4 h-4" aria-hidden />
              </>
            )}
          </button>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        Paso {index + 1} de {total}: {step.title}
      </p>
    </div>
  );
};

export default PresentationTour;
