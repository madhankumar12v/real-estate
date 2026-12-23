-- Enforce one successful social publication per Property Guide article across all platforms.
alter table public.blog_social_posts
  drop constraint if exists blog_social_posts_status_check;

alter table public.blog_social_posts
  add constraint blog_social_posts_status_check
  check (status in (
    'queued',
    'publishing',
    'published',
    'failed',
    'review_required',
    'skipped_existing',
    'skipped_no_media',
    'skipped_single_publication'
  ));

-- If an article has already been published anywhere, close every pending
-- platform record. A published article is never eligible for another post.
update public.blog_social_posts pending
set status = 'skipped_single_publication',
    last_error = 'This article has already been published once. Cross-platform reposting is disabled.',
    processing_started_at = null
where pending.status in ('queued', 'failed', 'review_required')
  and exists (
    select 1
    from public.blog_social_posts done
    where done.article_id = pending.article_id
      and done.status = 'published'
  );

-- Facebook is the single destination for the one-time guide share.
-- Instagram rows remain in history but are not independently published.
update public.blog_social_posts
set status = 'skipped_single_publication',
    last_error = 'MrSa guide publishing is configured for one publication total per article. Facebook is the selected destination.',
    processing_started_at = null
where platform = 'instagram'
  and status in ('queued', 'failed')
  and not exists (
    select 1
    from public.blog_social_posts fb
    where fb.article_id = blog_social_posts.article_id
      and fb.platform = 'facebook'
      and fb.status = 'published'
  );
