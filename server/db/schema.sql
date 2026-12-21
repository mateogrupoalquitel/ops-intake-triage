-- Ops Intake & Triage: tabla única de pedidos.
-- Idempotente: se puede correr varias veces sin romper nada.
CREATE TABLE IF NOT EXISTS orders (
  id                SERIAL PRIMARY KEY,
  client_event_name TEXT,
  delivery_datetime TIMESTAMPTZ,
  items_text        TEXT,
  delivery_type     TEXT NOT NULL DEFAULT 'pickup'
                    CHECK (delivery_type IN ('pickup', 'delivery')),
  address           TEXT,
  contact_info      TEXT,
  notes             TEXT,
  status            TEXT NOT NULL DEFAULT 'blocked'
                    CHECK (status IN ('blocked', 'ready', 'in_prep', 'dispatched', 'cancelled')),
  missing_fields    JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status);
