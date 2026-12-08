-- Lista de cuidadores para la tablet standby (evita límites de RLS en SELECT de profiles).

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