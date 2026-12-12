-- Stage 2: run only after the City / Town-only application code is deployed.
-- No CASCADE: PostgreSQL will abort rather than remove dependent database objects.
alter table public.listings drop column if exists district;
