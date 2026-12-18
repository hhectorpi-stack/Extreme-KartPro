import { useEffect } from 'react';

const TICK_MS = 60_000;

/**
 * Ejecuta las alertas automáticas cada minuto mientras haya una sesión de
 * personal con permiso abierta en este dispositivo. El reductor decide si hay
 * algo que hacer (diarias una vez por día, recordatorios una vez por reserva).
 * Con servidor, esto pasa a ser una tarea programada (cron) que no depende de
 * que alguien tenga la app abierta.
 */
export function useAlertScheduler(enabled: boolean, runDueAlerts: () => void): void {
  useEffect(() => {
    if (!enabled) return;
    runDueAlerts();
    const timer = window.setInterval(runDueAlerts, TICK_MS);
    return () => window.clearInterval(timer);
  }, [enabled, runDueAlerts]);
}
