-- Customer reviews: public submissions are always pending until an admin approves them.
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(btrim(display_name)) between 2 and 60),
  customer_type text not null default 'Other' check (customer_type in ('Buyer','Seller','Property Owner','Agent','Other')),
  rating smallint not null check (rating between 1 and 5),
  review_text text not null check (char_length(btrim(review_text)) between 15 and 1200),
  status text not null default 'pending' check (status in ('pending','approved','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customer_reviews_public_idx
  on public.customer_reviews (created_at desc) where status = 'approved';
create index if not exists customer_reviews_moderation_idx
  on public.customer_reviews (status, created_at desc);

alter table public.customer_reviews enable row level security;
drop policy if exists "public can read approved customer reviews" on public.customer_reviews;
create policy "public can read approved customer reviews"
  on public.customer_reviews for select to anon, authenticated
  using (status = 'approved' or public.is_admin());

drop policy if exists "visitors can submit pending customer reviews" on public.customer_reviews;
create policy "visitors can submit pending customer reviews"
  on public.customer_reviews for insert to anon, authenticated
  with check (status = 'pending');

drop policy if exists "admins manage customer reviews" on public.customer_reviews;
create policy "admins manage customer reviews"
  on public.customer_reviews for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.customer_reviews to anon, authenticated;
grant insert on public.customer_reviews to anon, authenticated;
grant update, delete on public.customer_reviews to authenticated;
