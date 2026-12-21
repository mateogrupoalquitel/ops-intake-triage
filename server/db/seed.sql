-- Seed opcional: 4 pedidos de ejemplo.
-- status y missing_fields respetan la regla de triage (server/src/triage.js).
INSERT INTO orders (client_event_name, delivery_datetime, items_text, delivery_type, address, contact_info, notes, status, missing_fields)
VALUES
  -- blocked: es envío y falta la dirección
  ('Congreso Medicina 2027 - Hotel Plaza', NOW() + INTERVAL '3 days',
   '2x proyector 5000lm, 2x pantalla 3m, 4x micrófono inalámbrico', 'delivery', NULL,
   'Laura Gómez - 11 5555-1234', 'Pidió por WhatsApp, confirmar salón', 'blocked', '["address"]'::jsonb),
  -- ready: retiro con todo completo
  ('Boda Martínez-López', NOW() + INTERVAL '5 days',
   '1x consola de sonido 16ch, 2x parlante activo 15", 1x pie de micrófono', 'pickup', NULL,
   'Pedro Martínez - pedro@example.com', NULL, 'ready', '[]'::jsonb),
  -- blocked: llamada incompleta, sin fecha ni contacto
  ('Lanzamiento producto Acme', NULL,
   '1x LED wall 3x2m', 'delivery', 'Av. Corrientes 1234, CABA',
   NULL, 'Llamaron, quedan en mandar mail', 'blocked', '["delivery_datetime", "contact_info"]'::jsonb),
  -- in_prep: estado manual
  ('Fiesta fin de año Banco Sur', NOW() + INTERVAL '1 day',
   '6x cabeza móvil, 1x máquina de humo, 1x consola DMX', 'delivery', 'Costanera Norte 500, CABA',
   'Mariana Ruiz - 11 4444-9876', 'Entrar por portón de carga', 'in_prep', '[]'::jsonb);
