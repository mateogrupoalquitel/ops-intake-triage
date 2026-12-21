// Tests HTTP sin base de datos real: la DB apunta a un puerto cerrado a propósito.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL = 'postgres://x:x@127.0.0.1:1/x';
const { createApp } = await import('../src/app.js');
const { shouldUseSsl } = await import('../src/db.js');

const FRONT = 'https://ops-intake-triage-client.vercel.app';

async function withServer(corsEnv, fn) {
  if (corsEnv === undefined) delete process.env.CORS_ORIGIN;
  else process.env.CORS_ORIGIN = corsEnv;
  const server = createApp().listen(0);
  try {
    return await fn(`http://localhost:${server.address().port}`);
  } finally {
    server.close();
  }
}

for (const raw of ['', '   ', ' , ,', undefined]) {
  test(`CORS_ORIGIN=${JSON.stringify(raw)} arranca y el preflight PATCH pasa`, async () => {
    await withServer(raw, async (url) => {
      const res = await fetch(`${url}/api/orders/1/status`, {
        method: 'OPTIONS',
        headers: { Origin: FRONT, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'content-type' },
      });
      assert.equal(res.status, 204);
      assert.equal(res.headers.get('access-control-allow-origin'), '*');
    });
  });
}

test('CORS corre antes de las rutas: health con DB caída igual trae allow-origin y muestra cors', async () => {
  await withServer(`${FRONT}/`, async (url) => {
    const res = await fetch(`${url}/api/health`, { headers: { Origin: FRONT } });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('access-control-allow-origin'), FRONT);
    const body = await res.json();
    assert.equal(body.db, 'down');
    assert.deepEqual(body.cors, [FRONT]);
  });
});

test('las rutas que usa el client existen (no 404) y los errores traen CORS', async () => {
  // Mismas rutas que client/src/api.js
  const routes = [
    ['GET', '/api/health'],
    ['GET', '/api/orders'],
    ['GET', '/api/orders?status=blocked'],
    ['GET', '/api/orders/counts'],
    ['GET', '/api/orders/1'],
    ['POST', '/api/orders'],
    ['PATCH', '/api/orders/1'],
    ['PATCH', '/api/orders/1/status'],
  ];
  await withServer(FRONT, async (url) => {
    for (const [method, path] of routes) {
      const res = await fetch(`${url}${path}`, {
        method,
        headers: { Origin: FRONT, 'Content-Type': 'application/json' },
        body: method === 'GET' ? undefined : JSON.stringify({ status: 'auto' }),
      });
      assert.notEqual(res.status, 404, `${method} ${path}`);
      assert.equal(res.headers.get('access-control-allow-origin'), FRONT, `${method} ${path}`);
    }
    const missing = await fetch(`${url}/api/nope`, { headers: { Origin: FRONT } });
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('access-control-allow-origin'), FRONT);
  });
});

test('shouldUseSsl: External URL de Render sí, Internal no, flag manda', () => {
  assert.equal(shouldUseSsl('postgres://u:p@dpg-abc-a.oregon-postgres.render.com/db', undefined), true);
  assert.equal(shouldUseSsl('postgres://u:p@dpg-abc-a/db', undefined), false);
  assert.equal(shouldUseSsl('postgres://u:p@localhost/db', 'true'), true);
  assert.equal(shouldUseSsl('postgres://u:p@dpg-abc-a.oregon-postgres.render.com/db', 'false'), false);
  assert.equal(shouldUseSsl('', undefined), false);
});
