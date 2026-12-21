// Acciones rápidas del tablero según el estado actual. 'auto' = re-evaluar con la regla de triage.
export const QUICK_ACTIONS = {
  blocked: [['in_prep', 'Preparar'], ['cancelled', 'Cancelar'], ['auto', 'Re-evaluar']],
  ready: [['in_prep', 'Preparar'], ['cancelled', 'Cancelar']],
  in_prep: [['dispatched', 'Despachar'], ['auto', 'Volver a triage'], ['cancelled', 'Cancelar']],
  dispatched: [['auto', 'Volver a triage']],
  cancelled: [['auto', 'Reabrir']],
};

export const BUSY_LABELS = {
  in_prep: 'Preparando…',
  dispatched: 'Despachando…',
  cancelled: 'Cancelando…',
  auto: 'Re-evaluando…',
};

export const actionsFor = (status) => QUICK_ACTIONS[status] || [];

export const actionLabel = (status, action) =>
  (actionsFor(status).find(([a]) => a === action) || [action, action])[1];

// Estado por fila: { [id]: { action, error } }. Reducer puro.
export function rowReducer(state, event) {
  const { type, id } = event;
  switch (type) {
    case 'start':
      return { ...state, [id]: { action: event.action, error: null } };
    case 'success': {
      const next = { ...state };
      delete next[id];
      return next;
    }
    case 'failure':
      return { ...state, [id]: { action: null, lastAction: event.action, error: event.error } };
    case 'dismiss': {
      const next = { ...state };
      delete next[id];
      return next;
    }
    default:
      return state;
  }
}

export const isRowBusy = (state, id) => Boolean(state[id]?.action);

// Acciones destructivas que piden confirmación antes de ejecutarse.
export const needsConfirmation = (action) => action === 'cancelled';
