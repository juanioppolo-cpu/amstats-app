-- =========================================================
-- MIGRATION 0002: Video Tagging module
-- Sports Performance SaaS — Rugby & Hockey clubs
-- =========================================================

-- Create video_tags table
create table if not exists public.video_tags (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  team_id           uuid not null references public.teams(id) on delete cascade,
  youtube_video_id  text not null,
  timestamp         integer not null, -- in seconds from start
  event_type        text not null,     -- e.g. "Tackle", "Goal", "Scrum", "Penalty Corner"
  description       text,
  player_id         uuid references public.players(id) on delete set null, -- optional linked player
  created_at        timestamptz not null default now()
);

-- Indexes for performance
create index idx_video_tags_org on public.video_tags(organization_id);
create index idx_video_tags_team on public.video_tags(team_id);
create index idx_video_tags_video on public.video_tags(youtube_video_id);

-- Enable RLS
alter table public.video_tags enable row level security;

-- Row Level Security Policies
create policy "video_tags_select"
  on public.video_tags for select
  using (organization_id = public.current_org_id());

create policy "video_tags_write"
  on public.video_tags for all
  using (
    organization_id = public.current_org_id() 
    and public.current_role() in ('owner', 'coach', 'analyst')
  )
  with check (
    organization_id = public.current_org_id() 
    and public.current_role() in ('owner', 'coach', 'analyst')
  );
