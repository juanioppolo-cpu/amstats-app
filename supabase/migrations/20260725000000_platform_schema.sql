create extension if not exists pgcrypto;
create schema if not exists app_private;

create type public.organization_status as enum ('active', 'suspended');
create type public.membership_status as enum ('invited', 'active', 'suspended', 'left');
create type public.organization_role as enum (
  'owner',
  'coach',
  'medical',
  'nutritionist',
  'analyst',
  'player'
);
create type public.sport_type as enum ('rugby', 'hockey');

create function app_private.organization_roles_are_unique(
  roles public.organization_role[]
)
returns boolean
language sql
immutable
strict
security invoker
set search_path = ''
as $$
  select pg_catalog.count(*) = pg_catalog.count(distinct role_value)
  from pg_catalog.unnest(roles) as role_values(role_value);
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 120),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 160),
  slug text not null unique check (slug = lower(slug)),
  status public.organization_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status public.membership_status not null default 'invited',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organization_memberships_org_user_key unique (organization_id, user_id),
  unique (organization_id, id)
);

create table public.membership_roles (
  organization_id uuid not null,
  membership_id uuid not null,
  role public.organization_role not null,
  created_at timestamptz not null default now(),
  primary key (membership_id, role),
  foreign key (organization_id, membership_id)
    references public.organization_memberships(organization_id, id)
    on delete cascade
);

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email_normalized text not null check (email_normalized = lower(email_normalized)),
  roles public.organization_role[] not null
    constraint organization_invitations_roles_valid
    check (
      cardinality(roles) > 0
      and app_private.organization_roles_are_unique(roles)
    ),
  status text not null check (status in ('pending', 'accepted', 'revoked', 'expired')),
  provider_invitation_id text,
  invited_by uuid not null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organization_id, invited_by)
    references public.organization_memberships(organization_id, user_id)
);

create unique index organization_invitations_one_pending
  on public.organization_invitations (organization_id, email_normalized)
  where status = 'pending';
create index organization_invitations_org_invited_by_idx
  on public.organization_invitations (organization_id, invited_by);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  normalized_name text generated always as (lower(trim(name))) stored,
  sport public.sport_type not null,
  category text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, normalized_name)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 160),
  date_of_birth date,
  sport public.sport_type not null,
  position text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table public.player_accounts (
  organization_id uuid not null,
  player_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, player_id),
  unique (organization_id, user_id),
  foreign key (organization_id, player_id)
    references public.players(organization_id, id)
    on delete cascade,
  foreign key (organization_id, user_id)
    references public.organization_memberships(organization_id, user_id)
    on delete cascade
);

create table public.team_players (
  organization_id uuid not null,
  team_id uuid not null,
  player_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, team_id, player_id),
  foreign key (organization_id, team_id)
    references public.teams(organization_id, id)
    on delete cascade,
  foreign key (organization_id, player_id)
    references public.players(organization_id, id)
    on delete cascade
);

create table public.team_staff (
  organization_id uuid not null,
  team_id uuid not null,
  membership_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, team_id, membership_id),
  foreign key (organization_id, team_id)
    references public.teams(organization_id, id)
    on delete cascade,
  foreign key (organization_id, membership_id)
    references public.organization_memberships(organization_id, id)
    on delete cascade
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id),
  actor_user_id uuid,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (organization_id, actor_user_id)
    references public.organization_memberships(organization_id, user_id)
);

create index organization_memberships_user_status_idx
  on public.organization_memberships (user_id, status);
create index membership_roles_org_membership_idx
  on public.membership_roles (organization_id, membership_id);
create index membership_roles_org_role_idx
  on public.membership_roles (organization_id, role);
create index players_org_active_idx
  on public.players (organization_id, active);
create index teams_org_active_idx
  on public.teams (organization_id, active);
create index team_players_org_player_idx
  on public.team_players (organization_id, player_id);
create index team_staff_org_membership_idx
  on public.team_staff (organization_id, membership_id);
create index audit_log_org_created_idx
  on public.audit_log (organization_id, created_at desc);
create index audit_log_org_actor_user_idx
  on public.audit_log (organization_id, actor_user_id)
  where actor_user_id is not null;

create function app_private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function app_private.set_updated_at();

create trigger organizations_set_updated_at
before update on public.organizations
for each row execute function app_private.set_updated_at();

create trigger organization_memberships_set_updated_at
before update on public.organization_memberships
for each row execute function app_private.set_updated_at();

create trigger teams_set_updated_at
before update on public.teams
for each row execute function app_private.set_updated_at();

create trigger players_set_updated_at
before update on public.players
for each row execute function app_private.set_updated_at();
