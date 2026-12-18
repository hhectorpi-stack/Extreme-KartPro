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
  plugins: [react(), tailwindcss(), serviceWorkerBuildId()],
  server: {
    port: 5173,
    host: true,
  },
});
