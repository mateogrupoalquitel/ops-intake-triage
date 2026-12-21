// Parsea CORS_ORIGIN: lista separada por coma. Vacío o "*" = cualquier origen.
// Se quitan barras finales porque el header Origin del navegador nunca las trae
// (https://app.vercel.app/ no matchearía https://app.vercel.app).
export function parseCorsOrigins(raw = '') {
  const origins = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (!origins.length || origins.includes('*')) return null; // null = todos
  return origins;
}
