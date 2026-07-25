begin;
select plan(16);

select ok(
  has_table_privilege('service_role', 'public.profiles', 'select'),
  'service role can select profiles for owner bootstrap'
);
select ok(
  has_table_privilege('service_role', 'public.profiles', 'insert'),
  'service role can insert profiles for owner bootstrap'
);
select ok(
  has_table_privilege('service_role', 'public.profiles', 'update'),
  'service role can update profiles for owner bootstrap'
);
select ok(
  not has_table_privilege('service_role', 'public.profiles', 'delete'),
  'service role cannot delete profiles through the Data API'
);

select ok(
  has_table_privilege('service_role', 'public.organizations', 'select'),
  'service role can select organizations for owner bootstrap'
);
select ok(
  has_table_privilege('service_role', 'public.organizations', 'insert'),
  'service role can insert organizations for owner bootstrap'
);
select ok(
  has_table_privilege('service_role', 'public.organizations', 'update'),
  'service role can update organizations for owner bootstrap'
);
select ok(
  not has_table_privilege('service_role', 'public.organizations', 'delete'),
  'service role cannot delete organizations through the Data API'
);

select ok(
  has_table_privilege(
    'service_role',
    'public.organization_memberships',
    'select'
  ),
  'service role can select organization memberships for owner bootstrap'
);
select ok(
  has_table_privilege(
    'service_role',
    'public.organization_memberships',
    'insert'
  ),
  'service role can insert organization memberships for owner bootstrap'
);
select ok(
  has_table_privilege(
    'service_role',
    'public.organization_memberships',
    'update'
  ),
  'service role can update organization memberships for owner bootstrap'
);
select ok(
  not has_table_privilege(
    'service_role',
    'public.organization_memberships',
    'delete'
  ),
  'service role cannot delete organization memberships through the Data API'
);

select ok(
  has_table_privilege('service_role', 'public.membership_roles', 'select'),
  'service role can select membership roles for owner bootstrap'
);
select ok(
  has_table_privilege('service_role', 'public.membership_roles', 'insert'),
  'service role can insert membership roles for owner bootstrap'
);
select ok(
  has_table_privilege('service_role', 'public.membership_roles', 'update'),
  'service role can update membership roles for owner bootstrap'
);
select ok(
  not has_table_privilege('service_role', 'public.membership_roles', 'delete'),
  'service role cannot delete membership roles through the Data API'
);

select * from finish();
rollback;
