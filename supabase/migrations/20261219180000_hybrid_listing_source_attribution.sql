-- MrSa hybrid local property supply: additive source attribution groundwork.
-- Existing listings are intentionally left NULL until their source is confirmed.
-- No listing, enquiry, partner, user, or availability records are rewritten.

begin;

alter table public.listings
  add column if not exists listing_source text;

alter table public.listings
  drop constraint if exists listings_listing_source_check;

alter table public.listings
  add constraint listings_listing_source_check
  check (
    listing_source is null
    or listing_source in ('mrsa_direct', 'owner_direct', 'builder_direct', 'channel_partner')
  );

create index if not exists listings_source_status_created_idx
  on public.listings (listing_source, status, created_at desc);

comment on column public.listings.listing_source is
  'Optional provenance classification: mrsa_direct, owner_direct, builder_direct, or channel_partner. NULL means legacy/unclassified; do not infer source from user_id.';

create or replace function public.set_listing_source_from_partner()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- Existing partner attribution remains authoritative. Do not overwrite a
  -- conflicting explicit classification; reject it instead.
  if new.partner_id is not null then
    if new.listing_source is null then
      new.listing_source := 'channel_partner';
    elsif new.listing_source <> 'channel_partner' then
      raise exception 'A listing linked to a channel partner must use channel_partner source.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists set_listing_source_from_partner on public.listings;
create trigger set_listing_source_from_partner
  before insert or update of partner_id, listing_source on public.listings
  for each row execute procedure public.set_listing_source_from_partner();

commit;
