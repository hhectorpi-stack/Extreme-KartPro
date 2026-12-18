import { useEffect, useRef, useState } from 'react';
import { STAMPS_PER_CARD } from '../lib/loyalty';
import { playStampFeedback } from '../services/pushService';

const SEEN_KEY = 'ekp_card_seen_v1';

/** Tiempos de la animación (ms). */
export const STAMP_TIMING = {
  start: 450, // espera antes del primer golpe
  stagger: 480, // entre un sello y el siguiente
  introStagger: 170, // primera vez que se ve la tarjeta en este dispositivo
  slam: 560, // duración del golpe (debe coincidir con el CSS)
  impact: 220, // momento en que la tinta toca la tarjeta (39 % de 560)
  celebrate: 1800, // tarjeta completa
} as const;

type Step = { kind: 'stamp'; cell: number; sound: boolean } | { kind: 'complete' };

export interface StampView {
  shown: number; // casillas con sello visibles (0–10)
  slamCell: number | null; // casilla que está recibiendo el golpe
  slamKey: number; // cambia en cada golpe para reiniciar la animación
  celebrate: boolean;
  announce: string; // texto para lectores de pantalla
}

function readSeen(clientId: string): number | undefined {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    return typeof map[clientId] === 'number' ? map[clientId] : undefined;
  } catch {
    return undefined;
  }
}

function writeSeen(clientId: string, totalWashes: number): void {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[clientId] = totalWashes;
    localStorage.setItem(SEEN_KEY, JSON.stringify(map));
  } catch {
    // almacenamiento bloqueado: se vuelve a animar la próxima vez
  }
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/**
 * Pasos a animar para llegar a `stamps` con `newStamps` sellos nuevos.
 * Si en el medio se completó la tarjeta, se estampa la casilla 10, se celebra
 * y se sigue en una tarjeta nueva.
 */
export function planStamps(stamps: number, newStamps: number): { from: number; steps: Step[] } {
  const n = Math.max(0, Math.min(newStamps, STAMPS_PER_CARD));
  const from = (((stamps - n) % STAMPS_PER_CARD) + STAMPS_PER_CARD) % STAMPS_PER_CARD;
  const steps: Step[] = [];
  let cur = from;
  for (let i = 0; i < n; i++) {
    cur += 1;
    steps.push({ kind: 'stamp', cell: cur, sound: true });
    if (cur === STAMPS_PER_CARD) {
      steps.push({ kind: 'complete' });
      cur = 0;
    }
  }
  return { from, steps };
}

/** Qué hay que mostrar y animar al abrir la tarjeta. */
function plan(clientId: string, stamps: number, totalWashes: number, animate: boolean) {
  if (!animate) return { from: stamps, steps: [] as Step[], intro: false };
  const seen = readSeen(clientId);
  if (seen === undefined) {
    // Primera vez en este dispositivo: los sellos que ya tiene entran uno tras otro, sin sonido.
    const steps: Step[] = Array.from({ length: stamps }, (_, i) => ({ kind: 'stamp', cell: i + 1, sound: false }));
    return { from: 0, steps, intro: true };
  }
  if (totalWashes > seen) return { ...planStamps(stamps, totalWashes - seen), intro: false };
  return { from: stamps, steps: [] as Step[], intro: false };
}

export function useStampTimeline(
  clientId: string,
  stamps: number,
  totalWashes: number,
  animate = true
): StampView {
  const [view, setView] = useState<StampView>(() => ({
    shown: plan(clientId, stamps, totalWashes, animate && !prefersReducedMotion()).from,
    slamCell: null,
    slamKey: 0,
    celebrate: false,
    announce: '',
  }));
  const keyRef = useRef(0);

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const { from, steps, intro } = plan(clientId, stamps, totalWashes, animate && !reduced);
    const done = () => {
      if (animate) writeSeen(clientId, totalWashes);
    };

    if (steps.length === 0) {
      setView((v) => ({ ...v, shown: stamps, slamCell: null, celebrate: false }));
      done();
      return;
    }

    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    setView((v) => ({ ...v, shown: from, slamCell: null, celebrate: false }));

    let t = STAMP_TIMING.start;
    const gap = intro ? STAMP_TIMING.introStagger : STAMP_TIMING.stagger;
    for (const step of steps) {
      if (step.kind === 'stamp') {
        const { cell, sound } = step;
        at(t, () => {
          keyRef.current += 1;
          setView((v) => ({
            ...v,
            shown: cell,
            slamCell: cell,
            slamKey: keyRef.current,
            announce: intro ? '' : `Nuevo sello: ${cell} de ${STAMPS_PER_CARD}`,
          }));
        });
        if (sound) at(t + STAMP_TIMING.impact, playStampFeedback);
        t += gap;
      } else {
        t += STAMP_TIMING.slam - gap + 150;
        at(t, () =>
          setView((v) => ({ ...v, slamCell: null, celebrate: true, announce: '¡Tarjeta completa! Ganaste un lavado gratis.' }))
        );
        t += STAMP_TIMING.celebrate;
        at(t, () => setView((v) => ({ ...v, shown: 0, celebrate: false })));
        t += 250;
      }
    }
    at(t + STAMP_TIMING.slam, () => {
      setView((v) => ({ ...v, slamCell: null }));
      done();
    });

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [clientId, stamps, totalWashes, animate]);

  return view;
}
