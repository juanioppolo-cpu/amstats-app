begin;
select plan(78);

select ok(
  not has_table_privilege('service_role', target.table_name, privilege_name),
  format(
    'service role has no table-level %s on %s',
    privilege_name,
    target.table_name
  )
)
from (
  values
    ('public.profiles'),
    ('public.organizations'),
    ('public.organization_memberships'),
    ('public.membership_roles')
) as target(table_name)
cross join unnest(
  array[
    'SELECT',
    'INSERT',
    'UPDATE',
    'DELETE',
    'TRUNCATE',
    'REFERENCES',
    'TRIGGER',
    'MAINTAIN'
  ]
) as granted_privilege(privilege_name);

select ok(
  has_column_privilege(
    'service_role',
    target.table_name,
    target.column_name,
    target.privilege_name
  ),
  format(
    'service role has required column %s on %s.%s',
    target.privilege_name,
    target.table_name,
    target.column_name
  )
)
from (
  values
    ('public.organizations', 'id', 'SELECT'),
    ('public.organizations', 'name', 'SELECT'),
    ('public.organizations', 'slug', 'SELECT'),
    ('public.organizations', 'status', 'SELECT'),
    ('public.organizations', 'name', 'INSERT'),
    ('public.organizations', 'slug', 'INSERT'),
    ('public.organizations', 'status', 'INSERT'),
    ('public.organization_memberships', 'id', 'SELECT'),
    ('public.organization_memberships', 'organization_id', 'SELECT'),
    ('public.organization_memberships', 'user_id', 'SELECT'),
    ('public.organization_memberships', 'status', 'SELECT'),
    ('public.organization_memberships', 'organization_id', 'INSERT'),
    ('public.organization_memberships', 'user_id', 'INSERT'),
    ('public.organization_memberships', 'status', 'INSERT'),
    ('public.profiles', 'id', 'SELECT'),
    ('public.profiles', 'id', 'INSERT'),
    ('public.profiles', 'display_name', 'INSERT'),
    ('public.membership_roles', 'membership_id', 'SELECT'),
    ('public.membership_roles', 'role', 'SELECT'),
    ('public.membership_roles', 'organization_id', 'INSERT'),
    ('public.membership_roles', 'membership_id', 'INSERT'),
    ('public.membership_roles', 'role', 'INSERT')
) as target(table_name, column_name, privilege_name);

select ok(
  not has_column_privilege(
    'service_role',
    target.table_name,
    target.column_name,
    target.privilege_name
  ),
  format(
    'service role lacks unnecessary column %s on %s.%s',
    target.privilege_name,
    target.table_name,
    target.column_name
  )
)
from (
  values
    ('public.organizations', 'id', 'INSERT'),
    ('public.organizations', 'created_at', 'INSERT'),
    ('public.organizations', 'updated_at', 'INSERT'),
    ('public.organizations', 'created_at', 'SELECT'),
    ('public.organizations', 'updated_at', 'SELECT'),
    ('public.organization_memberships', 'id', 'INSERT'),
    ('public.organization_memberships', 'created_at', 'INSERT'),
    ('public.organization_memberships', 'updated_at', 'INSERT'),
    ('public.organization_memberships', 'created_at', 'SELECT'),
    ('public.organization_memberships', 'updated_at', 'SELECT'),
    ('public.profiles', 'display_name', 'SELECT'),
    ('public.profiles', 'avatar_url', 'INSERT'),
    ('public.profiles', 'created_at', 'INSERT'),
    ('public.profiles', 'updated_at', 'INSERT'),
    ('public.membership_roles', 'organization_id', 'SELECT'),
    ('public.membership_roles', 'created_at', 'INSERT')
) as target(table_name, column_name, privilege_name);

select ok(
  not has_any_column_privilege(
    'service_role',
    target.table_name,
    target.privilege_name
  ),
  format(
    'service role has no column-level %s on %s',
    target.privilege_name,
    target.table_name
  )
)
from (
  values
    ('public.profiles', 'UPDATE'),
    ('public.profiles', 'REFERENCES'),
    ('public.organizations', 'UPDATE'),
    ('public.organizations', 'REFERENCES'),
    ('public.organization_memberships', 'UPDATE'),
    ('public.organization_memberships', 'REFERENCES'),
    ('public.membership_roles', 'UPDATE'),
    ('public.membership_roles', 'REFERENCES')
) as target(table_name, privilege_name);

select * from finish();
rollback;
