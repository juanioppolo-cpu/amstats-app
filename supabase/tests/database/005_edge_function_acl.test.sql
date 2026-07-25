begin;
select plan(65);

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
    ('public.organization_invitations'),
    ('public.audit_log')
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
    'public.organization_invitations',
    target.column_name,
    target.privilege_name
  ),
  format(
    'service role has required invitation column %s on %s',
    target.privilege_name,
    target.column_name
  )
)
from (
  values
    ('id', 'SELECT'),
    ('organization_id', 'SELECT'),
    ('email_normalized', 'SELECT'),
    ('roles', 'SELECT'),
    ('status', 'SELECT'),
    ('provider_invitation_id', 'SELECT'),
    ('expires_at', 'SELECT'),
    ('organization_id', 'INSERT'),
    ('email_normalized', 'INSERT'),
    ('roles', 'INSERT'),
    ('status', 'INSERT'),
    ('invited_by', 'INSERT'),
    ('expires_at', 'INSERT'),
    ('status', 'UPDATE'),
    ('provider_invitation_id', 'UPDATE')
) as target(column_name, privilege_name);

select ok(
  not has_column_privilege(
    'service_role',
    'public.organization_invitations',
    target.column_name,
    target.privilege_name
  ),
  format(
    'service role lacks unnecessary invitation column %s on %s',
    target.privilege_name,
    target.column_name
  )
)
from (
  values
    ('accepted_at', 'SELECT'),
    ('accepted_user_id', 'SELECT'),
    ('created_at', 'SELECT'),
    ('invited_by', 'SELECT'),
    ('id', 'INSERT'),
    ('provider_invitation_id', 'INSERT'),
    ('accepted_at', 'INSERT'),
    ('accepted_user_id', 'INSERT'),
    ('created_at', 'INSERT'),
    ('id', 'UPDATE'),
    ('organization_id', 'UPDATE'),
    ('email_normalized', 'UPDATE'),
    ('roles', 'UPDATE'),
    ('invited_by', 'UPDATE'),
    ('expires_at', 'UPDATE'),
    ('accepted_at', 'UPDATE'),
    ('accepted_user_id', 'UPDATE'),
    ('created_at', 'UPDATE')
) as target(column_name, privilege_name);

select ok(
  has_column_privilege(
    'service_role',
    'public.audit_log',
    target.column_name,
    'INSERT'
  ),
  format(
    'service role can insert the approved audit column %s',
    target.column_name
  )
)
from (
  values
    ('organization_id'),
    ('actor_user_id'),
    ('action'),
    ('target_type'),
    ('target_id'),
    ('metadata')
) as target(column_name);

select ok(
  has_sequence_privilege(
    'service_role',
    'public.audit_log_id_seq',
    'USAGE'
  ),
  'service role can allocate an audit identity'
);

select ok(
  not has_any_column_privilege(
    'service_role',
    'public.audit_log',
    target.privilege_name
  ),
  format(
    'service role has no audit column %s',
    target.privilege_name
  )
)
from (
  values
    ('SELECT'),
    ('UPDATE')
) as target(privilege_name);

select ok(
  not has_column_privilege(
    'service_role',
    'public.audit_log',
    target.column_name,
    'INSERT'
  ),
  format(
    'service role cannot insert audit column %s',
    target.column_name
  )
)
from (
  values
    ('id'),
    ('created_at')
) as target(column_name);

select ok(
  not has_sequence_privilege(
    'service_role',
    'public.audit_log_id_seq',
    target.privilege_name
  ),
  format(
    'service role has no audit sequence %s',
    target.privilege_name
  )
)
from (
  values
    ('SELECT'),
    ('UPDATE')
) as target(privilege_name);

select ok(
  has_schema_privilege('service_role', 'app_private', 'USAGE'),
  'service role can resolve the invitation role constraint helper'
);

select ok(
  has_function_privilege(
    'service_role',
    'app_private.organization_roles_are_unique(public.organization_role[])',
    'EXECUTE'
  ),
  'service role can execute only the invitation role constraint helper'
);

select ok(
  not has_function_privilege(
    'service_role',
    'app_private.has_org_role(uuid,public.organization_role[])',
    'EXECUTE'
  ),
  'service role cannot execute unrelated authorization helpers'
);

select * from finish();
rollback;
