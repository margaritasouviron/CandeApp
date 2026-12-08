-- Corregir la cantidad real de un insumo (organizadora, enfermera o tablet).

CREATE OR REPLACE FUNCTION set_inventory_quantity(p_item_id UUID, p_cantidad NUMERIC)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (is_organizador() OR is_enfermera() OR is_standby()) THEN
    RAISE EXCEPTION 'No tenés permiso para actualizar el stock';
  END IF;
  IF p_cantidad IS NULL OR p_cantidad < 0 THEN
    RAISE EXCEPTION 'Indica una cantidad válida (0 o más)';
  END IF;
  UPDATE inventory_items
  SET cantidad_actual = p_cantidad
  WHERE id = p_item_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insumo no encontrado';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION set_inventory_quantity(UUID, NUMERIC) TO authenticated;
