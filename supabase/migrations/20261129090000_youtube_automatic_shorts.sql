-- MrSa automatic YouTube Shorts from approved property photos.
-- Additive only: does not modify Facebook/Instagram tables, queues, or records.

create table if not exists public.youtube_automation_settings (
  id integer primary key check (id = 1),
  enabled boolean not null default false,
  privacy_status text not null default 'private'
    check (privacy_status in ('private','unlisted','public')),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

insert into public.youtube_automation_settings (id, enabled, privacy_status)
values (1, false, 'private')
on conflict (id) do nothing;

create table if not exists public.youtube_shorts (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending','processing','published','failed','review_required')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz not null default now(),
  processing_started_at timestamptz,
  video_id text,
  video_url text,
  privacy_status text check (privacy_status in ('private','unlisted','public')),
  last_error text,
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create unique index if not exists youtube_shorts_one_per_listing
  on public.youtube_shorts(listing_id) where listing_id is not null;
create index if not exists youtube_shorts_due_idx
  on public.youtube_shorts(status, next_attempt_at, created_at);
create index if not exists youtube_shorts_published_idx
  on public.youtube_shorts(published_at desc) where status = 'published';

alter table public.youtube_automation_settings enable row level security;
alter table public.youtube_shorts enable row level security;

revoke all on public.youtube_automation_settings from anon;
revoke all on public.youtube_shorts from anon;
grant select, update on public.youtube_automation_settings to authenticated;
grant select on public.youtube_shorts to authenticated;
grant all on public.youtube_automation_settings, public.youtube_shorts to service_role;

drop policy if exists "youtube automation admin read" on public.youtube_automation_settings;
create policy "youtube automation admin read"
  on public.youtube_automation_settings for select to authenticated
  using (public.is_admin());

drop policy if exists "youtube automation admin update" on public.youtube_automation_settings;
create policy "youtube automation admin update"
  on public.youtube_automation_settings for update to authenticated
  using (public.is_admin())
  with check (public.is_admin() and (updated_by is null or updated_by = auth.uid()));

drop policy if exists "youtube shorts admin read" on public.youtube_shorts;
create policy "youtube shorts admin read"
  on public.youtube_shorts for select to authenticated
  using (public.is_admin());

-- Queue every approved listing that has at least two public HTTPS property photos.
-- Existing rows are never reset, deleted, or re-queued.
create or replace function public.enqueue_youtube_shorts()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_created integer := 0;
begin
  perform pg_advisory_xact_lock(hashtext('mrsa_youtube_shorts_enqueue'));

  insert into public.youtube_shorts (listing_id, status, next_attempt_at)
  select l.id, 'pending', now()
  from public.listings l
  where l.status = 'approved'
    and (
      select count(*)
      from public.listing_images li
      where li.listing_id = l.id and li.url ~* '^https://'
    ) >= 2
  on conflict (listing_id) where listing_id is not null do nothing;

  get diagnostics v_created = row_count;
  return jsonb_build_object(
    'created', v_created,
    'eligible_rule', 'approved_listing_with_at_least_two_https_property_photos',
    'checked_at', now()
  );
end;
$$;

revoke all on function public.enqueue_youtube_shorts() from public, anon, authenticated;
grant execute on function public.enqueue_youtube_shorts() to service_role;

create or replace function public.enqueue_youtube_short_after_approval()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'approved' and old.status is distinct from new.status then
    perform public.enqueue_youtube_shorts();
  end if;
  return new;
end;
$$;

drop trigger if exists listings_enqueue_youtube_short_after_approval on public.listings;
create trigger listings_enqueue_youtube_short_after_approval
after update of status on public.listings
for each row
when (new.status = 'approved' and old.status is distinct from new.status)
execute function public.enqueue_youtube_short_after_approval();

comment on table public.youtube_shorts is
  'Automated 9:16 YouTube Shorts generated from approved MrSa property photos. Only the GitHub Actions service role can change queue rows.';
comment on table public.youtube_automation_settings is
  'Admin controls for the separate YouTube Shorts automation. Disabled and private by default; Facebook/Instagram settings are independent.';
