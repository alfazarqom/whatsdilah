-- Keep the dispatcher endpoint URL in Vault for both trigger and cron invocations.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.secrets WHERE name = 'afdila_project_url'
  ) THEN
    PERFORM vault.create_secret(
      'https://mvwflakurihhakdrlteg.supabase.co',
      'afdila_project_url',
      'Supabase project URL used by the Afdila push dispatcher'
    );
  END IF;
END;
$$;
