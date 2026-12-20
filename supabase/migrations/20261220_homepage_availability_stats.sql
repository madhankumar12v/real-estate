-- Extend public homepage aggregate statistics with live availability counts.
-- Plot listings are counted from inventory; reserved-only plots are not marked sold out.
-- No listing-level or buyer/enquiry data is exposed.
create or replace function public.get_public_homepage_stats()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'total_properties', count(*)::bigint,
    'city_towns', count(distinct nullif(btrim(l.city), ''))::bigint,
    'recently_added', count(*) filter (where l.created_at >= now() - interval '30 days')::bigint,
    'available_properties', count(*) filter (
      where case
        when l.property_type = 'Plot' then
          case when pa.listing_id is not null
            then coalesce(pa.available_count, 0) > 0
            else lower(coalesce(l.availability_status, 'available')) <> 'sold'
          end
        else lower(coalesce(l.availability_status, 'available')) <> 'sold'
      end
    )::bigint,
    'sold_out_properties', count(*) filter (
      where case
        when l.property_type = 'Plot' then
          case when pa.listing_id is not null then
            coalesce(pa.total_count, 0) > 0
            and coalesce(pa.available_count, 0) = 0
            and coalesce(pa.reserved_count, 0) = 0
            and coalesce(pa.sold_count, 0) > 0
          else lower(coalesce(l.availability_status, 'available')) = 'sold'
          end
        else lower(coalesce(l.availability_status, 'available')) = 'sold'
      end
    )::bigint
  )
  from public.listings l
  left join public.plot_availability pa on pa.listing_id = l.id
  where l.status = 'approved';
$$;

revoke all on function public.get_public_homepage_stats() from public;
grant execute on function public.get_public_homepage_stats() to anon, authenticated;
