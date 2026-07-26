begin;
select plan(63);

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

select ok(
  has_function_privilege(
    'service_role',
    'public.begin_invitation_sending(uuid,uuid)',
    'EXECUTE'
  ),
  'service role can begin invitation sending'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.finalize_invitation_delivery(uuid,uuid,text)',
    'EXECUTE'
  ),
  'service role can finalize invitation delivery'
);

select ok(
  has_function_privilege(
    'service_role',
    'public.fail_invitation_delivery(uuid,uuid)',
    'EXECUTE'
  ),
  'service role can fail invitation delivery'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.begin_invitation_sending(uuid,uuid)',
    'EXECUTE'
  ),
  'authenticated cannot begin privileged delivery'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.finalize_invitation_delivery(uuid,uuid,text)',
    'EXECUTE'
  ),
  'authenticated cannot finalize privileged delivery'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.fail_invitation_delivery(uuid,uuid)',
    'EXECUTE'
  ),
  'authenticated cannot fail privileged delivery'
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
set claimed_at = now() - interval '11 minutes'
where id = (select invitation_id from first_claim);

create temporary table reclaimed_claim as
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
  (select outcome from reclaimed_claim),
  'claimed',
  'a stale claim is recoverable'
);

update public.organization_invitations
set claimed_at = now() - interval '9 minutes'
where id = (select invitation_id from reclaimed_claim);

select lives_ok(
  format(
    'select public.begin_invitation_sending(%L::uuid, %L::uuid)',
    (select invitation_id from reclaimed_claim),
    (select delivery_claim_token from reclaimed_claim)
  ),
  'claim owner enters sending'
);

select ok(
  (
    select claimed_at > now() - interval '1 minute'
    from public.organization_invitations
    where id = (select invitation_id from reclaimed_claim)
  ),
  'begin sending renews the delivery lease'
);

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
  'in_progress',
  'a renewed ten-minute lease cannot be stolen'
);

select throws_ok(
  format(
    'select public.begin_invitation_sending(%L::uuid, %L::uuid)',
    (select invitation_id from first_claim),
    (select delivery_claim_token from first_claim)
  ),
  'P0001',
  'invalid invitation claim',
  'an old delivery token cannot begin sending'
);

select lives_ok(
  format(
    'select public.finalize_invitation_delivery(%L::uuid, %L::uuid, %L)',
    (select invitation_id from reclaimed_claim),
    (select delivery_claim_token from reclaimed_claim),
    'provider-durable'
  ),
  'current token finalizes provider delivery'
);

select results_eq(
  $$
    select delivery_state, provider_invitation_id
    from public.organization_invitations
    where id = (select invitation_id from reclaimed_claim)
  $$,
  $$ values ('sent'::text, 'provider-durable'::text) $$,
  'finalize stores sent and provider state atomically'
);

select is(
  (
    select count(*)
    from public.audit_log
    where action = 'member.invited'
      and target_type = 'invitation'
      and target_id = (select invitation_id::text from reclaimed_claim)
  ),
  1::bigint,
  'finalize writes one invitation audit'
);

select lives_ok(
  format(
    'select public.finalize_invitation_delivery(%L::uuid, %L::uuid, %L)',
    (select invitation_id from reclaimed_claim),
    (select delivery_claim_token from reclaimed_claim),
    'provider-durable'
  ),
  'finalize is idempotent with the same token and provider'
);

select is(
  (
    select count(*)
    from public.audit_log
    where action = 'member.invited'
      and target_type = 'invitation'
      and target_id = (select invitation_id::text from reclaimed_claim)
  ),
  1::bigint,
  'idempotent finalize does not duplicate audit'
);

select lives_ok(
  format(
    $statement$
      insert into public.audit_log (
        organization_id,
        actor_user_id,
        action,
        target_type,
        target_id,
        metadata
      )
      values (
        %L::uuid,
        %L::uuid,
        'member.invited',
        'invitation',
        %L,
        '{"legacy":true}'::jsonb
      )
    $statement$,
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    (select invitation_id::text from reclaimed_claim)
  ),
  'legacy duplicate invitation audits do not break the upgrade'
);

select lives_ok(
  format(
    'select public.finalize_invitation_delivery(%L::uuid, %L::uuid, %L)',
    (select invitation_id from reclaimed_claim),
    (select delivery_claim_token from reclaimed_claim),
    'provider-durable'
  ),
  'row-locked finalize tolerates legacy duplicate audits'
);

select is(
  (
    select count(*)
    from public.audit_log
    where action = 'member.invited'
      and target_type = 'invitation'
      and target_id = (select invitation_id::text from reclaimed_claim)
  ),
  2::bigint,
  'finalize preserves legacy audit duplicates without adding another'
);

create temporary table failed_claim as
select *
from public.claim_invitation_delivery(
  '10000000-0000-4000-8000-000000000001',
  'failure@example.test',
  array['coach']::public.organization_role[],
  '{}'::uuid[],
  '20000000-0000-4000-8000-000000000001',
  now() + interval '1 hour'
);

update public.organization_invitations
set claimed_at = now() - interval '11 minutes'
where id = (select invitation_id from failed_claim);

create temporary table stolen_claim as
select *
from public.claim_invitation_delivery(
  '10000000-0000-4000-8000-000000000001',
  'failure@example.test',
  array['coach']::public.organization_role[],
  '{}'::uuid[],
  '20000000-0000-4000-8000-000000000001',
  now() + interval '1 hour'
);

select is(
  public.fail_invitation_delivery(
    (select invitation_id from failed_claim),
    (select delivery_claim_token from failed_claim)
  ),
  false,
  'stolen old token cannot fail the current delivery'
);

select is(
  public.fail_invitation_delivery(
    (select invitation_id from stolen_claim),
    (select delivery_claim_token from stolen_claim)
  ),
  true,
  'current token can fail its own delivery'
);

select is(
  (
    select status
    from public.organization_invitations
    where id = (select invitation_id from stolen_claim)
  ),
  'pending',
  'failure after claim recovery never revokes preexisting invitation work'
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

select results_eq(
  $$
    select assigned.role
    from public.organization_memberships membership
    join public.membership_roles assigned
      on assigned.organization_id = membership.organization_id
     and assigned.membership_id = membership.id
    where membership.organization_id =
        '10000000-0000-4000-8000-000000000001'
      and membership.user_id =
        '20000000-0000-4000-8000-000000000007'
    order by assigned.role
  $$,
  $$ values ('coach'::public.organization_role) $$,
  'new membership receives exactly invitation roles'
);

select is(
  (
    select outcome
    from public.claim_invitation_delivery(
      '10000000-0000-4000-8000-000000000001',
      'unaffiliated@example.test',
      array['coach']::public.organization_role[],
      array['30000000-0000-4000-8000-000000000001']::uuid[],
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 hour'
    )
  ),
  'accepted',
  'claim observes accepted state after acceptance lock transition'
);

select is(
  (
    select count(*)
    from public.organization_invitations
    where organization_id = '10000000-0000-4000-8000-000000000001'
      and email_normalized = 'unaffiliated@example.test'
      and status = 'pending'
  ),
  0::bigint,
  'claim never creates a second pending row after acceptance'
);

update public.organization_memberships
set status = 'left'
where organization_id = '10000000-0000-4000-8000-000000000001'
  and user_id = '20000000-0000-4000-8000-000000000003';

insert into public.membership_roles (
  organization_id,
  membership_id,
  role
)
select organization_id, id, 'owner'
from public.organization_memberships
where organization_id = '10000000-0000-4000-8000-000000000001'
  and user_id in (
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000008'
  )
on conflict do nothing;

insert into public.team_staff (
  organization_id,
  team_id,
  membership_id
)
select
  membership.organization_id,
  '30000000-0000-4000-8000-000000000001',
  membership.id
from public.organization_memberships membership
where membership.organization_id =
    '10000000-0000-4000-8000-000000000001'
  and membership.user_id in (
    '20000000-0000-4000-8000-000000000002',
    '20000000-0000-4000-8000-000000000003',
    '20000000-0000-4000-8000-000000000008'
  )
on conflict do nothing;

insert into public.organization_invitations (
  organization_id,
  email_normalized,
  roles,
  status,
  provider_invitation_id,
  invited_by,
  expires_at,
  delivery_state
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    'coach@example.test',
    array['analyst']::public.organization_role[],
    'pending',
    'provider-active-existing',
    '20000000-0000-4000-8000-000000000001',
    now() + interval '1 hour',
    'sent'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    'medical@example.test',
    array['analyst']::public.organization_role[],
    'pending',
    'provider-left-existing',
    '20000000-0000-4000-8000-000000000001',
    now() + interval '1 hour',
    'sent'
  ),
  (
    '10000000-0000-4000-8000-000000000001',
    'suspended@example.test',
    array['analyst']::public.organization_role[],
    'pending',
    'provider-suspended-existing',
    '20000000-0000-4000-8000-000000000001',
    now() + interval '1 hour',
    'sent'
  );

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
select throws_ok(
  $$ select public.accept_invitation() $$,
  'P0001',
  'membership already exists',
  'active membership cannot be reactivated or merged by invitation'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000003',
  true
);
select throws_ok(
  $$ select public.accept_invitation() $$,
  'P0001',
  'membership already exists',
  'left membership cannot be reactivated or merged by invitation'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000008',
  true
);
select throws_ok(
  $$ select public.accept_invitation() $$,
  'P0001',
  'membership already exists',
  'suspended membership cannot be reactivated or merged by invitation'
);

select results_eq(
  $$
    select membership.user_id, membership.status
    from public.organization_memberships membership
    where membership.organization_id =
        '10000000-0000-4000-8000-000000000001'
      and membership.user_id in (
        '20000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000003',
        '20000000-0000-4000-8000-000000000008'
      )
    order by membership.user_id
  $$,
  $$
    values
      (
        '20000000-0000-4000-8000-000000000002'::uuid,
        'active'::public.membership_status
      ),
      (
        '20000000-0000-4000-8000-000000000003'::uuid,
        'left'::public.membership_status
      ),
      (
        '20000000-0000-4000-8000-000000000008'::uuid,
        'suspended'::public.membership_status
      )
  $$,
  'existing membership statuses remain unchanged'
);

select is(
  (
    select count(*)
    from public.membership_roles assigned
    join public.organization_memberships membership
      on membership.organization_id = assigned.organization_id
     and membership.id = assigned.membership_id
    where membership.organization_id =
        '10000000-0000-4000-8000-000000000001'
      and membership.user_id in (
        '20000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000003',
        '20000000-0000-4000-8000-000000000008'
      )
      and assigned.role = 'analyst'
  ),
  0::bigint,
  'existing memberships receive no invitation roles'
);

select is(
  (
    select count(*)
    from public.team_staff staff
    join public.organization_memberships membership
      on membership.organization_id = staff.organization_id
     and membership.id = staff.membership_id
    where membership.organization_id =
        '10000000-0000-4000-8000-000000000001'
      and membership.user_id in (
        '20000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000003',
        '20000000-0000-4000-8000-000000000008'
      )
      and staff.team_id =
        '30000000-0000-4000-8000-000000000001'
  ),
  3::bigint,
  'existing residual team assignments remain unchanged'
);

select has_index(
  'public',
  'organization_invitation_teams',
  'organization_invitation_teams_org_team_idx',
  'tenant-team invitation lookups are indexed'
);

select ok(
  has_column_privilege(
    'authenticated',
    'public.organization_invitations',
    'id',
    'SELECT'
  ),
  'authenticated receives safe invitation columns'
);

select ok(
  not has_column_privilege(
    'authenticated',
    'public.organization_invitations',
    'claim_token',
    'SELECT'
  ),
  'authenticated cannot select invitation claim tokens'
);

select ok(
  not has_column_privilege(
    'authenticated',
    'public.organization_invitations',
    'delivery_state',
    'SELECT'
  ),
  'authenticated cannot select internal delivery state'
);

select ok(
  not has_column_privilege(
    'authenticated',
    'public.organization_invitations',
    'claimed_at',
    'SELECT'
  ),
  'authenticated cannot select invitation lease timestamps'
);

select ok(
  not has_column_privilege(
    'authenticated',
    'public.organization_invitations',
    'claim_created',
    'SELECT'
  ),
  'authenticated cannot select invitation claim provenance'
);

select ok(
  not has_column_privilege(
    'authenticated',
    'public.organization_invitations',
    'provider_invitation_id',
    'SELECT'
  ),
  'authenticated cannot select provider identifiers'
);

select ok(
  not has_table_privilege(
    'authenticated',
    'public.organization_invitation_teams',
    'SELECT'
  ),
  'authenticated cannot read internal invitation team links'
);

select ok(
  has_table_privilege(
    'authenticated',
    'public.audit_log',
    'SELECT'
  ),
  'authenticated can select owner-filtered audit rows'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select is(
  (
    select count(*)
    from public.organization_invitations
    where organization_id = '10000000-0000-4000-8000-000000000001'
      and email_normalized = 'durable@example.test'
  ),
  1::bigint,
  'owner can read safe invitation rows under RLS'
);
select ok(
  exists (
    select 1
    from public.audit_log
    where organization_id = '10000000-0000-4000-8000-000000000001'
      and action = 'member.invited'
  ),
  'owner can read audit rows under RLS'
);
select throws_ok(
  $$
    select claim_token
    from public.organization_invitations
    limit 1
  $$,
  '42501',
  null,
  'owner cannot select internal invitation columns'
);
reset role;

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000006',
  true
);
set local role authenticated;
select is(
  (
    select count(*)
    from public.organization_invitations
    where organization_id = '10000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'non-owner sees no invitation rows'
);
select is(
  (
    select count(*)
    from public.audit_log
    where organization_id = '10000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'non-owner sees no audit rows'
);
reset role;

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
