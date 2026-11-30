-- Allow 99acres and OLX as distinct CRM enquiry source channels.
-- This changes the accepted source vocabulary only; existing enquiry rows are untouched.
alter table public.enquiries
  drop constraint if exists enquiries_source_check;

alter table public.enquiries
  add constraint enquiries_source_check
  check (source in (
    'website',
    'property',
    'whatsapp',
    'phone',
    'other',
    'manual',
    'referral',
    'channel_partner',
    'facebook',
    'instagram',
    'youtube',
    '99acres',
    'olx'
  ));
