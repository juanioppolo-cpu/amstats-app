begin;
select plan(23);

create function pg_temp.audit_event_count(
  requested_action text,
  requested_target_id text
)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*)
  from public.audit_log event
  where event.action = requested_action
    and event.target_id = requested_target_id;
$$;

create function pg_temp.invitation_acceptance_is_complete(
  target_user_id uuid,
  target_organization_id uuid,
  target_role public.organization_role
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  state_is_complete boolean;
begin
  execute $query$
    select
      (
        select pg_catalog.count(*)
        from public.organization_memberships membership
        where membership.organization_id = $2
          and membership.user_id = $1
          and membership.status = 'active'
      ) = 1
      and (
        select pg_catalog.count(*)
        from public.membership_roles assigned
        join public.organization_memberships membership
          on membership.organization_id = assigned.organization_id
         and membership.id = assigned.membership_id
        where membership.organization_id = $2
          and membership.user_id = $1
          and assigned.role = $3
      ) = 1
      and (
        select pg_catalog.count(*)
        from public.organization_invitations invitation
        where invitation.organization_id = $2
          and invitation.accepted_user_id = $1
          and invitation.status = 'accepted'
          and invitation.accepted_at is not null
      ) = 1
  $query$
  into state_is_complete
  using target_user_id, target_organization_id, target_role;

  return state_is_complete;
end;
$$;

create function pg_temp.invitation_acceptance_is_idempotent(
  target_user_id uuid,
  target_organization_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  state_is_idempotent boolean;
begin
  execute $query$
    select
      (
        select pg_catalog.count(*)
        from public.organization_memberships membership
        where membership.organization_id = $2
          and membership.user_id = $1
      ) = 1
      and (
        select pg_catalog.count(*)
        from public.membership_roles assigned
        join public.organization_memberships membership
          on membership.organization_id = assigned.organization_id
         and membership.id = assigned.membership_id
        where membership.organization_id = $2
          and membership.user_id = $1
          and assigned.role = 'coach'
      ) = 1
      and (
        select pg_catalog.count(*)
        from public.organization_invitations invitation
        where invitation.organization_id = $2
          and invitation.accepted_user_id = $1
          and invitation.status = 'accepted'
      ) = 1
      and (
        select pg_catalog.count(*)
        from public.audit_log event
        where event.organization_id = $2
          and event.actor_user_id = $1
          and event.action = 'member.invitation_accepted'
      ) = 1
  $query$
  into state_is_idempotent
  using target_user_id, target_organization_id;

  return state_is_idempotent;
end;
$$;

create function pg_temp.enqueue_follow_up_invitation()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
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
    '60000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'invited-coach@example.test',
    array['coach']::public.organization_role[],
    'pending',
    'provider-follow-up',
    '20000000-0000-4000-8000-000000000009',
    pg_catalog.now() + interval '1 hour',
    'sent'
  );
$$;

insert into public.players (
  id,
  organization_id,
  full_name,
  sport,
  position
)
values (
  '40000000-0000-4000-8000-000000000003',
  '10000000-0000-4000-8000-000000000001',
  'Player Teammate Local',
  'rugby',
  'Back'
);

insert into public.team_players (organization_id, team_id, player_id)
values (
  '10000000-0000-4000-8000-000000000001',
  '30000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000003'
);

select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select throws_ok(
  $$
    select id
    from public.organizations
    where id = '10000000-0000-4000-8000-000000000001'
  $$,
  '42501',
  null,
  'anonymous organization read is denied'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000007',
  true
);
set local role authenticated;
select is_empty(
  $$
    select id
    from public.organizations
    where id = '10000000-0000-4000-8000-000000000001'
  $$,
  'unaffiliated user cannot read an organization'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000008',
  true
);
set local role authenticated;
select is_empty(
  $$
    select id
    from public.organizations
    where id = '10000000-0000-4000-8000-000000000001'
  $$,
  'suspended member cannot read an organization'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select results_eq(
  $$
    select id
    from public.organizations
    where id = '10000000-0000-4000-8000-000000000001'
  $$,
  $$
    values ('10000000-0000-4000-8000-000000000001'::uuid)
  $$,
  'owner reads their organization'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select is_empty(
  $$
    select id
    from public.organizations
    where id = '10000000-0000-4000-8000-000000000002'
  $$,
  'owner cannot read another organization'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select lives_ok(
  $test$
    do $body$
    declare
      created_player public.players;
    begin
      created_player := public.create_player(
        '10000000-0000-4000-8000-000000000001',
        'Coach Created Player',
        '2001-02-03',
        'rugby',
        'Fly-half'
      );

      if pg_temp.audit_event_count(
        'player.created',
        created_player.id::text
      ) <> 1 then
        raise exception 'player creation was not audited exactly once';
      end if;
    end
    $body$
  $test$,
  'coach creates a player through the RPC and adds one audit row'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.update_organization(
      '10000000-0000-4000-8000-000000000001',
      'Coach Cannot Rename',
      'coach-cannot-rename'
    )
  $$,
  'P0001',
  null,
  'coach cannot change organization settings'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000003',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.create_player(
      '10000000-0000-4000-8000-000000000001',
      'Medical Cannot Create',
      null,
      'rugby',
      null
    )
  $$,
  'P0001',
  null,
  'medical member cannot create a player'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000004',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.create_player(
      '10000000-0000-4000-8000-000000000001',
      'Nutritionist Cannot Create',
      null,
      'rugby',
      null
    )
  $$,
  'P0001',
  null,
  'nutritionist cannot create a player'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000005',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.create_player(
      '10000000-0000-4000-8000-000000000001',
      'Analyst Cannot Create',
      null,
      'rugby',
      null
    )
  $$,
  'P0001',
  null,
  'analyst cannot create a player'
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
    select id
    from public.players
    where id = '40000000-0000-4000-8000-000000000001'
  $$,
  $$
    values ('40000000-0000-4000-8000-000000000001'::uuid)
  $$,
  'linked player reads their own player row'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000006',
  true
);
set local role authenticated;
select is_empty(
  $$
    select id
    from public.players
    where id = '40000000-0000-4000-8000-000000000003'
  $$,
  'linked player cannot read a teammate player row'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000006',
  true
);
set local role authenticated;
select is_empty(
  $$
    select role
    from public.membership_roles
    where organization_id = '10000000-0000-4000-8000-000000000001'
  $$,
  'player cannot open membership-role rows'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select throws_ok(
  $$
    update public.membership_roles
    set role = 'analyst'
    where membership_id = '50000000-0000-4000-8000-000000000002'
      and role = 'coach'
  $$,
  '42501',
  null,
  'member cannot update their own roles directly'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select throws_ok(
  $$
    insert into public.audit_log (
      organization_id,
      actor_user_id,
      action,
      target_type
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000002',
      'forged.action',
      'forged'
    )
  $$,
  '42501',
  null,
  'authenticated caller cannot forge an audit row'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.assign_player_to_team(
      '10000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '40000000-0000-4000-8000-000000000001'
    )
  $$,
  '23503',
  null,
  'cross-organization team assignment is rejected'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  '20000000-0000-4000-8000-000000000010',
  'authenticated',
  'authenticated',
  'invited-coach@example.test',
  crypt('Local-Test-Only-2026!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"display_name":"Invited Coach"}'::jsonb,
  now(),
  now()
);

select results_eq(
  $$
    select
      (
        select count(*)::bigint
        from public.profiles
        where id = '20000000-0000-4000-8000-000000000010'
      ),
      (
        select count(*)::bigint
        from public.organization_memberships
        where user_id = '20000000-0000-4000-8000-000000000010'
      )
  $$,
  $$ values (1::bigint, 0::bigint) $$,
  'Auth user creation produces a profile but no membership'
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
  '60000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'invited-coach@example.test',
  array['coach']::public.organization_role[],
  'pending',
  'provider-first',
  '20000000-0000-4000-8000-000000000001',
  now() + interval '1 hour',
  'sent'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000010',
  true
);
set local role authenticated;
select lives_ok(
  $test$
    do $body$
    declare
      accepted_organization_id uuid;
    begin
      accepted_organization_id := public.accept_invitation();

      if accepted_organization_id
        <> '10000000-0000-4000-8000-000000000001'::uuid
        or not pg_temp.invitation_acceptance_is_complete(
          '20000000-0000-4000-8000-000000000010',
          '10000000-0000-4000-8000-000000000001',
          'coach'
        ) then
        raise exception 'invitation acceptance state is incomplete';
      end if;
    end
    $body$
  $test$,
  'invited user accepts the requested active membership and role'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  '20000000-0000-4000-8000-000000000011',
  'authenticated',
  'authenticated',
  'not-invited@example.test',
  crypt('Local-Test-Only-2026!', gen_salt('bf')),
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{"display_name":"Not Invited"}'::jsonb,
  now(),
  now()
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000011',
  true
);
set local role authenticated;
select throws_ok(
  $$ select public.accept_invitation() $$,
  'P0001',
  null,
  'uninvited user receives a controlled invitation error'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000010',
  true
);
set local role authenticated;
select lives_ok(
  $test$
    do $body$
    declare
      accepted_organization_id uuid;
    begin
      accepted_organization_id := public.accept_invitation();

      if accepted_organization_id
        <> '10000000-0000-4000-8000-000000000001'::uuid
        or not pg_temp.invitation_acceptance_is_idempotent(
          '20000000-0000-4000-8000-000000000010',
          '10000000-0000-4000-8000-000000000001'
      ) then
        raise exception 'invitation acceptance is not idempotent';
      end if;

      perform pg_temp.enqueue_follow_up_invitation();
      accepted_organization_id := public.accept_invitation();

      if accepted_organization_id
        <> '10000000-0000-4000-8000-000000000002'::uuid
        or not pg_temp.invitation_acceptance_is_complete(
          '20000000-0000-4000-8000-000000000010',
          '10000000-0000-4000-8000-000000000002',
          'coach'
        ) then
        raise exception 'a later invitation could not be accepted';
      end if;
    end
    $body$
  $test$,
  'accepted user is idempotent and can accept a later invitation'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.set_membership_roles(
      '10000000-0000-4000-8000-000000000001',
      '50000000-0000-4000-8000-000000000001',
      array['owner', 'coach']::public.organization_role[]
    )
  $$,
  'P0001',
  'cannot change your own roles',
  'owner cannot change their own role set through the RPC'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

delete from public.membership_roles
where organization_id = '10000000-0000-4000-8000-000000000001'
  and membership_id = '50000000-0000-4000-8000-000000000001'
  and role <> 'owner';

delete from public.audit_log
where organization_id = '10000000-0000-4000-8000-000000000001'
  and action = 'member.roles_set'
  and target_id = '50000000-0000-4000-8000-000000000001';

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.set_membership_roles(
      '10000000-0000-4000-8000-000000000001',
      '50000000-0000-4000-8000-000000000001',
      array['coach']::public.organization_role[]
    )
  $$,
  'P0001',
  'cannot remove the last active owner',
  'owner cannot remove the last active owner role'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select throws_ok(
  $$
    update public.organization_memberships
    set status = 'left'
    where organization_id = '10000000-0000-4000-8000-000000000001'
      and id = '50000000-0000-4000-8000-000000000001'
  $$,
  '42501',
  null,
  'member cannot update their own membership status directly'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
