import React, { useId } from 'react';

/**
 * Iconos propios de Extreme Kart Pro: SVG duotono (relleno con degradado +
 * trazo fino). Toman el color del texto (`currentColor`), así que se tiñen con
 * clases como `text-red-500` y funcionan en cualquier fondo.
 */
export interface PremiumIconProps {
  className?: string;
  /** Texto para lectores de pantalla; sin él, el icono es decorativo. */
  title?: string;
}

type Draw = (fill: string) => React.ReactNode;

function premiumIcon(name: string, draw: Draw): React.FC<PremiumIconProps> {
  const Icon: React.FC<PremiumIconProps> = ({ className, title }) => {
    const id = `pi${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        role={title ? 'img' : undefined}
        aria-hidden={title ? undefined : true}
        focusable="false"
      >
        {title && <title>{title}</title>}
        <defs>
          <linearGradient id={id} x1="0.15" y1="0" x2="0.85" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.5" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        {draw(`url(#${id})`)}
      </svg>
    );
  };
  Icon.displayName = name;
  return Icon;
}

export const IconHome = premiumIcon('IconHome', (g) => (
  <>
    <path d="M4.5 10.2 12 4.3l7.5 5.9V19a1.6 1.6 0 0 1-1.6 1.6H6.1A1.6 1.6 0 0 1 4.5 19z" fill={g} stroke="none" />
    <path d="M3 11.2 12 4l9 7.2" />
    <path d="M5.2 9.8V19a1.6 1.6 0 0 0 1.6 1.6h10.4a1.6 1.6 0 0 0 1.6-1.6V9.8" />
    <path d="M10 20.6v-4.4a2 2 0 0 1 4 0v4.4" />
  </>
));

export const IconQueue = premiumIcon('IconQueue', (g) => (
  <>
    <circle cx="12" cy="13.2" r="7.6" fill={g} stroke="none" />
    <circle cx="12" cy="13.2" r="7.6" />
    <path d="M12 9.2v4l2.6 1.7" />
    <path d="M9.8 2.8h4.4M12 2.8v2.8M18.6 5.6l1.4 1.4" />
  </>
));

export const IconCalendar = premiumIcon('IconCalendar', (g) => (
  <>
    <rect x="3.5" y="5" width="17" height="15.6" rx="3" fill={g} stroke="none" />
    <rect x="3.5" y="5" width="17" height="15.6" rx="3" />
    <path d="M3.5 9.8h17M8 3v4M16 3v4" />
    <path d="m9 15.1 2.1 2 3.9-4" />
  </>
));

export const IconBag = premiumIcon('IconBag', (g) => (
  <>
    <path d="M5.2 8.2h13.6l-1 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" fill={g} stroke="none" />
    <path d="M5.2 8.2h13.6l-1 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" />
    <path d="M9 10.6V7a3 3 0 0 1 6 0v3.6" />
  </>
));

export const IconDrop = premiumIcon('IconDrop', (g) => (
  <>
    <path d="M11 3.6c3 3.6 5.6 6.7 5.6 10.1a5.6 5.6 0 0 1-11.2 0c0-3.4 2.6-6.5 5.6-10.1z" fill={g} stroke="none" />
    <path d="M11 3.6c3 3.6 5.6 6.7 5.6 10.1a5.6 5.6 0 0 1-11.2 0c0-3.4 2.6-6.5 5.6-10.1z" />
    <path d="M8.6 14.2a2.5 2.5 0 0 0 2.3 2.4" />
    <path d="M19 3.2v3.6M17.2 5h3.6" />
  </>
));

export const IconChat = premiumIcon('IconChat', (g) => (
  <>
    <path d="M4 6.6A2.6 2.6 0 0 1 6.6 4h10.8A2.6 2.6 0 0 1 20 6.6v7.8a2.6 2.6 0 0 1-2.6 2.6H10l-4.6 3.6V17A2.6 2.6 0 0 1 4 14.4z" fill={g} stroke="none" />
    <path d="M4 6.6A2.6 2.6 0 0 1 6.6 4h10.8A2.6 2.6 0 0 1 20 6.6v7.8a2.6 2.6 0 0 1-2.6 2.6H10l-4.6 3.6V17A2.6 2.6 0 0 1 4 14.4z" />
    <path d="M8 9h8M8 12.4h5" />
  </>
));

export const IconPanel = premiumIcon('IconPanel', (g) => (
  <>
    <rect x="3.6" y="3.6" width="7.4" height="7.4" rx="2.2" fill={g} stroke="none" />
    <rect x="13" y="13" width="7.4" height="7.4" rx="2.2" fill={g} stroke="none" />
    <rect x="3.6" y="3.6" width="7.4" height="7.4" rx="2.2" />
    <rect x="13" y="3.6" width="7.4" height="7.4" rx="2.2" />
    <rect x="3.6" y="13" width="7.4" height="7.4" rx="2.2" />
    <rect x="13" y="13" width="7.4" height="7.4" rx="2.2" />
  </>
));

export const IconUsers = premiumIcon('IconUsers', (g) => (
  <>
    <circle cx="9.2" cy="8" r="3.6" fill={g} stroke="none" />
    <path d="M3.2 20c0-3.4 2.7-6 6-6s6 2.6 6 6z" fill={g} stroke="none" />
    <circle cx="9.2" cy="8" r="3.6" />
    <path d="M3.2 20c0-3.4 2.7-6 6-6s6 2.6 6 6" />
    <path d="M15.8 4.6a3.4 3.4 0 0 1 0 6.6M17.6 14.3c1.9.8 3.2 2.8 3.2 5.5" />
  </>
));

export const IconWallet = premiumIcon('IconWallet', (g) => (
  <>
    <rect x="3" y="6.4" width="18" height="14" rx="3" fill={g} stroke="none" />
    <path d="M6 6.4 15.2 3.3a1.5 1.5 0 0 1 1.9 1l.5 2.1" />
    <rect x="3" y="6.4" width="18" height="14" rx="3" />
    <path d="M21 11.2h-4.4a2.2 2.2 0 0 0 0 4.4H21" />
    <circle cx="16.8" cy="13.4" r="0.6" fill="currentColor" stroke="none" />
  </>
));

export const IconTrend = premiumIcon('IconTrend', (g) => (
  <>
    <path d="M3.5 18.5 8.6 12.6l3.8 3 7.6-8.4v12.3H3.5z" fill={g} stroke="none" />
    <path d="M3.5 17.5 8.6 11.6l3.8 3 7.6-8.4" />
    <path d="M15.2 6.2H20v4.8" />
  </>
));

export const IconMegaphone = premiumIcon('IconMegaphone', (g) => (
  <>
    <path d="M4 10.2v3.6a1.2 1.2 0 0 0 1.2 1.2h2.6l8.4 4.2V4.8L7.8 9H5.2A1.2 1.2 0 0 0 4 10.2z" fill={g} stroke="none" />
    <path d="M4 10.2v3.6a1.2 1.2 0 0 0 1.2 1.2h2.6l8.4 4.2V4.8L7.8 9H5.2A1.2 1.2 0 0 0 4 10.2z" />
    <path d="m7.8 15 1.6 5h2.4l-1.1-4" />
    <path d="M19.2 9.4a3.6 3.6 0 0 1 0 5.2" />
  </>
));

export const IconGift = premiumIcon('IconGift', (g) => (
  <>
    <rect x="4.4" y="11" width="15.2" height="9.6" rx="1.6" fill={g} stroke="none" />
    <rect x="3" y="7.2" width="18" height="3.8" rx="1.2" />
    <rect x="4.4" y="11" width="15.2" height="9.6" rx="1.6" />
    <path d="M12 7.2v13.4" />
    <path d="M12 7.2C10.6 4.2 7.2 4.1 7.2 5.9c0 1.2 1.8 1.3 4.8 1.3s4.8-.1 4.8-1.3c0-1.8-3.4-1.7-4.8 1.3z" />
  </>
));

export const IconHistory = premiumIcon('IconHistory', (g) => (
  <>
    <circle cx="12" cy="12" r="8.4" fill={g} stroke="none" />
    <path d="M3.6 12a8.4 8.4 0 1 0 2.6-6.1" />
    <path d="M3.2 4v4.2h4.2" />
    <path d="M12 7.8V12l3 2" />
  </>
));

export const IconShield = premiumIcon('IconShield', (g) => (
  <>
    <path d="M12 3 19.4 6v5.6c0 4.5-3.1 8.3-7.4 9.4-4.3-1.1-7.4-4.9-7.4-9.4V6z" fill={g} stroke="none" />
    <path d="M12 3 19.4 6v5.6c0 4.5-3.1 8.3-7.4 9.4-4.3-1.1-7.4-4.9-7.4-9.4V6z" />
    <path d="m9 12 2.1 2.1 4-4" />
  </>
));

export const IconTerminal = premiumIcon('IconTerminal', (g) => (
  <>
    <rect x="3" y="4.4" width="18" height="15.2" rx="3" fill={g} stroke="none" />
    <rect x="3" y="4.4" width="18" height="15.2" rx="3" />
    <path d="m7.2 9.6 3 2.4-3 2.4M12.6 15h4.2" />
  </>
));

export const IconPresentation = premiumIcon('IconPresentation', (g) => (
  <>
    <rect x="3" y="3.8" width="18" height="12.4" rx="2.4" fill={g} stroke="none" />
    <rect x="3" y="3.8" width="18" height="12.4" rx="2.4" />
    <path d="M12 16.2v3.6M8.2 20.4h7.6" />
    <path d="M10.4 7.6v4.8l4-2.4z" fill="currentColor" />
  </>
));

export const IconScan = premiumIcon('IconScan', (g) => (
  <>
    <rect x="7" y="7" width="10" height="10" rx="1.6" fill={g} stroke="none" />
    <path d="M4 8.4V6a2 2 0 0 1 2-2h2.4M15.6 4H18a2 2 0 0 1 2 2v2.4M20 15.6V18a2 2 0 0 1-2 2h-2.4M8.4 20H6a2 2 0 0 1-2-2v-2.4" />
    <path d="M4 12h16" />
  </>
));

export const IconBell = premiumIcon('IconBell', (g) => (
  <>
    <path d="M6 16.4v-5a6 6 0 0 1 12 0v5l1.6 2H4.4z" fill={g} stroke="none" />
    <path d="M6 16.4v-5a6 6 0 0 1 12 0v5l1.6 2H4.4z" />
    <path d="M10 20.6a2.1 2.1 0 0 0 4 0" />
  </>
));

export const IconMenu = premiumIcon('IconMenu', () => (
  <>
    <path d="M4 7h16M4 12h10.5M4 17h16" />
  </>
));

export const IconCoins = premiumIcon('IconCoins', (g) => (
  <>
    <circle cx="12" cy="12" r="8.4" fill={g} stroke="none" />
    <circle cx="12" cy="12" r="8.4" />
    <path d="M14.6 9.2c-.5-.9-1.5-1.4-2.6-1.4-1.5 0-2.6.8-2.6 2s1.1 1.7 2.6 2 2.6.8 2.6 2-1.1 2-2.6 2c-1.1 0-2.1-.5-2.6-1.4M12 6.4v1.4M12 16.2v1.4" />
  </>
));

export const IconCake = premiumIcon('IconCake', (g) => (
  <>
    <rect x="4" y="11.8" width="16" height="8.8" rx="2" fill={g} stroke="none" />
    <rect x="4" y="11.8" width="16" height="8.8" rx="2" />
    <path d="M4 15.6c1.3 1 2.7 1 4 0s2.7-1 4 0 2.7 1 4 0 2.7-1 4 0" />
    <path d="M8 11.8V9M12 11.8V8.6M16 11.8V9" />
    <path d="M12 6.2c.7-.6.7-1.4 0-2.4-.7 1-.7 1.8 0 2.4z" fill="currentColor" />
  </>
));

export const IconCar = premiumIcon('IconCar', (g) => (
  <>
    <path d="M4 15.4v-2.6l1.8-4.6A2 2 0 0 1 7.7 7h8.6a2 2 0 0 1 1.9 1.2l1.8 4.6v2.6z" fill={g} stroke="none" />
    <path d="M3.6 16.6v-3.8l2.2-4.6A2 2 0 0 1 7.6 7h8.8a2 2 0 0 1 1.8 1.2l2.2 4.6v3.8a1 1 0 0 1-1 1H4.6a1 1 0 0 1-1-1z" />
    <path d="M3.8 12.6h16.4" />
    <circle cx="7.6" cy="17.6" r="1.6" />
    <circle cx="16.4" cy="17.6" r="1.6" />
  </>
));

export const IconSpark = premiumIcon('IconSpark', (g) => (
  <>
    <path d="M12 3.2 13.9 9l5.9 1.9-5.9 1.9L12 18.6l-1.9-5.8-5.9-1.9L10.1 9z" fill={g} stroke="none" />
    <path d="M12 3.2 13.9 9l5.9 1.9-5.9 1.9L12 18.6l-1.9-5.8-5.9-1.9L10.1 9z" />
    <path d="M19 16.6v3.6M17.2 18.4h3.6" />
  </>
));
