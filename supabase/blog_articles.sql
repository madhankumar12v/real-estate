-- Daily Property Guides content manager.
-- Run this once in Supabase Dashboard > SQL Editor.
create table if not exists public.blog_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null default 'Buying Guides',
  tamil_title text,
  excerpt text,
  content text not null,
  seo_title text,
  seo_description text,
  status text not null default 'draft' check (status in ('draft','published')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists blog_articles_published_idx
  on public.blog_articles (published_at desc)
  where status = 'published';

alter table public.blog_articles enable row level security;

drop policy if exists "Public can read published blog articles" on public.blog_articles;
create policy "Public can read published blog articles"
  on public.blog_articles for select to anon, authenticated
  using (status = 'published' or public.is_admin());

drop policy if exists "Admins can create blog articles" on public.blog_articles;
create policy "Admins can create blog articles"
  on public.blog_articles for insert to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update blog articles" on public.blog_articles;
create policy "Admins can update blog articles"
  on public.blog_articles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins can delete blog articles" on public.blog_articles;
create policy "Admins can delete blog articles"
  on public.blog_articles for delete to authenticated
  using (public.is_admin());

grant select on public.blog_articles to anon, authenticated;
grant insert, update, delete on public.blog_articles to authenticated;

create or replace function public.set_blog_article_updated_at()
returns trigger language plpgsql set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists blog_articles_updated_at on public.blog_articles;
create trigger blog_articles_updated_at
before update on public.blog_articles
for each row execute procedure public.set_blog_article_updated_at();
