# MrSa automatic YouTube Shorts setup

This workflow creates a vertical 9:16 photo-motion Short from each eligible approved listing and publishes at most one Short per scheduled run (10:30 AM India time).

## What it does

- Scans approved listings and queues each listing once when it has at least two public HTTPS property photos.
- Renders a short 1080 × 1920 MP4 with gentle zoom, MrSa branding, property title/location/rate/contact details, and a quiet original synthesized audio bed.
- Adds English metadata and a Tamil-friendly description.
- Verifies the configured YouTube channel before upload.
- Records the video URL, status, privacy and errors in Supabase.
- Does not read, update, delete, or retry any Facebook/Instagram queue rows.

This is template-based image animation, not generative AI footage. It does not call a paid AI video provider.

## 1. Apply the Supabase migration

Run the complete file below in Supabase Dashboard → SQL Editor:

`supabase/migrations/20261129090000_youtube_automatic_shorts.sql`

The migration is additive. It creates `youtube_automation_settings` and `youtube_shorts`, adds admin read/settings policies, and queues newly approved listings. It does not change existing Meta tables or records.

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
4. Choose **Private** for the first test and enable automation.
5. Check GitHub → Actions → MrSa automatic YouTube Shorts for the run result.
6. Confirm the first video in YouTube Studio. Then change visibility to **Public** in YouTube Manager for automatic public publishing.

The database setting is disabled and private by default. It will not upload anything until an administrator enables it.

## Schedule and limits

- Scheduled run: 10:30 AM Asia/Kolkata daily.
- Maximum: one Short per run.
- Eligible source: approved listing with at least two public HTTPS photos.
- Output: vertical 1080 × 1920, about 8–24 seconds, suitable for Shorts.
- Failed uploads retry on a later scheduled run up to three attempts. Ambiguous network outcomes become `review_required` to prevent duplicate uploads.
- Public GitHub repositories can use standard GitHub-hosted runners without runner-minute charges under GitHub's current policy. YouTube API upload quota and account/API policies still apply.

## Safety

- The renderer rechecks listing approval immediately before upload.
- It verifies the connected channel against `YOUTUBE_CHANNEL_ID` when configured.
- It does not alter Facebook/Instagram automation, queue records, settings or stuck Meta records.
- Keep the first run private. Do not switch to public until the generated Short is checked in YouTube Studio.
