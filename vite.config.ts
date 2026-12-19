/// <reference types="vitest/config" />
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Pone un identificador de compilación en dist/sw.js. Así cada versión publicada
 * cambia el Service Worker, el navegador detecta la actualización y la app
 * muestra el aviso «Nueva versión · Actualizar».
 */
function serviceWorkerBuildId(): Plugin {
  let outDir = 'dist';
  return {
    name: 'ekp-sw-build-id',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    writeBundle() {
      const file = join(outDir, 'sw.js');
      try {
        const buildId = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
        writeFileSync(file, readFileSync(file, 'utf8').replace(/__BUILD_ID__/g, buildId));
      } catch {
        // sin sw.js no hay nada que marcar
      }
    },
  };
}

export default defineConfig({
  // Rutas relativas: el mismo build sirve en la raíz de un dominio o en una carpeta (GitHub Pages).
  base: './',
  plugins: [react(), tailwindcss(), serviceWorkerBuildId()],
  server: {
    port: 5173,
    host: true,
  },
  test: {
    // Las pruebas corren sin servidor aunque exista un .env.local con Supabase;
    // las del modo servidor lo encienden ellas mismas (App.server.test.tsx).
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', VITE_PUBLIC_DEMO: '' },
  },
});
