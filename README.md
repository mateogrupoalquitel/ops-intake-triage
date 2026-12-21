# Ops Intake & Triage (MVP)

Herramienta interna para centralizar solicitudes operativas (chat / mail / llamada) y clasificarlas
automáticamente en **Bloqueado** (faltan datos) o **Listo**, con estados manuales de operación
(**En preparación**, **Despachado**, **Cancelado**). Sin login, sin precios, stock ni calendario.

```
server/   Node + Express + pg (API REST JSON)
  src/triage.js        ← REGLA DE TRIAGE (función pura)
  src/routes/orders.js ← endpoints; llaman a triage() en POST/PATCH
  db/schema.sql        ← creación de tabla (idempotente)
  db/seed.sql          ← 4 pedidos de ejemplo (opcional)
  test/triage.test.js  ← tests de la regla (node:test, sin DB)
client/   Vite + React
  src/components/Dashboard.jsx  ← tablero con filtros, contadores y acciones
  src/components/OrderForm.jsx  ← alta / edición con triage en vivo
render.yaml  ← blueprint de Render (API + Postgres)
```

## Dónde vive la regla de triage (para auditar)

**Única fuente de verdad: [`server/src/triage.js`](server/src/triage.js).**

- `computeMissingFields(order)` devuelve los campos críticos faltantes, en este orden:
  `client_event_name`, `delivery_datetime`, `items_text`, `delivery_type` (debe ser `pickup`/`delivery`),
  `address` (**solo** si `delivery_type === 'delivery'`), `contact_info`. Un string con solo espacios cuenta como vacío.
  `notes` nunca bloquea.
- `triage(order)` siempre recalcula `missing_fields`. Si el estado actual es manual
  (`in_prep`, `dispatched`, `cancelled`) lo conserva; si no, `blocked` si falta algo y `ready` si está completo.
- Se aplica en `POST /api/orders`, `PATCH /api/orders/:id` y `PATCH /api/orders/:id/status`
  (en `server/src/routes/orders.js`). Ningún otro código escribe `status` ni `missing_fields`.
- `blocked` y `ready` **no se pueden forzar a mano**: pedirlos en `/status` equivale a re-evaluar con la regla.
- El frontend tiene una copia de solo lectura (`client/src/triagePreview.js`) para la vista previa en vivo;
  el backend siempre recalcula al guardar.
- Tests: `cd server && npm test` (regla, CORS, rutas, filtros) y `cd client && npm test` (validaciones, acciones por fila, errores de red).
  Integración con Postgres real (opcional, **vacía la tabla** de esa base): `TEST_DATABASE_URL=postgres://.../ops_intake_test npm test`.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | `{ ok, db, cors }`: chequea Postgres y muestra los orígenes CORS efectivos |
| GET | `/api/orders?status=blocked&q=boda` | Lista. Opcionales: `status` (`all`, `blocked`, `ready`, `in_prep`, `dispatched`, `cancelled`) y `q` (cliente/evento, o `#123` / `123` por número de pedido) |
| GET | `/api/orders/counts?q=boda` | Contadores por estado + `all` (respeta `q`) |
| GET | `/api/orders/:id` | Un pedido |
| POST | `/api/orders` | Crea. Acepta incompletos; aplica triage |
| PATCH | `/api/orders/:id` | Edita parcial (solo campos enviados); aplica triage |
| PATCH | `/api/orders/:id/status` | `{ "status": "in_prep" \| "dispatched" \| "cancelled" }` o `{ "status": "auto" }` para re-evaluar |

Strings vacíos se guardan como `NULL`. `delivery_type` inválido o `delivery_datetime` no parseable devuelven `400`.

## Correr en local

Requisitos: Node 20+ y PostgreSQL.

```bash
createdb ops_intake

# Backend
cd server
cp .env.example .env          # ajustar DATABASE_URL
npm install
npm run db:migrate            # crea la tabla
npm run db:seed               # opcional: 4 pedidos de ejemplo (correr una sola vez)
npm run dev                   # http://localhost:4000/api/health

# Frontend (otra terminal)
cd client
cp .env.example .env          # VITE_API_URL=http://localhost:4000
npm install
npm run dev                   # http://localhost:5173
```

## Deploy

### Backend + Postgres en Render
1. Subí el repo a GitHub.
2. Render → **New → Blueprint** → elegí el repo. Lee `render.yaml` y crea la base `ops-intake-db`
   y el servicio `ops-intake-api` con `DATABASE_URL` ya conectado. La tabla se crea sola al arrancar.
3. Cuando tengas la URL de Vercel, cargala en `CORS_ORIGIN` del servicio (podés poner varias separadas por coma).
4. Seed opcional (una sola vez), desde tu máquina con la **External Database URL** de Render:
   ```bash
   cd server
   DATABASE_URL="<external url>" DATABASE_SSL=true npm run db:seed
   ```

Sin blueprint: crear un Postgres y un Web Service con Root Directory `server`, Build `npm install`,
Start `npm start` (aplica el schema al arrancar), y la variable `DATABASE_URL` = Internal Database URL.

### Frontend en Vercel
1. Vercel → **Add New → Project** → importar el repo.
2. **Root Directory:** `client` (Vercel detecta Vite: build `npm run build`, output `dist`).
3. Variable de entorno `VITE_API_URL` = URL del servicio de Render (ej. `https://ops-intake-api.onrender.com`, sin barra final).
4. Deploy. Si cambiás `VITE_API_URL` después, hay que redeployar (se inyecta en el build).

Nota: el plan free de Render duerme el servicio tras inactividad; el primer request puede tardar ~1 min.

## Si el frontend no conecta con la API
El cartel de error muestra el tipo de fallo, el request y qué revisar:
- **CORS / respuesta bloqueada**: el host responde. Abrí `<API>/api/health` en el navegador: si no da `{"ok":true,...}` el servicio está caído o la URL es otra; si da OK, mirá el campo `cors` y que incluya exactamente la URL de Vercel.
- **Red / servidor inalcanzable**: la URL de `VITE_API_URL` no corresponde a ningún servicio vivo (revisá el nombre real en Render; puede tener sufijo).
- **Timeout**: cold start del plan free; reintentar.

## Fuera de alcance (MVP)
Login / multiusuario, precios, contratos, seguros, calendario de disponibilidad, stock por serial, historial de cambios.
