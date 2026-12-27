-- Descripción: Quita los triggers que cambiaban existencias que la API ya ajusta.
--   Con ellos, cada baja se descontaba dos veces, y las pendientes de autorizar
--   se descontaban desde que se registraban.
-- Se conserva trg_reposicion: la API no suma las reposiciones por su cuenta.
-- Se puede correr más de una vez. No cambia cantidades ya guardadas.
-- Córrelo justo antes de publicar la versión de la API que usa app/inventario.py.

BEGIN;

DROP TRIGGER IF EXISTS trg_baja_inventario    ON BajaInventario;
DROP TRIGGER IF EXISTS trg_asignar_detalle    ON DetalleEvento;
DROP TRIGGER IF EXISTS trg_devolucion_detalle ON DetalleEvento;

DROP FUNCTION IF EXISTS fn_actualizar_baja();
DROP FUNCTION IF EXISTS fn_asignar_articulo();
DROP FUNCTION IF EXISTS fn_devolver_articulo();

COMMIT;
