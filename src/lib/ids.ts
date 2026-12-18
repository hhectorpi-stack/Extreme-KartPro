/**
 * Generación de identificadores y códigos.
 * Usa `crypto.getRandomValues` (disponible incluso en http por red local)
 * y siempre comprueba que el código no exista antes de usarlo.
 */

/** Sin I, O, 0 ni 1 para evitar confusiones al dictar o escribir un código. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Letras de control del ID de miembro (sin I, O ni Q). */
const CHECK_LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';

export function randomInt(maxExclusive: number): number {
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
    const buf = new Uint32Array(1);
    do {
      c.getRandomValues(buf);
    } while (buf[0] >= limit);
    return buf[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function randomCode(length: number, alphabet: string = CODE_ALPHABET): string {
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

/** ID interno (no visible) para registros: transacciones, mensajes, bitácora… */
export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `${Date.now().toString(36)}-${randomCode(12)}`;
}

/** Código visible con prefijo (ej. RSV-7K2M9P) que no choca con ninguno existente. */
export function uniqueCode(prefix: string, length: number, isTaken: (code: string) => boolean): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    const code = `${prefix}-${randomCode(length)}`;
    if (!isTaken(code)) return code;
  }
  throw new Error(`No se pudo generar un código único con prefijo ${prefix}`);
}

/**
 * Letra de control del ID de miembro. Pesos 1..4 módulo 23 (primo):
 * detecta cualquier dígito mal escrito y cualquier par de dígitos vecinos invertidos.
 */
export function clientCheckLetter(digits: string): string {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) sum += Number(digits[i]) * (i + 1);
  return CHECK_LETTERS[sum % CHECK_LETTERS.length];
}

export function makeClientId(digits: string): string {
  if (!/^\d{4}$/.test(digits)) throw new Error('El ID de miembro necesita 4 dígitos');
  return `EKP${digits}${clientCheckLetter(digits)}`;
}

export function normalizeClientId(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidClientId(raw: string): boolean {
  const m = /^EKP(\d{4})([A-Z])$/.exec(normalizeClientId(raw));
  return !!m && clientCheckLetter(m[1]) === m[2];
}

/** Genera un ID de miembro EKP####L libre. */
export function generateClientId(isTaken: (id: string) => boolean): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    const id = makeClientId(String(randomInt(10_000)).padStart(4, '0'));
    if (!isTaken(id)) return id;
  }
  for (let n = 0; n < 10_000; n++) {
    const id = makeClientId(String(n).padStart(4, '0'));
    if (!isTaken(id)) return id;
  }
  throw new Error('No quedan IDs de miembro disponibles');
}
