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

-- Preserve existing plot inventory as the source of truth for plots that already have saved counts.
update public.listings l
set availability_status = case
  when pa.available_count > 0 or pa.reserved_count > 0 then 'available'
  when pa.sold_count > 0 then 'sold'
  else l.availability_status
end
from public.plot_availability pa
where pa.listing_id = l.id;
