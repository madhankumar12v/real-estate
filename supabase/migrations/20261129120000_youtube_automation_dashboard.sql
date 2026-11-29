-- MrSa YouTube Shorts run telemetry and dashboard support.
-- Additive YouTube-only change; does not touch Meta queues or historical records.
alter table public.youtube_automation_settings
  add column if not exists last_run_started_at timestamptz,
  add column if not exists last_run_finished_at timestamptz,
  add column if not exists last_run_status text not null default 'never_run'
    check (last_run_status in ('never_run','running','success','failed')),
  add column if not exists last_run_message text,
  add column if not exists last_scan_at timestamptz,
  add column if not exists last_published_at timestamptz,
  add column if not exists next_run_at timestamptz;

alter table public.youtube_shorts
  add column if not exists updated_at timestamptz not null default now();

create or replace function public.touch_youtube_short_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists youtube_shorts_touch_updated_at on public.youtube_shorts;
create trigger youtube_shorts_touch_updated_at
before update on public.youtube_shorts
for each row execute function public.touch_youtube_short_updated_at();

comment on column public.youtube_automation_settings.last_run_status is
  'Most recent GitHub Actions runner state for the automatic YouTube Shorts publisher.';
comment on column public.youtube_automation_settings.next_run_at is
  'Next scheduled Sunday 10:30 AM Asia/Kolkata run, stored as timestamptz.';
comment on column public.youtube_shorts.updated_at is
  'Last time this queue item status or metadata changed.';

-- Backfill dashboard's last-published timestamp from existing YouTube queue history.
update public.youtube_automation_settings s
set last_published_at = q.published_at
from (
  select max(published_at) as published_at
  from public.youtube_shorts
  where status = 'published' and published_at is not null
) q
where s.id = 1 and s.last_published_at is null and q.published_at is not null;
