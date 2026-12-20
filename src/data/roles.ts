import type { ScreenId, UserRole } from '../types';
import { WEB_ONLY_SCREENS } from './navigation';

export interface RolePermission {
  canViewRates: boolean;
  canEditRates: boolean;
  canManageQueue: boolean;
  canManageClients: boolean;
  canManageDebts: boolean;
  canManageStore: boolean;
  canViewDashboard: boolean;
  canManageRoles: boolean;
  canViewSystemTools: boolean;
  canSendReadyPush: boolean;
  canEditBirthdayPromo: boolean;
  canEditServices: boolean;
  canViewAuditLog: boolean;
  canManageCoupons: boolean;
  /** Confirmar el pago de un servicio (único momento en que se acredita un sello). */
  canConfirmPayments: boolean;
  canManageCash: boolean;
  canUseScanner: boolean;
  canRunAlerts: boolean;
  canDispatchStore: boolean;
  /** Publicar avisos emergentes (overlays) en la app. */
  canManageOverlays: boolean;
  /** Encender o apagar los premios (canje de puntos). */
  canManageRewards: boolean;
  /** Ajustes manuales de tasas (divisor, tasas fijas, volver a la API). Solo desarrollador. */
  canAdjustRatesManually: boolean;
}

export interface RoleNavItem {
  id: ScreenId;
  label: string;
}

/** Funciones del negocio que cambian qué pantallas existen. */
export interface ScreenFeatures {
  rewards: boolean;
}

export interface RoleConfig {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  defaultScreen: ScreenId;
  /** Barra inferior: 5 botones, el del centro (3.º) va destacado. */
  bottomNav: RoleNavItem[];
  sidebarScreens: RoleNavItem[];
  permissions: RolePermission;
}

export const ROLE_ORDER: UserRole[] = ['cliente', 'operador', 'gerente', 'admin', 'developer'];

export const ROLE_CONFIGS: Record<UserRole, RoleConfig> = {
  cliente: {
    id: 'cliente',
    label: 'Cliente',
    shortLabel: 'Cliente',
    description: 'Reservas, cola de espera en vivo, premios, tienda y alertas de su vehículo.',
    badgeClass: 'bg-zinc-800 text-zinc-200 border-zinc-700',
    defaultScreen: 'inicio',
    bottomNav: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'servicios', label: 'Servicios' },
      { id: 'reservas', label: 'Reservar' },
      { id: 'cola', label: 'Cola' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'cola', label: 'Cola de espera en vivo' },
      { id: 'tienda', label: 'Tienda rápida' },
      { id: 'fidelidad', label: 'Premios' },
      { id: 'mensajes', label: 'Mensajes y alertas' },
    ],
    permissions: {
      canViewRates: false,
      canEditRates: false,
      canManageQueue: false,
      canManageClients: false,
      canManageDebts: false,
      canManageStore: false,
      canViewDashboard: false,
      canManageRoles: false,
      canViewSystemTools: false,
      canSendReadyPush: false,
      canEditBirthdayPromo: false,
      canEditServices: false,
      canViewAuditLog: false,
      canManageCoupons: false,
      canConfirmPayments: false,
      canManageCash: false,
      canUseScanner: false,
      canRunAlerts: false,
      canDispatchStore: false,
      canManageOverlays: false,
      canManageRewards: false,
      canAdjustRatesManually: false,
    },
  },

  operador: {
    id: 'operador',
    label: 'Operador',
    shortLabel: 'Operador',
    description: 'Gestiona la cola en bahía, cambia estados, avisa ¡Listo! por Push y despacha tienda.',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    defaultScreen: 'inicio',
    bottomNav: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'cola', label: 'Cola' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'reservas', label: 'Turnos' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'reservas', label: 'Turnos del día' },
      { id: 'tienda', label: 'Despacho de tienda' },
      { id: 'operaciones', label: 'Asistencia' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'fidelidad', label: 'Premios' },
      { id: 'mensajes', label: 'Mensajes y alertas' },
    ],
    permissions: {
      canViewRates: false,
      canEditRates: false,
      canManageQueue: true,
      canManageClients: false,
      canManageDebts: false,
      canManageStore: false,
      canViewDashboard: false,
      canManageRoles: false,
      canViewSystemTools: false,
      canSendReadyPush: true,
      canEditBirthdayPromo: false,
      canEditServices: false,
      canViewAuditLog: false,
      canManageCoupons: false,
      canConfirmPayments: false,
      canManageCash: false,
      canUseScanner: true,
      canRunAlerts: false,
      canDispatchStore: true,
      canManageOverlays: false,
      canManageRewards: false,
      canAdjustRatesManually: false,
    },
  },

  gerente: {
    id: 'gerente',
    label: 'Gerente',
    shortLabel: 'Gerente',
    description: 'Supervisa dashboard, clientes, morosos, reservas, tienda y consulta tasas del día.',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    defaultScreen: 'inicio',
    bottomNav: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'cola', label: 'Cola' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'tienda', label: 'Tienda y stock' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'operaciones', label: 'Caja, cupones y turnos' },
      { id: 'tasas', label: 'Tasas del día' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'fidelidad', label: 'Premios' },
      { id: 'mensajes', label: 'Mensajes y alertas' },
    ],
    permissions: {
      canViewRates: true,
      canEditRates: false,
      canManageQueue: true,
      canManageClients: true,
      canManageDebts: true,
      canManageStore: true,
      canViewDashboard: true,
      canManageRoles: false,
      canViewSystemTools: false,
      canSendReadyPush: true,
      canEditBirthdayPromo: true,
      canEditServices: true,
      canViewAuditLog: false,
      canManageCoupons: false,
      canConfirmPayments: false,
      canManageCash: true,
      canUseScanner: true,
      canRunAlerts: true,
      canDispatchStore: true,
      canManageOverlays: false,
      canManageRewards: false,
      canAdjustRatesManually: false,
    },
  },

  admin: {
    id: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    description: 'Administra el negocio: cobros, caja, clientes, tasas, avisos y roles.',
    badgeClass: 'bg-red-600/25 text-red-300 border-red-500/45',
    defaultScreen: 'inicio',
    bottomNav: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'cola', label: 'Cola' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'tienda', label: 'Tienda e inventario' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'operaciones', label: 'Caja, cupones y turnos' },
      { id: 'tasas', label: 'Tasas del día' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'avisos', label: 'Avisos emergentes' },
      { id: 'premios', label: 'Activar premios' },
      { id: 'fidelidad', label: 'Premios' },
      { id: 'mensajes', label: 'Mensajes' },
      { id: 'bitacora', label: 'Bitácora de cambios' },
      { id: 'roles', label: 'Roles y permisos' },
    ],
    permissions: {
      canViewRates: true,
      canEditRates: true,
      canManageQueue: true,
      canManageClients: true,
      canManageDebts: true,
      canManageStore: true,
      canViewDashboard: true,
      canManageRoles: true,
      canViewSystemTools: false,
      canSendReadyPush: true,
      canEditBirthdayPromo: true,
      canEditServices: true,
      canViewAuditLog: true,
      canManageCoupons: true,
      canConfirmPayments: true,
      canManageCash: true,
      canUseScanner: true,
      canRunAlerts: true,
      canDispatchStore: true,
      canManageOverlays: true,
      canManageRewards: true,
      canAdjustRatesManually: false,
    },
  },

  developer: {
    id: 'developer',
    label: 'Developer',
    shortLabel: 'Dev',
    description: 'Acceso completo + APIs en vivo, consola técnica, Service Worker, Push y reset de datos.',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/45',
    defaultScreen: 'inicio',
    bottomNav: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'cola', label: 'Cola' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'dashboard', label: 'Panel' },
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'tienda', label: 'Tienda e inventario' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'operaciones', label: 'Caja, cupones y turnos' },
      { id: 'tasas', label: 'Tasas y APIs' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'avisos', label: 'Avisos emergentes' },
      { id: 'premios', label: 'Activar premios' },
      { id: 'fidelidad', label: 'Premios' },
      { id: 'mensajes', label: 'Mensajes' },
      { id: 'bitacora', label: 'Bitácora de cambios' },
      { id: 'roles', label: 'Matriz de roles' },
      { id: 'sistema', label: 'Consola técnica / SW' },
    ],
    permissions: {
      canViewRates: true,
      canEditRates: true,
      canManageQueue: true,
      canManageClients: true,
      canManageDebts: true,
      canManageStore: true,
      canViewDashboard: true,
      canManageRoles: true,
      canViewSystemTools: true,
      canSendReadyPush: true,
      canEditBirthdayPromo: true,
      canEditServices: true,
      canViewAuditLog: true,
      canManageCoupons: true,
      canConfirmPayments: false,
      canManageCash: true,
      canUseScanner: true,
      canRunAlerts: true,
      canDispatchStore: true,
      canManageOverlays: true,
      canManageRewards: true,
      canAdjustRatesManually: true,
    },
  },
};

export const PERMISSION_LABELS: Array<{ key: keyof RolePermission; label: string }> = [
  { key: 'canViewDashboard', label: 'Ver resumen del negocio en el panel' },
  { key: 'canViewRates', label: 'Ver tasas del día (Dólar VEN y Dólar BRL)' },
  { key: 'canEditRates', label: 'Editar tasas y factor divisor' },
  { key: 'canManageQueue', label: 'Gestionar cola de espera y bahías' },
  { key: 'canSendReadyPush', label: 'Disparar Push "¡Vehículo listo!"' },
  { key: 'canManageClients', label: 'Ver directorio de clientes' },
  { key: 'canManageDebts', label: 'Gestionar clientes morosos' },
  { key: 'canManageStore', label: 'Administrar stock de tienda' },
  { key: 'canEditBirthdayPromo', label: 'Configurar % descuento cumpleaños' },
  { key: 'canManageCoupons', label: 'Generar y gestionar cupones' },
  { key: 'canEditServices', label: 'Editar precios de servicios' },
  { key: 'canViewAuditLog', label: 'Ver historial en bitácora' },
  { key: 'canManageRoles', label: 'Configurar roles de staff' },
  { key: 'canViewSystemTools', label: 'Consola APIs / Service Worker' },
  { key: 'canConfirmPayments', label: 'Confirmar pago de servicio (+1 sello)' },
  { key: 'canManageCash', label: 'Caja diaria y cierre' },
  { key: 'canUseScanner', label: 'Escáner de cupones, placas e IDs' },
  { key: 'canRunAlerts', label: 'Ejecutar alertas automáticas' },
  { key: 'canDispatchStore', label: 'Cobrar y entregar pedidos de tienda' },
  { key: 'canManageOverlays', label: 'Publicar avisos emergentes (overlays)' },
  { key: 'canManageRewards', label: 'Encender o apagar los premios' },
  { key: 'canAdjustRatesManually', label: 'Ajustes manuales de tasas (divisor y tasas fijas)' },
];

export function isStaffRole(role: UserRole): boolean {
  return role !== 'cliente';
}

/**
 * Pantallas a las que el rol puede navegar (barra inferior + menú lateral).
 * «Premios» solo existe mientras esa función esté encendida. Sin `fullTools` (personal en el teléfono)
 * quedan fuera las herramientas que son solo de la web.
 */
export function allowedScreens(config: RoleConfig, features: ScreenFeatures = { rewards: false }, fullTools = true): Set<ScreenId> {
  const ids = [...config.bottomNav, ...config.sidebarScreens].map((item) => item.id);
  return new Set(ids.filter((id) => (id !== 'fidelidad' || features.rewards) && (fullTools || !WEB_ONLY_SCREENS.has(id))));
}
