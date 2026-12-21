import { STATUSES } from './triage.js';

// Construye el WHERE de GET /api/orders y /counts. Función pura (testeable sin DB).
// - status: 'all' | uno de STATUSES (opcional)
// - q: búsqueda por cliente/evento (ILIKE) o por # de pedido ("123" o "#123")
export function buildOrderFilter({ status, q } = {}, { includeStatus = true } = {}) {
  const clauses = [];
  const params = [];

  if (includeStatus && status && status !== 'all') {
    if (!STATUSES.includes(status)) {
      const err = new Error(`status inválido: ${status}`);
      err.status = 400;
      throw err;
    }
    params.push(status);
    clauses.push(`status = $${params.length}`);
  }

  const term = typeof q === 'string' ? q.trim().slice(0, 100) : '';
  if (term) {
    const like = `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    params.push(like);
    const likeClause = `client_event_name ILIKE $${params.length}`;
    const idMatch = term.match(/^#?(\d{1,9})$/);
    if (idMatch) {
      params.push(Number(idMatch[1]));
      clauses.push(`(id = $${params.length} OR ${likeClause})`);
    } else {
      clauses.push(likeClause);
    }
  }

  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}
