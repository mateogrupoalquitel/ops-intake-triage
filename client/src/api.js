// VITE_API_URL se inyecta en el BUILD (no en runtime): si se cambia en Vercel hay que redeployar.
// Se aceptan variantes comunes: con barra final o terminando en /api.
const RAW_BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const BASE = RAW_BASE.trim().replace(/\/+$/, '').replace(/\/api$/, '');

if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
  console.error('[api] VITE_API_URL no estaba definida al hacer el build; se usa http://localhost:4000');
}

// El plan free de Render duerme el servicio; despertarlo puede tardar ~1 min.
const TIMEOUT_MS = 70_000;

async function request(path, options = {}) {
  const url = `${BASE}/api${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      ...options,
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(
        `La API no respondió en ${TIMEOUT_MS / 1000}s (${BASE}). Si estuvo inactiva, puede estar despertando: reintentá en unos segundos.`,
      );
    }
    // "Failed to fetch": red caída, servidor dormido/caído (502 sin CORS) o CORS rechazado.
    throw new Error(
      `No se pudo conectar con la API (${BASE}). Puede estar despertando (hasta ~1 min) o bloqueada por CORS: reintentá y, si sigue, revisá VITE_API_URL y CORS_ORIGIN.`,
    );
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status} en ${url}`);
  return data;
}

export const api = {
  listOrders: (status) =>
    request(`/orders${status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''}`),
  counts: () => request('/orders/counts'),
  getOrder: (id) => request(`/orders/${id}`),
  createOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrder: (id, body) => request(`/orders/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  setStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
