import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeMissingFields, triage } from '../src/triage.js';

const complete = {
  client_event_name: 'Boda X',
  delivery_datetime: '2027-01-10T18:00:00Z',
  items_text: '2x parlante',
  delivery_type: 'pickup',
  address: null,
  contact_info: 'Ana 11 5555',
  notes: null,
};

test('pedido completo de retiro queda ready', () => {
  assert.deepEqual(triage(complete), { status: 'ready', missing_fields: [] });
});

test('envío sin dirección queda blocked con address', () => {
  const r = triage({ ...complete, delivery_type: 'delivery', address: '  ' });
  assert.deepEqual(r, { status: 'blocked', missing_fields: ['address'] });
});

test('retiro sin dirección no bloquea', () => {
  assert.deepEqual(computeMissingFields({ ...complete, address: '' }), []);
});

test('envío con dirección queda ready', () => {
  assert.equal(triage({ ...complete, delivery_type: 'delivery', address: 'Calle 1' }).status, 'ready');
});

test('notes nunca bloquea', () => {
  assert.equal(triage({ ...complete, notes: '' }).status, 'ready');
});

test('pedido vacío reporta todos los críticos en orden', () => {
  assert.deepEqual(computeMissingFields({}), [
    'client_event_name', 'delivery_datetime', 'items_text', 'delivery_type', 'contact_info',
  ]);
});

test('delivery_type inválido cuenta como faltante', () => {
  assert.deepEqual(computeMissingFields({ ...complete, delivery_type: 'courier' }), ['delivery_type']);
});

test('strings con solo espacios cuentan como vacíos', () => {
  assert.deepEqual(computeMissingFields({ ...complete, client_event_name: '   ' }), ['client_event_name']);
});

for (const s of ['in_prep', 'dispatched', 'cancelled']) {
  test(`estado manual ${s} no se pisa, pero missing_fields se recalcula`, () => {
    const r = triage({ ...complete, contact_info: '', status: s });
    assert.deepEqual(r, { status: s, missing_fields: ['contact_info'] });
  });
}

test('blocked pasa a ready cuando se completa', () => {
  assert.equal(triage({ ...complete, status: 'blocked' }).status, 'ready');
});

test('ready pasa a blocked si se borra un crítico', () => {
  assert.equal(triage({ ...complete, items_text: '', status: 'ready' }).status, 'blocked');
});
