import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrderFilter } from '../src/orderQuery.js';

test('sin filtros no hay WHERE', () => {
  assert.deepEqual(buildOrderFilter({}), { where: '', params: [] });
  assert.deepEqual(buildOrderFilter({ status: 'all', q: '   ' }), { where: '', params: [] });
});

test('status válido', () => {
  assert.deepEqual(buildOrderFilter({ status: 'blocked' }), { where: 'WHERE status = $1', params: ['blocked'] });
});

test('status inválido -> error 400', () => {
  assert.throws(() => buildOrderFilter({ status: 'nope' }), (e) => e.status === 400);
  assert.throws(() => buildOrderFilter({ status: ['blocked', 'ready'] }), (e) => e.status === 400);
});

test('q de texto busca por cliente/evento con ILIKE', () => {
  assert.deepEqual(buildOrderFilter({ q: ' Boda ' }), {
    where: 'WHERE client_event_name ILIKE $1',
    params: ['%Boda%'],
  });
});

test('q numérico o con # busca por id o por nombre', () => {
  for (const q of ['42', '#42']) {
    assert.deepEqual(buildOrderFilter({ q }), {
      where: 'WHERE (id = $2 OR client_event_name ILIKE $1)',
      params: [`%${q}%`, 42],
    });
  }
});

test('status + q se combinan con AND y numeración correcta', () => {
  assert.deepEqual(buildOrderFilter({ status: 'ready', q: '#7' }), {
    where: 'WHERE status = $1 AND (id = $3 OR client_event_name ILIKE $2)',
    params: ['ready', '%#7%', 7],
  });
});

test('comodines de LIKE se escapan', () => {
  assert.deepEqual(buildOrderFilter({ q: '50%_off\\' }).params, ['%50\\%\\_off\\\\%']);
});

test('includeStatus=false ignora status (para counts)', () => {
  assert.deepEqual(buildOrderFilter({ status: 'blocked', q: 'x' }, { includeStatus: false }).params, ['%x%']);
});

test('q que no es string (?q=a&q=b) se ignora', () => {
  assert.deepEqual(buildOrderFilter({ q: ['a', 'b'] }), { where: '', params: [] });
});
