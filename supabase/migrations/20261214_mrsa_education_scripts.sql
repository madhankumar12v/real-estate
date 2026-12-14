-- MrSa Tamil educational video studio: isolated script library.
-- This migration does not alter existing YouTube, Facebook or Instagram tables.
create table if not exists public.mrsa_education_scripts (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  title text not null,
  script_tamil text not null,
  status text not null default 'draft' check (status in ('draft','approved','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.mrsa_education_scripts enable row level security;

drop policy if exists "admins manage educational scripts" on public.mrsa_education_scripts;
create policy "admins manage educational scripts"
on public.mrsa_education_scripts
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select, insert, update, delete on public.mrsa_education_scripts to authenticated;
