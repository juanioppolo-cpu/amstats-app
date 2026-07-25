alter table public.organization_invitations
add column accepted_user_id uuid references auth.users(id);

create index organization_invitations_pending_email_idx
on public.organization_invitations (
  email_normalized,
  expires_at,
  created_at
)
where status = 'pending';

create index organization_invitations_accepted_user_idx
on public.organization_invitations (
  accepted_user_id,
  accepted_at
)
where accepted_user_id is not null;

create or replace function public.create_player(
  target_organization_id uuid,
  player_full_name text,
  player_date_of_birth date,
  player_sport public.sport_type,
  player_position text
)
returns public.players
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  created_player public.players%rowtype;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner', 'coach']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'roster management permission required';
  end if;

  insert into public.players (
    organization_id,
    full_name,
    date_of_birth,
    sport,
    position
  )
  values (
    target_organization_id,
    player_full_name,
    player_date_of_birth,
    player_sport,
    player_position
  )
  returning * into created_player;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id
  )
  values (
    target_organization_id,
    actor_user_id,
    'player.created',
    'player',
    created_player.id::text
  );

  return created_player;
end;
$$;

create or replace function public.update_player(
  target_organization_id uuid,
  target_player_id uuid,
  player_full_name text,
  player_date_of_birth date,
  player_sport public.sport_type,
  player_position text
)
returns public.players
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  updated_player public.players%rowtype;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner', 'coach']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'roster management permission required';
  end if;

  update public.players
  set
    full_name = player_full_name,
    date_of_birth = player_date_of_birth,
    sport = player_sport,
    position = player_position
  where organization_id = target_organization_id
    and id = target_player_id
  returning * into updated_player;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'player not found';
  end if;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id
  )
  values (
    target_organization_id,
    actor_user_id,
    'player.updated',
    'player',
    updated_player.id::text
  );

  return updated_player;
end;
$$;

create or replace function public.archive_player(
  target_organization_id uuid,
  target_player_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  archived_player_id uuid;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner', 'coach']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'roster management permission required';
  end if;

  update public.players
  set active = false
  where organization_id = target_organization_id
    and id = target_player_id
  returning id into archived_player_id;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'player not found';
  end if;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id
  )
  values (
    target_organization_id,
    actor_user_id,
    'player.archived',
    'player',
    archived_player_id::text
  );
end;
$$;

create or replace function public.create_team(
  target_organization_id uuid,
  team_name text,
  team_sport public.sport_type,
  team_category text
)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  created_team public.teams%rowtype;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner', 'coach']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'roster management permission required';
  end if;

  insert into public.teams (
    organization_id,
    name,
    sport,
    category
  )
  values (
    target_organization_id,
    team_name,
    team_sport,
    team_category
  )
  returning * into created_team;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id
  )
  values (
    target_organization_id,
    actor_user_id,
    'team.created',
    'team',
    created_team.id::text
  );

  return created_team;
end;
$$;

create or replace function public.assign_player_to_team(
  target_organization_id uuid,
  target_team_id uuid,
  target_player_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner', 'coach']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'roster management permission required';
  end if;

  insert into public.team_players (
    organization_id,
    team_id,
    player_id
  )
  values (
    target_organization_id,
    target_team_id,
    target_player_id
  );

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id,
    metadata
  )
  values (
    target_organization_id,
    actor_user_id,
    'team.player_assigned',
    'team_player',
    target_player_id::text,
    pg_catalog.jsonb_build_object('team_id', target_team_id)
  );
end;
$$;

create or replace function public.update_organization(
  target_organization_id uuid,
  organization_name text,
  organization_slug text
)
returns public.organizations
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  updated_organization public.organizations%rowtype;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'organization owner permission required';
  end if;

  update public.organizations
  set
    name = organization_name,
    slug = organization_slug
  where id = target_organization_id
  returning * into updated_organization;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'organization not found';
  end if;

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id
  )
  values (
    target_organization_id,
    actor_user_id,
    'organization.updated',
    'organization',
    updated_organization.id::text
  );

  return updated_organization;
end;
$$;

create or replace function public.set_membership_roles(
  target_organization_id uuid,
  target_membership_id uuid,
  assigned_roles public.organization_role[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  organization_status public.organization_status;
  target_user_id uuid;
  target_membership_status public.membership_status;
  target_had_owner boolean;
  active_owner_count bigint;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'organization owner permission required';
  end if;

  if assigned_roles is null
    or pg_catalog.cardinality(assigned_roles) = 0 then
    raise exception using
      errcode = 'P0001',
      message = 'at least one role is required';
  end if;

  if pg_catalog.array_position(assigned_roles, null) is not null
    or not app_private.organization_roles_are_unique(assigned_roles) then
    raise exception using
      errcode = 'P0001',
      message = 'roles must be non-null and unique';
  end if;

  select organization.status
  into organization_status
  from public.organizations organization
  where organization.id = target_organization_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'organization not found';
  end if;

  select
    membership.user_id,
    membership.status,
    exists (
      select 1
      from public.membership_roles assigned
      where assigned.organization_id = membership.organization_id
        and assigned.membership_id = membership.id
        and assigned.role = 'owner'
    )
  into target_user_id, target_membership_status, target_had_owner
  from public.organization_memberships membership
  where membership.organization_id = target_organization_id
    and membership.id = target_membership_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'membership not found';
  end if;

  if organization_status = 'active'
    and target_membership_status = 'active'
    and target_had_owner
    and not ('owner' = any(assigned_roles)) then
    select pg_catalog.count(distinct membership.id)
    into active_owner_count
    from public.organization_memberships membership
    join public.membership_roles assigned
      on assigned.organization_id = membership.organization_id
     and assigned.membership_id = membership.id
    where membership.organization_id = target_organization_id
      and membership.status = 'active'
      and assigned.role = 'owner';

    if active_owner_count <= 1 then
      raise exception using
        errcode = 'P0001',
        message = 'cannot remove the last active owner';
    end if;
  end if;

  if target_user_id = actor_user_id then
    raise exception using
      errcode = 'P0001',
      message = 'cannot change your own roles';
  end if;

  delete from public.membership_roles
  where organization_id = target_organization_id
    and membership_id = target_membership_id;

  insert into public.membership_roles (
    organization_id,
    membership_id,
    role
  )
  select
    target_organization_id,
    target_membership_id,
    requested_role
  from pg_catalog.unnest(assigned_roles) as requested_roles(requested_role);

  insert into public.audit_log (
    organization_id,
    actor_user_id,
    action,
    target_type,
    target_id,
    metadata
  )
  values (
    target_organization_id,
    actor_user_id,
    'member.roles_set',
    'membership',
    target_membership_id::text,
    pg_catalog.jsonb_build_object(
      'roles',
      pg_catalog.to_jsonb(assigned_roles)
    )
  );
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
    and invitation.expires_at > pg_catalog.now()
  order by invitation.created_at, invitation.id
  limit 1
  for update;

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
  on conflict (organization_id, user_id)
  do update
  set
    status = 'active',
    updated_at = pg_catalog.now()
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

create or replace function app_private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_display_name text;
begin
  profile_display_name := pg_catalog.left(
    coalesce(
      nullif(
        pg_catalog.btrim(new.raw_user_meta_data ->> 'display_name'),
        ''
      ),
      nullif(
        pg_catalog.split_part(
          coalesce(new.email, ''),
          '@',
          1
        ),
        ''
      ),
      'User'
    ),
    120
  );

  insert into public.profiles (id, display_name)
  values (new.id, profile_display_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger auth_user_create_profile
after insert on auth.users
for each row
execute function app_private.handle_new_auth_user();

revoke execute on function public.create_player(
  uuid,
  text,
  date,
  public.sport_type,
  text
)
from public, anon;
revoke execute on function public.update_player(
  uuid,
  uuid,
  text,
  date,
  public.sport_type,
  text
)
from public, anon;
revoke execute on function public.archive_player(uuid, uuid)
from public, anon;
revoke execute on function public.create_team(
  uuid,
  text,
  public.sport_type,
  text
)
from public, anon;
revoke execute on function public.assign_player_to_team(uuid, uuid, uuid)
from public, anon;
revoke execute on function public.update_organization(uuid, text, text)
from public, anon;
revoke execute on function public.set_membership_roles(
  uuid,
  uuid,
  public.organization_role[]
)
from public, anon;
revoke execute on function public.accept_invitation()
from public, anon;

grant execute on function public.create_player(
  uuid,
  text,
  date,
  public.sport_type,
  text
)
to authenticated;
grant execute on function public.update_player(
  uuid,
  uuid,
  text,
  date,
  public.sport_type,
  text
)
to authenticated;
grant execute on function public.archive_player(uuid, uuid)
to authenticated;
grant execute on function public.create_team(
  uuid,
  text,
  public.sport_type,
  text
)
to authenticated;
grant execute on function public.assign_player_to_team(uuid, uuid, uuid)
to authenticated;
grant execute on function public.update_organization(uuid, text, text)
to authenticated;
grant execute on function public.set_membership_roles(
  uuid,
  uuid,
  public.organization_role[]
)
to authenticated;
grant execute on function public.accept_invitation()
to authenticated;

revoke execute on function app_private.handle_new_auth_user()
from public, anon, authenticated, service_role;
