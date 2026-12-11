-- Add a shared availability status for every property type.
-- Existing listings default to Available; admins can mark any approved listing Sold.
alter table public.listings
  add column if not exists availability_status text not null default 'available';

alter table public.listings
  drop constraint if exists listings_availability_status_check;

alter table public.listings
  add constraint listings_availability_status_check
  check (availability_status in ('available', 'sold'));

create index if not exists listings_public_availability_idx
  on public.listings (availability_status)
  where status = 'approved';
