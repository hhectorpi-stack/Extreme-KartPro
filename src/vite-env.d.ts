/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del proyecto de Supabase. Con ella y la clave pública la app trabaja con servidor. */
  readonly VITE_SUPABASE_URL?: string;
  /** Clave pública (anon / publishable) del proyecto de Supabase. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
