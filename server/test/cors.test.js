import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCorsOrigins } from '../src/cors.js';
import { createApp } from '../src/app.js';

const FRONT = 'https://ops-intake-triage-client.vercel.app';

test('parseCorsOrigins quita barras finales y espacios', () => {
  assert.deepEqual(parseCorsOrigins(` ${FRONT}/ , http://localhost:5173 `), [FRONT, 'http://localhost:5173']);
});

test('parseCorsOrigins: vacío o * permite todos', () => {
  assert.equal(parseCorsOrigins(''), null);
  assert.equal(parseCorsOrigins(undefined), null);
  assert.equal(parseCorsOrigins('*'), null);
});

async function preflight(corsEnv, origin) {
  process.env.CORS_ORIGIN = corsEnv;
  const server = createApp().listen(0);
  try {
    const { port } = server.address();
    return await fetch(`http://localhost:${port}/api/orders/1/status`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'content-type',
      },
    });
  } finally {
    server.close();
  }
}

test('preflight PATCH permitido aunque CORS_ORIGIN tenga barra final y varios orígenes', async () => {
  const res = await preflight(`http://localhost:5173, ${FRONT}/`, FRONT);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), FRONT);
  assert.match(res.headers.get('access-control-allow-methods'), /PATCH/);
});

test('preflight de un origen no listado no recibe allow-origin', async () => {
  const res = await preflight(FRONT, 'https://otro.example.com');
  assert.equal(res.headers.get('access-control-allow-origin'), null);
});
