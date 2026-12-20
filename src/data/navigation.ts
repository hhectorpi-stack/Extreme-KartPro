import type { ScreenId } from '../types';
import type { RoleConfig, RoleNavItem, RolePermission } from './roles';

/**
 * Navegación del personal. El teléfono lleva lo de todos los días: barra inferior + menú ☰ corto.
 * Las herramientas fuertes (configurar, editar, auditar) viven solo en la web, en una computadora.
 */

export const WEB_ONLY_SCREENS: ReadonlySet<ScreenId> = new Set<ScreenId>(['tasas', 'avisos', 'premios', 'bitacora', 'roles', 'sistema']);

/** Permisos que el rol tiene, pero que en el teléfono no se ofrecen. */
export const WEB_ONLY_PERMISSIONS: ReadonlySet<keyof RolePermission> = new Set<keyof RolePermission>([
  'canEditRates',
  'canAdjustRatesManually',
  'canEditServices',
  'canEditBirthdayPromo',
  'canManageStore',
  'canManageCoupons',
  'canRunAlerts',
  'canManageOverlays',
  'canManageRewards',
  'canViewAuditLog',
  'canManageRoles',
  'canViewSystemTools',
]);

/** Ancho desde el que se considera web de computadora. */
export const WEB_QUERY = '(min-width: 1024px)';

/** Nombre de una pantalla. En el teléfono, «Operaciones» es solo la asistencia. */
export function screenLabel(config: RoleConfig, id: ScreenId, fullTools: boolean): string {
  if (id === 'operaciones' && !fullTools) return 'Asistencia del personal';
  return config.sidebarScreens.find((s) => s.id === id)?.label ?? '';
}

/** Menú ☰ del personal en el teléfono: solo lo que no está ya en la barra inferior. */
export function phoneMenu(config: RoleConfig, screens: ReadonlySet<ScreenId>): RoleNavItem[] {
  const bar = new Set(config.bottomNav.map((i) => i.id));
  return config.sidebarScreens
    .filter((i) => screens.has(i.id) && !bar.has(i.id))
    .map((i) => ({ id: i.id, label: screenLabel(config, i.id, false) }));
}

export interface MenuGroup {
  title: string | null;
  items: RoleNavItem[];
}

const WEB_GROUPS: Array<{ title: string | null; ids: ScreenId[] }> = [
  { title: null, ids: ['inicio', 'dashboard', 'mensajes'] },
  { title: 'Operación', ids: ['cola', 'reservas', 'tienda', 'operaciones'] },
  { title: 'Negocio', ids: ['clientes', 'servicios', 'tasas'] },
  { title: 'Marketing', ids: ['avisos', 'premios', 'fidelidad'] },
  { title: 'Control', ids: ['bitacora', 'roles', 'sistema'] },
];

/** Menú lateral de la web: todo lo del rol, por grupos. Cada pantalla aparece una sola vez. */
export function webMenu(config: RoleConfig, screens: ReadonlySet<ScreenId>): MenuGroup[] {
  return WEB_GROUPS.map((g) => ({
    title: g.title,
    items: g.ids
      .filter((id) => screens.has(id) && config.sidebarScreens.some((s) => s.id === id))
      .map((id) => ({ id, label: screenLabel(config, id, true) })),
  })).filter((g) => g.items.length > 0);
}
