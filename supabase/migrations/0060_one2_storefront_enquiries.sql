-- one2 buyer-to-seller enquiries.
-- Anonymous users may submit only a narrowly scoped enquiry to a published storefront.
-- No anonymous read/update/delete access is granted; seller reads are organization-scoped.
create table if not exists public.storefront_enquiries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  storefront_slug text not null check (storefront_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(storefront_slug) between 3 and 48),
  buyer_name text not null check (char_length(trim(buyer_name)) between 2 and 100),
  buyer_contact text not null check (char_length(trim(buyer_contact)) between 5 and 160 and buyer_contact !~ E'[\\r\\n]'),
  message text not null check (char_length(trim(message)) between 5 and 2000),
  status text not null default 'new' check (status in ('new','contacted','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists storefront_enquiries_org_created_idx
  on public.storefront_enquiries (organization_id, created_at desc);
create index if not exists storefront_enquiries_org_status_idx
  on public.storefront_enquiries (organization_id, status, created_at desc);

alter table public.storefront_enquiries enable row level security;
alter table public.storefront_enquiries force row level security;

revoke all on table public.storefront_enquiries from anon, authenticated;
grant insert (organization_id, storefront_slug, buyer_name, buyer_contact, message, status)
  on public.storefront_enquiries to anon, authenticated;
grant select on public.storefront_enquiries to authenticated;
grant update (status, updated_at) on public.storefront_enquiries to authenticated;

drop policy if exists storefront_enquiries_public_submit on public.storefront_enquiries;
create policy storefront_enquiries_public_submit
  on public.storefront_enquiries for insert to anon, authenticated
  with check (
    status = 'new'
    and exists (
      select 1 from public.storefront_profiles p
      where p.organization_id = storefront_enquiries.organization_id
        and p.slug = storefront_enquiries.storefront_slug
        and p.is_published = true
    )
  );

drop policy if exists storefront_enquiries_member_read on public.storefront_enquiries;
create policy storefront_enquiries_member_read
  on public.storefront_enquiries for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','member']));

drop policy if exists storefront_enquiries_manager_update on public.storefront_enquiries;
create policy storefront_enquiries_manager_update
  on public.storefront_enquiries for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager']))
  with check (public.has_org_role(organization_id, array['owner','admin','manager']));

comment on table public.storefront_enquiries is
  'Private buyer enquiries. Public users can insert only new enquiries for a published storefront; organization members can read; managers can update status.';
