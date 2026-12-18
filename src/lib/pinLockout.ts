/** Bloqueo temporal tras varios PIN incorrectos (por dispositivo). */

const KEY = 'ekp_pin_lock_v1';
export const MAX_PIN_ATTEMPTS = 5;
export const PIN_LOCK_MS = 60_000;

interface LockState {
  fails: number;
  until: number;
}

function read(): LockState {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<LockState>) : {};
    return { fails: Number(parsed.fails) || 0, until: Number(parsed.until) || 0 };
  } catch {
    return { fails: 0, until: 0 };
  }
}

function write(s: LockState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // almacenamiento bloqueado
  }
}

export function pinLockRemainingMs(now: number = Date.now()): number {
  return Math.max(0, read().until - now);
}

/** Registra un fallo. Devuelve cuántos intentos quedan (0 = quedó bloqueado). */
export function registerPinFailure(now: number = Date.now()): number {
  const s = read();
  const fails = s.until > now ? s.fails : s.fails + 1;
  if (fails >= MAX_PIN_ATTEMPTS) {
    write({ fails: 0, until: now + PIN_LOCK_MS });
    return 0;
  }
  write({ fails, until: 0 });
  return MAX_PIN_ATTEMPTS - fails;
}

export function resetPinFailures(): void {
  write({ fails: 0, until: 0 });
}
