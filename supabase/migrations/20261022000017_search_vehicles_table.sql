-- Vehículos: la lista pasa a ser una tabla con todo el detalle y paginación por páginas.
-- Fuente: docs/domain/use-cases/04-vehiculos.md (UC-VEH-02, 03 y 05).
--
-- search_vehicles ahora devuelve también lo que muestra la tabla (color, transmisión, notas y el
-- celular del propietario) y el total de coincidencias (`total_count`), para poder mostrar
-- "Mostrando 16-30 de 42" y los números de página sin otra consulta.
--
-- Cambia el tipo de lo que devuelve, así que se elimina y se vuelve a crear (CREATE OR REPLACE no
-- puede cambiar las columnas de salida).
--   - owner_phone: sale de `customers`, que solo leen owner y advisor (RLS). Para el mechanic esa
--     unión no encuentra la fila y el celular sale en NULL: no hace falta una regla de roles aquí.
--   - total_count: `count(*) OVER ()` se calcula antes de LIMIT y OFFSET, así que es el total de
--     coincidencias y no el de la página. Si el OFFSET pasa del final no vuelve ninguna fila y no
--     hay forma de leerlo: quien llama lo trata como "página vacía".
DROP FUNCTION IF EXISTS search_vehicles(uuid, text, int, int);

CREATE FUNCTION search_vehicles(
  p_workshop_id uuid,
  p_query       text DEFAULT NULL,
  p_limit       int  DEFAULT 15,
  p_offset      int  DEFAULT 0
)
RETURNS TABLE (
  id               uuid,
  license_plate    text,
  make             text,
  model            text,
  year             int,
  color            text,
  transmission     text,
  vin              text,
  has_key          boolean,
  key_code         text,
  notes            text,
  owner_id         uuid,
  owner_first_name text,
  owner_last_name  text,
  owner_phone      text,
  total_count      bigint
)
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_needle text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
  END IF;

  v_needle := regexp_replace(upper(left(COALESCE(p_query, ''), 50)), '[[:space:]-]+', '', 'g');
  v_needle := CASE
    WHEN v_needle = '' THEN NULL
    ELSE '%' || replace(replace(replace(v_needle, '\', '\\'), '%', '\%'), '_', '\_') || '%'
  END;

  RETURN QUERY
  SELECT v.id,
         v.license_plate,
         v.make,
         v.model,
         v.year,
         v.color,
         v.transmission,
         v.vin,
         v.has_key,
         v.key_code,
         v.notes,
         c.id,
         c.first_name,
         c.last_name,
         cf.phone,
         count(*) OVER ()
    FROM vehicles v
    LEFT JOIN vehicle_ownerships o
           ON o.vehicle_id = v.id AND o.workshop_id = v.workshop_id AND o.ended_at IS NULL
    LEFT JOIN customers_public c
           ON c.id = o.customer_id AND c.deleted_at IS NULL
    LEFT JOIN customers cf
           ON cf.id = c.id
   WHERE v.workshop_id = p_workshop_id
     AND v.deleted_at IS NULL
     AND (
       v_needle IS NULL
       OR replace(v.license_plate, '-', '') ILIKE v_needle
       OR COALESCE(v.vin ILIKE v_needle, false)
     )
   ORDER BY v.license_plate, v.id
   LIMIT least(greatest(COALESCE(p_limit, 15), 1), 100)
  OFFSET greatest(COALESCE(p_offset, 0), 0);
END;
$$;

REVOKE ALL ON FUNCTION search_vehicles(uuid, text, int, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION search_vehicles(uuid, text, int, int) TO authenticated;
