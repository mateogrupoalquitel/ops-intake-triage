// Lógica de red sin dependencias de Vite/React, para poder testearla con node:test.

// Acepta "https://x.onrender.com", ".../", ".../api", ".../api/" y con espacios.
export function normalizeBaseUrl(raw) {
  return String(raw || '').trim().replace(/\/+$/, '').replace(/\/api$/, '');
}

export const ERROR_KINDS = {
  timeout: 'Timeout',
  cors: 'CORS / respuesta bloqueada',
  network: 'Red / servidor inalcanzable',
  http: 'Error HTTP',
  config: 'Configuración',
};

export class ApiError extends Error {
  constructor({ kind, message, url, method, status = null, hint = null }) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.url = url;
    this.method = method;
    this.status = status;
    this.hint = hint;
  }
}

// Llama a la API y convierte cualquier fallo en un ApiError con detalle técnico.
// Un "Failed to fetch" (TypeError) no dice la causa; para distinguir CORS de servidor caído
// se hace un sondeo no-cors a /api/health: si responde (aunque sea opaco), el host existe
// y el problema es CORS o un error de Render sin headers CORS.
export async function apiRequest(base, path, options = {}, ctx = {}) {
  const { fetchImpl = globalThis.fetch, timeoutMs = 70_000, origin = globalThis.location?.origin } = ctx;
  const method = (options.method || 'GET').toUpperCase();
  const url = `${base}/api${path}`;

  if (!/^https?:\/\//.test(base)) {
    throw new ApiError({
      kind: 'config', method, url,
      message: `VITE_API_URL inválida: "${base}". Debe empezar con https://`,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError({
        kind: 'timeout', method, url,
        message: `La API no respondió en ${Math.round(timeoutMs / 1000)}s.`,
        hint: 'Si estuvo inactiva puede estar despertando (plan free de Render): reintentá.',
      });
    }
    const reachable = await probe(fetchImpl, `${base}/api/health`);
    if (reachable) {
      throw new ApiError({
        kind: 'cors', method, url,
        message: 'El servidor respondió pero el navegador bloqueó la respuesta.',
        hint:
          `Revisá que CORS_ORIGIN en Render incluya exactamente ${origin || 'el origen del frontend'}, ` +
          `y abrí ${base}/api/health en una pestaña: si no ves {"ok":true...}, el servicio no existe, está caído o la URL es otra.`,
      });
    }
    throw new ApiError({
      kind: 'network', method, url,
      message: `No hay respuesta de ${base}.`,
      hint: 'El servicio no existe con esa URL, está caído o hay un problema de red. Verificá la URL real del servicio en Render.',
    });
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError({
      kind: 'http', method, url, status: res.status,
      message: data.error || `La API respondió ${res.status}.`,
      hint: res.status === 404 ? 'La ruta no existe en el server: revisá VITE_API_URL.' : null,
    });
  }
  return data;
}

async function probe(fetchImpl, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    await fetchImpl(url, { mode: 'no-cors', signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
