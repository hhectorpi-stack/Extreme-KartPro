/**
 * Utilidades de fecha en HORA LOCAL del dispositivo.
 * Nunca usar `toISOString().slice(0, 10)` para "hoy": eso da la fecha en UTC
 * y en Brasil/Venezuela después de las 20–21 h devuelve el día siguiente.
 */

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayLocal(now: Date = new Date()): string {
  return toLocalDateStr(now);
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

export function addDaysLocal(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return toLocalDateStr(d);
}

/** Días completos entre dos fechas locales (to - from). Tolera cambios de horario. */
export function daysBetween(from: string, to: string): number {
  return Math.round((parseLocalDate(to).getTime() - parseLocalDate(from).getTime()) / 86_400_000);
}

export function yearOf(dateStr: string): number {
  return Number(dateStr.slice(0, 4));
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesOfDay(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

export function formatHHMM(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** ¿El cumpleaños (YYYY-MM-DD) cae en `dateStr`? Los nacidos el 29/02 celebran el 28/02 en años no bisiestos. */
export function isBirthdayOn(birthday: string | undefined, dateStr: string): boolean {
  if (!birthday) return false;
  const b = birthday.split('-');
  const t = dateStr.split('-');
  if (b.length !== 3 || t.length !== 3) return false;
  if (b[1] === '02' && b[2] === '29' && !isLeapYear(Number(t[0]))) {
    return t[1] === '02' && t[2] === '28';
  }
  return b[1] === t[1] && b[2] === t[2];
}

export function formatDateShort(dateStr: string): string {
  return parseLocalDate(dateStr).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-VE', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelative(iso: string, nowMs: number = Date.now()): string {
  const diffMin = Math.floor((nowMs - new Date(iso).getTime()) / 60_000);
  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `Hace ${h} h`;
  return new Date(iso).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
}

/** "Hoy", "Ayer", "Hace N días" o la fecha corta. */
export function formatLastVisit(dateStr: string | null, today: string): string {
  if (!dateStr) return 'Sin visitas';
  const diff = daysBetween(dateStr, today);
  if (diff <= 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  if (diff < 30) return `Hace ${diff} días`;
  return formatDateShort(dateStr);
}
