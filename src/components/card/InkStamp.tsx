import React from 'react';

/** Rotaciones fijas por casilla: cada sello cae un poco torcido, como uno real, pero siempre igual. */
const STAMP_ROTATIONS = [-12, 8, -4, 14, -9, 6, -15, 3, 11, -7];

export const INK_FILTER_VARIANTS = 3;

/**
 * Filtros de tinta (bordes irregulares + zonas con menos tinta).
 * Se definen una vez por tarjeta y los sellos los usan por ID.
 */
export const InkFilters: React.FC<{ idPrefix: string }> = ({ idPrefix }) => (
  <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
    <defs>
      {Array.from({ length: INK_FILTER_VARIANTS }, (_, i) => (
        <filter
          key={i}
          id={`${idPrefix}-ink-${i}`}
          x="-8%"
          y="-8%"
          width="116%"
          height="116%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="1" seed={3 + i * 11} result="grain" />
          <feDisplacementMap in="SourceGraphic" in2="grain" scale="1.8" xChannelSelector="R" yChannelSelector="G" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed={17 + i * 5} result="blot" />
          <feColorMatrix
            in="blot"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 2.05"
            result="speckle"
          />
          <feComposite in="rough" in2="speckle" operator="in" />
        </filter>
      ))}
    </defs>
  </svg>
);

interface InkStampProps {
  idPrefix: string;
  index: number; // 0–9
}

/** Impresión circular del sello Extreme Kart Pro. */
export const InkStamp: React.FC<InkStampProps> = ({ idPrefix, index }) => {
  const rot = STAMP_ROTATIONS[index % STAMP_ROTATIONS.length];
  const pathId = `${idPrefix}-ring-${index}`;
  const filterId = `${idPrefix}-ink-${index % INK_FILTER_VARIANTS}`;
  return (
    <svg
      viewBox="0 0 100 100"
      className="ink-stamp"
      style={{ transform: `rotate(${rot}deg)`, ['--rot' as string]: `${rot}deg` }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <path id={pathId} d="M 15,50 A 35,35 0 1,1 85,50 A 35,35 0 1,1 15,50" fill="none" />
      </defs>
      <g filter={`url(#${filterId})`}>
        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="4" />
        <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <text
          fill="currentColor"
          fontFamily="'Chakra Petch', system-ui, sans-serif"
          fontWeight="700"
          fontSize="8.4"
          letterSpacing="0.6"
        >
          <textPath href={`#${pathId}`} textLength="214" lengthAdjust="spacing">
            EXTREME KART PRO • AUTOLAVADO •
          </textPath>
        </text>
        <text
          x="50"
          y="56"
          textAnchor="middle"
          fill="currentColor"
          fontFamily="'Chakra Petch', system-ui, sans-serif"
          fontStyle="italic"
          fontWeight="700"
          fontSize="18"
        >
          EKP
        </text>
        <text x="50" y="68" textAnchor="middle" fill="currentColor" fontSize="6.5" letterSpacing="2">
          ★★★
        </text>
      </g>
    </svg>
  );
};
