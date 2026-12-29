-- Add phone-call click events without changing or removing historical WhatsApp events.
alter table public.website_events
  drop constraint if exists website_events_event_type_check;

alter table public.website_events
  add constraint website_events_event_type_check
  check (event_type in ('whatsapp_click', 'call_click'));
