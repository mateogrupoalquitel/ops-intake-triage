import { STATUS_LABELS, fieldLabel } from './constants.js';

const MANUAL = ['in_prep', 'dispatched', 'cancelled'];

// Resumen legible del estado de un pedido para el detalle (puro, testeable).
// tone: 'ok' | 'warn' | 'muted'
export function summarizeOrder(order) {
  const missing = Array.isArray(order?.missing_fields) ? order.missing_fields : [];
  const labels = missing.map(fieldLabel);
  const status = order?.status;
  const n = labels.length;
  const faltan = n === 1 ? 'Falta 1 dato' : `Faltan ${n} datos`;

  if (status === 'cancelled') {
    return { tone: 'muted', title: 'Pedido cancelado', detail: 'Usá “Reabrir” para volver a evaluarlo con la regla de triage.', missing: labels };
  }
  if (MANUAL.includes(status)) {
    return n
      ? { tone: 'warn', title: `${STATUS_LABELS[status]} con datos incompletos`, detail: `${faltan}: ${labels.join(', ')}. El estado manual se mantiene igual.`, missing: labels }
      : { tone: 'ok', title: STATUS_LABELS[status], detail: 'Todos los datos críticos están completos.', missing: [] };
  }
  return n
    ? { tone: 'warn', title: `${faltan} para quedar Listo`, detail: labels.join(', '), missing: labels }
    : { tone: 'ok', title: 'Listo para preparar', detail: 'Todos los datos críticos están completos.', missing: [] };
}
