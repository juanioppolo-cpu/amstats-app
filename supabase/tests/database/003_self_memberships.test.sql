begin;
select plan(7);

select has_function(
  'public',
  'get_my_active_memberships',
  array[]::text[],
  'self-memberships RPC has no caller-controlled user parameter'
);

select ok(
  not has_function_privilege(
    'anon',
    'public.get_my_active_memberships()',
    'execute'
  ),
  'anonymous callers cannot execute the self-memberships RPC'
);

select ok(
  has_function_privilege(
    'authenticated',
    'public.get_my_active_memberships()',
    'execute'
  ),
  'authenticated callers can execute the self-memberships RPC'
);

select is(
  (
    select procedure.provolatile
    from pg_catalog.pg_proc procedure
    where procedure.oid = 'public.get_my_active_memberships()'::regprocedure
  ),
  's',
  'self-memberships RPC is declared stable and read-only'
);

select set_config('request.jwt.claim.sub', '', true);
set local role authenticated;
select throws_ok(
  $$ select * from public.get_my_active_memberships() $$,
  'P0001',
  'authentication required',
  'self-memberships RPC requires an authenticated identity'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000006',
  true
);
set local role authenticated;
select results_eq(
  $$
    select id, organization_id, organization_name, roles
    from public.get_my_active_memberships()
  $$,
  $$
    values (
      '50000000-0000-4000-8000-000000000006'::uuid,
      '10000000-0000-4000-8000-000000000001'::uuid,
      'Organization One'::text,
      array['player']::public.organization_role[]
    )
  $$,
  'player receives only their active membership and assigned role'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

insert into public.organization_memberships (
  id,
  organization_id,
  user_id,
  status
)
values (
  '50000000-0000-4000-8000-000000000007',
  '10000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000007',
  'active'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000007',
  true
);
set local role authenticated;
select results_eq(
  $$
    select id, organization_id, organization_name, roles
    from public.get_my_active_memberships()
  $$,
  $$
    values (
      '50000000-0000-4000-8000-000000000007'::uuid,
      '10000000-0000-4000-8000-000000000002'::uuid,
      'Organization Two'::text,
      array[]::public.organization_role[]
    )
  $$,
  'membership without assigned roles returns an empty role array'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
