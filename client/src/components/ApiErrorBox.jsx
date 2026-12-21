import { ERROR_KINDS } from '../apiClient.js';

// Cartel de error con detalle técnico + reintento.
export default function ApiErrorBox({ error, onRetry, retrying }) {
  if (!error) return null;
  const isApi = error.name === 'ApiError';
  return (
    <div className="error">
      <div className="error-head">
        <strong>⚠ {retrying ? 'Reintentando…' : error.message}</strong>
        {onRetry && (
          <button className="btn" onClick={onRetry} disabled={retrying}>
            {retrying ? 'Reintentando…' : 'Reintentar'}
          </button>
        )}
      </div>
      {isApi && (
        <dl className="error-detail">
          <dt>Tipo</dt>
          <dd>{ERROR_KINDS[error.kind] || error.kind}</dd>
          <dt>Request</dt>
          <dd><code>{error.method} {error.url}</code></dd>
          {error.status != null && (
            <>
              <dt>Status</dt>
              <dd><code>{error.status}</code></dd>
            </>
          )}
          {error.hint && (
            <>
              <dt>Qué revisar</dt>
              <dd>{error.hint}</dd>
            </>
          )}
        </dl>
      )}
    </div>
  );
}
