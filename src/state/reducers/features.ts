import type { ActionOf } from '../actions';
import { auditEntry, prependAudit } from '../helpers';
import type { AppData } from '../types';

/** Enciende o apaga los premios (canje de puntos) para todo el negocio. */
export function setRewards(state: AppData, a: ActionOf<'features/setRewards'>): AppData {
  const { enabled } = a.payload;
  if (state.features.rewards === enabled) return state;
  return {
    ...state,
    features: { ...state.features, rewards: enabled },
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: enabled ? 'Encendió los premios' : 'Apagó los premios',
        target: 'Premios (canje de puntos)',
        oldValue: state.features.rewards ? 'Encendido' : 'Apagado',
        newValue: enabled ? 'Encendido' : 'Apagado',
      }),
    ]),
  };
}
