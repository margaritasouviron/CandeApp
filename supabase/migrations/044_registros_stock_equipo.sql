-- Cualquier perfil activo puede guardar y cerrar registros,
-- aunque el sueño o la comida los haya empezado otra persona.
-- La tablet también puede registrar compras de un ítem que ya existe.

CREATE OR REPLACE FUNCTION can_record_care()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT get_my_role() IS NOT NULL;
$$;

GRANT EXECUTE ON FUNCTION can_record_care() TO authenticated;

CREATE OR REPLACE FUNCTION may_manage_care_log_child(p_care_log_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM care_logs cl
    WHERE cl.id = p_care_log_id
      AND can_record_care()
  );
$$;

GRANT EXECUTE ON FUNCTION may_manage_care_log_child(UUID) TO authenticated;

DROP POLICY IF EXISTS care_logs_insert ON care_logs;
CREATE POLICY care_logs_insert ON care_logs FOR INSERT TO authenticated
  WITH CHECK (
    can_record_care()
    AND (is_organizador() OR registrado_por = auth.uid())
    AND (
      NOT is_standby()
      OR (
        realizado_por IS NOT NULL
        AND realizado_por <> auth.uid()
        AND EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = realizado_por
            AND p.activo = true
            AND p.role IN ('enfermera', 'organizador')
        )
      )
    )
  );

DROP POLICY IF EXISTS care_logs_update ON care_logs;
CREATE POLICY care_logs_update ON care_logs FOR UPDATE TO authenticated
  USING (can_record_care())
  WITH CHECK (can_record_care());

DROP POLICY IF EXISTS sleep_entries_insert ON sleep_entries;
CREATE POLICY sleep_entries_insert ON sleep_entries FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS sleep_entries_update ON sleep_entries;
CREATE POLICY sleep_entries_update ON sleep_entries FOR UPDATE TO authenticated
  USING (may_manage_care_log_child(care_log_id))
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS activity_blocks_insert ON activity_blocks;
CREATE POLICY activity_blocks_insert ON activity_blocks FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS activity_blocks_update ON activity_blocks;
CREATE POLICY activity_blocks_update ON activity_blocks FOR UPDATE TO authenticated
  USING (may_manage_care_log_child(care_log_id))
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS meal_entries_insert ON meal_entries;
CREATE POLICY meal_entries_insert ON meal_entries FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS meal_entries_update ON meal_entries;
CREATE POLICY meal_entries_update ON meal_entries FOR UPDATE TO authenticated
  USING (may_manage_care_log_child(care_log_id))
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS med_admin_insert ON medication_administrations;
CREATE POLICY med_admin_insert ON medication_administrations FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS med_admin_update ON medication_administrations;
CREATE POLICY med_admin_update ON medication_administrations FOR UPDATE TO authenticated
  USING (may_manage_care_log_child(care_log_id))
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS observations_insert ON observations;
CREATE POLICY observations_insert ON observations FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS observations_update ON observations;
CREATE POLICY observations_update ON observations FOR UPDATE TO authenticated
  USING (may_manage_care_log_child(care_log_id))
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS care_log_inventory_consumptions_insert ON care_log_inventory_consumptions;
CREATE POLICY care_log_inventory_consumptions_insert ON care_log_inventory_consumptions FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS medical_appointments_insert ON medical_appointments;
CREATE POLICY medical_appointments_insert ON medical_appointments FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS medical_appointments_update ON medical_appointments;
CREATE POLICY medical_appointments_update ON medical_appointments FOR UPDATE TO authenticated
  USING (may_manage_care_log_child(care_log_id))
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS schedules_insert ON medication_schedules;
CREATE POLICY schedules_insert ON medication_schedules FOR INSERT TO authenticated
  WITH CHECK (can_record_care());

DROP POLICY IF EXISTS schedules_update ON medication_schedules;
CREATE POLICY schedules_update ON medication_schedules FOR UPDATE TO authenticated
  USING (can_record_care());

DROP POLICY IF EXISTS inventory_purchases_insert ON inventory_purchases;
CREATE POLICY inventory_purchases_insert ON inventory_purchases FOR INSERT TO authenticated
  WITH CHECK (is_organizador() OR is_enfermera() OR is_standby());

DROP POLICY IF EXISTS profiles_select ON profiles;
CREATE POLICY profiles_select ON profiles FOR SELECT TO authenticated
  USING (activo = true OR id = auth.uid() OR is_organizador());

CREATE OR REPLACE FUNCTION list_caregivers_for_standby()
RETURNS TABLE (
  id UUID,
  nombre_completo TEXT,
  role app_role
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.nombre_completo, p.role
  FROM profiles p
  WHERE is_standby()
    AND p.activo = true
    AND p.role IN ('enfermera'::app_role, 'organizador'::app_role)
  ORDER BY lower(trim(p.nombre_completo)), p.nombre_completo;
$$;

GRANT EXECUTE ON FUNCTION list_caregivers_for_standby() TO authenticated;
