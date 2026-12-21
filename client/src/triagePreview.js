// Vista previa en vivo para el formulario. NO es la fuente de verdad:
// la regla oficial está en server/src/triage.js y el backend la recalcula al guardar.
// Mantener alineado con computeMissingFields() del server.
const isBlank = (v) => v === null || v === undefined || String(v).trim() === '';

export function previewMissingFields(o) {
  const missing = [];
  if (isBlank(o.client_event_name)) missing.push('client_event_name');
  if (isBlank(o.delivery_datetime)) missing.push('delivery_datetime');
  if (isBlank(o.items_text)) missing.push('items_text');
  if (!['pickup', 'delivery'].includes(o.delivery_type)) missing.push('delivery_type');
  if (o.delivery_type === 'delivery' && isBlank(o.address)) missing.push('address');
  if (isBlank(o.contact_info)) missing.push('contact_info');
  return missing;
}
