-- Read-only foundation audit for the one2 Supabase project.
-- Run in Supabase SQL Editor. This script does not create, alter, or delete objects.
with required_objects(object_name, object_kind) as (
  values
    ('public.organizations', 'table'),
    ('public.organization_members', 'table'),
    ('public.branches', 'table'),
    ('public.storefront_profiles', 'table'),
    ('public.storefront_items', 'table'),
    ('public.storefront_enquiries', 'table'),
    ('public.has_org_role', 'function'),
    ('public.create_organization', 'function')
),
object_status as (
  select
    r.object_name,
    r.object_kind,
    case
      when r.object_kind = 'table' then to_regclass(r.object_name) is not null
      when r.object_kind = 'function' then exists (
        select 1
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        where n.nspname || '.' || p.proname = r.object_name
      )
      else false
    end as exists_now
  from required_objects r
),
required_columns(table_name, column_name) as (
  values
    ('organizations','id'),
    ('organizations','name'),
    ('organization_members','organization_id'),
    ('organization_members','user_id'),
    ('organization_members','role'),
    ('branches','id'),
    ('branches','organization_id'),
    ('storefront_profiles','organization_id'),
    ('storefront_profiles','slug'),
    ('storefront_profiles','is_published'),
    ('storefront_items','organization_id'),
    ('storefront_items','is_active'),
    ('storefront_enquiries','organization_id'),
    ('storefront_enquiries','buyer_name'),
    ('storefront_enquiries','buyer_contact'),
    ('storefront_enquiries','message'),
    ('storefront_enquiries','status'),
    ('storefront_enquiries','created_at'),
    ('storefront_enquiries','updated_at')
),
column_status as (
  select
    'public.' || c.table_name || '.' || c.column_name as object_name,
    'column'::text as object_kind,
    exists (
      select 1
      from information_schema.columns ic
      where ic.table_schema = 'public'
        and ic.table_name = c.table_name
        and ic.column_name = c.column_name
    ) as exists_now
  from required_columns c
),
rls_status as (
  select
    'public.' || t.table_name as object_name,
    'rls_enabled'::text as object_kind,
    coalesce(c.relrowsecurity, false) as exists_now
  from (values ('storefront_profiles'),('storefront_items'),('storefront_enquiries')) t(table_name)
  left join pg_class c on c.oid = to_regclass('public.' || t.table_name)
)
select object_name, object_kind, exists_now,
       case when exists_now then 'PRESENT' else 'MISSING' end as status
from (
  select * from object_status
  union all select * from column_status
  union all select * from rls_status
) audit
order by object_kind, object_name;

-- Show installed migration versions recorded by Supabase, if the history schema exists.
select
  case
    when to_regclass('supabase_migrations.schema_migrations') is null
      then 'Supabase migration history table not visible in this project/session'
    else 'Migration history table exists; query it separately using the Supabase migration tooling'
  end as migration_history_status;
