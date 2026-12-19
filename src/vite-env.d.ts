/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL del proyecto de Supabase. Con ella y la clave pública la app trabaja con servidor. */
  readonly VITE_SUPABASE_URL?: string;
  /** Clave pública (anon / publishable) del proyecto de Supabase. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** «1» solo en la demo pública (npm run pages): permite entrar como administrador de prueba. */
  readonly VITE_PUBLIC_DEMO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
