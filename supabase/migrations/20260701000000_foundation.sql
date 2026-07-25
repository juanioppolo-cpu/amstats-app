-- =========================================================
-- MIGRATION 0001: Foundation (orgs, teams, players, profiles, RLS)
-- Sports Performance SaaS — Rugby & Hockey clubs
-- =========================================================

-- -------------------------------------------------
-- Extensions
-- -------------------------------------------------
create extension if not exists "pgcrypto";

-- -------------------------------------------------
-- Enums
-- -------------------------------------------------
create type public.user_role as enum (
  'owner',        -- club admin, full access
  'coach',        -- physical prep / team management
  'medical',      -- injuries, medical availability
  'nutritionist', -- nutrition module
  'analyst',      -- match stats + video tagging
  'player'        -- read-only, own data
);

create type public.sport_type as enum ('rugby', 'hockey');

-- -------------------------------------------------
-- organizations (clubs)
-- -------------------------------------------------
create table public.organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  sports      public.sport_type[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- -------------------------------------------------
-- profiles (1:1 with auth.users, scoped to one org)
-- -------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  full_name       text,
  role            public.user_role not null default 'coach',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Auto-create a profile row when a new auth user signs up.
-- Org assignment + role happen afterwards via an invite-acceptance flow (built later).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -------------------------------------------------
-- teams (categories within a club: "Primera", "M19", "Hockey Femenino", etc.)
-- -------------------------------------------------
create table public.teams (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name            text not null,
  sport           public.sport_type not null,
  category        text,               -- e.g. "M19", "Primera", "Intermedia"
  created_at      timestamptz not null default now()
);

-- -------------------------------------------------
-- players
-- -------------------------------------------------
create table public.players (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name       text not null,
  date_of_birth   date,
  sport           public.sport_type not null,
  position        text,
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- players <-> teams (many-to-many: a player can belong to more than one category)
create table public.player_teams (
  player_id  uuid not null references public.players(id) on delete cascade,
  team_id    uuid not null references public.teams(id) on delete cascade,
  primary key (player_id, team_id)
);

-- -------------------------------------------------
-- Helper functions for RLS (avoid recursive policy lookups)
-- -------------------------------------------------
create or replace function public.current_org_id()
returns uuid
language sql
security definer
stable
set search_path = public
as $$
  select organization_id from public.profiles where id = auth.uid()
$$;

create or replace function public.current_role()
returns public.user_role
language sql
security definer
stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid()
$$;

-- -------------------------------------------------
-- Indexes
-- -------------------------------------------------
create index idx_teams_org on public.teams(organization_id);
create index idx_players_org on public.players(organization_id);
create index idx_player_teams_team on public.player_teams(team_id);
create index idx_profiles_org on public.profiles(organization_id);

-- -------------------------------------------------
-- Row Level Security
-- -------------------------------------------------
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.player_teams enable row level security;

-- organizations: members can see their own org
create policy "org_select_own"
  on public.organizations for select
  using (id = public.current_org_id());

-- organizations: only owners can update org settings
create policy "org_update_owner"
  on public.organizations for update
  using (id = public.current_org_id() and public.current_role() = 'owner');

-- profiles: users can see other profiles in their own org
create policy "profiles_select_same_org"
  on public.profiles for select
  using (organization_id = public.current_org_id());

-- profiles: users can update their own profile
create policy "profiles_update_self"
  on public.profiles for update
  using (id = auth.uid());

-- teams: standard org-scoped CRUD, write restricted to owner/coach
create policy "teams_select"
  on public.teams for select
  using (organization_id = public.current_org_id());

create policy "teams_write"
  on public.teams for all
  using (organization_id = public.current_org_id() and public.current_role() in ('owner', 'coach'))
  with check (organization_id = public.current_org_id() and public.current_role() in ('owner', 'coach'));

-- players: readable by anyone in the org; writable by owner/coach
create policy "players_select"
  on public.players for select
  using (organization_id = public.current_org_id());

create policy "players_write"
  on public.players for all
  using (organization_id = public.current_org_id() and public.current_role() in ('owner', 'coach'))
  with check (organization_id = public.current_org_id() and public.current_role() in ('owner', 'coach'));

-- player_teams: scoped through the player's org
create policy "player_teams_select"
  on public.player_teams for select
  using (
    exists (
      select 1 from public.players p
      where p.id = player_teams.player_id
      and p.organization_id = public.current_org_id()
    )
  );

create policy "player_teams_write"
  on public.player_teams for all
  using (
    public.current_role() in ('owner', 'coach')
    and exists (
      select 1 from public.players p
      where p.id = player_teams.player_id
      and p.organization_id = public.current_org_id()
    )
  )
  with check (
    public.current_role() in ('owner', 'coach')
    and exists (
      select 1 from public.players p
      where p.id = player_teams.player_id
      and p.organization_id = public.current_org_id()
    )
  );
