import type { ActionOf } from '../actions';
import { auditEntry, prependAudit } from '../helpers';
import { MAX_OVERLAYS, type AppData } from '../types';

const AUDIENCE_LABEL = { todos: 'Todos', clientes: 'Clientes', personal: 'Personal' } as const;

/** Publica un aviso emergente. Nunca más de MAX_OVERLAYS a la vez. */
export function addOverlay(state: AppData, a: ActionOf<'overlay/add'>): AppData {
  const { overlay } = a.payload;
  if (state.overlays.length >= MAX_OVERLAYS) return state;
  if (state.overlays.some((o) => o.id === overlay.id)) return state;
  return {
    ...state,
    overlays: [overlay, ...state.overlays],
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', {
        category: 'sistema',
        action: `Publicó aviso emergente (${overlay.kind})`,
        target: overlay.title,
        newValue: `Para: ${AUDIENCE_LABEL[overlay.audience]}`,
      }),
    ]),
  };
}

export function removeOverlay(state: AppData, a: ActionOf<'overlay/remove'>): AppData {
  const target = state.overlays.find((o) => o.id === a.payload.id);
  if (!target) return state;
  return {
    ...state,
    overlays: state.overlays.filter((o) => o.id !== target.id),
    auditLog: prependAudit(state, [
      auditEntry(a.meta, '1', { category: 'sistema', action: 'Quitó aviso emergente', target: target.title }),
    ]),
  };
}
