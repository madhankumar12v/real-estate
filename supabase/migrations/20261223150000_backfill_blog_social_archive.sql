-- Backfill the existing published Property Guide archive gradually.
-- Previously these rows were marked skipped_existing; make them eligible in oldest-first order.
update public.blog_social_posts
set status = 'queued',
    image_url = null,
    attempt_count = 0,
    next_attempt_at = now(),
    last_attempt_at = null,
    processing_started_at = null,
    last_error = null
where status = 'skipped_existing';

-- Enforce the text-only article rule at the data layer as well.
update public.blog_social_posts
set image_url = null
where image_url like '%/mrsa-logo.png';
