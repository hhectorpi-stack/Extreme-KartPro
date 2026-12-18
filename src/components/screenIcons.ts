import type React from 'react';
import {
  Award,
  CalendarClock,
  Clock,
  History,
  Home,
  LayoutDashboard,
  MessageSquare,
  Shield,
  ShoppingBag,
  Sparkles,
  Terminal,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { ScreenId } from '../types';

export const SCREEN_ICONS: Record<ScreenId, React.ComponentType<{ className?: string }>> = {
  inicio: Home,
  servicios: Sparkles,
  reservas: CalendarClock,
  fidelidad: Award,
  mensajes: MessageSquare,
  cola: Clock,
  tienda: ShoppingBag,
  dashboard: LayoutDashboard,
  clientes: Users,
  tasas: TrendingUp,
  roles: Shield,
  sistema: Terminal,
  bitacora: History,
  operaciones: Wallet,
};
