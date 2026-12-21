// Normaliza la búsqueda rápida: recorta, colapsa espacios y limita largo.
export function normalizeSearch(q) {
  return String(q || '').trim().replace(/\s+/g, ' ').slice(0, 100);
}

// Demora antes de aplicar la búsqueda: escribir espera 250 ms (debounce),
// pero limpiarla se aplica al instante para que lista y contadores vuelvan juntos al total.
export function searchDelay(value) {
  return normalizeSearch(value) ? 250 : 0;
}
