begin;
select plan(18);

select ok(
  not has_table_privilege('service_role', target.table_name, privilege_name),
  format(
    'service role has no direct table-level %s on %s',
    privilege_name,
    target.table_name
  )
)
from (
  values
    ('public.organization_invitations'),
    ('public.organization_invitation_teams'),
    ('public.audit_log')
) as target(table_name)
cross join unnest(
  array['SELECT', 'INSERT', 'UPDATE', 'DELETE']
) as granted_privilege(privilege_name);

select ok(
  not has_sequence_privilege(
    'service_role',
    'public.audit_log_id_seq',
    target.privilege_name
  ),
  format(
    'service role has no direct audit sequence %s',
    target.privilege_name
  )
)
from (
  values
    ('USAGE'),
    ('SELECT'),
    ('UPDATE')
) as target(privilege_name);

select ok(
  not has_table_privilege(
    'service_role',
    'public.form_template_definitions',
    'TRUNCATE'
  ),
  'service role has no direct TRUNCATE on public.form_template_definitions'
);

select ok(
  not has_table_privilege(
    'service_role',
    'public.organization_form_templates',
    'TRUNCATE'
  ),
  'service role has no direct TRUNCATE on public.organization_form_templates'
);

select ok(
  not has_table_privilege(
    'service_role',
    'public.form_responses',
    'TRUNCATE'
  ),
  'service role has no direct TRUNCATE on public.form_responses'
);

select * from finish();
rollback;
