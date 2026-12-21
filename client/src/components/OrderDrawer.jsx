import { useEffect } from 'react';
import { DELIVERY_LABELS, formatDateTime } from '../constants.js';
import { actionsFor, BUSY_LABELS } from '../quickActions.js';
import { summarizeOrder } from '../orderSummary.js';
import StatusBadge from './StatusBadge.jsx';

const dash = (v) => (v == null || String(v).trim() === '' ? <em className="muted">—</em> : v);

// Panel lateral con el detalle del pedido y resumen de faltantes.
export default function OrderDrawer({ order, rowState, onClose, onEdit, onAction, paused = false }) {
  // paused: hay un diálogo encima; Esc debe cerrar solo el diálogo.
  useEffect(() => {
    if (paused) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, paused]);

  const summary = summarizeOrder(order);
  const busy = Boolean(rowState?.action);
  const missing = new Set(order.missing_fields || []);
  const Row = ({ field, label, children }) => (
    <>
      <dt className={missing.has(field) ? 'warn' : ''}>
        {label}
        {missing.has(field) && <span className="tag">falta</span>}
      </dt>
      <dd>{children}</dd>
    </>
  );

  return (
    <div className="overlay drawer-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <header className="drawer-head">
          <div>
            <div className="muted small">Pedido #{order.id}</div>
            <h2 id="drawer-title">{order.client_event_name || <em className="muted">Sin nombre</em>}</h2>
          </div>
          <button className="btn ghost" onClick={onClose} aria-label="Cerrar detalle">
            ✕
          </button>
        </header>

        <div className="drawer-status">
          <StatusBadge status={order.status} />
        </div>
        <div className={`summary summary-${summary.tone}`}>
          <strong>{summary.title}</strong>
          {summary.missing.length > 0 ? (
            <ul className="missing">
              {summary.missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          ) : (
            <div className="small">{summary.detail}</div>
          )}
          {summary.missing.length > 0 && summary.tone === 'warn' && order.status !== 'blocked' && order.status !== 'ready' && (
            <div className="small">El estado manual se mantiene igual.</div>
          )}
        </div>

        <dl className="detail">
          <Row field="delivery_datetime" label="Fecha y hora">{dash(order.delivery_datetime && formatDateTime(order.delivery_datetime))}</Row>
          <Row field="delivery_type" label="Tipo de entrega">{dash(DELIVERY_LABELS[order.delivery_type])}</Row>
          {(order.delivery_type === 'delivery' || order.address) && (
            <Row field="address" label="Dirección">{dash(order.address)}</Row>
          )}
          <Row field="items_text" label="Ítems"><span className="pre">{dash(order.items_text)}</span></Row>
          <Row field="contact_info" label="Contacto">{dash(order.contact_info)}</Row>
          <Row field="notes" label="Notas"><span className="pre">{dash(order.notes)}</span></Row>
          <dt className="muted">Creado</dt>
          <dd className="muted small">{formatDateTime(order.created_at)}</dd>
          <dt className="muted">Actualizado</dt>
          <dd className="muted small">{formatDateTime(order.updated_at)}</dd>
        </dl>

        {rowState?.error && <div className="row-error">⚠ {rowState.error.message}</div>}

        <footer className="drawer-actions">
          <button className="btn primary" onClick={() => onEdit(order.id)} disabled={busy}>
            Editar
          </button>
          {actionsFor(order.status).map(([action, label]) => (
            <button
              key={action}
              className={`btn ghost ${action === 'cancelled' ? 'danger' : ''}`}
              disabled={busy}
              onClick={() => onAction(order.id, action)}
            >
              {busy && rowState.action === action ? BUSY_LABELS[action] : label}
            </button>
          ))}
        </footer>
      </aside>
    </div>
  );
}
