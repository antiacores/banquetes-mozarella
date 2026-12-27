-- Descripción: Precio opcional por artículo de cajón (lo usan la pantalla de evento y los PDF)
-- Se puede correr más de una vez: si la columna ya existe, no hace nada.
ALTER TABLE ListaCajon
  ADD COLUMN IF NOT EXISTS precio NUMERIC(10,2);
