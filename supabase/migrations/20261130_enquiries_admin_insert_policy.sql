-- Allow authenticated administrators to create manual CRM enquiries.
-- Keep row-level security enabled; do not grant anon or public insert access.

grant insert on table public.enquiries to authenticated;

drop policy if exists "Admins can insert enquiries" on public.enquiries;
create policy "Admins can insert enquiries"
  on public.enquiries
  for insert
  to authenticated
  with check (public.is_admin());
