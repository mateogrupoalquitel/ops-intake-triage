import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiRequest, normalizeBaseUrl, ApiError } from '../src/apiClient.js';

const BASE = 'https://ops-intake-api.onrender.com';
const ORIGIN = 'https://ops-intake-triage-client.vercel.app';

test('normalizeBaseUrl tolera barras finales, /api y espacios', () => {
  for (const raw of [BASE, `${BASE}/`, `${BASE}//`, `${BASE}/api`, `${BASE}/api/`, `  ${BASE}/ `]) {
    assert.equal(normalizeBaseUrl(raw), BASE, raw);
  }
});

const json = (status, body) => ({ ok: status < 400, status, json: async () => body });

test('arma la URL /api/<path> y devuelve el JSON', async () => {
  let called;
  const fetchImpl = async (url) => { called = url; return json(200, [{ id: 1 }]); };
  const data = await apiRequest(BASE, '/orders/counts', {}, { fetchImpl });
  assert.equal(called, `${BASE}/api/orders/counts`);
  assert.deepEqual(data, [{ id: 1 }]);
});

test('HTTP 404 -> kind http con status y url', async () => {
  const fetchImpl = async () => json(404, { error: 'Not found' });
  await assert.rejects(apiRequest(BASE, '/orders', {}, { fetchImpl }), (e) => {
    assert.ok(e instanceof ApiError);
    assert.equal(e.kind, 'http');
    assert.equal(e.status, 404);
    assert.equal(e.url, `${BASE}/api/orders`);
    assert.equal(e.method, 'GET');
    return true;
  });
});

test('Failed to fetch + sondeo no-cors OK -> kind cors con el origen en la pista', async () => {
  const fetchImpl = async (_url, opts) => {
    if (opts.mode === 'no-cors') return { type: 'opaque' };
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(
    apiRequest(BASE, '/orders/1/status', { method: 'PATCH' }, { fetchImpl, origin: ORIGIN }),
    (e) => {
      assert.equal(e.kind, 'cors');
      assert.equal(e.method, 'PATCH');
      assert.match(e.hint, new RegExp(ORIGIN.replace(/\./g, '\\.')));
      return true;
    },
  );
});

test('Failed to fetch + sondeo también falla -> kind network', async () => {
  const fetchImpl = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(apiRequest(BASE, '/orders', {}, { fetchImpl }), (e) => e.kind === 'network');
});

test('timeout -> kind timeout', async () => {
  const fetchImpl = (_url, { signal }) =>
    new Promise((_r, reject) => signal.addEventListener('abort', () => {
      const err = new Error('aborted'); err.name = 'AbortError'; reject(err);
    }));
  await assert.rejects(apiRequest(BASE, '/orders', {}, { fetchImpl, timeoutMs: 20 }), (e) => e.kind === 'timeout');
});

test('base sin protocolo -> kind config sin llamar a fetch', async () => {
  let calls = 0;
  const fetchImpl = async () => { calls++; return json(200, {}); };
  await assert.rejects(apiRequest('ops-intake-api.onrender.com', '/orders', {}, { fetchImpl }), (e) => e.kind === 'config');
  assert.equal(calls, 0);
});
