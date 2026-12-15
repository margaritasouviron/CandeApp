-- La administradora da de alta usuarios y entran sin pedir acceso.
-- El alta no se rechaza por falta de invitación.

CREATE OR REPLACE FUNCTION can_register_email(p_email TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT length(trim(COALESCE(p_email, ''))) > 0;
$$;

GRANT EXECUTE ON FUNCTION can_register_email(TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  v_role app_role;
  v_nombre TEXT;
  v_invite_id UUID;
  v_perfil_completo BOOLEAN := true;
BEGIN
  IF lower(trim(NEW.email)) = 'standby@gmail.com' THEN
    v_role := 'standby'::app_role;
    v_nombre := COALESCE(NEW.raw_user_meta_data->>'nombre_completo', 'Tablet del cuarto');
  ELSIF NOT EXISTS (
    SELECT 1 FROM profiles WHERE role = 'organizador' AND activo = true
  ) THEN
    v_role := 'organizador';
    v_nombre := COALESCE(
      NEW.raw_user_meta_data->>'nombre_completo',
      split_part(NEW.email, '@', 1)
    );
  ELSE
    SELECT id, nombre_completo INTO v_invite_id, v_nombre
    FROM profile_invites
    WHERE lower(trim(email)) = lower(trim(NEW.email)) AND used_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1;

    v_role := 'enfermera';
    v_nombre := COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data->>'nombre_completo'), ''),
      NULLIF(trim(v_nombre), ''),
      split_part(NEW.email, '@', 1)
    );
  END IF;

  INSERT INTO profiles (id, nombre_completo, role, email, perfil_completo)
  VALUES (NEW.id, v_nombre, v_role, NEW.email, v_perfil_completo);

  IF v_invite_id IS NOT NULL THEN
    UPDATE profile_invites
    SET used_at = now(), used_by = NEW.id
    WHERE id = v_invite_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
