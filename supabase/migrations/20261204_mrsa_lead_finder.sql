-- MrSa Lead Finder: isolated storage for manually imported public property posts.
-- Additive migration only. Existing CRM enquiries and Meta publishing tables are untouched.
create table if not exists public.lead_finder_posts (
  id uuid primary key default gen_random_uuid(),
  source_platform text not null default 'facebook' check (source_platform in ('facebook','instagram','other')),
  post_text text not null,
  post_url text,
  author_name text,
  detected_location text,
  detected_budget text,
  detected_property_type text,
  intent_type text not null default 'unclear' check (intent_type in ('buyer','seller','broker','unclear')),
  lead_score integer not null default 0 check (lead_score between 0 and 100),
  detected_keywords text[] not null default '{}'::text[],
  fingerprint text not null unique,
  lead_status text not null default 'new' check (lead_status in ('new','reviewed','converted','irrelevant')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists lead_finder_posts_created_at_idx on public.lead_finder_posts(created_at desc);
create index if not exists lead_finder_posts_intent_score_idx on public.lead_finder_posts(intent_type,lead_score desc);
alter table public.lead_finder_posts enable row level security;
revoke all privileges on table public.lead_finder_posts from public, anon, authenticated;
grant select, insert, update, delete on table public.lead_finder_posts to authenticated;
drop policy if exists "lead finder admin access" on public.lead_finder_posts;
create policy "lead finder admin access" on public.lead_finder_posts
for all to authenticated using (public.is_admin()) with check (public.is_admin());
