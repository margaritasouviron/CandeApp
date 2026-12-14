-- Consumo semanal y edición del ítem para organizadora, enfermera y standby.

ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS consumo_semanal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (consumo_semanal >= 0);

DROP POLICY IF EXISTS inventory_items_update ON inventory_items;
CREATE POLICY inventory_items_update ON inventory_items FOR UPDATE TO authenticated
  USING (is_organizador() OR is_enfermera() OR is_standby())
  WITH CHECK (is_organizador() OR is_enfermera() OR is_standby());
