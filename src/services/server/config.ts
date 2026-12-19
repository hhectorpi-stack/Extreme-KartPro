/**
 * Modo servidor: se enciende solo si la compilación trae la URL y la clave pública
 * de Supabase (archivo .env, ver .env.example). Sin ellas la app sigue funcionando
 * como hasta ahora, con los datos guardados en el teléfono.
 */
const env = import.meta.env;

export const SERVER_URL = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
export const SERVER_KEY = (env.VITE_SUPABASE_ANON_KEY ?? '').trim();
export const serverEnabled = SERVER_URL !== '' && SERVER_KEY !== '';
export const API_URL = `${SERVER_URL}/functions/v1/api`;
