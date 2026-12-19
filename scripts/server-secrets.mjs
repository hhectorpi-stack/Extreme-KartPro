// Crea (o completa) supabase/functions/.env con las claves de la función `api`.
//
// - VAPID_KEYS_JSON: par de claves para Web Push (notificaciones con la app cerrada).
// - EKP_CRON_SECRET: clave que envía la tarea programada (pg_cron) al llamar a la función.
// Lo que ya exista en el archivo no se toca. Nunca imprime claves privadas.
//
// Uso: npm run server:secrets
// Luego, para el proyecto en la nube: npx supabase secrets set --env-file supabase/functions/.env
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, webcrypto } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'supabase/functions/.env');

const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
const has = (key) => new RegExp(`^${key}=`, 'm').test(current);
const lines = [];

const b64url = (buf) => Buffer.from(buf).toString('base64url');
let publicKey = null;

if (!has('VAPID_KEYS_JSON')) {
  const pair = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const keys = {
    publicKey: await webcrypto.subtle.exportKey('jwk', pair.publicKey),
    privateKey: await webcrypto.subtle.exportKey('jwk', pair.privateKey),
  };
  publicKey = b64url(await webcrypto.subtle.exportKey('raw', pair.publicKey));
  lines.push('# Web Push: par de claves VAPID (JWK). No lo compartas.');
  lines.push(`VAPID_KEYS_JSON=${JSON.stringify(keys)}`);
}
if (!has('VAPID_SUBJECT')) {
  lines.push('# Contacto para los servicios de push: cámbialo por un correo o web del negocio.');
  lines.push('VAPID_SUBJECT=mailto:contacto@example.com');
}
if (!has('EKP_CRON_SECRET')) {
  lines.push('# Clave de la tarea programada (la misma va en Vault: ver supabase/setup/cron.sql).');
  lines.push(`EKP_CRON_SECRET=${randomBytes(24).toString('hex')}`);
}
if (!has('EKP_TIME_ZONE')) lines.push('EKP_TIME_ZONE=America/Caracas');
if (!has('EKP_INITIAL_DATA')) {
  lines.push('# demo: arranca con datos de ejemplo · limpio: negocio vacío (solo cuenta la primera vez).');
  lines.push('EKP_INITIAL_DATA=demo');
}
if (!has('EKP_ALLOWED_ORIGINS')) {
  lines.push('# Dominios de la app separados por coma (por ejemplo https://app.tunegocio.com). * = cualquiera.');
  lines.push('EKP_ALLOWED_ORIGINS=*');
}

if (lines.length === 0) {
  console.log('supabase/functions/.env ya tiene todas las claves. No se cambió nada.');
} else {
  const sep = current && !current.endsWith('\n') ? '\n' : '';
  writeFileSync(file, current + sep + lines.join('\n') + '\n');
  console.log(`Claves guardadas en supabase/functions/.env (${lines.filter((l) => !l.startsWith('#')).length} nuevas).`);
  if (publicKey) console.log(`Clave pública VAPID (la app la pide sola al servidor): ${publicKey}`);
  console.log('Revisa VAPID_SUBJECT y EKP_ALLOWED_ORIGINS antes de publicar.');
}
