import { createActions } from '../../context/createActions';
import { seededRandom, withRandomSource } from '../../lib/ids';
import type { AppAction } from '../../state/actions';
import { appReducer } from '../../state/reducer';
import type { AppData } from '../../state/types';
import type { ExchangeRates } from '../../types';

/** Un cambio hecho en el teléfono que el servidor todavía no confirmó. */
export interface PendingCommand {
  id: string;
  name: string;
  args: unknown[];
  seed: string;
}

/**
 * Aplica un comando como lo hará el servidor: mismas validaciones, mismo reductor y
 * misma semilla (así coinciden los códigos de reserva, cupones y pedidos).
 */
export function applyCommand(state: AppData, rates: ExchangeRates, cmd: PendingCommand): { state: AppData; result: unknown } {
  let current = state;
  const dispatch = (action: AppAction): boolean => {
    const next = appReducer(current, action);
    if (next === current) return false;
    current = next;
    return true;
  };
  const actions = createActions({ dispatch, getState: () => current, getRates: () => rates });
  const fn = (actions as unknown as Record<string, ((...a: unknown[]) => unknown) | undefined>)[cmd.name];
  if (typeof fn !== 'function') return { state, result: { ok: false, error: 'Acción no válida.' } };
  try {
    const result = withRandomSource(seededRandom(cmd.seed), () => fn(...cmd.args));
    return { state: current, result };
  } catch {
    return { state, result: { ok: false, error: 'No se pudo aplicar el cambio.' } };
  }
}

/** Lo último del servidor más los cambios propios que siguen en camino. */
export function replayPending(state: AppData, rates: ExchangeRates, pending: readonly PendingCommand[]): AppData {
  return pending.reduce((s, cmd) => applyCommand(s, rates, cmd).state, state);
}
