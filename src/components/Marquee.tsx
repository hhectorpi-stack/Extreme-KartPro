import React, { useLayoutEffect, useRef, useState } from 'react';

function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

interface MarqueeProps {
  children: React.ReactNode;
  className?: string;
  /** Desliza siempre (cinta de datos), aunque el texto quepa. */
  always?: boolean;
  /** Velocidad en píxeles por segundo. */
  speed?: number;
}

/**
 * Texto deslizante: si no cabe en una línea (o con `always`), se desplaza en
 * bucle sin cortes. Se pausa al pasar el mouse y respeta «reducir movimiento».
 */
export const Marquee: React.FC<MarqueeProps> = ({ children, className = '', always = false, speed = 38 }) => {
  const outer = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  const [boxWidth, setBoxWidth] = useState(0);
  const [overflow, setOverflow] = useState(false);
  const [reduced] = useState(reducedMotion);

  useLayoutEffect(() => {
    const measure = () => {
      const box = outer.current;
      const text = copy.current;
      if (!box || !text) return;
      const w = text.scrollWidth;
      setWidth(w);
      setBoxWidth(box.clientWidth);
      setOverflow(w > box.clientWidth + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    if (outer.current) ro.observe(outer.current);
    if (copy.current) ro.observe(copy.current);
    return () => ro.disconnect();
  }, [children]);

  const moving = !reduced && (always || overflow) && width > 0;
  const copyStyle = moving ? { minWidth: boxWidth } : undefined;
  const duration = Math.max(8, Math.round(width / speed));

  return (
    <div ref={outer} className={`marquee ${moving ? 'marquee--moving' : ''} ${className}`}>
      <div className="marquee__track" style={moving ? { animationDuration: `${duration}s` } : undefined}>
        <span ref={copy} className="marquee__copy" style={copyStyle}>
          {children}
        </span>
        {moving && (
          <span className="marquee__copy" style={copyStyle} aria-hidden="true">
            {children}
          </span>
        )}
      </div>
    </div>
  );
};
