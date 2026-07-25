begin;
select plan(20);

select has_table(
  'public',
  'organization_memberships',
  'organization memberships table exists'
);
select has_table('public', 'player_accounts', 'player accounts table exists');
select has_pk('public', 'players', 'players has a primary key');
select col_is_pk('public', 'profiles', array['id']);
select has_index(
  'public',
  'organization_memberships',
  'organization_memberships_org_user_key',
  'organization membership tenant-user uniqueness is indexed'
);
select has_index(
  'public',
  'team_players',
  'team_players_pkey',
  'team players composite primary key is indexed'
);
select has_index(
  'public',
  'membership_roles',
  'membership_roles_org_membership_idx',
  'membership role composite foreign key is indexed'
);

select hasnt_column(
  'public',
  'profiles',
  'organization_id',
  'profiles must not duplicate organization authorization state'
);
select hasnt_column(
  'public',
  'profiles',
  'role',
  'profiles must not duplicate role authorization state'
);

select throws_ok(
  $$
    insert into public.membership_roles (organization_id, membership_id, role)
    values (
      '10000000-0000-4000-8000-000000000002',
      '50000000-0000-4000-8000-000000000002',
      'analyst'
    )
  $$,
  '23503',
  null,
  'membership roles reject memberships from another organization'
);

select throws_ok(
  $$
    insert into public.player_accounts (organization_id, player_id, user_id)
    values (
      '10000000-0000-4000-8000-000000000002',
      '40000000-0000-4000-8000-000000000002',
      '20000000-0000-4000-8000-000000000006'
    )
  $$,
  '23503',
  null,
  'player accounts reject users without membership in the player organization'
);

select throws_ok(
  $$
    insert into public.team_players (organization_id, team_id, player_id)
    values (
      '10000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      '40000000-0000-4000-8000-000000000002'
    )
  $$,
  '23503',
  null,
  'team players reject players from another organization'
);

select throws_ok(
  $$
    insert into public.team_staff (organization_id, team_id, membership_id)
    values (
      '10000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      '50000000-0000-4000-8000-000000000009'
    )
  $$,
  '23503',
  null,
  'team staff reject memberships from another organization'
);

select throws_ok(
  $$
    insert into public.organization_invitations (
      organization_id,
      email_normalized,
      roles,
      status,
      invited_by,
      expires_at
    )
    values (
      '10000000-0000-4000-8000-000000000002',
      'cross-tenant-inviter@example.test',
      array['coach']::public.organization_role[],
      'pending',
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 day'
    )
  $$,
  '23503',
  null,
  'organization invitations reject inviters from another organization'
);

select throws_ok(
  $$
    insert into public.audit_log (
      organization_id,
      actor_user_id,
      action,
      target_type
    )
    values (
      '10000000-0000-4000-8000-000000000002',
      '20000000-0000-4000-8000-000000000001',
      'cross_tenant_attempt',
      'integrity_test'
    )
  $$,
  '23503',
  null,
  'audit log rejects actors from another organization'
);

select lives_ok(
  $$
    insert into public.audit_log (
      organization_id,
      actor_user_id,
      action,
      target_type
    )
    values (
      '10000000-0000-4000-8000-000000000002',
      null,
      'system_action',
      'integrity_test'
    )
  $$,
  'audit log permits a null actor for system actions'
);

select lives_ok(
  $$
    insert into public.membership_roles (organization_id, membership_id, role)
    values (
      '10000000-0000-4000-8000-000000000001',
      '50000000-0000-4000-8000-000000000002',
      'analyst'
    )
  $$,
  'one membership can receive a second distinct role'
);
select is(
  (
    select count(*)
    from public.membership_roles
    where membership_id = '50000000-0000-4000-8000-000000000002'
  ),
  2::bigint,
  'one membership retains multiple distinct roles'
);

select throws_ok(
  $$
    insert into public.organization_invitations (
      organization_id,
      email_normalized,
      roles,
      status,
      invited_by,
      expires_at
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      'null-role@example.test',
      array['coach'::public.organization_role, null],
      'pending',
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 day'
    )
  $$,
  '23514',
  null,
  'organization invitation roles reject null elements'
);

select throws_ok(
  $$
    insert into public.organization_invitations (
      organization_id,
      email_normalized,
      roles,
      status,
      invited_by,
      expires_at
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      'duplicate-role@example.test',
      array['coach', 'coach']::public.organization_role[],
      'pending',
      '20000000-0000-4000-8000-000000000001',
      now() + interval '1 day'
    )
  $$,
  '23514',
  null,
  'organization invitation roles reject duplicates'
);

select * from finish();
rollback;
