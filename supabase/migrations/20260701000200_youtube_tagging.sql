-- =========================================================
-- MIGRATION 0003: Rugby & Hockey Video Tagging Entities
-- Sports Performance SaaS
-- =========================================================

-- 1. Matches Table
create table if not exists public.matches (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null references public.organizations(id) on delete cascade,
  team_id             uuid not null references public.teams(id) on delete cascade,
  opponent            text not null,
  date                date not null,
  competition         text not null,
  youtube_video_url   text not null,
  youtube_video_id    text not null,
  created_at          timestamptz not null default now()
);

-- 2. Tagging Templates Table
create table if not exists public.tagging_templates (
  id                  uuid primary key default gen_random_uuid(),
  club_id             uuid not null references public.organizations(id) on delete cascade,
  team_id             uuid references public.teams(id) on delete cascade, -- nullable for club-wide templates
  name                text not null,
  sport               public.sport_type not null,
  is_default          boolean not null default false,
  created_at          timestamptz not null default now()
);

-- 3. Tag Button Groups Table
create table if not exists public.tag_button_groups (
  id                  uuid primary key default gen_random_uuid(),
  template_id         uuid not null references public.tagging_templates(id) on delete cascade,
  name                text not null,
  order_index         integer not null default 0
);

-- 4. Tag Buttons Table
create table if not exists public.tag_buttons (
  id                  uuid primary key default gen_random_uuid(),
  group_id            uuid not null references public.tag_button_groups(id) on delete cascade,
  name                text not null,
  action_type         text not null,
  stat_category       text not null,
  stat_value          text,
  result_type         text,
  requires_player     boolean not null default false,
  requires_team       boolean not null default false,
  keyboard_shortcut   text,
  color               text,
  clip_start_offset   integer not null default 5,
  clip_end_offset     integer not null default 10,
  order_index         integer not null default 0
);

-- 5. Video Events Table
create table if not exists public.video_events (
  id                  uuid primary key default gen_random_uuid(),
  match_id            uuid not null references public.matches(id) on delete cascade,
  youtube_video_id    text not null,
  timestamp_seconds   integer not null,
  clip_start_seconds  integer not null,
  clip_end_seconds    integer not null,
  player_id           uuid references public.players(id) on delete set null,
  team_id             uuid references public.teams(id) on delete cascade,
  button_id           uuid references public.tag_buttons(id) on delete set null,
  action_type         text not null,
  stat_category       text not null,
  stat_value          text,
  result              text,
  notes               text,
  created_by          uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now()
);

-- -------------------------------------------------
-- Indexes
-- -------------------------------------------------
create index if not exists idx_matches_org on public.matches(organization_id);
create index if not exists idx_matches_team on public.matches(team_id);

create index if not exists idx_templates_club on public.tagging_templates(club_id);
create index if not exists idx_templates_team on public.tagging_templates(team_id);

create index if not exists idx_button_groups_template on public.tag_button_groups(template_id);
create index if not exists idx_buttons_group on public.tag_buttons(group_id);

create index if not exists idx_video_events_match on public.video_events(match_id);
create index if not exists idx_video_events_player on public.video_events(player_id);
create index if not exists idx_video_events_team on public.video_events(team_id);

-- -------------------------------------------------
-- Enable Row Level Security (RLS)
-- -------------------------------------------------
alter table public.matches enable row level security;
alter table public.tagging_templates enable row level security;
alter table public.tag_button_groups enable row level security;
alter table public.tag_buttons enable row level security;
alter table public.video_events enable row level security;

-- -------------------------------------------------
-- RLS Policies
-- -------------------------------------------------

-- Matches Policies
create policy "matches_select"
  on public.matches for select
  using (organization_id = public.current_org_id());

create policy "matches_write"
  on public.matches for all
  using (
    organization_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach', 'analyst')
  )
  with check (
    organization_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach', 'analyst')
  );

-- Tagging Templates Policies
create policy "tagging_templates_select"
  on public.tagging_templates for select
  using (club_id = public.current_org_id());

create policy "tagging_templates_write"
  on public.tagging_templates for all
  using (
    club_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach', 'analyst')
  )
  with check (
    club_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach', 'analyst')
  );

-- Tag Button Groups Policies
create policy "tag_button_groups_select"
  on public.tag_button_groups for select
  using (
    exists (
      select 1 from public.tagging_templates t
      where t.id = tag_button_groups.template_id
      and t.club_id = public.current_org_id()
    )
  );

create policy "tag_button_groups_write"
  on public.tag_button_groups for all
  using (
    exists (
      select 1 from public.tagging_templates t
      where t.id = tag_button_groups.template_id
      and t.club_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  )
  with check (
    exists (
      select 1 from public.tagging_templates t
      where t.id = tag_button_groups.template_id
      and t.club_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  );

-- Tag Buttons Policies
create policy "tag_buttons_select"
  on public.tag_buttons for select
  using (
    exists (
      select 1 from public.tag_button_groups g
      join public.tagging_templates t on g.template_id = t.id
      where g.id = tag_buttons.group_id
      and t.club_id = public.current_org_id()
    )
  );

create policy "tag_buttons_write"
  on public.tag_buttons for all
  using (
    exists (
      select 1 from public.tag_button_groups g
      join public.tagging_templates t on g.template_id = t.id
      where g.id = tag_buttons.group_id
      and t.club_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  )
  with check (
    exists (
      select 1 from public.tag_button_groups g
      join public.tagging_templates t on g.template_id = t.id
      where g.id = tag_buttons.group_id
      and t.club_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  );

-- Video Events Policies
create policy "video_events_select"
  on public.video_events for select
  using (
    exists (
      select 1 from public.matches m
      where m.id = video_events.match_id
      and m.organization_id = public.current_org_id()
    )
  );

create policy "video_events_write"
  on public.video_events for all
  using (
    exists (
      select 1 from public.matches m
      where m.id = video_events.match_id
      and m.organization_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  )
  with check (
    exists (
      select 1 from public.matches m
      where m.id = video_events.match_id
      and m.organization_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  );
