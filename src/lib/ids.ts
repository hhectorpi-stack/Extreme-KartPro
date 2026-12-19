/**
 * Generación de identificadores y códigos.
 * Usa `crypto.getRandomValues` (disponible incluso en http por red local)
 * y siempre comprueba que el código no exista antes de usarlo.
 */

/** Sin I, O, 0 ni 1 para evitar confusiones al dictar o escribir un código. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Letras de control del ID de miembro (sin I, O ni Q). */
const CHECK_LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';

type RandomFill = (buf: Uint32Array) => void;

/** Fuente de azar activa: la del sistema, salvo dentro de `withRandomSource`. */
let override: RandomFill | null = null;

function fillRandom(buf: Uint32Array): void {
  if (override) {
    override(buf);
    return;
  }
  const c = globalThis.crypto;
  if (c?.getRandomValues) {
    c.getRandomValues(buf);
    return;
  }
  for (let i = 0; i < buf.length; i++) buf[i] = Math.floor(Math.random() * 0x1_0000_0000);
}

/**
 * Ejecuta `fn` (síncrona) con otra fuente de azar. La app y el servidor aplican la
 * misma acción con la misma semilla: así el código de reserva que ve el cliente al
 * instante es el mismo que guarda el servidor.
 */
export function withRandomSource<T>(fill: RandomFill, fn: () => T): T {
  const prev = override;
  override = fill;
  try {
    return fn();
  } finally {
    override = prev;
  }
}

/** Generador determinista (sfc32) a partir de una semilla de 32 caracteres hex. */
export function seededRandom(seedHex: string): RandomFill {
  const words = (seedHex.padEnd(32, '0').match(/.{8}/g) ?? []).slice(0, 4).map((w) => parseInt(w, 16) >>> 0);
  let [a, b, c, d] = words.length === 4 ? words : [1, 2, 3, 4];
  const next = () => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    const t = (a + b + d) >>> 0;
    d = (d + 1) >>> 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) >>> 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) >>> 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) next(); // descarta los primeros valores
  return (buf) => {
    for (let i = 0; i < buf.length; i++) buf[i] = next();
  };
}

/** Texto hex aleatorio de `bytes` bytes (siempre del sistema, nunca de una semilla). */
export function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  const c = globalThis.crypto;
  if (c?.getRandomValues) c.getRandomValues(buf);
  else for (let i = 0; i < bytes; i++) buf[i] = Math.floor(Math.random() * 256);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomInt(maxExclusive: number): number {
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  do {
    fillRandom(buf);
  } while (buf[0] >= limit);
  return buf[0] % maxExclusive;
}

export function randomCode(length: number, alphabet: string = CODE_ALPHABET): string {
  let out = '';
  for (let i = 0; i < length; i++) out += alphabet[randomInt(alphabet.length)];
  return out;
}

/** ID interno (no visible) para registros: transacciones, mensajes, bitácora… */
export function newId(): string {
  const c = globalThis.crypto;
  if (!override && c && typeof c.randomUUID === 'function') return c.randomUUID();
  // UUID v4 armado con la fuente activa (determinista dentro de withRandomSource).
  const buf = new Uint32Array(4);
  fillRandom(buf);
  const hex = Array.from(buf, (n) => n.toString(16).padStart(8, '0')).join('');
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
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
