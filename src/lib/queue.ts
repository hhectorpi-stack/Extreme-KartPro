import type { Booking } from '../types';
import { timeToMinutes } from './dates';

export const BAY_COUNT = 3;
export const BAYS: number[] = Array.from({ length: BAY_COUNT }, (_, i) => i + 1);

/** Máximo de reservas por horario: una por bahía. */
export const SLOT_CAPACITY = BAY_COUNT;

export function isInBay(b: Booking): boolean {
  return b.stage === 'en_lavado' || b.stage === 'secado_detalles';
}

export function occupiedBays(bookings: Booking[], excludeId?: string): Set<number> {
  const set = new Set<number>();
  for (const b of bookings) {
    if (b.id !== excludeId && isInBay(b) && b.bay) set.add(b.bay);
  }
  return set;
}

export function freeBays(bookings: Booking[], excludeId?: string): number[] {
  const taken = occupiedBays(bookings, excludeId);
  return BAYS.filter((n) => !taken.has(n));
}

export type SlotState = 'free' | 'full' | 'past';

export function slotTakenCount(bookings: Booking[], date: string, slot: string, excludeId?: string): number {
  return bookings.filter((b) => b.id !== excludeId && b.date === date && b.timeSlot === slot && !b.isWalkIn).length;
}

export function slotState(
  bookings: Booking[],
  date: string,
  slot: string,
  today: string,
  nowMinutes: number
): SlotState {
  if (date < today || (date === today && timeToMinutes(slot) <= nowMinutes)) return 'past';
  return slotTakenCount(bookings, date, slot) >= SLOT_CAPACITY ? 'full' : 'free';
}

export function firstOpenSlot(
  bookings: Booking[],
  slots: string[],
  date: string,
  today: string,
  nowMinutes: number
): string | null {
  return slots.find((s) => slotState(bookings, date, s, today, nowMinutes) === 'free') ?? null;
}

/** Cola de hoy: lo que no se ha entregado y no es de un día futuro. */
export function isInQueue(b: Booking, today: string): boolean {
  return b.stage !== 'entregado' && b.date <= today;
}

/** Orden de llegada: fecha, hora del turno (los ingresos sin cita usan su hora local de llegada) y creación. */
export function compareQueueOrder(a: Booking, b: Booking): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.timeSlot !== b.timeSlot) return a.timeSlot < b.timeSlot ? -1 : 1;
  if (a.createdAt === b.createdAt) return 0;
  return a.createdAt < b.createdAt ? -1 : 1;
}

/** Espera aproximada para quien llega ahora: minutos de la cola repartidos entre bahías. */
export function estimateWaitMin(queue: Booking[]): number {
  const waiting = queue.filter((b) => b.stage === 'en_espera');
  const inBay = queue.filter(isInBay);
  const pendingMinutes = waiting.reduce((s, b) => s + (b.estimatedMin || 25), 0);
  const busyPenalty = inBay.length >= BAY_COUNT ? 15 : 0;
  return Math.round(pendingMinutes / BAY_COUNT) + busyPenalty;
}

const COUNT_WORDS = ['', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'];

/** «Dos vehículos delante de ti»: lo único que el cliente ve de la cola ajena. */
export function vehiclesAheadText(count: number): string {
  if (count <= 0) return 'No hay vehículos delante de ti';
  const word = count < COUNT_WORDS.length ? COUNT_WORDS[count] : String(count);
  return `${word} vehículo${count === 1 ? '' : 's'} delante de ti`;
}
