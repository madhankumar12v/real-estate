-- MrSa Tamil educational video pipeline foundation.
-- Isolated from all existing property-video, social publishing and CRM tables.
-- Automation intentionally starts disabled; no scheduled publishing is activated here.

create table if not exists public.mrsa_education_automation_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  timezone text not null default 'Asia/Kolkata',
  publish_time time not null default '10:30',
  daily_video_limit smallint not null default 1 check (daily_video_limit between 1 and 1),
  voice_provider text not null default 'mithi_tiny',
  voice_id text not null default 'charvi',
  target_aspect_ratio text not null default '9:16' check (target_aspect_ratio = '9:16'),
  target_duration_seconds smallint not null default 45 check (target_duration_seconds between 15 and 90),
  publish_youtube boolean not null default false,
  publish_facebook boolean not null default false,
  publish_instagram boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.mrsa_education_automation_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.mrsa_education_video_jobs (
  id uuid primary key default gen_random_uuid(),
  script_id uuid not null references public.mrsa_education_scripts(id) on delete restrict,
  scheduled_for date not null,
  status text not null default 'queued'
    check (status in ('queued','generating_audio','rendering','ready','publishing','published','failed','cancelled')),
  voice_provider text not null default 'mithi_tiny',
  voice_id text not null default 'charvi',
  audio_url text,
  video_url text,
  captions_srt text,
  aspect_ratio text not null default '9:16' check (aspect_ratio = '9:16'),
  duration_seconds smallint check (duration_seconds between 1 and 180),
  attempt_count smallint not null default 0 check (attempt_count >= 0),
  last_error text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (scheduled_for)
);

create index if not exists mrsa_education_video_jobs_status_due_idx
  on public.mrsa_education_video_jobs (status, scheduled_for);

create index if not exists mrsa_education_video_jobs_script_idx
  on public.mrsa_education_video_jobs (script_id, created_at desc);

create table if not exists public.mrsa_education_video_publications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.mrsa_education_video_jobs(id) on delete cascade,
  platform text not null check (platform in ('youtube','facebook','instagram')),
  status text not null default 'queued'
    check (status in ('queued','publishing','published','failed','skipped')),
  external_post_id text,
  permalink text,
  last_error text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, platform)
);

create index if not exists mrsa_education_video_publications_status_idx
  on public.mrsa_education_video_publications (platform, status, created_at desc);

alter table public.mrsa_education_automation_settings enable row level security;
alter table public.mrsa_education_video_jobs enable row level security;
alter table public.mrsa_education_video_publications enable row level security;

drop policy if exists "admins manage education automation settings" on public.mrsa_education_automation_settings;
create policy "admins manage education automation settings"
  on public.mrsa_education_automation_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admins manage education video jobs" on public.mrsa_education_video_jobs;
create policy "admins manage education video jobs"
  on public.mrsa_education_video_jobs
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "admins manage education video publications" on public.mrsa_education_video_publications;
create policy "admins manage education video publications"
  on public.mrsa_education_video_publications
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, update, delete on public.mrsa_education_automation_settings to authenticated;
grant select, insert, update, delete on public.mrsa_education_video_jobs to authenticated;
grant select, insert, update, delete on public.mrsa_education_video_publications to authenticated;
