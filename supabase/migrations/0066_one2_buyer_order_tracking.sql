-- Buyer-facing order tracking protected by a random bearer token.
alter table public.storefront_orders add column if not exists buyer_tracking_token_hash text;
alter table public.storefront_orders drop constraint if exists storefront_orders_buyer_tracking_token_hash_check;
alter table public.storefront_orders add constraint storefront_orders_buyer_tracking_token_hash_check
  check (buyer_tracking_token_hash is null or buyer_tracking_token_hash ~ '^[0-9a-f]{32}$');

revoke all on function public.one2_create_storefront_order(text,text,text,jsonb) from public, anon, authenticated;

create or replace function public.one2_create_storefront_order_with_tracking(
  p_slug text, p_buyer_name text, p_buyer_contact text, p_items jsonb, p_tracking_token uuid
)
returns table(order_id uuid, subtotal_paise bigint, currency_code text)
language plpgsql security definer set search_path = ''
as $$
declare v_order record;
begin
  if p_tracking_token is null then raise exception 'Tracking token is required.'; end if;
  select * into v_order from public.one2_create_storefront_order(p_slug,p_buyer_name,p_buyer_contact,p_items);
  update public.storefront_orders set buyer_tracking_token_hash = md5(p_tracking_token::text) where id = v_order.order_id;
  return query select v_order.order_id,v_order.subtotal_paise,v_order.currency_code;
end;
$$;
revoke all on function public.one2_create_storefront_order_with_tracking(text,text,text,jsonb,uuid) from public;
grant execute on function public.one2_create_storefront_order_with_tracking(text,text,text,jsonb,uuid) to anon, authenticated;

create or replace function public.one2_get_buyer_order_tracking(p_order_id uuid,p_tracking_token uuid)
returns jsonb language sql security definer set search_path = ''
as $$
select pg_catalog.jsonb_build_object(
 'order',pg_catalog.jsonb_build_object('id',o.id,'storefrontSlug',o.storefront_slug,'sellerName',p.display_name,
  'currencyCode',o.currency_code,'subtotalPaise',o.subtotal_paise,'orderStatus',o.order_status,
  'paymentStatus',o.payment_status,'createdAt',o.created_at,'updatedAt',o.updated_at),
 'items',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
  'name',i.item_name,'type',i.item_type,'unitPricePaise',i.unit_price_paise,'quantity',i.quantity,
  'lineTotalPaise',i.line_total_paise) order by i.created_at) from public.storefront_order_items i where i.order_id=o.id),'[]'::jsonb),
 'orderEvents',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
  'eventType',e.event_type,'previousStatus',e.previous_status,'newStatus',e.new_status,'createdAt',e.created_at)
  order by e.created_at) from public.storefront_order_events e where e.order_id=o.id),'[]'::jsonb),
 'delivery',(select pg_catalog.jsonb_build_object('carrierName',d.carrier_name,'trackingReference',d.tracking_reference,
  'trackingUrl',d.tracking_url,'status',d.delivery_status,'updatedAt',d.updated_at)
  from public.storefront_order_deliveries d where d.order_id=o.id),
 'deliveryEvents',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
  'eventType',de.event_type,'previousStatus',de.previous_status,'newStatus',de.new_status,
  'carrierName',de.carrier_name,'trackingReference',de.tracking_reference,'createdAt',de.created_at)
  order by de.created_at) from public.storefront_delivery_events de where de.order_id=o.id),'[]'::jsonb)
)
from public.storefront_orders o join public.storefront_profiles p on p.slug=o.storefront_slug
where o.id=p_order_id and p_tracking_token is not null
  and o.buyer_tracking_token_hash=md5(p_tracking_token::text)
limit 1;
$$;
revoke all on function public.one2_get_buyer_order_tracking(uuid,uuid) from public;
grant execute on function public.one2_get_buyer_order_tracking(uuid,uuid) to anon, authenticated;
comment on column public.storefront_orders.buyer_tracking_token_hash is
 'MD5 digest of a random UUID bearer token; raw token is returned once and never stored.';
