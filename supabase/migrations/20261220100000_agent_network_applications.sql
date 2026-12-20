-- MrSa Properties Agent Network applications
-- Additive only: existing channel partners, profiles, listings and enquiries are untouched.
begin;

create table if not exists public.agent_applications (
  id uuid primary key default gen_random_uuid(),
  agent_code text not null unique default ('MRSA-AG-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  phone text not null,
  email text,
  city_town text not null,
  applicant_type text not null default 'Interested in real estate',
  experience text not null default 'Beginner / New to real estate',
  preferred_areas text,
  message text,
  consent boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint agent_application_name_length check (length(trim(full_name)) between 2 and 100),
  constraint agent_application_phone_length check (length(regexp_replace(phone, '[^0-9]', '', 'g')) between 10 and 15),
  constraint agent_application_city_length check (length(trim(city_town)) between 2 and 100),
  constraint agent_application_consent check (consent = true)
);

create index if not exists agent_applications_status_created_idx
  on public.agent_applications(status, created_at desc);
create index if not exists agent_applications_user_idx
  on public.agent_applications(user_id);

alter table public.agent_applications enable row level security;
revoke all on table public.agent_applications from public, anon, authenticated;
grant insert (user_id, full_name, phone, email, city_town, applicant_type, experience, preferred_areas, message, consent, status)
  on table public.agent_applications to anon, authenticated;
grant select, update on table public.agent_applications to authenticated;

drop policy if exists "public submit agent applications" on public.agent_applications;
create policy "public submit agent applications"
  on public.agent_applications for insert to anon, authenticated
  with check (
    status = 'pending'
    and consent = true
    and (user_id is null or user_id = auth.uid())
    and length(trim(full_name)) between 2 and 100
    and length(regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g')) between 10 and 15
    and length(trim(city_town)) between 2 and 100
  );

drop policy if exists "admins read agent applications" on public.agent_applications;
create policy "admins read agent applications"
  on public.agent_applications for select to authenticated
  using (public.is_admin());

drop policy if exists "admins review agent applications" on public.agent_applications;
create policy "admins review agent applications"
  on public.agent_applications for update to authenticated
  using (public.is_admin())
  with check (
    public.is_admin()
    and status in ('pending','approved','rejected')
    and (reviewed_by is null or reviewed_by = auth.uid())
  );

comment on table public.agent_applications is
  'Free MrSa Agent Network applications. Public visitors may submit; only admins can view and review.';

-- Allow an authenticated administrator to activate an approved, linked agent profile.
drop policy if exists "admins update linked agent profiles" on public.profiles;
create policy "admins update linked agent profiles"
  on public.profiles for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

commit;
