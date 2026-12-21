import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { FIELD_LABELS, STATUS_LABELS, fieldLabel, toLocalInput } from '../constants.js';
import { previewMissingFields } from '../triagePreview.js';
import StatusBadge from './StatusBadge.jsx';
import ApiErrorBox from './ApiErrorBox.jsx';

const EMPTY = {
  client_event_name: '',
  delivery_datetime: '',
  items_text: '',
  delivery_type: 'pickup',
  address: '',
  contact_info: '',
  notes: '',
};

const MANUAL = ['in_prep', 'dispatched', 'cancelled'];

export default function OrderForm({ orderId, onDone, onCancel }) {
  const isEdit = Boolean(orderId);
  const [form, setForm] = useState(EMPTY);
  const [saved, setSaved] = useState(null); // pedido tal como lo devolvió el backend
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isEdit) return;
    api
      .getOrder(orderId)
      .then((o) => {
        setSaved(o);
        setForm({
          ...EMPTY,
          ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, o[k] ?? EMPTY[k]])),
          delivery_datetime: toLocalInput(o.delivery_datetime),
        });
      })
      .catch((e) => setError(e))
      .finally(() => setLoading(false));
  }, [isEdit, orderId]);

  const missing = useMemo(() => previewMissingFields(form), [form]);
  const isMissing = (f) => missing.includes(f);
  const manualStatus = saved && MANUAL.includes(saved.status) ? saved.status : null;
  const predicted = manualStatus || (missing.length ? 'blocked' : 'ready');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      ...form,
      delivery_datetime: form.delivery_datetime ? new Date(form.delivery_datetime).toISOString() : null,
    };
    try {
      const result = isEdit ? await api.updateOrder(orderId, payload) : await api.createOrder(payload);
      const msg =
        result.status === 'blocked'
          ? `Pedido #${result.id} guardado como BLOQUEADO. Falta: ${result.missing_fields.map(fieldLabel).join(', ')}.`
          : `Pedido #${result.id} guardado: ${STATUS_LABELS[result.status]}.`;
      onDone(msg);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  };

  if (loading) return <p className="muted">Cargando pedido…</p>;

  const Field = ({ name, children, optional, hint }) => (
    <label className={`field ${isMissing(name) ? 'is-missing' : ''}`}>
      <span className="label">
        {FIELD_LABELS[name]}
        {optional ? <span className="opt"> (opcional)</span> : <span className="req"> *</span>}
        {isMissing(name) && <span className="tag">falta</span>}
      </span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );

  return (
    <section className="form-layout">
      <form className="card" onSubmit={submit}>
        <h2>{isEdit ? `Editar pedido #${orderId}` : 'Nuevo pedido'}</h2>
        <p className="muted small">
          Podés guardar aunque falten datos: el pedido queda <strong>Bloqueado</strong> hasta completarlos.
        </p>

        {Field({
          name: 'client_event_name',
          children: (
            <input value={form.client_event_name} onChange={set('client_event_name')} placeholder="Ej: Congreso Medicina - Hotel Plaza" autoFocus />
          ),
        })}

        <div className="grid2">
          {Field({
            name: 'delivery_datetime',
            children: <input type="datetime-local" value={form.delivery_datetime} onChange={set('delivery_datetime')} />,
          })}
          {Field({
            name: 'delivery_type',
            children: (
              <div className="segmented">
                {[['pickup', 'Retiro'], ['delivery', 'Envío']].map(([v, l]) => (
                  <button
                    type="button"
                    key={v}
                    className={form.delivery_type === v ? 'active' : ''}
                    onClick={() => setForm((f) => ({ ...f, delivery_type: v }))}
                  >
                    {l}
                  </button>
                ))}
              </div>
            ),
          })}
        </div>

        {form.delivery_type === 'delivery' &&
          Field({
            name: 'address',
            hint: 'Obligatoria porque es envío.',
            children: <input value={form.address} onChange={set('address')} placeholder="Calle, número, localidad, acceso" />,
          })}

        {Field({
          name: 'items_text',
          children: (
            <textarea rows={4} value={form.items_text} onChange={set('items_text')} placeholder={'2x proyector 5000lm\n4x micrófono inalámbrico'} />
          ),
        })}

        {Field({
          name: 'contact_info',
          children: <input value={form.contact_info} onChange={set('contact_info')} placeholder="Nombre + teléfono o mail" />,
        })}

        {Field({
          name: 'notes',
          optional: true,
          children: <textarea rows={3} value={form.notes} onChange={set('notes')} placeholder="Info adicional (no bloquea)" />,
        })}

        <ApiErrorBox error={error} />

        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onCancel} disabled={saving}>
            Volver
          </button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear pedido'}
          </button>
        </div>
      </form>

      <aside className="card triage-panel">
        <h3>Triage en vivo</h3>
        <div className="predicted">
          Al guardar quedará: <StatusBadge status={predicted} />
        </div>
        {manualStatus && (
          <p className="muted small">
            El estado manual ({STATUS_LABELS[manualStatus]}) se conserva. Usá “Volver a triage” en el tablero para re-evaluarlo.
          </p>
        )}
        {missing.length ? (
          <>
            <p className="warn small">Campos críticos faltantes:</p>
            <ul className="missing">
              {missing.map((f) => (
                <li key={f}>{fieldLabel(f)}</li>
              ))}
            </ul>
          </>
        ) : (
          <p className="ok small">✓ Todos los campos críticos completos.</p>
        )}
        <p className="muted tiny">Vista previa. El backend recalcula la regla al guardar.</p>
      </aside>
    </section>
  );
}
