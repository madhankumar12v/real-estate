-- Allow each approved listing to publish again after its own 15-day cooldown.
-- YouTube-only change: preserve all prior queue rows and published video history.
-- Facebook and Instagram tables/records are not touched.

drop index if exists public.youtube_shorts_one_per_listing;

-- At most one active queue item per listing. Published/failed rows remain as history.
create unique index if not exists youtube_shorts_one_active_per_listing
  on public.youtube_shorts(listing_id)
  where listing_id is not null
    and status in ('pending', 'processing', 'review_required');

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
    -- Do not create a second active queue entry for the same listing.
    and not exists (
      select 1
      from public.youtube_shorts active
      where active.listing_id = l.id
        and active.status in ('pending', 'processing', 'review_required')
    )
    -- A previously published listing becomes eligible again only after 15 days.
    and not exists (
      select 1
      from public.youtube_shorts recent
      where recent.listing_id = l.id
        and recent.status = 'published'
        and recent.published_at > now() - interval '15 days'
    )
    -- Give failed uploads a 7-day quiet period before creating a fresh attempt.
    and not exists (
      select 1
      from public.youtube_shorts recent_failure
      where recent_failure.listing_id = l.id
        and recent_failure.status = 'failed'
        and recent_failure.updated_at > now() - interval '7 days'
    )
  on conflict (listing_id)
    where listing_id is not null
      and status in ('pending', 'processing', 'review_required')
  do nothing;

  get diagnostics v_created = row_count;
  return jsonb_build_object(
    'created', v_created,
    'eligible_rule', 'approved_listing_with_two_https_photos_and_per_listing_fifteen_day_cooldown',
    'checked_at', now()
  );
end;
$$;

revoke all on function public.enqueue_youtube_shorts() from public, anon, authenticated;
grant execute on function public.enqueue_youtube_shorts() to service_role;

comment on index public.youtube_shorts_one_active_per_listing is
  'Prevents duplicate active YouTube queue items while allowing a new queue row after each published cycle.';
