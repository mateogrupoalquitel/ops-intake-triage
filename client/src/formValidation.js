// Validación de formato del formulario (pura, testeable con node:test).
// Los campos críticos vacíos NO bloquean el guardado (el pedido queda Bloqueado);
// lo que sí bloquea son datos mal formados, que el backend rechazaría o guardaría mal.

export const MAX_LEN = {
  client_event_name: 200,
  items_text: 4000,
  address: 500,
  contact_info: 300,
  notes: 4000,
};

const LOCAL_DT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

// Valor de <input type="datetime-local"> -> Date (hora local) o null si es inválido.
export function parseLocalDateTime(value) {
  const m = LOCAL_DT.exec(value || '');
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  // Rechaza fechas que JS "corrige" (ej. 31/02 -> 03/03)
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date;
}

/**
 * @param form valores del formulario
 * @param ctx { dateBadInput: boolean (validity.badInput del input), now: Date }
 * @returns { errors: {campo: msg}, warnings: {campo: msg} }
 */
export function validateForm(form, { dateBadInput = false, now = new Date() } = {}) {
  const errors = {};
  const warnings = {};

  const dt = form.delivery_datetime;
  if (dateBadInput) {
    errors.delivery_datetime = 'Fecha/hora incompleta: completá día, mes, año, hora y minutos, o borrala.';
  } else if (dt) {
    const date = parseLocalDateTime(dt);
    if (!date) {
      errors.delivery_datetime = 'Fecha/hora inválida.';
    } else if (date.getFullYear() < 2000 || date.getFullYear() > 2100) {
      errors.delivery_datetime = 'El año tiene que estar entre 2000 y 2100.';
    } else if (date < now) {
      warnings.delivery_datetime = 'La fecha ya pasó. Revisala si es un pedido nuevo.';
    }
  }

  for (const [field, max] of Object.entries(MAX_LEN)) {
    const v = form[field];
    if (typeof v === 'string' && v.trim().length > max) {
      errors[field] = `Máximo ${max} caracteres (tiene ${v.trim().length}).`;
    }
  }

  if (form.delivery_type && !['pickup', 'delivery'].includes(form.delivery_type)) {
    errors.delivery_type = 'Elegí Retiro o Envío.';
  }

  const contact = (form.contact_info || '').trim();
  const hasPhone = contact.replace(/\D/g, '').length >= 6;
  const hasEmail = /\S+@\S+\.\S+/.test(contact);
  if (contact && !hasPhone && !hasEmail) {
    warnings.contact_info = 'No parece tener teléfono ni mail.';
  }

  return { errors, warnings };
}

// Arma el body para la API. delivery_datetime local -> ISO con zona.
export function toPayload(form) {
  const date = form.delivery_datetime ? parseLocalDateTime(form.delivery_datetime) : null;
  return { ...form, delivery_datetime: date ? date.toISOString() : null };
}
