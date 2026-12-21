// ─────────────────────────────────────────────────────────────
// REGLA DE TRIAGE — único lugar donde se decide blocked / ready.
// Funciones puras: sin DB, sin Express. Ver test/triage.test.js.
// ─────────────────────────────────────────────────────────────

export const STATUSES = ['blocked', 'ready', 'in_prep', 'dispatched', 'cancelled'];
export const DELIVERY_TYPES = ['pickup', 'delivery'];

// Estados puestos a mano por operaciones: la regla automática NO los pisa.
export const MANUAL_STATUSES = ['in_prep', 'dispatched', 'cancelled'];

// Campos críticos, en el orden en que se reportan.
export const CRITICAL_FIELDS = [
  'client_event_name',
  'delivery_datetime',
  'items_text',
  'delivery_type',
  'address', // solo si delivery_type === 'delivery'
  'contact_info',
];

const isBlank = (v) => v === null || v === undefined || String(v).trim() === '';

/**
 * Devuelve los nombres de los campos críticos faltantes.
 * `notes` nunca bloquea.
 */
export function computeMissingFields(order = {}) {
  const missing = [];
  if (isBlank(order.client_event_name)) missing.push('client_event_name');
  if (isBlank(order.delivery_datetime)) missing.push('delivery_datetime');
  if (isBlank(order.items_text)) missing.push('items_text');
  if (!DELIVERY_TYPES.includes(order.delivery_type)) missing.push('delivery_type');
  if (order.delivery_type === 'delivery' && isBlank(order.address)) missing.push('address');
  if (isBlank(order.contact_info)) missing.push('contact_info');
  return missing;
}

/**
 * Aplica la regla completa.
 * - Siempre recalcula missing_fields.
 * - Si el estado actual es manual (in_prep/dispatched/cancelled) lo conserva.
 * - Si no: blocked si falta algo, ready si está completo.
 */
export function triage(order = {}) {
  const missing_fields = computeMissingFields(order);
  if (MANUAL_STATUSES.includes(order.status)) {
    return { status: order.status, missing_fields };
  }
  return { status: missing_fields.length > 0 ? 'blocked' : 'ready', missing_fields };
}
