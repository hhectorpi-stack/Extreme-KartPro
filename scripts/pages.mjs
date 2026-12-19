// Publica la demo en GitHub Pages: compila la app y la sube a la rama `gh-pages` de `origin`.
//
// Uso: npm run pages
//
// La demo va siempre sin servidor: cada teléfono tiene sus propios datos de demostración.
// A los 4 minutos de uso invita a ver el panel con una cuenta de administrador de prueba (VITE_PUBLIC_DEMO).
// No toca tu rama ni tus archivos: arma el commit con un índice aparte.
import { execFileSync, execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BRANCH = 'gh-pages';
const tmp = mkdtempSync(join(tmpdir(), 'ekp-pages-'));
const env = { ...process.env, GIT_INDEX_FILE: join(tmp, 'index') };
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', env }).trim();

try {
  // En una carpeta aparte: dist/ nunca queda con la entrada de prueba de la demo.
  const dist = join(tmp, 'sitio');
  // Vacías a propósito: un .env.local con Supabase no debe acabar en la demo pública.
  execSync(`npm run build -- --outDir "${dist}" --emptyOutDir`, { stdio: 'inherit', env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', VITE_PUBLIC_DEMO: '1' } });
  // Sin esto, GitHub Pages procesa los archivos con Jekyll.
  writeFileSync(join(dist, '.nojekyll'), '');

  git(`--work-tree=${dist}`, 'add', '--all', '--force', dist);
  const tree = git('write-tree');
  const remote = git('ls-remote', 'origin', `refs/heads/${BRANCH}`).split(/\s/)[0];
  if (remote) git('fetch', '--quiet', 'origin', BRANCH);
  const source = git('rev-parse', '--short', 'HEAD');
  const commit = git('commit-tree', tree, ...(remote ? ['-p', remote] : []), '-m', `Demo publicada desde ${source}`);
  git('push', 'origin', `${commit}:refs/heads/${BRANCH}`);
  console.log(`\nDemo subida a la rama ${BRANCH}. GitHub tarda uno o dos minutos en mostrarla.`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
