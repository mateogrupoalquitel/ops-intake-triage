import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { createApp } from './app.js';
import { query } from './db.js';

const port = Number(process.env.PORT) || 4000;

// Primero se levanta el server (así /api/health responde con CORS aunque la DB falle)
// y después se aplica el schema idempotente. Un fallo de DB se loguea, no tumba el proceso.
createApp().listen(port, async () => {
  console.log(`Ops Intake API escuchando en :${port}`);
  try {
    await query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
    console.log('[db] schema OK');
  } catch (err) {
    console.error('[db] no se pudo aplicar el schema:', err.message);
  }
});
