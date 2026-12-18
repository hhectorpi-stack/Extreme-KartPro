import type { StaffRole } from '../types';
import { randomCode } from './ids';
import { sha256Hex } from './sha256';

/**
 * PIN del personal guardado como hash con sal en este dispositivo.
 * Es una barrera local mientras no haya servidor: con backend, el acceso del
 * personal debe validarse allí (Supabase Auth / Firebase Auth).
 */

const KEY = 'ekp_staff_pins_v1';
export const PIN_PATTERN = /^\d{4,8}$/;
export const STAFF_ROLES: StaffRole[] = ['operador', 'gerente', 'admin', 'developer'];

export interface PinRecord {
  salt: string;
  hash: string;
}

type PinStore = Partial<Record<StaffRole, PinRecord>>;

export function hashPin(pin: string, salt: string): string {
  return sha256Hex(`${salt}:${pin}`);
}

export function createPinRecord(pin: string): PinRecord {
  if (!PIN_PATTERN.test(pin)) throw new Error('El PIN debe tener de 4 a 8 dígitos.');
  const salt = randomCode(16);
  return { salt, hash: hashPin(pin, salt) };
}

export function checkPin(record: PinRecord | undefined, pin: string): boolean {
  if (!record) return false;
  return hashPin(pin, record.salt) === record.hash;
}

function loadPins(): PinStore {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PinStore) : {};
  } catch {
    return {};
  }
}

function savePins(store: PinStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // almacenamiento lleno o bloqueado
  }
}

export function hasStaffPin(role: StaffRole): boolean {
  return !!loadPins()[role];
}

export function verifyStaffPin(role: StaffRole, pin: string): boolean {
  return checkPin(loadPins()[role], pin);
}

export function setStaffPin(role: StaffRole, pin: string): void {
  const store = loadPins();
  store[role] = createPinRecord(pin);
  savePins(store);
}

export function staffPinStatus(): Record<StaffRole, boolean> {
  const store = loadPins();
  return {
    operador: !!store.operador,
    gerente: !!store.gerente,
    admin: !!store.admin,
    developer: !!store.developer,
  };
}
