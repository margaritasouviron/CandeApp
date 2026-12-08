-- Corrige el nombre a Ceprotin y deja el descuento de proteína en 1,5 viales.
-- Si ya corriste 040 con el nombre mal escrito, esta migración lo renombra.

UPDATE inventory_items ii
SET nombre = 'Ceprotin',
    consumo_proteina = 1.5,
    unidad = CASE
      WHEN lower(trim(unidad)) IN ('', 'unidad') THEN 'vial'
      ELSE unidad
    END,
    clasificacion = 'proteina'
WHERE lower(regexp_replace(ii.nombre, '[^a-zA-Z0-9]', '', 'g')) = 'cprotin'
  AND NOT EXISTS (
    SELECT 1
    FROM inventory_items other
    WHERE other.patient_id = ii.patient_id
      AND other.id <> ii.id
      AND lower(regexp_replace(other.nombre, '[^a-zA-Z0-9]', '', 'g')) LIKE '%ceprotin%'
  );

UPDATE inventory_items
SET consumo_proteina = 1.5,
    unidad = CASE
      WHEN lower(trim(unidad)) IN ('', 'unidad') THEN 'vial'
      ELSE unidad
    END,
    clasificacion = 'proteina'
WHERE lower(regexp_replace(nombre, '[^a-zA-Z0-9]', '', 'g')) LIKE '%ceprotin%';

DELETE FROM inventory_items ii
WHERE lower(regexp_replace(ii.nombre, '[^a-zA-Z0-9]', '', 'g')) = 'cprotin'
  AND ii.cantidad_actual = 0
  AND EXISTS (
    SELECT 1
    FROM inventory_items other
    WHERE other.patient_id = ii.patient_id
      AND lower(regexp_replace(other.nombre, '[^a-zA-Z0-9]', '', 'g')) LIKE '%ceprotin%'
  );

INSERT INTO inventory_items (
  patient_id, nombre, cantidad_actual, cantidad_minima, unidad, consumo_proteina, clasificacion
)
SELECT p.id, 'Ceprotin', 0, 0, 'vial', 1.5, 'proteina'
FROM patient p
WHERE NOT EXISTS (
  SELECT 1
  FROM inventory_items ii
  WHERE ii.patient_id = p.id
    AND (
      lower(regexp_replace(ii.nombre, '[^a-zA-Z0-9]', '', 'g')) LIKE '%ceprotin%'
      OR lower(regexp_replace(ii.nombre, '[^a-zA-Z0-9]', '', 'g')) LIKE '%cprotin%'
    )
);
