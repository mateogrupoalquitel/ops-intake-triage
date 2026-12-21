// Uso: node scripts/run-sql.js db/schema.sql
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';

const file = process.argv[2];
if (!file) {
  console.error('Falta el archivo SQL');
  process.exit(1);
}

try {
  const sql = await readFile(file, 'utf8');
  await pool.query(sql);
  console.log(`OK: ${file}`);
} catch (err) {
  console.error(`Error ejecutando ${file}:`, err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
