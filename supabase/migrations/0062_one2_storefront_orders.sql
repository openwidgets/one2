-- one2 buyer order requests. This creates an order record only; it does not collect or verify payment.
create table if not exists public.storefront_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  storefront_slug text not null,
  buyer_name text not null check (char_length(trim(buyer_name)) between 2 and 100),
  buyer_contact text not null check (char_length(trim(buyer_contact)) between 5 and 160 and buyer_contact !~ E'[\\r\\n]'),
  currency_code text not null default 'INR' check (currency_code = 'INR'),
  subtotal_paise bigint not null check (subtotal_paise >= 0),
  order_status text not null default 'received' check (order_status in ('received','accepted','rejected','fulfilled','cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','paid','failed','refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint storefront_orders_slug_fk foreign key (storefront_slug) references public.storefront_profiles(slug) on update cascade
);

create table if not exists public.storefront_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.storefront_orders(id) on delete cascade,
  catalog_item_id uuid not null references public.storefront_items(id) on delete restrict,
  item_name text not null,
  item_type text not null check (item_type in ('product','service')),
  unit_price_paise bigint not null check (unit_price_paise >= 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total_paise bigint not null check (line_total_paise >= 0),
  created_at timestamptz not null default now()
);

create index if not exists storefront_orders_org_created_idx
  on public.storefront_orders (organization_id, created_at desc);
create index if not exists storefront_order_items_order_idx
  on public.storefront_order_items (order_id);

alter table public.storefront_orders enable row level security;
alter table public.storefront_orders force row level security;
alter table public.storefront_order_items enable row level security;
alter table public.storefront_order_items force row level security;

revoke all on public.storefront_orders from anon, authenticated;
revoke all on public.storefront_order_items from anon, authenticated;
grant select on public.storefront_orders, public.storefront_order_items to authenticated;

create policy storefront_orders_member_read
  on public.storefront_orders for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','member']));

create policy storefront_order_items_member_read
  on public.storefront_order_items for select to authenticated
  using (exists (
    select 1 from public.storefront_orders o
    where o.id = storefront_order_items.order_id
      and public.has_org_role(o.organization_id, array['owner','admin','manager','member'])
  ));

-- Atomic order creation: the client supplies catalog IDs and quantities only.
-- Names, prices, tenant, and totals are derived from the live published catalog.
create or replace function public.one2_create_storefront_order(
  p_slug text,
  p_buyer_name text,
  p_buyer_contact text,
  p_items jsonb
)
returns table(order_id uuid, subtotal_paise bigint, currency_code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.storefront_profiles%rowtype;
  v_order_id uuid;
  v_total bigint := 0;
  v_item record;
  v_count integer;
begin
  if p_slug is null or char_length(p_slug) not between 3 and 48
     or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'Invalid storefront.';
  end if;
  if p_buyer_name is null or char_length(trim(p_buyer_name)) not between 2 and 100 then
    raise exception 'Enter a valid buyer name.';
  end if;
  if p_buyer_contact is null or char_length(trim(p_buyer_contact)) not between 5 and 160
     or p_buyer_contact ~ E'[\\r\\n]' then
    raise exception 'Enter valid contact details.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Invalid order items.';
  end if;
  v_count := jsonb_array_length(p_items);
  if v_count < 1 or v_count > 20 then
    raise exception 'An order must contain between 1 and 20 distinct items.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) <> 'object'
       or coalesce(e->>'itemId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or coalesce(e->>'quantity','') !~ '^[0-9]{1,2}$'
       or coalesce((e->>'quantity')::integer,0) not between 1 and 99
  ) then
    raise exception 'Invalid item ID or quantity.';
  end if;
  if (select count(distinct e->>'itemId') from jsonb_array_elements(p_items) e) <> v_count then
    raise exception 'Duplicate catalog items are not allowed.';
  end if;

  select * into v_store
  from public.storefront_profiles p
  where p.slug = p_slug and p.is_published = true
  for share;
  if not found then raise exception 'Storefront is unavailable.'; end if;

  insert into public.storefront_orders (
    organization_id, storefront_slug, buyer_name, buyer_contact,
    currency_code, subtotal_paise, order_status, payment_status
  ) values (
    v_store.organization_id, v_store.slug, trim(p_buyer_name), trim(p_buyer_contact),
    'INR', 0, 'received', 'unpaid'
  ) returning id into v_order_id;

  for v_item in
    select (e->>'itemId')::uuid as item_id, (e->>'quantity')::integer as qty
    from jsonb_array_elements(p_items) e
  loop
    insert into public.storefront_order_items (
      order_id, catalog_item_id, item_name, item_type, unit_price_paise, quantity, line_total_paise
    )
    select v_order_id, i.id, i.name, i.item_type, i.price_paise, v_item.qty, i.price_paise * v_item.qty
    from public.storefront_items i
    where i.id = v_item.item_id
      and i.organization_id = v_store.organization_id
      and i.is_active = true;
    if not found then raise exception 'One or more catalog items are no longer available.'; end if;
    select v_total + (i.price_paise * v_item.qty) into v_total
    from public.storefront_items i
    where i.id = v_item.item_id and i.organization_id = v_store.organization_id;
  end loop;

  if v_total > 9000000000000000 then raise exception 'Order total exceeds the supported limit.'; end if;
  update public.storefront_orders o
  set subtotal_paise = v_total, updated_at = now()
  where o.id = v_order_id;

  return query select v_order_id, v_total, 'INR'::text;
end;
$$;

revoke all on function public.one2_create_storefront_order(text,text,text,jsonb) from public;
grant execute on function public.one2_create_storefront_order(text,text,text,jsonb) to anon, authenticated;

comment on table public.storefront_orders is
  'Buyer order requests. A received order is not proof of payment; payment_status remains unpaid until a verified payment workflow updates it.';
comment on table public.storefront_order_items is
  'Immutable item and price snapshots captured atomically when a buyer submits an order request.';
