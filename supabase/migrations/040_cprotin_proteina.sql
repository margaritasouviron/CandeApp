-- Cada registro de proteína descuenta 1,5 viales de Ceprotin.
-- El nombre del producto es Ceprotin (con e).

UPDATE inventory_items
SET consumo_proteina = 1.5,
    unidad = CASE
      WHEN lower(trim(unidad)) IN ('', 'unidad') THEN 'vial'
      ELSE unidad
    END,
    clasificacion = 'proteina'
WHERE lower(regexp_replace(nombre, '[^a-zA-Z0-9]', '', 'g')) LIKE '%ceprotin%'
   OR lower(regexp_replace(nombre, '[^a-zA-Z0-9]', '', 'g')) LIKE '%cprotin%';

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
