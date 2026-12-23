-- MrSa Properties Road Intelligence Phase 2
-- Additive migration: preserves all existing listings and defaults legacy rows to pending verification.

alter table public.listings
  add column if not exists road_category text,
  add column if not exists road_name text,
  add column if not exists highway_number text,
  add column if not exists road_access_type text,
  add column if not exists road_distance_m integer,
  add column if not exists maps_url text,
  add column if not exists maps_lat numeric(10,7),
  add column if not exists maps_lng numeric(10,7),
  add column if not exists road_verification_status text not null default 'pending';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_road_category_check') then
    alter table public.listings add constraint listings_road_category_check
      check (road_category is null or road_category in ('national_highway','state_highway','major_road','local_road','project_road'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_road_access_type_check') then
    alter table public.listings add constraint listings_road_access_type_check
      check (road_access_type is null or road_access_type in ('direct_frontage','connected','nearby'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_road_distance_check') then
    alter table public.listings add constraint listings_road_distance_check
      check (road_distance_m is null or road_distance_m >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_maps_lat_check') then
    alter table public.listings add constraint listings_maps_lat_check
      check (maps_lat is null or maps_lat between -90 and 90);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_maps_lng_check') then
    alter table public.listings add constraint listings_maps_lng_check
      check (maps_lng is null or maps_lng between -180 and 180);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_road_verification_check') then
    alter table public.listings add constraint listings_road_verification_check
      check (road_verification_status in ('pending','verified','unverified'));
  end if;
end $$;

create index if not exists listings_road_discovery_idx
  on public.listings (road_category, highway_number, road_name)
  where status = 'approved';

comment on column public.listings.road_access_type is
  'Direct frontage, connected by an access road, or nearby; do not infer frontage from proximity.';
comment on column public.listings.road_verification_status is
  'Admin verification state for road classification and map pin; legacy listings default to pending.';
