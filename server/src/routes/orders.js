import { Router } from 'express';
import { query } from '../db.js';
import { triage, STATUSES, DELIVERY_TYPES } from '../triage.js';

const router = Router();

// Campos que el usuario puede cargar/editar (status y missing_fields los maneja el backend).
const EDITABLE = [
  'client_event_name',
  'delivery_datetime',
  'items_text',
  'delivery_type',
  'address',
  'contact_info',
  'notes',
];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Normaliza el body: solo campos editables, strings recortados, vacío -> null.
function pickEditable(body = {}) {
  const out = {};
  for (const key of EDITABLE) {
    if (!(key in body)) continue;
    let v = body[key];
    if (typeof v === 'string') v = v.trim();
    if (v === '' || v === undefined) v = null;
    out[key] = v;
  }
  if ('delivery_type' in out) {
    if (out.delivery_type === null) out.delivery_type = 'pickup';
    if (!DELIVERY_TYPES.includes(out.delivery_type)) {
      throw new HttpError(400, `delivery_type debe ser uno de: ${DELIVERY_TYPES.join(', ')}`);
    }
  }
  if (out.delivery_datetime && Number.isNaN(Date.parse(out.delivery_datetime))) {
    throw new HttpError(400, 'delivery_datetime no es una fecha válida');
  }
  return out;
}

function parseId(raw) {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'id inválido');
  return id;
}

async function findOrder(id) {
  const { rows } = await query('SELECT * FROM orders WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'Pedido no encontrado');
  return rows[0];
}

// Express 4 no captura errores async solo.
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

// GET /api/orders?status=blocked
router.get('/', wrap(async (req, res) => {
  const { status } = req.query;
  if (status && status !== 'all') {
    if (!STATUSES.includes(status)) throw new HttpError(400, `status inválido: ${status}`);
    const { rows } = await query(
      'SELECT * FROM orders WHERE status = $1 ORDER BY delivery_datetime ASC NULLS LAST, id DESC',
      [status],
    );
    return res.json(rows);
  }
  const { rows } = await query('SELECT * FROM orders ORDER BY delivery_datetime ASC NULLS LAST, id DESC');
  res.json(rows);
}));

// GET /api/orders/counts -> { all, blocked, ready, ... }
router.get('/counts', wrap(async (_req, res) => {
  const { rows } = await query('SELECT status, COUNT(*)::int AS n FROM orders GROUP BY status');
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  let all = 0;
  for (const r of rows) {
    counts[r.status] = r.n;
    all += r.n;
  }
  res.json({ all, ...counts });
}));

// GET /api/orders/:id
router.get('/:id', wrap(async (req, res) => {
  res.json(await findOrder(parseId(req.params.id)));
}));

// POST /api/orders
router.post('/', wrap(async (req, res) => {
  const data = { delivery_type: 'pickup', ...pickEditable(req.body) };
  const { status, missing_fields } = triage(data);
  const { rows } = await query(
    `INSERT INTO orders
       (client_event_name, delivery_datetime, items_text, delivery_type, address, contact_info, notes, status, missing_fields)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [
      data.client_event_name ?? null,
      data.delivery_datetime ?? null,
      data.items_text ?? null,
      data.delivery_type,
      data.address ?? null,
      data.contact_info ?? null,
      data.notes ?? null,
      status,
      JSON.stringify(missing_fields),
    ],
  );
  res.status(201).json(rows[0]);
}));

// PATCH /api/orders/:id  (edición parcial de campos)
router.patch('/:id', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const current = await findOrder(id);
  const changes = pickEditable(req.body);
  const merged = { ...current, ...changes };
  const { status, missing_fields } = triage(merged);
  const { rows } = await query(
    `UPDATE orders SET
       client_event_name = $1, delivery_datetime = $2, items_text = $3, delivery_type = $4,
       address = $5, contact_info = $6, notes = $7, status = $8, missing_fields = $9,
       updated_at = NOW()
     WHERE id = $10
     RETURNING *`,
    [
      merged.client_event_name,
      merged.delivery_datetime,
      merged.items_text,
      merged.delivery_type,
      merged.address,
      merged.contact_info,
      merged.notes,
      status,
      JSON.stringify(missing_fields),
      id,
    ],
  );
  res.json(rows[0]);
}));

// PATCH /api/orders/:id/status
// body: { status: 'in_prep' | 'dispatched' | 'cancelled' }  -> estado manual
//       { status: 'auto' | 'blocked' | 'ready' }             -> re-evaluar con la regla
// blocked/ready nunca se fuerzan a mano: siempre los decide la regla de triage.
router.patch('/:id/status', wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const requested = req.body?.status;
  const valid = [...STATUSES, 'auto'];
  if (!valid.includes(requested)) {
    throw new HttpError(400, `status debe ser uno de: ${valid.join(', ')}`);
  }
  const current = await findOrder(id);
  const isAuto = ['auto', 'blocked', 'ready'].includes(requested);
  // Para re-evaluar, se "suelta" el estado manual y la regla decide.
  const { status, missing_fields } = triage({ ...current, status: isAuto ? null : requested });
  const { rows } = await query(
    `UPDATE orders SET status = $1, missing_fields = $2, updated_at = NOW()
     WHERE id = $3 RETURNING *`,
    [status, JSON.stringify(missing_fields), id],
  );
  res.json(rows[0]);
}));

export default router;
