-- Add Booking as a supported CRM lead stage without changing existing enquiry records.
alter table public.enquiries
  drop constraint if exists enquiries_status_check;

alter table public.enquiries
  add constraint enquiries_status_check
  check (status in (
    'new', 'contacted', 'interested', 'not_interested',
    'open', 'hot', 'cold', 'loan_needed', 'booking', 'rnr', 'closed'
  ));
