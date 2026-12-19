// Locución del video con VoiceStudio (https://github.com/debpalash/VoiceStudio), local y sin internet.
//
// Usa su API compatible con OpenAI: POST /v1/audio/speech (puerto 3900). Si VoiceStudio no
// está corriendo, lo arranca en segundo plano con su comando `voicestudio` y lo apaga al terminar.
// Cada frase se guarda en Video/voz/ y solo se vuelve a generar si cambia el texto o la voz.
//
// Variables: VOICESTUDIO_URL (por defecto http://127.0.0.1:3900), OMNIVOICE_API_KEY (si el
// backend la pide), VOICESTUDIO_CLI (ruta al comando si no está en el PATH).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const URL_BASE = (process.env.VOICESTUDIO_URL || 'http://127.0.0.1:3900').replace(/\/$/, '');

/** Voz diseñada por atributos de OmniVoice (sin muestra de audio). */
export const DEFAULT_DESIGN = 'male, young adult, low pitch';

function cliPath() {
  const candidates = [
    process.env.VOICESTUDIO_CLI,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Programs', 'VoiceStudio', 'resources', 'cli', 'voicestudio.exe'),
    '/Applications/VoiceStudio.app/Contents/Resources/cli/voicestudio',
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) ?? 'voicestudio';
}

function headers() {
  const h = { 'Content-Type': 'application/json' };
  if (process.env.OMNIVOICE_API_KEY) h.Authorization = `Bearer ${process.env.OMNIVOICE_API_KEY}`;
  return h;
}

async function healthy() {
  try {
    const res = await fetch(`${URL_BASE}/health`, { headers: headers(), signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Duración de un WAV PCM en milisegundos (lee la cabecera). */
export function wavMs(file) {
  const buf = readFileSync(file);
  let byteRate = 0;
  for (let i = 12; i + 8 <= buf.length; ) {
    const id = buf.toString('ascii', i, i + 4);
    const size = buf.readUInt32LE(i + 4);
    if (id === 'fmt ') byteRate = buf.readUInt32LE(i + 16);
    if (id === 'data') return byteRate ? Math.round((Math.min(size, buf.length - i - 8) / byteRate) * 1000) : 0;
    i += 8 + size + (size % 2);
  }
  return 0;
}

/**
 * Arranca VoiceStudio si hace falta. Devuelve { ok, started, reason }.
 * `started` indica que lo arrancamos nosotros (y hay que apagarlo al final).
 */
export async function ensureVoiceStudio() {
  if (await healthy()) return { ok: true, started: false };
  const cli = cliPath();
  const run = spawnSync(cli, ['engines', 'list'], { encoding: 'utf8', timeout: 240_000 });
  if (run.error) return { ok: false, started: false, reason: `No encontré VoiceStudio (${cli}). Instálalo o indica VOICESTUDIO_CLI.` };
  const out = `${run.stdout ?? ''}${run.stderr ?? ''}`;
  if (/has not finished setup/i.test(out)) {
    spawnSync(cli, ['stop'], { timeout: 60_000 });
    return { ok: false, started: false, reason: 'VoiceStudio no terminó su configuración inicial: ábrelo una vez y complétala.' };
  }
  for (let i = 0; i < 60 && !(await healthy()); i++) await new Promise((r) => setTimeout(r, 2000));
  if (!(await healthy())) {
    spawnSync(cli, ['stop'], { timeout: 60_000 });
    return { ok: false, started: false, reason: `VoiceStudio no respondió en ${URL_BASE}.` };
  }
  return { ok: true, started: true };
}

export function stopVoiceStudio() {
  spawnSync(cliPath(), ['stop'], { timeout: 60_000 });
}

/**
 * Genera (o reutiliza) un WAV por frase. `lines`: [{ n, text }].
 * Opciones: design (atributos de voz), profile (voz guardada en VoiceStudio: nombre o ID), dir.
 * Devuelve Map n → { file, ms }.
 */
export async function synthesize(lines, { design = DEFAULT_DESIGN, profile = null, dir, speed = 1.0 }) {
  mkdirSync(dir, { recursive: true });
  const indexFile = join(dir, 'indice.json');
  const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : {};
  const result = new Map();

  for (const { n, text } of lines) {
    const key = createHash('sha256').update(JSON.stringify({ text, design, profile, speed })).digest('hex').slice(0, 16);
    const file = join(dir, `${String(n).padStart(2, '0')}.wav`);
    if (index[n] !== key || !existsSync(file)) {
      const body = {
        model: 'tts-1', // el motor activo de VoiceStudio
        input: text,
        voice: profile ?? 'default',
        language: 'es',
        response_format: 'wav',
        speed,
        seed: 7,
        ...(profile ? {} : { instruct: design }),
      };
      const res = await fetch(`${URL_BASE}/v1/audio/speech`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(600_000),
      });
      if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`VoiceStudio respondió ${res.status} a la frase ${n}: ${detail.slice(0, 300)}`);
      }
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      index[n] = key;
      writeFileSync(indexFile, JSON.stringify(index, null, 2));
      console.log(`  ♪ voz ${String(n).padStart(2, '0')}: «${text}»`);
    }
    result.set(n, { file, ms: wavMs(file) });
  }
  return result;
}
