-- Seller-managed delivery handoff details. This records a carrier assignment; it does not book a courier or prove delivery.
create table if not exists public.storefront_order_deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.storefront_orders(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  carrier_name text not null check (char_length(trim(carrier_name)) between 2 and 100),
  tracking_reference text not null default '' check (char_length(tracking_reference) <= 160),
  tracking_url text not null default '' check (char_length(tracking_url) <= 1000),
  delivery_status text not null default 'assigned'
    check (delivery_status in ('assigned','picked_up','in_transit','delivered','failed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists storefront_order_deliveries_org_status_idx
  on public.storefront_order_deliveries(organization_id, delivery_status, updated_at desc);

alter table public.storefront_order_deliveries enable row level security;
alter table public.storefront_order_deliveries force row level security;
revoke all on public.storefront_order_deliveries from anon, authenticated;
grant select on public.storefront_order_deliveries to authenticated;
grant insert (order_id, organization_id, carrier_name, tracking_reference, tracking_url, delivery_status, updated_at)
  on public.storefront_order_deliveries to authenticated;
grant update (carrier_name, tracking_reference, tracking_url, delivery_status, updated_at)
  on public.storefront_order_deliveries to authenticated;

create policy storefront_order_deliveries_member_read
  on public.storefront_order_deliveries for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','member']));

create policy storefront_order_deliveries_manager_insert
  on public.storefront_order_deliveries for insert to authenticated
  with check (
    public.has_org_role(organization_id, array['owner','admin','manager'])
    and exists (
      select 1 from public.storefront_orders o
      where o.id = order_id and o.organization_id = storefront_order_deliveries.organization_id
    )
  );

create policy storefront_order_deliveries_manager_update
  on public.storefront_order_deliveries for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager']))
  with check (public.has_org_role(organization_id, array['owner','admin','manager']));

create table if not exists public.storefront_delivery_events (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.storefront_order_deliveries(id) on delete cascade,
  order_id uuid not null references public.storefront_orders(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_type text not null check (event_type in ('delivery_assigned','delivery_status_changed','tracking_updated')),
  previous_status text,
  new_status text not null check (new_status in ('assigned','picked_up','in_transit','delivered','failed','cancelled')),
  carrier_name text not null,
  tracking_reference text not null default '',
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists storefront_delivery_events_order_created_idx
  on public.storefront_delivery_events(order_id, created_at asc);

alter table public.storefront_delivery_events enable row level security;
alter table public.storefront_delivery_events force row level security;
revoke all on public.storefront_delivery_events from anon, authenticated;
grant select on public.storefront_delivery_events to authenticated;

create policy storefront_delivery_events_member_read
  on public.storefront_delivery_events for select to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager','member']));

create or replace function public.one2_record_delivery_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type text;
begin
  if tg_op = 'INSERT' then
    v_type := 'delivery_assigned';
  elsif new.delivery_status is distinct from old.delivery_status then
    v_type := 'delivery_status_changed';
  elsif new.carrier_name is distinct from old.carrier_name
     or new.tracking_reference is distinct from old.tracking_reference
     or new.tracking_url is distinct from old.tracking_url then
    v_type := 'tracking_updated';
  else
    return new;
  end if;

  insert into public.storefront_delivery_events(
    delivery_id, order_id, organization_id, event_type, previous_status,
    new_status, carrier_name, tracking_reference, actor_user_id
  ) values (
    new.id, new.order_id, new.organization_id, v_type,
    case when tg_op = 'INSERT' then null else old.delivery_status end,
    new.delivery_status, new.carrier_name, new.tracking_reference, auth.uid()
  );
  return new;
end;
$$;

revoke all on function public.one2_record_delivery_event() from public;
drop trigger if exists one2_delivery_event_insert on public.storefront_order_deliveries;
drop trigger if exists one2_delivery_event_update on public.storefront_order_deliveries;
create trigger one2_delivery_event_insert
  after insert on public.storefront_order_deliveries
  for each row execute function public.one2_record_delivery_event();
create trigger one2_delivery_event_update
  after update on public.storefront_order_deliveries
  for each row execute function public.one2_record_delivery_event();

comment on table public.storefront_order_deliveries is
  'Seller-entered carrier handoff metadata and delivery status. Not a courier booking, carrier confirmation, or proof of delivery.';
comment on table public.storefront_delivery_events is
  'Append-only history of seller-entered delivery handoff and tracking updates.';
