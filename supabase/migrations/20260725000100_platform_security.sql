create or replace function app_private.is_active_member(
  target_organization_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
  );
$$;

create or replace function app_private.has_org_role(
  target_organization_id uuid,
  allowed_roles public.organization_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships membership
    join public.membership_roles assigned
      on assigned.organization_id = membership.organization_id
     and assigned.membership_id = membership.id
    where membership.organization_id = target_organization_id
      and membership.user_id = (select auth.uid())
      and membership.status = 'active'
      and assigned.role = any(allowed_roles)
  );
$$;

create or replace function app_private.is_linked_player(
  target_organization_id uuid,
  target_player_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.player_accounts account
    join public.organization_memberships membership
      on membership.organization_id = account.organization_id
     and membership.user_id = account.user_id
    where account.organization_id = target_organization_id
      and account.player_id = target_player_id
      and account.user_id = (select auth.uid())
      and membership.status = 'active'
  );
$$;

create or replace function app_private.shares_active_organization(
  target_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_memberships caller
    join public.organization_memberships target
      on target.organization_id = caller.organization_id
    where caller.user_id = (select auth.uid())
      and caller.status = 'active'
      and target.user_id = target_user_id
      and target.status = 'active'
  );
$$;

revoke all on schema app_private from public, anon;
grant usage on schema app_private to authenticated;

revoke execute on all functions in schema app_private
from public, anon, authenticated;

grant execute on function app_private.is_active_member(uuid)
to authenticated;
grant execute on function app_private.has_org_role(
  uuid,
  public.organization_role[]
)
to authenticated;
grant execute on function app_private.is_linked_player(uuid, uuid)
to authenticated;
grant execute on function app_private.shares_active_organization(uuid)
to authenticated;

revoke all on table
  public.profiles,
  public.organizations,
  public.organization_memberships,
  public.membership_roles,
  public.organization_invitations,
  public.teams,
  public.players,
  public.player_accounts,
  public.team_players,
  public.team_staff,
  public.audit_log
from public, anon, authenticated;

revoke all on sequence public.audit_log_id_seq
from public, anon, authenticated;

grant select, update (display_name, avatar_url)
on public.profiles
to authenticated;
grant select on public.organizations to authenticated;
grant select on public.organization_memberships, public.membership_roles
to authenticated;
grant select on public.organization_invitations to authenticated;
grant select on public.teams, public.players to authenticated;
grant select on public.player_accounts, public.team_players, public.team_staff
to authenticated;
grant select on public.audit_log to authenticated;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_memberships enable row level security;
alter table public.membership_roles enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.player_accounts enable row level security;
alter table public.team_players enable row level security;
alter table public.team_staff enable row level security;
alter table public.audit_log enable row level security;

create policy profiles_select_shared_organization
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or (select app_private.shares_active_organization(id))
);

create policy profiles_update_own
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy organizations_select_active_member
on public.organizations
for select
to authenticated
using ((select app_private.is_active_member(id)));

create policy organizations_update_owner
on public.organizations
for update
to authenticated
using (
  (select app_private.has_org_role(
    id,
    array['owner']::public.organization_role[]
  ))
)
with check (
  (select app_private.has_org_role(
    id,
    array['owner']::public.organization_role[]
  ))
);

create policy organization_memberships_select_staff
on public.organization_memberships
for select
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array[
      'owner',
      'coach',
      'medical',
      'nutritionist',
      'analyst'
    ]::public.organization_role[]
  ))
);

create policy membership_roles_select_staff
on public.membership_roles
for select
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array[
      'owner',
      'coach',
      'medical',
      'nutritionist',
      'analyst'
    ]::public.organization_role[]
  ))
);

create policy organization_invitations_select_owner
on public.organization_invitations
for select
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner']::public.organization_role[]
  ))
);

create policy organization_invitations_insert_owner
on public.organization_invitations
for insert
to authenticated
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner']::public.organization_role[]
  ))
);

create policy organization_invitations_update_owner
on public.organization_invitations
for update
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner']::public.organization_role[]
  ))
)
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner']::public.organization_role[]
  ))
);

create policy organization_invitations_delete_owner
on public.organization_invitations
for delete
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner']::public.organization_role[]
  ))
);

create policy teams_select_active_member
on public.teams
for select
to authenticated
using ((select app_private.is_active_member(organization_id)));

create policy teams_insert_roster_manager
on public.teams
for insert
to authenticated
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy teams_update_roster_manager
on public.teams
for update
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
)
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy teams_delete_roster_manager
on public.teams
for delete
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy players_select_authorized_member
on public.players
for select
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array[
      'owner',
      'coach',
      'medical',
      'nutritionist',
      'analyst'
    ]::public.organization_role[]
  ))
  or (select app_private.is_linked_player(organization_id, id))
);

create policy players_insert_roster_manager
on public.players
for insert
to authenticated
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy players_update_roster_manager
on public.players
for update
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
)
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy players_delete_roster_manager
on public.players
for delete
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy player_accounts_select_active_member
on public.player_accounts
for select
to authenticated
using ((select app_private.is_active_member(organization_id)));

create policy player_accounts_insert_roster_manager
on public.player_accounts
for insert
to authenticated
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy player_accounts_update_roster_manager
on public.player_accounts
for update
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
)
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy player_accounts_delete_roster_manager
on public.player_accounts
for delete
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy team_players_select_active_member
on public.team_players
for select
to authenticated
using ((select app_private.is_active_member(organization_id)));

create policy team_players_insert_roster_manager
on public.team_players
for insert
to authenticated
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy team_players_update_roster_manager
on public.team_players
for update
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
)
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy team_players_delete_roster_manager
on public.team_players
for delete
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy team_staff_select_active_member
on public.team_staff
for select
to authenticated
using ((select app_private.is_active_member(organization_id)));

create policy team_staff_insert_roster_manager
on public.team_staff
for insert
to authenticated
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy team_staff_update_roster_manager
on public.team_staff
for update
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
)
with check (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy team_staff_delete_roster_manager
on public.team_staff
for delete
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner', 'coach']::public.organization_role[]
  ))
);

create policy audit_log_select_owner
on public.audit_log
for select
to authenticated
using (
  (select app_private.has_org_role(
    organization_id,
    array['owner']::public.organization_role[]
  ))
);

create view public.member_directory
with (security_invoker = true)
as
select
  membership.organization_id,
  membership.user_id,
  profile.display_name,
  coalesce(
    (
      select pg_catalog.array_agg(assigned.role order by assigned.role)
      from public.membership_roles assigned
      where assigned.organization_id = membership.organization_id
        and assigned.membership_id = membership.id
    ),
    '{}'::public.organization_role[]
  ) as active_roles,
  coalesce(
    (
      select pg_catalog.array_agg(
        distinct team.name
        order by team.name
      )
      from public.team_staff staff
      join public.teams team
        on team.organization_id = staff.organization_id
       and team.id = staff.team_id
      where staff.organization_id = membership.organization_id
        and staff.membership_id = membership.id
        and team.active
    ),
    '{}'::text[]
  ) as team_names
from public.organization_memberships membership
join public.profiles profile
  on profile.id = membership.user_id
where membership.status = 'active';

revoke all on public.member_directory
from public, anon, authenticated;
grant select on public.member_directory to authenticated;

revoke insert, update, delete on public.audit_log
from authenticated;
