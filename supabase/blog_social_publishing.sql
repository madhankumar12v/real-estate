-- One-time social publishing for newly published Property Guides.
-- Existing published articles are marked as historical so enabling this feature
-- does not unexpectedly repost the current blog archive.
create table if not exists public.blog_social_posts (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.blog_articles(id) on delete cascade,
  platform text not null check (platform in ('facebook','instagram')),
  caption text not null,
  image_url text,
  article_url text not null,
  status text not null default 'queued' check (status in ('queued','publishing','published','failed','review_required','skipped_existing','skipped_no_media')),
  attempt_count integer not null default 0,
  next_attempt_at timestamptz,
  last_attempt_at timestamptz,
  processing_started_at timestamptz,
  fb_media_id text,
  fb_post_id text,
  ig_container_id text,
  ig_media_id text,
  permalink text,
  last_error text,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique(article_id, platform)
);
create index if not exists blog_social_posts_due_idx on public.blog_social_posts(platform, status, next_attempt_at, created_at);
alter table public.blog_social_posts enable row level security;
revoke all on public.blog_social_posts from anon, authenticated;
grant all on public.blog_social_posts to service_role;

-- Do not repost the articles already in the public archive when this feature is installed.
insert into public.blog_social_posts(article_id, platform, caption, image_url, article_url, status)
select article.id, platform.platform,
  'Previously published article — intentionally not shared by the new automation.',
  'https://mrsa.mrsaproperties.workers.dev/mrsa-logo.png',
  'https://mrsa.mrsaproperties.workers.dev/blog/' || article.slug,
  'skipped_existing'
from public.blog_articles as article
cross join (values ('facebook'), ('instagram')) as platform(platform)
where article.status = 'published'
on conflict (article_id, platform) do nothing;
