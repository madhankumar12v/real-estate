# MrSa automatic YouTube Shorts setup

This workflow checks the approved-property queue every hour and publishes at most one successful public Short per run. Each listing has its own seven-day cooldown, so another eligible listing can publish on the next hourly run.

## What it does

- Scans approved listings hourly and queues each eligible listing when it has at least two public HTTPS property photos.
- Re-queues a previously published listing after its own seven-day cooldown while preserving every prior published queue row as history.
- Renders a short 1080 × 1920 MP4 with gentle zoom, MrSa branding, property title/location/rate/contact details, and a quiet original synthesized audio bed.
- Adds English metadata and a Tamil-friendly description.
- Verifies the configured YouTube channel before upload.
- Publishes with YouTube visibility set to **Public** and records the video URL, status, privacy and errors in Supabase.
- If a listing fails to render or upload, records the error and continues to the next eligible listing in the same hourly run. Temporary errors are retried; ambiguous upload outcomes are held as `review_required` to prevent duplicates.
- Does not read, update, delete, or retry any Facebook/Instagram queue rows.

This is template-based image animation, not generative AI footage. It does not call a paid AI video provider.

## 1. Apply the Supabase migration

Run the complete file below in Supabase Dashboard → SQL Editor:

`supabase/migrations/20261129090000_youtube_automatic_shorts.sql`
`supabase/migrations/20261129120000_youtube_automation_dashboard.sql`

Run them in timestamp order. If the first migration has already been applied, run only the second. The second adds YouTube-only run-monitoring timestamps and queue update tracking. Neither migration changes existing Meta tables or records.

## 2. Add GitHub Actions secrets

In GitHub → Settings → Secrets and variables → Actions → New repository secret, add:

- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service-role key (never put it in frontend code).
- `YOUTUBE_CLIENT_ID` — same OAuth client ID used by the Cloudflare Worker.
- `YOUTUBE_CLIENT_SECRET` — same OAuth client secret used by the Cloudflare Worker.
- `YOUTUBE_REFRESH_TOKEN` — same working refresh token used by the Cloudflare Worker.
- `YOUTUBE_CHANNEL_ID` — `UCXuUBjq3eZ8POnD7syrXyVg` (recommended channel guard).

The Supabase project URL is already configured in the workflow. Keep all current Cloudflare secrets unchanged. These GitHub secrets are encrypted by GitHub and are only injected into the scheduled runner; never commit their values or paste them into an issue/chat.

## 3. Enable it after setup

After the migration and all five secrets are in place:

1. Merge this pull request into `main`.
2. Open MrSa Admin → Social Media Manager → YouTube Manager.
3. Confirm the existing YouTube connection check reports LIVE.
4. Enable automation once. The workflow sets visibility to **Public** automatically; no per-video approval is required.
5. Check GitHub → Actions → MrSa automatic YouTube Shorts for the first scheduled run and verify the video in YouTube Studio.

The database setting is disabled by default, so an administrator must enable automation once. After it is enabled, videos are uploaded publicly without manual approval.

## Schedule and limits

- Scheduled run: every hour through GitHub Actions (`0 * * * *` UTC; :30 minutes past each hour in India).
- Maximum: one successfully published Short per hourly run. The seven-day cooldown applies separately to each listing, not globally to the channel. The database prevents duplicate active queue rows, and the runner also enforces one active run at a time. If a queue item fails, the runner continues through due items (up to 50 per run) until one succeeds or the batch is exhausted.
- Eligible source: approved listing with at least two public HTTPS photos.
- Output: vertical 1080 × 1920, about 8–24 seconds, suitable for Shorts.
- Deterministic failures are retried up to three attempts; each failed item is skipped so another property can proceed. Ambiguous network outcomes become `review_required` to prevent duplicate uploads.
- Public GitHub repositories can use standard GitHub-hosted runners without runner-minute charges under GitHub's current policy. YouTube API upload quota and account/API policies still apply.
- The admin dashboard shows counts for the entire queue, the next scheduled run, last successful publication, last runner start/finish, last scan, each listing's queue time, attempts, retry time, publish time, video URL and error details. Use Refresh to fetch the latest state and Load older queue records to inspect the full history.

## Safety

- The renderer rechecks listing approval immediately before upload.
- It verifies the connected channel against `YOUTUBE_CHANNEL_ID` when configured.
- It does not alter Facebook/Instagram automation, queue records, settings or stuck Meta records.
- Listing admin approval remains mandatory. No additional YouTube post approval is required after the listing is approved.
