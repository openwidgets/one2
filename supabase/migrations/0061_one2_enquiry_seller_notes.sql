-- Private seller-side notes for follow-up coordination.
-- Notes are internal workspace data and are never exposed on public storefronts.
alter table public.storefront_enquiries
  add column if not exists seller_note text not null default ''
  check (char_length(seller_note) <= 4000);

grant update (seller_note) on public.storefront_enquiries to authenticated;

comment on column public.storefront_enquiries.seller_note is
  'Private internal seller note; not shared with the buyer.';
