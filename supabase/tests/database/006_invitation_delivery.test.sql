begin;
select plan(19);

select has_table(
  'public',
  'organization_invitation_teams',
  'invitation teams are persisted'
);

select has_column(
  'public',
  'organization_invitations',
  'delivery_state',
  'invitation delivery state is durable'
);

select has_function(
  'public',
  'claim_invitation_delivery',
  'claim RPC exists'
);

select has_function(
  'public',
  'begin_invitation_sending',
  'sending phase RPC exists'
);

select has_function(
  'public',
  'finalize_invitation_delivery',
  'finalize RPC exists'
);

select has_function(
  'public',
  'fail_invitation_delivery',
  'failure RPC exists'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.claim_invitation_delivery(uuid,text,public.organization_role[],uuid[],uuid,timestamptz)',
    'EXECUTE'
  ),
  'service role can claim delivery'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.claim_invitation_delivery(uuid,text,public.organization_role[],uuid[],uuid,timestamptz)',
    'EXECUTE'
  ),
  'authenticated cannot claim privileged delivery'
);

insert into public.teams (id, organization_id, name, sport)
values (
  '30000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000001',
  'Organization One Second Team',
  'rugby'
);

create temporary table first_claim as
select *
from public.claim_invitation_delivery(
  '10000000-0000-4000-8000-000000000001',
  'durable@example.test',
  array['coach', 'analyst']::public.organization_role[],
  array[
    '30000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000003'
  ]::uuid[],
  '20000000-0000-4000-8000-000000000001',
  now() + interval '1 hour'
);

select is(
  (select outcome from first_claim),
  'claimed',
  'first caller owns the delivery claim'
);

select is(
  (
    select outcome
    from public.claim_invitation_delivery(
      '10000000-0000-4000-8000-000000000001',
      'durable@example.test',
      array['analyst', 'coach']::public.organization_role[],
      array[
        '30000000-0000-4000-8000-000000000003',
        '30000000-0000-4000-8000-000000000001'
      ]::uuid[],
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 hour'
    )
  ),
  'in_progress',
  'equivalent sets cannot steal a live claim'
);

select is(
  (
    select outcome
    from public.claim_invitation_delivery(
      '10000000-0000-4000-8000-000000000001',
      'durable@example.test',
      array['coach']::public.organization_role[],
      array[
        '30000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000003'
      ]::uuid[],
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 hour'
    )
  ),
  'conflict',
  'different role sets conflict'
);

select is(
  (
    select outcome
    from public.claim_invitation_delivery(
      '10000000-0000-4000-8000-000000000001',
      'durable@example.test',
      array['coach', 'analyst']::public.organization_role[],
      array['30000000-0000-4000-8000-000000000001']::uuid[],
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 hour'
    )
  ),
  'conflict',
  'different team sets conflict'
);

update public.organization_invitations
set claimed_at = now() - interval '10 minutes'
where id = (select invitation_id from first_claim);

select is(
  (
    select outcome
    from public.claim_invitation_delivery(
      '10000000-0000-4000-8000-000000000001',
      'durable@example.test',
      array['coach', 'analyst']::public.organization_role[],
      array[
        '30000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000003'
      ]::uuid[],
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 hour'
    )
  ),
  'claimed',
  'a stale claim is recoverable'
);

select throws_ok(
  $$
    insert into public.organization_invitation_teams (
      organization_id,
      invitation_id,
      team_id
    )
    values (
      '10000000-0000-4000-8000-000000000002',
      (select invitation_id from first_claim),
      '30000000-0000-4000-8000-000000000002'
    )
  $$,
  '23503',
  null,
  'cross-tenant invitation teams are rejected'
);

insert into public.organization_invitations (
  id,
  organization_id,
  email_normalized,
  roles,
  status,
  provider_invitation_id,
  invited_by,
  expires_at,
  delivery_state
)
values (
  '60000000-0000-4000-8000-000000000006',
  '10000000-0000-4000-8000-000000000001',
  'unaffiliated@example.test',
  array['coach']::public.organization_role[],
  'pending',
  'provider-user',
  '20000000-0000-4000-8000-000000000001',
  now() + interval '1 hour',
  'sent'
);

insert into public.organization_invitation_teams (
  organization_id,
  invitation_id,
  team_id
)
values (
  '10000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000006',
  '30000000-0000-4000-8000-000000000001'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000007',
  true
);

select is(
  public.accept_invitation(),
  '10000000-0000-4000-8000-000000000001'::uuid,
  'invitee accepts the durable invitation'
);

select ok(
  exists (
    select 1
    from public.team_staff staff
    join public.organization_memberships membership
      on membership.organization_id = staff.organization_id
     and membership.id = staff.membership_id
    where staff.organization_id = '10000000-0000-4000-8000-000000000001'
      and staff.team_id = '30000000-0000-4000-8000-000000000001'
      and membership.user_id = '20000000-0000-4000-8000-000000000007'
  ),
  'acceptance assigns persisted teams'
);

select ok(
  not has_any_column_privilege(
    'service_role',
    'public.organization_invitations',
    'INSERT'
  ),
  'service role no longer inserts invitation rows directly'
);

select ok(
  not has_any_column_privilege(
    'service_role',
    'public.audit_log',
    'INSERT'
  ),
  'service role no longer inserts audit rows directly'
);

select ok(
  not has_any_column_privilege(
    'service_role',
    'public.organization_invitation_teams',
    'INSERT'
  ),
  'service role mutates invitation teams only through RPC'
);

select * from finish();
rollback;
