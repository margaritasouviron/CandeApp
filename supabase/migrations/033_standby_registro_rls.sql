-- Permitir que la tablet standby complete registros (detalle del care_log).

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
      AND (
        is_organizador()
        OR (is_enfermera() AND cl.registrado_por = auth.uid())
        OR (is_standby() AND cl.registrado_por = auth.uid())
      )
  );
$$;

GRANT EXECUTE ON FUNCTION may_manage_care_log_child(UUID) TO authenticated;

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

DROP POLICY IF EXISTS observations_insert ON observations;
CREATE POLICY observations_insert ON observations FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS care_log_inventory_consumptions_insert ON care_log_inventory_consumptions;
CREATE POLICY care_log_inventory_consumptions_insert ON care_log_inventory_consumptions FOR INSERT TO authenticated
  WITH CHECK (may_manage_care_log_child(care_log_id));

DROP POLICY IF EXISTS schedules_insert ON medication_schedules;
CREATE POLICY schedules_insert ON medication_schedules FOR INSERT TO authenticated
  WITH CHECK (is_organizador() OR (is_enfermera() AND has_active_shift()) OR is_standby());

DROP POLICY IF EXISTS schedules_update ON medication_schedules;
CREATE POLICY schedules_update ON medication_schedules FOR UPDATE TO authenticated
  USING (is_organizador() OR has_active_shift() OR is_standby());