-- Align enquiry status constraint with the CRM pipeline while retaining legacy statuses.
-- Existing enquiry records are not rewritten or deleted.
alter table public.enquiries
  drop constraint if exists enquiries_status_check;

alter table public.enquiries
  add constraint enquiries_status_check
  check (status in (
    'new',
    'contacted',
    'interested',
    'closed',
    'not_interested',
    'open',
    'hot',
    'cold',
    'loan_needed',
    'rnr'
  ));
