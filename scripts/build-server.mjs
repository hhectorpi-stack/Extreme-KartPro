// Empaqueta el núcleo del servidor (src/server/core.ts) para la función `api` de Supabase.
//
// La función corre en Deno y no puede importar el código de la app tal cual (rutas sin
// extensión, alias de Vite). esbuild lo junta en un solo archivo ESM sin dependencias:
//   supabase/functions/_shared/core.js   (generado, no se versiona)
//   supabase/functions/_shared/core.d.ts (contrato escrito a mano, sí se versiona)
//
// Uso: npm run server:build
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outfile = join(root, 'supabase/functions/_shared/core.js');

const result = await build({
  entryPoints: [join(root, 'src/server/core.ts')],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  legalComments: 'none',
  // Las variables de Vite no existen en Deno: el núcleo no las necesita.
  define: { 'import.meta.env': '{}' },
  banner: {
    js: [
      '// @ts-self-types="./core.d.ts"',
      '// Generado por scripts/build-server.mjs desde src/server/core.ts. No editar a mano.',
    ].join('\n'),
  },
  metafile: true,
  logLevel: 'warning',
});

// Ningún módulo externo: todo tiene que quedar dentro del archivo.
const outputs = Object.values(result.metafile.outputs);
const external = outputs.flatMap((o) => o.imports.filter((i) => i.external).map((i) => i.path));
if (external.length > 0) {
  console.error('El núcleo importa módulos externos que Deno no tendrá:', external.join(', '));
  process.exit(1);
}

// Al cargar no debe tocar APIs del navegador (en Deno no existen localStorage ni window).
const code = readFileSync(outfile, 'utf8');
const topLevel = code.split('\n').filter((line) => /^(?:var|let|const)\s.*\b(localStorage|window|document|navigator\.serviceWorker)\b/.test(line));
if (topLevel.length > 0) {
  console.error('El núcleo usa APIs del navegador al cargar:\n' + topLevel.join('\n'));
  process.exit(1);
}

// Prueba rápida: el archivo carga fuera del navegador y responde a un invitado.
const core = await import(pathToFileURL(outfile).href + `?t=${Date.now()}`);
const memory = { state: null, rates: null };
const none = async () => null;
const nothing = async () => {};
const res = await core.handle(
  {
    store: {
      loadState: async () => memory.state,
      saveState: async (data, expected) => {
        const version = (memory.state?.version ?? 0) === expected ? expected + 1 : null;
        if (version) memory.state = { data, version };
        return version;
      },
      loadRates: async () => memory.rates,
      saveRates: async (r) => void (memory.rates = r),
      getPins: async () => ({}),
      setPin: nothing,
      createSession: nothing,
      getSession: none,
      deleteSession: nothing,
      getAttempts: none,
      setAttempts: nothing,
      findCommand: none,
      logCommand: nothing,
      listPushSubs: async () => [],
      savePushSub: nothing,
      deletePushSub: nothing,
    },
    now: () => new Date(),
    fetchRates: async () => ({}),
  },
  { identity: { kind: 'guest' }, ip: 'build', body: { op: 'view' } }
);
if (res.status !== 200 || res.body.ok !== true || res.body.session?.loggedIn !== false) {
  console.error('El núcleo empaquetado no respondió bien a una consulta de invitado:', res);
  process.exit(1);
}

const inputs = Object.keys(result.metafile.inputs).length;
console.log(`Núcleo del servidor listo: ${outfile.replace(root + '\\', '').replace(root + '/', '')} (${(code.length / 1024).toFixed(1)} KB, ${inputs} módulos)`);
