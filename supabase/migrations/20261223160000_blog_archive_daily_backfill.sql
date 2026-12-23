-- Gradually share the existing Property Guide archive, oldest first.
-- The initial setup marked historical articles as skipped_existing; make them eligible.
update public.blog_social_posts
set status = 'queued',
    image_url = null,
    attempt_count = 0,
    next_attempt_at = now(),
    last_attempt_at = null,
    processing_started_at = null,
    last_error = null
where status = 'skipped_existing';

-- A logo fallback is not an article image.
update public.blog_social_posts
set image_url = null
where image_url like '%/mrsa-logo.png';
