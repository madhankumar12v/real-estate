-- Isolated Instagram professional-account comment leads.
-- Existing Facebook, YouTube and publishing history is preserved.
create table if not exists public.instagram_comment_leads (
 comment_id text primary key,
 media_id text not null,
 media_caption text,
 media_url text,
 comment_url text,
 author_name text,
 comment_text text not null,
 comment_published_at timestamptz,
 lead_status text not null default 'new' check(lead_status in ('new','contacted','interested','not_interested','converted')),
 crm_enquiry_id uuid references public.enquiries(id) on delete set null,
 imported_at timestamptz not null default now(),
 converted_at timestamptz
);
create index if not exists instagram_comment_leads_created_idx on public.instagram_comment_leads(comment_published_at desc);
create table if not exists public.instagram_comment_sync_state (
 id integer primary key default 1 check(id=1),
 last_sync_at timestamptz,
 last_sync_status text,
 last_sync_message text
);
insert into public.instagram_comment_sync_state(id) values(1) on conflict(id) do nothing;
alter table public.instagram_comment_leads enable row level security;
alter table public.instagram_comment_sync_state enable row level security;
drop policy if exists instagram_comment_leads_admin_only on public.instagram_comment_leads;
create policy instagram_comment_leads_admin_only on public.instagram_comment_leads for all to authenticated using(public.is_admin()) with check(public.is_admin());
drop policy if exists instagram_comment_sync_admin_only on public.instagram_comment_sync_state;
create policy instagram_comment_sync_admin_only on public.instagram_comment_sync_state for all to authenticated using(public.is_admin()) with check(public.is_admin());
revoke all on public.instagram_comment_leads,public.instagram_comment_sync_state from anon,authenticated;
grant select,insert,update,delete on public.instagram_comment_leads to authenticated;
grant select,insert,update,delete on public.instagram_comment_sync_state to authenticated;
alter table public.enquiries drop constraint if exists enquiries_source_check;
alter table public.enquiries add constraint enquiries_source_check check(source in ('website','property','whatsapp','phone','other','youtube','facebook','instagram'));
