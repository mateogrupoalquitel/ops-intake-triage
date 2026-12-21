export const STATUS_LABELS = {
  blocked: 'Bloqueado',
  ready: 'Listo',
  in_prep: 'En preparación',
  dispatched: 'Despachado',
  cancelled: 'Cancelado',
};

export const FILTERS = ['all', 'blocked', 'ready', 'in_prep', 'dispatched', 'cancelled'];

export const FIELD_LABELS = {
  client_event_name: 'Cliente / evento',
  delivery_datetime: 'Fecha y hora',
  items_text: 'Ítems',
  delivery_type: 'Tipo de entrega',
  address: 'Dirección',
  contact_info: 'Contacto',
  notes: 'Notas',
};

export const DELIVERY_LABELS = { pickup: 'Retiro', delivery: 'Envío' };

export const fieldLabel = (f) => FIELD_LABELS[f] || f;

export function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('es-AR', {
    weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

// ISO -> valor para <input type="datetime-local"> en hora local
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
