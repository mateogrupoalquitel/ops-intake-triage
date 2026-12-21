import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeOrder } from '../src/orderSummary.js';
import { needsConfirmation, actionsFor } from '../src/quickActions.js';
import { searchDelay } from '../src/search.js';

test('solo Cancelar pide confirmación', () => {
  assert.equal(needsConfirmation('cancelled'), true);
  for (const a of ['in_prep', 'dispatched', 'auto']) assert.equal(needsConfirmation(a), false);
});

test('toda fila que puede cancelarse pasa por la confirmación', () => {
  for (const s of ['blocked', 'ready', 'in_prep']) {
    assert.ok(actionsFor(s).some(([a]) => needsConfirmation(a)), s);
  }
});

test('limpiar la búsqueda se aplica al instante; escribir espera el debounce', () => {
  assert.equal(searchDelay(''), 0);
  assert.equal(searchDelay('   '), 0);
  assert.equal(searchDelay(null), 0);
  assert.equal(searchDelay('boda'), 250);
});

test('resumen: bloqueado lista los faltantes con nombres legibles', () => {
  const s = summarizeOrder({ status: 'blocked', missing_fields: ['address', 'contact_info'] });
  assert.equal(s.tone, 'warn');
  assert.equal(s.title, 'Faltan 2 datos para quedar Listo');
  assert.deepEqual(s.missing, ['Dirección', 'Contacto']);
});

test('resumen: singular con 1 faltante', () => {
  assert.equal(summarizeOrder({ status: 'blocked', missing_fields: ['address'] }).title, 'Falta 1 dato para quedar Listo');
});

test('resumen: listo sin faltantes', () => {
  const s = summarizeOrder({ status: 'ready', missing_fields: [] });
  assert.equal(s.tone, 'ok');
  assert.deepEqual(s.missing, []);
});

test('resumen: estado manual con faltantes avisa sin cambiar el estado', () => {
  const s = summarizeOrder({ status: 'in_prep', missing_fields: ['contact_info'] });
  assert.equal(s.tone, 'warn');
  assert.match(s.title, /En preparación/);
  assert.match(s.detail, /estado manual se mantiene/);
});

test('resumen: cancelado sugiere Reabrir', () => {
  const s = summarizeOrder({ status: 'cancelled', missing_fields: ['address'] });
  assert.equal(s.tone, 'muted');
  assert.match(s.detail, /Reabrir/);
});

test('resumen: tolera missing_fields ausente o inválido', () => {
  assert.deepEqual(summarizeOrder({ status: 'ready' }).missing, []);
  assert.deepEqual(summarizeOrder({ status: 'blocked', missing_fields: null }).missing, []);
});
