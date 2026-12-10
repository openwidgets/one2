-- Seller order workflow. Payment status is intentionally not editable through this workflow.
grant update (order_status, updated_at) on public.storefront_orders to authenticated;

drop policy if exists storefront_orders_manager_update on public.storefront_orders;
create policy storefront_orders_manager_update
  on public.storefront_orders for update to authenticated
  using (public.has_org_role(organization_id, array['owner','admin','manager']))
  with check (public.has_org_role(organization_id, array['owner','admin','manager']));

comment on column public.storefront_orders.order_status is
  'Seller-managed fulfilment state. Payment state is tracked independently and must only change through verified payment processing.';
