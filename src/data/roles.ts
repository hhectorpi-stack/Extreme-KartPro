import type { ScreenId, UserRole } from '../types';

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
}

export interface RoleNavItem {
  id: ScreenId;
  label: string;
}

export interface RoleConfig {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  defaultScreen: ScreenId;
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
      { id: 'cola', label: 'Cola' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'fidelidad', label: 'Premios' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'inicio', label: 'Inicio' },
      { id: 'cola', label: 'Cola de espera en vivo' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'fidelidad', label: 'Fidelidad y premios' },
      { id: 'tienda', label: 'Tienda rápida' },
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
    },
  },

  operador: {
    id: 'operador',
    label: 'Operador',
    shortLabel: 'Operador',
    description: 'Gestiona la cola en bahía, cambia estados, avisa ¡Listo! por Push y despacha tienda.',
    badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    defaultScreen: 'cola',
    bottomNav: [
      { id: 'cola', label: 'Cola' },
      { id: 'reservas', label: 'Turnos' },
      { id: 'tienda', label: 'Tienda' },
      { id: 'mensajes', label: 'Mensajes' },
    ],
    sidebarScreens: [
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'reservas', label: 'Turnos del día' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'tienda', label: 'Despacho de tienda' },
      { id: 'operaciones', label: 'Turnos y asistencia' },
      { id: 'fidelidad', label: 'Sellos y premios' },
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
    },
  },

  gerente: {
    id: 'gerente',
    label: 'Gerente',
    shortLabel: 'Gerente',
    description: 'Supervisa dashboard, clientes, morosos, reservas, tienda y consulta tasas del día.',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    defaultScreen: 'dashboard',
    bottomNav: [
      { id: 'dashboard', label: 'Panel' },
      { id: 'cola', label: 'Cola' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'dashboard', label: 'Dashboard operativo' },
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'clientes', label: 'Clientes y morosos' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'operaciones', label: 'Caja, cupones y turnos' },
      { id: 'tasas', label: 'Tasas del día (lectura)' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'fidelidad', label: 'Fidelidad y premios' },
      { id: 'tienda', label: 'Tienda y stock' },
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
    },
  },

  admin: {
    id: 'admin',
    label: 'Admin',
    shortLabel: 'Admin',
    description: 'Control total del negocio: dashboard, tasas BRL/USDT, divisor, clientes, morosos y roles.',
    badgeClass: 'bg-red-600/25 text-red-300 border-red-500/45',
    defaultScreen: 'dashboard',
    bottomNav: [
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'cola', label: 'Cola' },
      { id: 'clientes', label: 'Clientes' },
      { id: 'tasas', label: 'Tasas' },
      { id: 'tienda', label: 'Tienda' },
    ],
    sidebarScreens: [
      { id: 'dashboard', label: 'Dashboard multicards' },
      { id: 'operaciones', label: 'Caja, cupones, turnos y alertas' },
      { id: 'tasas', label: 'Tasas BRL/USDT & Fórmula' },
      { id: 'clientes', label: 'Clientes y morosos' },
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'fidelidad', label: 'Fidelidad y premios' },
      { id: 'tienda', label: 'Tienda e inventario' },
      { id: 'mensajes', label: 'Mensajes y Push' },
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
    },
  },

  developer: {
    id: 'developer',
    label: 'Developer',
    shortLabel: 'Dev',
    description: 'Acceso completo + APIs en vivo, consola técnica, Service Worker, Push y reset de datos.',
    badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/45',
    defaultScreen: 'dashboard',
    bottomNav: [
      { id: 'dashboard', label: 'Panel' },
      { id: 'tasas', label: 'APIs' },
      { id: 'cola', label: 'Cola' },
      { id: 'roles', label: 'Roles' },
      { id: 'sistema', label: 'Sistema' },
    ],
    sidebarScreens: [
      { id: 'dashboard', label: 'Dashboard multicards' },
      { id: 'operaciones', label: 'Caja, cupones, turnos y alertas' },
      { id: 'tasas', label: 'APIs BRL/USDT & Fórmula' },
      { id: 'sistema', label: 'Consola técnica / SW' },
      { id: 'bitacora', label: 'Bitácora de cambios' },
      { id: 'roles', label: 'Matriz de roles' },
      { id: 'clientes', label: 'Clientes y morosos' },
      { id: 'cola', label: 'Cola de espera / Bahías' },
      { id: 'reservas', label: 'Reservas' },
      { id: 'servicios', label: 'Menú de servicios' },
      { id: 'fidelidad', label: 'Fidelidad y premios' },
      { id: 'tienda', label: 'Tienda e inventario' },
      { id: 'mensajes', label: 'Mensajes y Push' },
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
    },
  },
};

export const PERMISSION_LABELS: Array<{ key: keyof RolePermission; label: string }> = [
  { key: 'canViewDashboard', label: 'Ver dashboard multicards' },
  { key: 'canViewRates', label: 'Ver tasas del día (BRL/USDT & VEN)' },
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
];

export function isStaffRole(role: UserRole): boolean {
  return role !== 'cliente';
}

/** Pantallas a las que el rol puede navegar (barra inferior + menú lateral). */
export function allowedScreens(config: RoleConfig): Set<ScreenId> {
  return new Set([...config.bottomNav, ...config.sidebarScreens].map((item) => item.id));
}
