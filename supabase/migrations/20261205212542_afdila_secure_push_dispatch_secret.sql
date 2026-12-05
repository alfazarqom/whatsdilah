-- Create a database-generated private dispatch token in Vault.
-- The token is never returned to the client or committed to source control.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.secrets WHERE name = 'afdila_push_sender_secret'
  ) THEN
    PERFORM vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'afdila_push_sender_secret',
      'Private token used only by the Afdila database dispatcher'
    );
  END IF;
END;
$$;

-- The sender validates the Vault token through its service-role Supabase client.
CREATE OR REPLACE FUNCTION public.afdila_validate_push_dispatch_secret(p_secret text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, vault, extensions
AS $$
DECLARE
  v_expected text;
BEGIN
  IF p_secret IS NULL OR length(p_secret) < 32 THEN
    RETURN false;
  END IF;

  SELECT decrypted_secret INTO v_expected
  FROM vault.decrypted_secrets
  WHERE name = 'afdila_push_sender_secret'
  LIMIT 1;

  IF v_expected IS NULL THEN
    RETURN false;
  END IF;

  RETURN extensions.digest(convert_to(p_secret, 'UTF8'), 'sha256')
       = extensions.digest(convert_to(v_expected, 'UTF8'), 'sha256');
END;
$$;

REVOKE ALL ON FUNCTION public.afdila_validate_push_dispatch_secret(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.afdila_validate_push_dispatch_secret(text)
  TO service_role;
