-- =========================================================
-- MIGRATION: Game Sequences Analysis Module
-- Sports Performance SaaS
-- =========================================================

-- 1. Modify existing matches table to make YouTube columns nullable (as we use matches for offline game sequences too)
alter table public.matches alter column youtube_video_url drop not null;
alter table public.matches alter column youtube_video_id drop not null;

-- 2. Add round (ronda) and result (resultado) columns to matches table
alter table public.matches add column if not exists ronda text;
alter table public.matches add column if not exists resultado text check (resultado in ('Ganado', 'Perdido'));

-- 3. Create game_sequences table
create table if not exists public.game_sequences (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  seq_number int not null,
  duration_seconds int not null check (duration_seconds > 0),
  created_at timestamptz default now()
);

-- 4. Create Indexes
create index if not exists idx_game_sequences_match on public.game_sequences(match_id);

-- 5. Enable Row Level Security (RLS)
alter table public.game_sequences enable row level security;

-- 6. RLS Policies
create policy "game_sequences_select"
  on public.game_sequences for select
  using (
    exists (
      select 1 from public.matches m
      where m.id = game_sequences.match_id
      and m.organization_id = public.current_org_id()
    )
  );

create policy "game_sequences_write"
  on public.game_sequences for all
  using (
    exists (
      select 1 from public.matches m
      where m.id = game_sequences.match_id
      and m.organization_id = public.current_org_id()
    )
    and public.current_role() in ('owner', 'coach', 'analyst')
  )
  with check (
    exists (
      select 1 from public.matches m
      where m.id = game_sequences.match_id
      and m.organization_id = public.current_org_id()
    )
    and public.current_role() in ('owner', 'coach', 'analyst')
  );
