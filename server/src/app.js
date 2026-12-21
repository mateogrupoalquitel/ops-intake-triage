import express from 'express';
import cors from 'cors';
import ordersRouter from './routes/orders.js';
import { query } from './db.js';
import { parseCorsOrigins } from './cors.js';

export function createApp() {
  const app = express();

  const origins = parseCorsOrigins(process.env.CORS_ORIGIN);
  console.log(`[cors] orígenes permitidos: ${origins ? origins.join(', ') : '*'}`);
  // cors() también responde el preflight OPTIONS (204) para PATCH/POST con JSON.
  app.use(cors(origins ? { origin: origins } : undefined));
  app.use(express.json({ limit: '200kb' }));

  // Muestra los orígenes CORS efectivos para diagnosticar desde el navegador.
  const corsInfo = origins || '*';
  app.get('/', (_req, res) => res.json({ service: 'ops-intake-api', health: '/api/health' }));
  app.get('/api/health', async (_req, res) => {
    try {
      await query('SELECT 1');
      res.json({ ok: true, db: 'up', cors: corsInfo });
    } catch (err) {
      res.status(503).json({ ok: false, db: 'down', error: err.message, cors: corsInfo });
    }
  });

  app.use('/api/orders', ordersRouter);

  app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido' });
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Error interno' : err.message });
  });

  return app;
}
