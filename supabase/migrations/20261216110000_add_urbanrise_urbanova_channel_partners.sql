-- Add Urbanrise and Urbanova to the existing channel partner directory.
-- Additive and idempotent: does not modify existing partner records or listings.
begin;

insert into public.partners (name, slug, is_active)
values
  ('Urbanrise', 'urbanrise', true),
  ('Urbanova', 'urbanova', true)
on conflict (slug) do update
set name = excluded.name,
    is_active = true,
    updated_at = now();

commit;
