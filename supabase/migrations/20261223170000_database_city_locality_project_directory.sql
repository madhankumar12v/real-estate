-- MrSa Properties: database-driven city-wise locality project directory.
-- Additive migration: does not modify listings, enquiries, users, or existing property records.

begin;

create table if not exists public.locality_projects (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  location text not null,
  city text not null,
  price_per_sqft numeric(12,2) not null check (price_per_sqft >= 0),
  facilities text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint locality_projects_identity_unique unique (project_name, location, city)
);

create index if not exists locality_projects_city_sort_idx
  on public.locality_projects (city, sort_order, project_name)
  where is_active = true;

alter table public.locality_projects enable row level security;

drop policy if exists "public read active locality projects" on public.locality_projects;
create policy "public read active locality projects"
  on public.locality_projects for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "admins manage locality projects" on public.locality_projects;
create policy "admins manage locality projects"
  on public.locality_projects for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.locality_projects to anon, authenticated;
grant insert, update, delete on public.locality_projects to authenticated;

create or replace function public.set_locality_project_updated_at()
returns trigger language plpgsql set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists locality_projects_set_updated_at on public.locality_projects;
create trigger locality_projects_set_updated_at
  before update on public.locality_projects
  for each row execute procedure public.set_locality_project_updated_at();

insert into public.locality_projects
  (project_name, location, city, price_per_sqft, facilities, sort_order, is_active)
values
  ('Golden City – Ayiramangalam', 'Ayiramangalam', 'Arcot', 399, '', 1, true),
  ('Sakthi Nagar – Athithangal', 'Athithangal', 'Arcot', 499, '', 2, true),
  ('Golden Nagar', 'Othiyathur', 'Anaicut', 690, '', 3, true),
  ('Sri Mahalakshmi Nagar', 'Puthur', 'Anaicut', 850, 'Only Road', 4, true),
  ('Jothi Nagar – Putthur Village', 'Puthur', 'Anaicut', 1175, '', 5, true),
  ('Sai Garden', 'Sathiyamangalam', 'Vellore', 1250, 'Only Road', 6, true),
  ('Grand City – Pillanthipattu', 'KV Kuppam', 'Vellore', 1290, '', 7, true),
  ('Eraivankadu Plots', 'Seduvalai', 'Vellore', 1290, '', 8, true),
  ('Katpadi–Gudiyatham Highway', 'Veppanganeri', 'KV Kuppam', 1300, '', 9, true),
  ('Varsha Grand Extension ENR Garden', 'KV Kuppam', 'Vellore', 1350, '', 10, true),
  ('Green Avenue', 'Arumbakkam', 'Vellore', 1350, '', 11, true),
  ('Nakshathra Garden', 'Chennakuppam', 'KV Kuppam', 1400, '', 12, true),
  ('Prime Square Plots', 'Pennathur', 'Vellore', 1475, 'All facilities', 13, true),
  ('Kuberalakshmi Nagar', 'Latheri', 'Vellore', 1500, '', 14, true),
  ('Regal Residency', 'Latheri', 'Vellore', 1500, '', 15, true),
  ('Gudiyatham – Sethukkarai Site', 'Sethukkarai', 'Gudiyatham', 1600, '', 16, true),
  ('Dhamotharan Nagar', 'Karaikudi', 'Anaicut', 1690, '', 17, true),
  ('Golden City', 'Ussoor', 'Anaicut', 1790, '', 18, true),
  ('TGP Golden City – Ussoor', 'Ussoor', 'Vellore', 1850, '', 19, true),
  ('Sri Ganapathy Sai Nagar', 'Puthur', 'Anaicut', 1990, 'Only Road', 20, true),
  ('TGP Majestic Town', 'Thiruvalam', 'Katpadi', 2000, '', 21, true),
  ('Shree Lakshmi Nagar', 'Venndranthangal', 'Katpadi', 2090, '', 22, true),
  ('Aishwaryam Nagar', 'Kaniyambadi', 'Vellore', 2250, '', 23, true),
  ('Dream Square Plots', 'Arapakkam', 'Vellore', 2290, '', 24, true),
  ('Namma Signature City', 'Sethuvalai', 'Vellore', 2750, 'All Facilities', 25, true)
on conflict (project_name, location, city) do update set
  price_per_sqft = excluded.price_per_sqft,
  facilities = excluded.facilities,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- Enable immediate browser refreshes when directory rows are inserted, updated, or deleted.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'locality_projects'
     ) then
    alter publication supabase_realtime add table public.locality_projects;
  end if;
end;
$$;

commit;

-- To add or edit a directory entry later, insert/update public.locality_projects.
-- Set is_active = false to hide an entry without deleting its history.
