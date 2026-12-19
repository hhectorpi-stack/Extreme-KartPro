// No importa la configuración del servidor: este archivo también entra en el núcleo (src/server/core.ts).
const env = import.meta.env;

/**
 * Demo pública (GitHub Pages): solo la enciende `npm run pages`. Permite entrar al panel con una
 * cuenta de administrador de prueba, sin PIN. Nunca está activa en la app real ni con servidor.
 */
export const publicDemo = env.VITE_PUBLIC_DEMO === '1' && !env.VITE_SUPABASE_URL;

/** Tiempo de uso (con la app a la vista) antes de invitar a ver el panel. */
export const ADMIN_INVITE_AFTER_MS = 4 * 60_000;
