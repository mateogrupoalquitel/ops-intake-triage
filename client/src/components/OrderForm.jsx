import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import { FIELD_LABELS, STATUS_LABELS, fieldLabel, toLocalInput } from '../constants.js';
import { previewMissingFields } from '../triagePreview.js';
import { MAX_LEN, toPayload, validateForm } from '../formValidation.js';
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
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [dateBadInput, setDateBadInput] = useState(false);
  const [triedSubmit, setTriedSubmit] = useState(false);
  const savingRef = useRef(false); // guard sincrónico contra doble submit (doble click / Enter)
  const formRef = useRef(null);

  const loadOrder = useCallback(() => {
    if (!isEdit) return;
    setLoading(true);
    setLoadError(null);
    api
      .getOrder(orderId)
      .then((o) => {
        setSaved(o);
        setForm({
          ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, o[k] ?? EMPTY[k]])),
          delivery_datetime: toLocalInput(o.delivery_datetime),
        });
      })
      .catch((e) => setLoadError(e))
      .finally(() => setLoading(false));
  }, [isEdit, orderId]);

  useEffect(loadOrder, [loadOrder]);

  const missing = useMemo(() => previewMissingFields(form), [form]);
  const { errors, warnings } = useMemo(() => validateForm(form, { dateBadInput }), [form, dateBadInput]);
  const errorFields = Object.keys(errors);
  const manualStatus = saved && MANUAL.includes(saved.status) ? saved.status : null;
  const predicted = manualStatus || (missing.length ? 'blocked' : 'ready');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;
    setTriedSubmit(true);
    if (errorFields.length) {
      // Llevar el foco al primer campo con error de formato.
      formRef.current?.querySelector(`[name="${errorFields[0]}"]`)?.focus();
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      const payload = toPayload(form);
      const result = isEdit ? await api.updateOrder(orderId, payload) : await api.createOrder(payload);
      const msg =
        result.status === 'blocked'
          ? `Pedido #${result.id} guardado como BLOQUEADO. Falta: ${result.missing_fields.map(fieldLabel).join(', ')}.`
          : `Pedido #${result.id} guardado: ${STATUS_LABELS[result.status]}.`;
      onDone(msg);
    } catch (err) {
      setError(err);
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) return <p className="muted">Cargando pedido…</p>;

  // Si no se pudo cargar el pedido, NO mostrar el formulario: guardarlo vacío pisaría los datos.
  if (loadError) {
    return (
      <section className="card">
        <h2>Editar pedido #{orderId}</h2>
        <ApiErrorBox error={loadError} onRetry={loadOrder} retrying={loading} />
        <button className="btn ghost" onClick={onCancel}>
          Volver al tablero
        </button>
      </section>
    );
  }

  const showError = (name) => errors[name] && (triedSubmit || name === 'delivery_datetime');

  // Se llama como función (no como <Field/>) para que los inputs no se remonten y pierdan el foco.
  const Field = ({ name, children, optional, hint }) => {
    const len = typeof form[name] === 'string' ? form[name].length : 0;
    const max = MAX_LEN[name];
    return (
      <label className={`field ${missing.includes(name) ? 'is-missing' : ''} ${showError(name) ? 'has-error' : ''}`}>
        <span className="label">
          {FIELD_LABELS[name]}
          {optional ? <span className="opt"> (opcional)</span> : <span className="req"> *</span>}
          {max && len > max * 0.8 && <span className="counter">{len}/{max}</span>}
          {missing.includes(name) && <span className="tag">falta</span>}
        </span>
        {children}
        {showError(name) && <span className="field-error">{errors[name]}</span>}
        {!showError(name) && warnings[name] && <span className="field-warning">{warnings[name]}</span>}
        {hint && <span className="hint">{hint}</span>}
      </label>
    );
  };

  const submitLabel = saving
    ? 'Guardando…'
    : `${isEdit ? 'Guardar cambios' : 'Crear pedido'}${!manualStatus && missing.length ? ' (queda Bloqueado)' : ''}`;

  return (
    <section className="form-layout">
      <form className="card" onSubmit={submit} ref={formRef} noValidate aria-busy={saving}>
        <h2>{isEdit ? `Editar pedido #${orderId}` : 'Nuevo pedido'}</h2>
        <p className="muted small">
          Los campos con <span className="req">*</span> son necesarios para que el pedido quede <strong>Listo</strong>.
          Podés guardar aunque falten: queda <strong>Bloqueado</strong> hasta completarlos.
        </p>

        <fieldset disabled={saving} className="plain">
          {Field({
            name: 'client_event_name',
            children: (
              <input
                name="client_event_name"
                value={form.client_event_name}
                onChange={set('client_event_name')}
                placeholder="Ej: Congreso Medicina - Hotel Plaza"
                autoFocus
              />
            ),
          })}

          <div className="grid2">
            {Field({
              name: 'delivery_datetime',
              hint: 'Día, mes, año, hora y minutos (hora local).',
              children: (
                <input
                  name="delivery_datetime"
                  type="datetime-local"
                  min="2000-01-01T00:00"
                  max="2100-12-31T23:59"
                  value={form.delivery_datetime}
                  onChange={(e) => {
                    setDateBadInput(e.target.validity.badInput);
                    set('delivery_datetime')(e);
                  }}
                  onBlur={(e) => setDateBadInput(e.target.validity.badInput)}
                />
              ),
            })}
            {Field({
              name: 'delivery_type',
              children: (
                <div className="segmented" role="radiogroup">
                  {[['pickup', 'Retiro'], ['delivery', 'Envío']].map(([v, l]) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={form.delivery_type === v}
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
              children: (
                <input name="address" value={form.address} onChange={set('address')} placeholder="Calle, número, localidad, acceso" />
              ),
            })}

          {Field({
            name: 'items_text',
            children: (
              <textarea
                name="items_text"
                rows={4}
                value={form.items_text}
                onChange={set('items_text')}
                placeholder={'2x proyector 5000lm\n4x micrófono inalámbrico'}
              />
            ),
          })}

          {Field({
            name: 'contact_info',
            children: (
              <input name="contact_info" value={form.contact_info} onChange={set('contact_info')} placeholder="Nombre + teléfono o mail" />
            ),
          })}

          {Field({
            name: 'notes',
            optional: true,
            children: (
              <textarea name="notes" rows={3} value={form.notes} onChange={set('notes')} placeholder="Info adicional (no bloquea)" />
            ),
          })}
        </fieldset>

        {triedSubmit && errorFields.length > 0 && (
          <div className="submit-summary" role="alert">
            No se guardó: corregí {errorFields.map(fieldLabel).join(', ')}.
          </div>
        )}
        <ApiErrorBox error={error} />

        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onCancel} disabled={saving}>
            Volver
          </button>
          <button type="submit" className="btn primary" disabled={saving}>
            {saving && <span className="spinner" aria-hidden />} {submitLabel}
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
