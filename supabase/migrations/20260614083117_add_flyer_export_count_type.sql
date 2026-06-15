alter table flyers
  add column if not exists last_export_type text,
  add column if not exists export_count integer not null default 0;
