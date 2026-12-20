import type React from 'react';
import type { ScreenId } from '../types';
import {
  IconBag,
  IconCalendar,
  IconChat,
  IconDrop,
  IconGift,
  IconHistory,
  IconHome,
  IconMegaphone,
  IconPanel,
  IconQueue,
  IconShield,
  IconTerminal,
  IconTrend,
  IconUsers,
  IconWallet,
} from './icons/PremiumIcons';

/** Icono propio (SVG duotono) de cada pantalla, para menú, barra inferior y panel. */
export const SCREEN_ICONS: Record<ScreenId, React.ComponentType<{ className?: string }>> = {
  inicio: IconHome,
  servicios: IconDrop,
  reservas: IconCalendar,
  fidelidad: IconGift,
  mensajes: IconChat,
  cola: IconQueue,
  tienda: IconBag,
  dashboard: IconPanel,
  clientes: IconUsers,
  tasas: IconTrend,
  roles: IconShield,
  sistema: IconTerminal,
  bitacora: IconHistory,
  operaciones: IconWallet,
  avisos: IconMegaphone,
  premios: IconGift,
};
