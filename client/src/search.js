// Normaliza la búsqueda rápida: recorta, colapsa espacios y limita largo.
export function normalizeSearch(q) {
  return String(q || '').trim().replace(/\s+/g, ' ').slice(0, 100);
}
