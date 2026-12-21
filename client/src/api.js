import { apiRequest, normalizeBaseUrl } from './apiClient.js';

// VITE_API_URL se inyecta en el BUILD (no en runtime): si se cambia en Vercel hay que redeployar.
const BASE = normalizeBaseUrl(import.meta.env.VITE_API_URL || 'http://localhost:4000');
export const API_BASE = BASE;

if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
  console.error('[api] VITE_API_URL no estaba definida al hacer el build; se usa http://localhost:4000');
}

const request = (path, options) => apiRequest(BASE, path, options);

export const api = {
  health: () => request('/health'),
  listOrders: (status) =>
    request(`/orders${status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''}`),
  counts: () => request('/orders/counts'),
  getOrder: (id) => request(`/orders/${id}`),
  createOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrder: (id, body) => request(`/orders/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  setStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
};
