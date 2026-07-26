alter table public.organization_invitations
  add constraint organization_invitations_org_id_key
  unique (organization_id, id);

alter table public.organization_invitations
  add column delivery_state text
    check (delivery_state in ('checking', 'sending', 'sent')),
  add column claim_token uuid,
  add column claimed_at timestamptz,
  add column claim_created boolean not null default false;

update public.organization_invitations
set delivery_state = case
  when status in ('pending', 'accepted')
    and provider_invitation_id is not null then 'sent'
  when status = 'pending' then 'checking'
  else null
end;

create table public.organization_invitation_teams (
  organization_id uuid not null,
  invitation_id uuid not null,
  team_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (invitation_id, team_id),
  foreign key (organization_id, invitation_id)
    references public.organization_invitations(organization_id, id)
    on delete cascade,
  foreign key (organization_id, team_id)
    references public.teams(organization_id, id)
    on delete cascade
);

create index organization_invitation_teams_org_invitation_idx
on public.organization_invitation_teams (organization_id, invitation_id);

create index organization_invitation_teams_org_team_idx
on public.organization_invitation_teams (organization_id, team_id);

insert into public.organization_invitation_teams (
  organization_id,
  invitation_id,
  team_id
)
select
  invitation.organization_id,
  invitation.id,
  team.id
from public.audit_log legacy_audit
join public.organization_invitations invitation
  on legacy_audit.organization_id = invitation.organization_id
 and legacy_audit.action = 'member.invited'
 and legacy_audit.target_type = 'invitation'
 and legacy_audit.target_id = invitation.id::text
cross join lateral pg_catalog.jsonb_array_elements_text(
  case
    when pg_catalog.jsonb_typeof(
      legacy_audit.metadata -> 'teamIds'
    ) = 'array'
      then legacy_audit.metadata -> 'teamIds'
    else '[]'::jsonb
  end
) legacy_team(team_id)
join public.teams team
  on team.organization_id = invitation.organization_id
 and team.id = case
   when legacy_team.team_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
     then legacy_team.team_id::uuid
   else null
 end
on conflict (invitation_id, team_id) do nothing;

create index organization_invitations_delivery_claim_idx
on public.organization_invitations (
  organization_id,
  email_normalized,
  delivery_state,
  claimed_at
)
where status = 'pending';

alter table public.organization_invitation_teams enable row level security;

revoke all privileges
on table
  public.organization_invitations,
  public.organization_invitation_teams,
  public.audit_log
from public, anon, authenticated, service_role;

revoke all privileges
on sequence public.audit_log_id_seq
from public, anon, authenticated, service_role;

revoke usage on schema app_private from service_role;
revoke execute on function app_private.organization_roles_are_unique(
  public.organization_role[]
) from service_role;

grant select (
  id,
  organization_id,
  email_normalized,
  roles,
  status,
  invited_by,
  expires_at,
  accepted_user_id,
  accepted_at,
  created_at
)
on public.organization_invitations
to authenticated;

grant select on public.audit_log to authenticated;

create or replace function public.claim_invitation_delivery(
  target_organization_id uuid,
  target_email_normalized text,
  requested_roles public.organization_role[],
  requested_team_ids uuid[],
  requested_by_user_id uuid,
  requested_expires_at timestamptz
)
returns table (
  outcome text,
  invitation_id uuid,
  invitation_status text,
  delivery_phase text,
  delivery_claim_token uuid,
  created_by_claim boolean,
  provider_id text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := pg_catalog.lower(
    pg_catalog.btrim(target_email_normalized)
  );
  normalized_roles public.organization_role[];
  normalized_team_ids uuid[];
  current_invitation public.organization_invitations%rowtype;
  current_team_ids uuid[];
  new_claim_token uuid;
begin
  if target_organization_id is null
    or requested_by_user_id is null
    or normalized_email is null
    or normalized_email = ''
    or normalized_email <> target_email_normalized then
    raise exception using
      errcode = '22023',
      message = 'invalid invitation request';
  end if;

  if requested_roles is null
    or pg_catalog.cardinality(requested_roles) = 0
    or pg_catalog.array_position(requested_roles, null) is not null
    or not app_private.organization_roles_are_unique(requested_roles) then
    raise exception using
      errcode = '22023',
      message = 'invalid invitation roles';
  end if;

  requested_team_ids := coalesce(requested_team_ids, '{}'::uuid[]);
  if pg_catalog.array_position(requested_team_ids, null) is not null
    or (
      select pg_catalog.count(*)
      from pg_catalog.unnest(requested_team_ids) as requested(team_id)
    ) <> (
      select pg_catalog.count(distinct requested.team_id)
      from pg_catalog.unnest(requested_team_ids) as requested(team_id)
    ) then
    raise exception using
      errcode = '22023',
      message = 'invalid invitation teams';
  end if;

  if requested_expires_at <= pg_catalog.now()
    or requested_expires_at > pg_catalog.now() + interval '2 hours' then
    raise exception using
      errcode = '22023',
      message = 'invalid invitation expiry';
  end if;

  if not exists (
    select 1
    from public.organization_memberships membership
    join public.membership_roles assigned
      on assigned.organization_id = membership.organization_id
     and assigned.membership_id = membership.id
    where membership.organization_id = target_organization_id
      and membership.user_id = requested_by_user_id
      and membership.status = 'active'
      and assigned.role = 'owner'
  ) then
    raise exception using
      errcode = '42501',
      message = 'owner membership required';
  end if;

  if (
    select pg_catalog.count(distinct team.id)
    from public.teams team
    where team.organization_id = target_organization_id
      and team.id = any(requested_team_ids)
  ) <> pg_catalog.cardinality(requested_team_ids) then
    raise exception using
      errcode = '22023',
      message = 'invalid invitation teams';
  end if;

  select pg_catalog.array_agg(role_value order by role_value)
  into normalized_roles
  from pg_catalog.unnest(requested_roles) as roles(role_value);

  select coalesce(
    pg_catalog.array_agg(team_id order by team_id),
    '{}'::uuid[]
  )
  into normalized_team_ids
  from pg_catalog.unnest(requested_team_ids) as teams(team_id);

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      target_organization_id::text || ':' || normalized_email,
      0
    )
  );

  select invitation.*
  into current_invitation
  from public.organization_invitations invitation
  where invitation.organization_id = target_organization_id
    and invitation.email_normalized = normalized_email
    and invitation.status = 'accepted'
  order by invitation.accepted_at desc nulls last, invitation.created_at desc
  limit 1
  for update;

  if found then
    select coalesce(
      pg_catalog.array_agg(team_link.team_id order by team_link.team_id),
      '{}'::uuid[]
    )
    into current_team_ids
    from public.organization_invitation_teams team_link
    where team_link.organization_id = target_organization_id
      and team_link.invitation_id = current_invitation.id;

    if (
      select pg_catalog.array_agg(role_value order by role_value)
      from pg_catalog.unnest(current_invitation.roles) as roles(role_value)
    ) = normalized_roles
      and current_team_ids = normalized_team_ids then
      return query select
        'accepted'::text,
        current_invitation.id,
        'accepted'::text,
        current_invitation.delivery_state,
        null::uuid,
        false,
        current_invitation.provider_invitation_id;
    else
      return query select
        'conflict'::text,
        current_invitation.id,
        'accepted'::text,
        current_invitation.delivery_state,
        null::uuid,
        false,
        null::text;
    end if;
    return;
  end if;

  select invitation.*
  into current_invitation
  from public.organization_invitations invitation
  where invitation.organization_id = target_organization_id
    and invitation.email_normalized = normalized_email
    and invitation.status = 'pending'
  limit 1
  for update;

  if found and current_invitation.expires_at <= pg_catalog.now() then
    update public.organization_invitations
    set
      status = 'expired',
      claim_token = null,
      claimed_at = null,
      claim_created = false
    where id = current_invitation.id;
    current_invitation := null;
  end if;

  if current_invitation.id is not null then
    select coalesce(
      pg_catalog.array_agg(team_link.team_id order by team_link.team_id),
      '{}'::uuid[]
    )
    into current_team_ids
    from public.organization_invitation_teams team_link
    where team_link.organization_id = target_organization_id
      and team_link.invitation_id = current_invitation.id;

    if (
      select pg_catalog.array_agg(role_value order by role_value)
      from pg_catalog.unnest(current_invitation.roles) as roles(role_value)
    ) <> normalized_roles
      or current_team_ids <> normalized_team_ids then
      return query select
        'conflict'::text,
        current_invitation.id,
        'pending'::text,
        current_invitation.delivery_state,
        null::uuid,
        false,
        null::text;
      return;
    end if;

    if current_invitation.delivery_state = 'sent' then
      return query select
        'sent'::text,
        current_invitation.id,
        'pending'::text,
        'sent'::text,
        null::uuid,
        false,
        current_invitation.provider_invitation_id;
      return;
    end if;

    if current_invitation.claim_token is not null
      and current_invitation.claimed_at >
        pg_catalog.now() - interval '10 minutes' then
      return query select
        'in_progress'::text,
        current_invitation.id,
        'pending'::text,
        current_invitation.delivery_state,
        null::uuid,
        false,
        null::text;
      return;
    end if;

    new_claim_token := gen_random_uuid();
    update public.organization_invitations
    set
      delivery_state = coalesce(delivery_state, 'checking'),
      claim_token = new_claim_token,
      claimed_at = pg_catalog.now(),
      claim_created = false
    where id = current_invitation.id
    returning * into current_invitation;

    return query select
      'claimed'::text,
      current_invitation.id,
      'pending'::text,
      current_invitation.delivery_state,
      new_claim_token,
      false,
      current_invitation.provider_invitation_id;
    return;
  end if;

  new_claim_token := gen_random_uuid();
  insert into public.organization_invitations (
    organization_id,
    email_normalized,
    roles,
    status,
    invited_by,
    expires_at,
    delivery_state,
    claim_token,
    claimed_at,
    claim_created
  )
  values (
    target_organization_id,
    normalized_email,
    normalized_roles,
    'pending',
    requested_by_user_id,
    requested_expires_at,
    'checking',
    new_claim_token,
    pg_catalog.now(),
    true
  )
  returning * into current_invitation;

  insert into public.organization_invitation_teams (
    organization_id,
    invitation_id,
    team_id
  )
  select
    target_organization_id,
    current_invitation.id,
    requested.team_id
  from pg_catalog.unnest(normalized_team_ids) as requested(team_id);

  return query select
    'claimed'::text,
    current_invitation.id,
    'pending'::text,
    'checking'::text,
    new_claim_token,
    true,
    null::text;
end;
$$;

create or replace function public.begin_invitation_sending(
  target_invitation_id uuid,
  target_claim_token uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_state text;
begin
  select invitation.delivery_state
  into current_state
  from public.organization_invitations invitation
  where invitation.id = target_invitation_id
    and invitation.status = 'pending'
    and invitation.claim_token = target_claim_token
  for update;

  if not found or current_state not in ('checking', 'sending') then
    raise exception using
      errcode = 'P0001',
      message = 'invalid invitation claim';
  end if;

  update public.organization_invitations
  set
    delivery_state = 'sending',
    claimed_at = pg_catalog.now()
  where id = target_invitation_id
    and claim_token = target_claim_token;
end;
$$;

create or replace function public.finalize_invitation_delivery(
  target_invitation_id uuid,
  target_claim_token uuid,
  target_provider_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_invitation public.organization_invitations%rowtype;
  persisted_team_ids uuid[];
begin
  if target_provider_id is null or pg_catalog.btrim(target_provider_id) = '' then
    raise exception using
      errcode = '22023',
      message = 'invalid provider result';
  end if;

  select invitation.*
  into current_invitation
  from public.organization_invitations invitation
  where invitation.id = target_invitation_id
    and invitation.status = 'pending'
    and invitation.claim_token = target_claim_token
  for update;

  if not found
    or current_invitation.delivery_state not in ('sending', 'sent') then
    raise exception using
      errcode = 'P0001',
      message = 'invalid invitation claim';
  end if;

  if current_invitation.delivery_state = 'sent'
    and current_invitation.provider_invitation_id <> target_provider_id then
    raise exception using
      errcode = 'P0001',
      message = 'provider result conflict';
  end if;

  update public.organization_invitations
  set
    provider_invitation_id = target_provider_id,
    delivery_state = 'sent'
  where id = target_invitation_id
    and claim_token = target_claim_token;

  select coalesce(
    pg_catalog.array_agg(team_link.team_id order by team_link.team_id),
    '{}'::uuid[]
  )
  into persisted_team_ids
  from public.organization_invitation_teams team_link
  where team_link.organization_id = current_invitation.organization_id
    and team_link.invitation_id = current_invitation.id;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id,
    metadata
  )
  select
    current_invitation.organization_id,
    current_invitation.invited_by,
    'member.invited',
    'invitation',
    current_invitation.id::text,
    pg_catalog.jsonb_build_object(
      'roles',
      pg_catalog.to_jsonb(current_invitation.roles),
      'teamIds',
      pg_catalog.to_jsonb(persisted_team_ids)
    )
  where not exists (
    select 1
    from public.audit_log existing_audit
    where existing_audit.organization_id =
        current_invitation.organization_id
      and existing_audit.action = 'member.invited'
      and existing_audit.target_type = 'invitation'
      and existing_audit.target_id = current_invitation.id::text
  );
end;
$$;

create or replace function public.fail_invitation_delivery(
  target_invitation_id uuid,
  target_claim_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_invitation public.organization_invitations%rowtype;
begin
  select invitation.*
  into current_invitation
  from public.organization_invitations invitation
  where invitation.id = target_invitation_id
    and invitation.status = 'pending'
  for update;

  if not found
    or current_invitation.claim_token is distinct from target_claim_token
    or current_invitation.delivery_state not in ('checking', 'sending') then
    return false;
  end if;

  if current_invitation.claim_created then
    update public.organization_invitations
    set
      status = 'revoked',
      delivery_state = null,
      claim_token = null,
      claimed_at = null,
      claim_created = false
    where id = target_invitation_id
      and claim_token = target_claim_token;
  else
    update public.organization_invitations
    set
      delivery_state = 'checking',
      claim_token = null,
      claimed_at = null,
      claim_created = false
    where id = target_invitation_id
      and claim_token = target_claim_token;
  end if;

  return true;
end;
$$;

create or replace function public.accept_invitation()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  actor_email_normalized text;
  selected_invitation public.organization_invitations%rowtype;
  accepted_membership public.organization_memberships%rowtype;
  previously_accepted_organization_id uuid;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  select pg_catalog.lower(auth_user.email)
  into actor_email_normalized
  from auth.users auth_user
  where auth_user.id = actor_user_id;

  if actor_email_normalized is null then
    raise exception using
      errcode = 'P0001',
      message = 'authenticated user email is unavailable';
  end if;

  select invitation.*
  into selected_invitation
  from public.organization_invitations invitation
  where invitation.email_normalized = actor_email_normalized
    and invitation.status = 'pending'
    and invitation.delivery_state = 'sent'
    and invitation.expires_at > pg_catalog.now()
  order by invitation.created_at, invitation.id
  limit 1;

  if found then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        selected_invitation.organization_id::text
          || ':' || actor_email_normalized,
        0
      )
    );

    select invitation.*
    into selected_invitation
    from public.organization_invitations invitation
    where invitation.organization_id =
        selected_invitation.organization_id
      and invitation.email_normalized = actor_email_normalized
      and invitation.status = 'pending'
      and invitation.delivery_state = 'sent'
      and invitation.expires_at > pg_catalog.now()
    order by invitation.created_at, invitation.id
    limit 1
    for update;
  end if;

  if not found then
    select invitation.organization_id
    into previously_accepted_organization_id
    from public.organization_invitations invitation
    where invitation.accepted_user_id = actor_user_id
      and invitation.status = 'accepted'
    order by
      invitation.accepted_at nulls last,
      invitation.created_at,
      invitation.id
    limit 1;

    if found then
      return previously_accepted_organization_id;
    end if;

    raise exception using
      errcode = 'P0001',
      message = 'no pending invitation found';
  end if;

  if exists (
    select 1
    from public.organization_memberships membership
    where membership.organization_id = selected_invitation.organization_id
      and membership.user_id = actor_user_id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'membership already exists';
  end if;

  insert into public.organization_memberships (
    organization_id,
    user_id,
    status
  )
  values (
    selected_invitation.organization_id,
    actor_user_id,
    'active'
  )
  returning * into accepted_membership;

  insert into public.membership_roles (
    organization_id,
    membership_id,
    role
  )
  select
    selected_invitation.organization_id,
    accepted_membership.id,
    requested_role
  from pg_catalog.unnest(
    selected_invitation.roles
  ) as requested_roles(requested_role)
  on conflict (membership_id, role) do nothing;

  insert into public.team_staff (
    organization_id,
    team_id,
    membership_id
  )
  select
    selected_invitation.organization_id,
    invitation_team.team_id,
    accepted_membership.id
  from public.organization_invitation_teams invitation_team
  where invitation_team.organization_id =
      selected_invitation.organization_id
    and invitation_team.invitation_id = selected_invitation.id
  on conflict (organization_id, team_id, membership_id) do nothing;

  update public.organization_invitations
  set
    status = 'accepted',
    accepted_user_id = actor_user_id,
    accepted_at = pg_catalog.now()
  where id = selected_invitation.id;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id,
    metadata
  )
  values (
    selected_invitation.organization_id,
    actor_user_id,
    'member.invitation_accepted',
    'membership',
    accepted_membership.id::text,
    pg_catalog.jsonb_build_object(
      'invitation_id',
      selected_invitation.id
    )
  );

  return selected_invitation.organization_id;
end;
$$;

revoke execute on function public.claim_invitation_delivery(
  uuid,
  text,
  public.organization_role[],
  uuid[],
  uuid,
  timestamptz
) from public, anon, authenticated;
revoke execute on function public.begin_invitation_sending(uuid, uuid)
from public, anon, authenticated;
revoke execute on function public.finalize_invitation_delivery(
  uuid,
  uuid,
  text
) from public, anon, authenticated;
revoke execute on function public.fail_invitation_delivery(uuid, uuid)
from public, anon, authenticated;

grant execute on function public.claim_invitation_delivery(
  uuid,
  text,
  public.organization_role[],
  uuid[],
  uuid,
  timestamptz
) to service_role;
grant execute on function public.begin_invitation_sending(uuid, uuid)
to service_role;
grant execute on function public.finalize_invitation_delivery(
  uuid,
  uuid,
  text
) to service_role;
grant execute on function public.fail_invitation_delivery(uuid, uuid)
to service_role;
