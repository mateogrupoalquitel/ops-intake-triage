import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLocalDateTime, toPayload, validateForm, MAX_LEN } from '../src/formValidation.js';

const NOW = new Date(2026, 11, 21, 12, 0);
const base = {
  client_event_name: 'Boda', delivery_datetime: '2027-01-10T18:30', items_text: 'x',
  delivery_type: 'pickup', address: '', contact_info: 'Ana 11 5555-1234', notes: '',
};

test('formulario válido: sin errores ni advertencias', () => {
  assert.deepEqual(validateForm(base, { now: NOW }), { errors: {}, warnings: {} });
});

test('campos críticos vacíos NO son errores (se puede guardar como Bloqueado)', () => {
  const r = validateForm({ ...base, client_event_name: '', items_text: '', contact_info: '', delivery_datetime: '' }, { now: NOW });
  assert.deepEqual(r.errors, {});
});

test('fecha incompleta en el input (badInput) es error', () => {
  const r = validateForm({ ...base, delivery_datetime: '' }, { dateBadInput: true, now: NOW });
  assert.match(r.errors.delivery_datetime, /incompleta/);
});

test('fecha inexistente o mal formada es error', () => {
  for (const v of ['2027-02-31T10:00', '10/01/2027 18:00', '2027-13-01T10:00']) {
    assert.ok(validateForm({ ...base, delivery_datetime: v }, { now: NOW }).errors.delivery_datetime, v);
  }
});

test('año fuera de rango es error', () => {
  assert.match(validateForm({ ...base, delivery_datetime: '1999-12-31T10:00' }, { now: NOW }).errors.delivery_datetime, /2000/);
  assert.match(validateForm({ ...base, delivery_datetime: '2101-01-01T10:00' }, { now: NOW }).errors.delivery_datetime, /2100/);
});

test('fecha pasada es advertencia, no error', () => {
  const r = validateForm({ ...base, delivery_datetime: '2026-12-01T10:00' }, { now: NOW });
  assert.deepEqual(r.errors, {});
  assert.ok(r.warnings.delivery_datetime);
});

test('texto demasiado largo es error', () => {
  const r = validateForm({ ...base, client_event_name: 'a'.repeat(MAX_LEN.client_event_name + 1) }, { now: NOW });
  assert.match(r.errors.client_event_name, /Máximo/);
});

test('contacto sin teléfono ni mail es advertencia', () => {
  assert.ok(validateForm({ ...base, contact_info: 'Ana' }, { now: NOW }).warnings.contact_info);
  assert.equal(validateForm({ ...base, contact_info: 'ana@mail.com' }, { now: NOW }).warnings.contact_info, undefined);
  assert.equal(validateForm({ ...base, contact_info: '(011) 4444-9876' }, { now: NOW }).warnings.contact_info, undefined);
});

test('parseLocalDateTime acepta segundos y rechaza basura', () => {
  assert.ok(parseLocalDateTime('2027-01-10T18:30:00'));
  assert.equal(parseLocalDateTime(''), null);
  assert.equal(parseLocalDateTime('mañana'), null);
});

test('toPayload convierte la fecha local a ISO y vacía a null', () => {
  const p = toPayload(base);
  assert.equal(p.delivery_datetime, new Date(2027, 0, 10, 18, 30).toISOString());
  assert.equal(toPayload({ ...base, delivery_datetime: '' }).delivery_datetime, null);
});
