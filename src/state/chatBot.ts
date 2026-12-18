import { PAYMENT_METHODS, STAGE_LABELS } from '../data/catalog';
import { compareQueueOrder, estimateWaitMin, isInQueue } from '../lib/queue';
import type { AppData } from './types';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Respuestas del asistente automático con datos reales de la cola y de la
 * reserva del cliente. El chat con una persona del local necesita servidor.
 */
export function autoReply(state: Pick<AppData, 'bookings'>, clientId: string, text: string, today: string): string {
  const q = norm(text);
  const queue = state.bookings.filter((b) => isInQueue(b, today)).sort(compareQueueOrder);
  const mine = queue.find((b) => b.clientId === clientId);

  if (/(tiempo|falta|mi carro|mi auto|mi vehiculo|listo|estado)/.test(q)) {
    if (!mine) return 'No veo un vehículo tuyo en la cola de hoy. Si acabas de llegar, avisa en recepción.';
    const info = STAGE_LABELS[mine.stage];
    if (mine.stage === 'en_espera') {
      const ahead = queue.filter((b) => b.stage === 'en_espera' && compareQueueOrder(b, mine) < 0);
      return `Tu ${mine.vehicleModel} (${mine.plate}) está en espera. Hay ${ahead.length} vehículo(s) antes que tú; entra a bahía en unos ${estimateWaitMin(ahead)} min.`;
    }
    return `Tu ${mine.vehicleModel} (${mine.plate}) está en "${info.label}"${mine.bay ? ` en la bahía ${mine.bay}` : ''}. ${info.desc}`;
  }
  if (/(sello|gratis|premio|puntos)/.test(q)) {
    return 'Cada servicio pagado suma 1 sello en tu tarjeta. Con 10 sellos tu próximo lavado Básico es gratis.';
  }
  if (/(cola|espera|cuantos)/.test(q)) {
    const waiting = queue.filter((b) => b.stage === 'en_espera').length;
    return `Ahora hay ${waiting} vehículo(s) en espera. Espera aproximada para quien llega: ${estimateWaitMin(queue)} min.`;
  }
  if (/(pago|pagar|pix|movil|zelle|efectivo|tarjeta|punto)/.test(q)) {
    return `Aceptamos: ${PAYMENT_METHODS.map((p) => p.label).join(', ')}. El pago se confirma en caja y ahí se suma tu sello.`;
  }
  if (/(horario|hora|abren|cierran|abierto)/.test(q)) {
    return 'Atendemos de lunes a sábado de 8:00 a 18:00 (último turno 17:15).';
  }
  return 'Soy el asistente automático. Puedo decirte cómo va tu vehículo, la cola de espera, los métodos de pago o el horario. Para otra consulta, llama o escribe al local.';
}
