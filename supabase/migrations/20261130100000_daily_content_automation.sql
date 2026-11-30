-- Daily organic content automation for Facebook and Instagram.
-- Keep YouTube's monitoring vocabulary aligned across channels.
-- This only permits an explicit rejected state; no existing queue row is changed.
alter table public.youtube_shorts
  drop constraint if exists youtube_shorts_status_check;
alter table public.youtube_shorts
  add constraint youtube_shorts_status_check
  check (status in ('pending','processing','published','failed','review_required','rejected'));


-- Additive only. Existing property queues and publishing history are untouched.

create table if not exists public.daily_content_posts (
  id uuid primary key default gen_random_uuid(),
  publish_date date not null unique,
  topic_key text not null,
  title text not null,
  caption text not null,
  image_url text not null,
  website_url text not null,
  listing_id uuid references public.listings(id) on delete set null,
  scheduled_at timestamptz not null default now(),
  facebook_status text not null default 'queued'
    check (facebook_status in ('queued','publishing','published','failed','rejected','review_required')),
  instagram_status text not null default 'queued'
    check (instagram_status in ('queued','publishing','published','failed','rejected','review_required')),
  facebook_attempt_count integer not null default 0,
  instagram_attempt_count integer not null default 0,
  facebook_last_attempt_at timestamptz,
  instagram_last_attempt_at timestamptz,
  facebook_published_at timestamptz,
  instagram_published_at timestamptz,
  facebook_post_id text,
  instagram_media_id text,
  facebook_permalink text,
  instagram_permalink text,
  facebook_last_error text,
  instagram_last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists daily_content_scheduled_idx
  on public.daily_content_posts(scheduled_at, created_at desc);
create index if not exists daily_content_facebook_queue_idx
  on public.daily_content_posts(facebook_status, scheduled_at);
create index if not exists daily_content_instagram_queue_idx
  on public.daily_content_posts(instagram_status, scheduled_at);

create or replace function public.touch_daily_content_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists daily_content_touch_updated_at on public.daily_content_posts;
create trigger daily_content_touch_updated_at
before update on public.daily_content_posts
for each row execute function public.touch_daily_content_updated_at();

alter table public.daily_content_posts enable row level security;
revoke all on public.daily_content_posts from anon;
grant select on public.daily_content_posts to authenticated;
grant all on public.daily_content_posts to service_role;

drop policy if exists "daily content admin read" on public.daily_content_posts;
create policy "daily content admin read"
  on public.daily_content_posts for select to authenticated
  using (public.is_admin());

comment on table public.daily_content_posts is
  'Daily organic content dispatch and history for Facebook and Instagram. Created and published by the Cloudflare Worker service role; admin users have read-only dashboard access.';
