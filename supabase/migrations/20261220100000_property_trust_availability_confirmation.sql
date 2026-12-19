-- Add a separate timestamp for seller-confirmed availability.
-- This is additive and does not modify existing listing or enquiry records.
alter table public.listing_trust_badges
  add column if not exists availability_confirmed_at timestamptz;
