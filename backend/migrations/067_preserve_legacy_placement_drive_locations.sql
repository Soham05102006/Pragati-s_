DO $$
DECLARE
  migration_time TIMESTAMPTZ;
  location_was_backfilled BOOLEAN;
BEGIN
  SELECT executed_at
  INTO migration_time
  FROM schema_migrations
  WHERE name = '066_persist_placement_drive_form_fields.sql';

  SELECT a.atthasmissing AND a.attmissingval::text = '{Bangalore}'
  INTO location_was_backfilled
  FROM pg_attribute a
  WHERE a.attrelid = 'public.placement_drives'::regclass
    AND a.attname = 'location'
    AND NOT a.attisdropped;

  IF location_was_backfilled THEN
    ALTER TABLE placement_drives
      ALTER COLUMN location DROP DEFAULT;

    UPDATE placement_drives
    SET location = ''
    WHERE location = 'Bangalore'
      AND created_at <= migration_time
      AND (updated_at IS NULL OR updated_at <= migration_time);
  END IF;
END
$$;
