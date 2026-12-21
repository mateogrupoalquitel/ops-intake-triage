import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { DELIVERY_LABELS, FILTERS, STATUS_LABELS, formatDateTime } from '../constants.js';
import StatusBadge from './StatusBadge.jsx';
import MissingFields from './MissingFields.jsx';

// Acciones rápidas según el estado actual. 'auto' = re-evaluar con la regla de triage.
const QUICK_ACTIONS = {
  blocked: [['in_prep', 'Preparar'], ['cancelled', 'Cancelar'], ['auto', 'Re-evaluar']],
  ready: [['in_prep', 'Preparar'], ['cancelled', 'Cancelar']],
  in_prep: [['dispatched', 'Despachar'], ['auto', 'Volver a triage'], ['cancelled', 'Cancelar']],
  dispatched: [['auto', 'Volver a triage']],
  cancelled: [['auto', 'Reabrir']],
};

export default function Dashboard({ onEdit, flash, onDismissFlash }) {
  const [filter, setFilter] = useState('all');
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, c] = await Promise.all([api.listOrders(filter), api.counts()]);
      setOrders(list);
      setCounts(c);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (id, status) => {
    setBusyId(id);
    try {
      await api.setStatus(id, status);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section>
      {flash && (
        <div className="flash" onClick={onDismissFlash}>
          {flash}
        </div>
      )}

      <nav className="filters">
        {FILTERS.map((f) => (
          <button
            key={f}
            className={`chip ${filter === f ? 'active' : ''} chip-${f}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? 'Todos' : STATUS_LABELS[f]}
            <span className="count">{counts[f] ?? 0}</span>
          </button>
        ))}
      </nav>

      {error && (
        <div className="error">
          ⚠ {error}{' '}
          <button className="btn" onClick={load} disabled={loading}>
            {loading ? 'Reintentando…' : 'Reintentar'}
          </button>
        </div>
      )}

      {loading && !orders.length ? (
        <p className="muted">Cargando…</p>
      ) : !orders.length ? (
        <p className="empty">No hay pedidos en esta vista.</p>
      ) : (
        <div className="table-wrap">
          <table className="orders">
            <thead>
              <tr>
                <th>#</th>
                <th>Cliente / evento</th>
                <th>Fecha</th>
                <th>Entrega</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className={`row-${o.status}`}>
                  <td className="muted">{o.id}</td>
                  <td>
                    <div className="strong">{o.client_event_name || <em className="muted">Sin nombre</em>}</div>
                    {o.items_text && <div className="sub">{o.items_text}</div>}
                  </td>
                  <td className="nowrap">{formatDateTime(o.delivery_datetime)}</td>
                  <td>
                    {DELIVERY_LABELS[o.delivery_type] || o.delivery_type}
                    {o.delivery_type === 'delivery' && o.address && <div className="sub">{o.address}</div>}
                  </td>
                  <td>
                    <StatusBadge status={o.status} />
                    {o.missing_fields?.length > 0 && (
                      <>
                        <div className="sub warn">Falta:</div>
                        <MissingFields fields={o.missing_fields} />
                      </>
                    )}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn" onClick={() => onEdit(o.id)}>
                        Editar
                      </button>
                      {(QUICK_ACTIONS[o.status] || []).map(([status, label]) => (
                        <button
                          key={status}
                          className={`btn ghost ${status === 'cancelled' ? 'danger' : ''}`}
                          disabled={busyId === o.id}
                          onClick={() => changeStatus(o.id, status)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
