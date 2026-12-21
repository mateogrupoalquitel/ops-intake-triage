import pg from 'pg';

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  console.warn('[db] DATABASE_URL no está definida');
}

// SSL: DATABASE_SSL=true/false manda. Si no está, se activa solo para la External URL de Render
// (host *.render.com); la Internal URL (host "dpg-xxx-a", sin dominio) no lo necesita.
export function shouldUseSsl(url = '', flag = process.env.DATABASE_SSL) {
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  try {
    return new URL(url).hostname.endsWith('.render.com');
  } catch {
    return false;
  }
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: shouldUseSsl(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : undefined,
});

export const query = (text, params) => pool.query(text, params);
