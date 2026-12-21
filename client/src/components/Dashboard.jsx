import { Fragment, useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { api } from '../api.js';
import { DELIVERY_LABELS, FILTERS, STATUS_LABELS, formatDateTime } from '../constants.js';
import { BUSY_LABELS, actionLabel, actionsFor, isRowBusy, needsConfirmation, rowReducer } from '../quickActions.js';
import { normalizeSearch, searchDelay } from '../search.js';
import StatusBadge from './StatusBadge.jsx';
import MissingFields from './MissingFields.jsx';
import ApiErrorBox from './ApiErrorBox.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import OrderDrawer from './OrderDrawer.jsx';

export default function Dashboard({ onEdit, flash, onDismissFlash }) {
  const [filter, setFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [orders, setOrders] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [slow, setSlow] = useState(false);
  const [rows, dispatchRow] = useReducer(rowReducer, {});
  const [detail, setDetail] = useState(null); // pedido abierto en el panel de detalle
  const [confirm, setConfirm] = useState(null); // { order, action } pendiente de confirmar
  const requestSeq = useRef(0);

  // Debounce de la búsqueda al escribir; al limpiar se aplica al instante (searchDelay = 0).
  useEffect(() => {
    const next = normalizeSearch(searchInput);
    const delay = searchDelay(searchInput);
    if (!delay) {
      setSearch(next);
      return undefined;
    }
    const t = setTimeout(() => setSearch(next), delay);
    return () => clearTimeout(t);
  }, [searchInput]);

  const clearSearch = () => {
    setSearchInput('');
    setSearch('');
  };

  // Mantener el detalle sincronizado con la lista recargada.
  useEffect(() => {
    setDetail((d) => (d ? orders.find((o) => o.id === d.id) || d : d));
  }, [orders]);

  // El error anterior queda visible mientras se reintenta, con indicador "Reintentando…".
  // requestSeq descarta respuestas viejas si el usuario cambió filtro/búsqueda mientras tanto.
  const load = useCallback(async () => {
    const seq = ++requestSeq.current;
    setLoading(true);
    setSlow(false);
    const started = Date.now();
    const slowTimer = setTimeout(() => setSlow(true), 4000);
    try {
      const [list, c] = await Promise.all([api.listOrders(filter, search), api.counts(search)]);
      if (seq !== requestSeq.current) return;
      setOrders(list);
      setCounts(c);
      setError(null);
    } catch (e) {
      const elapsed = Date.now() - started;
      if (elapsed < 600) await new Promise((r) => setTimeout(r, 600 - elapsed));
      if (seq !== requestSeq.current) return;
      setError(e);
    } finally {
      clearTimeout(slowTimer);
      if (seq === requestSeq.current) {
        setSlow(false);
        setLoading(false);
      }
    }
  }, [filter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const changeStatus = async (id, action) => {
    if (isRowBusy(rows, id)) return; // evita doble click
    dispatchRow({ type: 'start', id, action });
    try {
      await api.setStatus(id, action);
      dispatchRow({ type: 'success', id });
      await load();
    } catch (e) {
      dispatchRow({ type: 'failure', id, action, error: e });
    }
  };

  // Punto de entrada de las acciones: Cancelar pide confirmación primero.
  const requestAction = (order, action) => {
    if (isRowBusy(rows, order.id)) return;
    if (needsConfirmation(action)) setConfirm({ order, action });
    else changeStatus(order.id, action);
  };

  const searching = Boolean(search);

  return (
    <section>
      {flash && (
        <div className="flash" onClick={onDismissFlash}>
          {flash}
        </div>
      )}

      <div className="toolbar">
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
        <div className="search">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && clearSearch()}
            placeholder="Buscar cliente/evento o #pedido"
            aria-label="Buscar pedidos"
            maxLength={100}
          />
          {searchInput && (
            <button className="search-clear" onClick={clearSearch} aria-label="Limpiar búsqueda">
              ×
            </button>
          )}
        </div>
      </div>

      {slow && <div className="flash">La API está tardando: si estuvo inactiva puede estar despertando (hasta ~1 min)…</div>}
      <ApiErrorBox error={error} onRetry={load} retrying={loading} />

      {loading && !orders.length && !error ? (
        <p className="muted">Cargando…</p>
      ) : !orders.length ? (
        !error && (
          <p className="empty">
            {searching ? `Sin resultados para “${search}”.` : 'No hay pedidos en esta vista.'}
          </p>
        )
      ) : (
        <div className={`table-wrap ${loading ? 'is-loading' : ''}`}>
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
              {orders.map((o) => {
                const row = rows[o.id];
                const busy = isRowBusy(rows, o.id);
                return (
                  <Fragment key={o.id}>
                    <tr className={`row-${o.status} ${busy ? 'is-busy' : ''} ${row?.error ? 'has-error' : ''}`}>
                      <td className="muted">{o.id}</td>
                      <td>
                        <button className="link strong" onClick={() => setDetail(o)} title="Ver detalle">
                          {o.client_event_name || <em className="muted">Sin nombre</em>}
                        </button>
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
                        <div className="actions" aria-busy={busy}>
                          <button className="btn" onClick={() => onEdit(o.id)} disabled={busy}>
                            Editar
                          </button>
                          {actionsFor(o.status).map(([action, label]) => (
                            <button
                              key={action}
                              className={`btn ghost ${action === 'cancelled' ? 'danger' : ''}`}
                              disabled={busy}
                              onClick={() => requestAction(o, action)}
                            >
                              {busy && row.action === action ? (
                                <>
                                  <span className="spinner" aria-hidden /> {BUSY_LABELS[action]}
                                </>
                              ) : (
                                label
                              )}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                    {row?.error && (
                      <tr className="row-error-msg">
                        <td colSpan={6}>
                          <div className="row-error">
                            <span>
                              ⚠ No se pudo “{actionLabel(o.status, row.lastAction)}” el pedido #{o.id}: {row.error.message}
                              {row.error.status ? ` (HTTP ${row.error.status})` : ''}
                            </span>
                            <span className="row-error-actions">
                              <button className="btn" onClick={() => changeStatus(o.id, row.lastAction)}>
                                Reintentar
                              </button>
                              <button className="btn ghost" onClick={() => dispatchRow({ type: 'dismiss', id: o.id })}>
                                Cerrar
                              </button>
                            </span>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <OrderDrawer
          order={detail}
          rowState={rows[detail.id]}
          paused={Boolean(confirm)}
          onClose={() => setDetail(null)}
          onEdit={onEdit}
          onAction={(id, action) => requestAction(detail, action)}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={`¿Cancelar el pedido #${confirm.order.id}?`}
          confirmLabel="Sí, cancelar pedido"
          cancelLabel="No, volver"
          danger
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const { order, action } = confirm;
            setConfirm(null);
            changeStatus(order.id, action);
          }}
        >
          <p>
            <strong>{confirm.order.client_event_name || 'Sin nombre'}</strong>
            {confirm.order.delivery_datetime && <> · {formatDateTime(confirm.order.delivery_datetime)}</>}
          </p>
          <p className="muted small">El pedido pasa a Cancelado. Se puede deshacer con “Reabrir”.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}
