-- one2 public storefront foundation.
-- Publicly readable fields are deliberately separated from private organization data.
create table if not exists public.storefront_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 48),
  display_name text not null check (char_length(trim(display_name)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  city text not null default '' check (char_length(city) <= 120),
  public_contact text check (public_contact is null or char_length(public_contact) <= 80),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.storefront_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 2000),
  item_type text not null default 'product' check (item_type in ('product','service')),
  price_paise bigint not null check (price_paise >= 0),
  currency_code text not null default 'INR' check (currency_code = 'INR'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists storefront_profiles_slug_idx on public.storefront_profiles(slug) where is_published;
create index if not exists storefront_items_org_active_idx on public.storefront_items(organization_id,is_active,created_at desc);
alter table public.storefront_profiles enable row level security;
alter table public.storefront_items enable row level security;
drop policy if exists storefront_profiles_public_read on public.storefront_profiles;
create policy storefront_profiles_public_read on public.storefront_profiles for select to anon,authenticated using (is_published);
drop policy if exists storefront_profiles_manager_write on public.storefront_profiles;
create policy storefront_profiles_manager_write on public.storefront_profiles for all to authenticated using (public.has_org_role(organization_id,array['owner','admin','manager'])) with check (public.has_org_role(organization_id,array['owner','admin','manager']));
drop policy if exists storefront_items_public_read on public.storefront_items;
create policy storefront_items_public_read on public.storefront_items for select to anon,authenticated using (is_active and exists(select 1 from public.storefront_profiles p where p.organization_id=storefront_items.organization_id and p.is_published));
drop policy if exists storefront_items_manager_write on public.storefront_items;
create policy storefront_items_manager_write on public.storefront_items for all to authenticated using (public.has_org_role(organization_id,array['owner','admin','manager'])) with check (public.has_org_role(organization_id,array['owner','admin','manager']));
comment on table public.storefront_profiles is 'Public one2 seller storefront identity; never store private tenant settings here.';
comment on table public.storefront_items is 'Public one2 catalog projection. Payment and order state are not represented here.';