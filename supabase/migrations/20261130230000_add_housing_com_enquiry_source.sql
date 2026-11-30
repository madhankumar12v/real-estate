-- Allow Housing.com as a distinct CRM enquiry source channel.
-- This expands accepted source values only; existing enquiry records are untouched.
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
    'olx',
    'housing_com'
  ));
