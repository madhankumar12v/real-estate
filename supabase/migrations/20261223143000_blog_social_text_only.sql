-- Allow text-only blog articles to be shared without a fake logo image.
alter table public.blog_social_posts
  alter column image_url drop not null;

alter table public.blog_social_posts
  drop constraint if exists blog_social_posts_status_check;

alter table public.blog_social_posts
  add constraint blog_social_posts_status_check
  check (status in ('queued','publishing','published','failed','review_required','skipped_existing','skipped_no_media'));

-- Existing queued logo fallbacks are not genuine article media.
update public.blog_social_posts
set image_url = null
where image_url like '%/mrsa-logo.png'
  and status in ('queued','failed');
