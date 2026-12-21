import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionsFor, actionLabel, isRowBusy, rowReducer, BUSY_LABELS } from '../src/quickActions.js';
import { normalizeSearch } from '../src/search.js';

test('acciones por estado (Preparar, Cancelar, Re-evaluar, Reabrir…)', () => {
  assert.deepEqual(actionsFor('blocked').map(([a]) => a), ['in_prep', 'cancelled', 'auto']);
  assert.deepEqual(actionsFor('cancelled'), [['auto', 'Reabrir']]);
  assert.deepEqual(actionsFor('desconocido'), []);
  assert.equal(actionLabel('blocked', 'auto'), 'Re-evaluar');
  assert.equal(actionLabel('in_prep', 'auto'), 'Volver a triage');
});

test('toda acción tiene etiqueta de carga', () => {
  for (const s of ['blocked', 'ready', 'in_prep', 'dispatched', 'cancelled']) {
    for (const [a] of actionsFor(s)) assert.ok(BUSY_LABELS[a], `${s}/${a}`);
  }
});

test('rowReducer: start -> busy, failure -> error, success/dismiss limpian', () => {
  let s = rowReducer({}, { type: 'start', id: 1, action: 'in_prep' });
  assert.equal(isRowBusy(s, 1), true);
  assert.equal(isRowBusy(s, 2), false);

  const err = new Error('Pedido no encontrado');
  s = rowReducer(s, { type: 'failure', id: 1, action: 'in_prep', error: err });
  assert.equal(isRowBusy(s, 1), false);
  assert.equal(s[1].error, err);
  assert.equal(s[1].lastAction, 'in_prep');

  assert.deepEqual(rowReducer(s, { type: 'dismiss', id: 1 }), {});
  const s2 = rowReducer({ 1: { action: 'auto' }, 2: { action: 'cancelled' } }, { type: 'success', id: 1 });
  assert.deepEqual(Object.keys(s2), ['2']);
});

test('filas independientes: un error en una no afecta otra', () => {
  let s = rowReducer({}, { type: 'start', id: 1, action: 'cancelled' });
  s = rowReducer(s, { type: 'start', id: 2, action: 'in_prep' });
  s = rowReducer(s, { type: 'failure', id: 1, action: 'cancelled', error: new Error('x') });
  assert.equal(isRowBusy(s, 2), true);
  assert.ok(s[1].error);
});

test('normalizeSearch recorta, colapsa espacios y limita', () => {
  assert.equal(normalizeSearch('  boda   martínez '), 'boda martínez');
  assert.equal(normalizeSearch(null), '');
  assert.equal(normalizeSearch('x'.repeat(150)).length, 100);
});
