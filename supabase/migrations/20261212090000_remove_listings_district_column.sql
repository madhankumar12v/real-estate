-- Use locality + city as the only property location fields.
-- Deliberately omit CASCADE: if a database object still depends on district,
-- PostgreSQL will stop this migration rather than remove that dependent object.
alter table public.listings
  drop column if exists district;
