-- =========================================================
-- MIGRATION 0004: Sportscode-Inspired Tagging System
-- Sports Performance SaaS
-- =========================================================

-- 1. Alter Tag Buttons Table to support advanced types
alter table public.tag_buttons 
  add column if not exists button_type text not null default 'event',
  add column if not exists requires_result boolean not null default false,
  add column if not exists label_group text,
  add column if not exists label_value text,
  add column if not exists label_behavior text;

-- 2. Alter Video Events Table to support Zone mapping
alter table public.video_events
  add column if not exists zone text;

-- 3. Create Event Labels Table
create table if not exists public.event_labels (
  id                  uuid primary key default gen_random_uuid(),
  event_id            uuid not null references public.video_events(id) on delete cascade,
  label_group         text not null,
  label_value         text not null,
  created_at          timestamptz not null default now()
);

-- 4. Create Indexes
create index if not exists idx_event_labels_event on public.event_labels(event_id);
create index if not exists idx_event_labels_group_value on public.event_labels(label_group, label_value);

-- 5. Enable Row Level Security
alter table public.event_labels enable row level security;

-- 6. RLS Policies
create policy "event_labels_select"
  on public.event_labels for select
  using (
    exists (
      select 1 from public.video_events e
      join public.matches m on e.match_id = m.id
      where e.id = event_labels.event_id
      and m.organization_id = public.current_org_id()
    )
  );

create policy "event_labels_write"
  on public.event_labels for all
  using (
    exists (
      select 1 from public.video_events e
      join public.matches m on e.match_id = m.id
      where e.id = event_labels.event_id
      and m.organization_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  )
  with check (
    exists (
      select 1 from public.video_events e
      join public.matches m on e.match_id = m.id
      where e.id = event_labels.event_id
      and m.organization_id = public.current_org_id()
      and public.current_role() in ('owner', 'coach', 'analyst')
    )
  );
