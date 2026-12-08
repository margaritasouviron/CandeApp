-- Cualquier rol autenticado puede administrar una medicación que ya está en el stock.

CREATE OR REPLACE FUNCTION medication_name_in_stock(p_patient_id UUID, p_nombre TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM inventory_items ii
    WHERE ii.patient_id = p_patient_id
      AND lower(trim(ii.nombre)) = lower(trim(p_nombre))
  );
$$;

GRANT EXECUTE ON FUNCTION medication_name_in_stock(UUID, TEXT) TO authenticated;

ALTER FUNCTION compute_next_dose() SECURITY DEFINER;
ALTER FUNCTION compute_next_dose() SET search_path = public;

ALTER FUNCTION generate_initial_schedules() SECURITY DEFINER;
ALTER FUNCTION generate_initial_schedules() SET search_path = public;

DROP POLICY IF EXISTS rx_insert ON medication_prescriptions;
CREATE POLICY rx_insert ON medication_prescriptions FOR INSERT TO authenticated
  WITH CHECK (
    is_organizador()
    OR (
      (is_enfermera() OR is_standby())
      AND medication_name_in_stock(patient_id, nombre)
    )
    OR (
      is_enfermera()
      AND NOT EXISTS (
        SELECT 1 FROM medication_prescriptions mp
        WHERE mp.patient_id = medication_prescriptions.patient_id
          AND lower(trim(mp.nombre)) = lower(trim(medication_prescriptions.nombre))
          AND mp.activo = true
      )
    )
  );

DROP POLICY IF EXISTS rx_update ON medication_prescriptions;
CREATE POLICY rx_update ON medication_prescriptions FOR UPDATE TO authenticated
  USING (
    is_organizador()
    OR is_enfermera()
    OR (is_standby() AND medication_name_in_stock(patient_id, nombre))
  )
  WITH CHECK (
    is_organizador()
    OR is_enfermera()
    OR (is_standby() AND medication_name_in_stock(patient_id, nombre))
  );

DROP POLICY IF EXISTS schedules_insert ON medication_schedules;
CREATE POLICY schedules_insert ON medication_schedules FOR INSERT TO authenticated
  WITH CHECK (is_organizador() OR is_enfermera() OR is_standby());

DROP POLICY IF EXISTS schedules_update ON medication_schedules;
CREATE POLICY schedules_update ON medication_schedules FOR UPDATE TO authenticated
  USING (is_organizador() OR is_enfermera() OR is_standby());
