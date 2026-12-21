// Integración con Postgres real. Corre solo si TEST_DATABASE_URL está definida:
//   TEST_DATABASE_URL=postgres://postgres@localhost:5432/ops_intake_test npm test
// ¡Vacía la tabla orders de esa base! Usar una base de test, nunca la de producción.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const DB = process.env.TEST_DATABASE_URL;
const opts = { skip: DB ? false : 'TEST_DATABASE_URL no definida' };

let base, server, pool;

before(async () => {
  if (!DB) return;
  process.env.DATABASE_URL = DB;
  process.env.CORS_ORIGIN = '';
  const db = await import('../src/db.js');
  pool = db.pool;
  await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  await pool.query('TRUNCATE orders RESTART IDENTITY');
  const { createApp } = await import('../src/app.js');
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await pool?.end();
});

const call = async (method, path, body) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};

const complete = {
  client_event_name: 'Boda Martínez',
  delivery_datetime: '2027-01-10T18:00:00-03:00',
  items_text: '2x parlante',
  delivery_type: 'pickup',
  contact_info: 'Pedro 11 5555',
};

test('flujo completo: crear, buscar, filtrar, contar, cambiar estado', opts, async () => {
  const a = await call('POST', '/orders', complete);
  assert.equal(a.status, 201);
  assert.equal(a.body.status, 'ready');

  const b = await call('POST', '/orders', { client_event_name: 'Congreso 50% Off', delivery_type: 'delivery' });
  assert.equal(b.body.status, 'blocked');
  assert.deepEqual(b.body.missing_fields, ['delivery_datetime', 'items_text', 'address', 'contact_info']);

  // Contrato: la lista sigue siendo un array
  const all = await call('GET', '/orders');
  assert.ok(Array.isArray(all.body));
  assert.equal(all.body.length, 2);

  // Búsqueda por texto (case-insensitive) y por #id
  assert.deepEqual((await call('GET', '/orders?q=boda')).body.map((o) => o.id), [a.body.id]);
  assert.deepEqual((await call('GET', `/orders?q=%23${b.body.id}`)).body.map((o) => o.id), [b.body.id]);
  assert.deepEqual((await call('GET', '/orders?q=50%25')).body.map((o) => o.id), [b.body.id]);
  assert.equal((await call('GET', '/orders?q=zzz')).body.length, 0);

  // status + q
  assert.equal((await call('GET', '/orders?status=blocked&q=boda')).body.length, 0);
  assert.equal((await call('GET', '/orders?status=ready&q=boda')).body.length, 1);

  // counts respeta q
  const counts = await call('GET', '/orders/counts?q=congreso');
  assert.equal(counts.body.all, 1);
  assert.equal(counts.body.blocked, 1);
  assert.equal(counts.body.ready, 0);

  // Mutaciones de estado: Preparar, Cancelar, Reabrir (auto)
  assert.equal((await call('PATCH', `/orders/${b.body.id}/status`, { status: 'in_prep' })).body.status, 'in_prep');
  assert.equal((await call('PATCH', `/orders/${b.body.id}/status`, { status: 'cancelled' })).body.status, 'cancelled');
  assert.equal((await call('PATCH', `/orders/${b.body.id}/status`, { status: 'auto' })).body.status, 'blocked');

  // Errores de mutación con mensaje legible
  const notFound = await call('PATCH', '/orders/9999/status', { status: 'in_prep' });
  assert.equal(notFound.status, 404);
  assert.equal(notFound.body.error, 'Pedido no encontrado');
  const badDate = await call('PATCH', `/orders/${a.body.id}`, { delivery_datetime: '31/02/2027' });
  assert.equal(badDate.status, 400);
  const badStatus = await call('GET', '/orders?status=nope');
  assert.equal(badStatus.status, 400);
});

test('contadores consistentes con la lista, con y sin búsqueda', opts, async () => {
  for (const q of ['', 'boda', 'congreso', 'zzz']) {
    const suffix = q ? `?q=${encodeURIComponent(q)}` : '';
    const counts = (await call('GET', `/orders/counts${suffix}`)).body;
    const list = (await call('GET', `/orders${suffix}`)).body;
    assert.equal(counts.all, list.length, `all q=${q}`);
    let sum = 0;
    for (const s of ['blocked', 'ready', 'in_prep', 'dispatched', 'cancelled']) {
      const sep = suffix ? '&' : '?';
      const filtered = (await call('GET', `/orders${suffix}${sep}status=${s}`)).body;
      assert.equal(counts[s], filtered.length, `${s} q=${q}`);
      sum += counts[s];
    }
    assert.equal(sum, counts.all, `suma q=${q}`);
  }
  // Limpiar la búsqueda vuelve al total
  const total = (await call('GET', '/orders/counts')).body.all;
  assert.equal(total, (await call('GET', '/orders')).body.length);
});
