alter table flyers
  add column if not exists last_exported_at timestamptz,
  add column if not exists last_downloaded_at timestamptz,
  add column if not exists last_shared_at timestamptz,
  add column if not exists last_printed_at timestamptz,
  add column if not exists last_export_format text;
