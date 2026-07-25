-- =========================================================
-- MIGRATION 20260710000000: Dynamic Event Forms Engine
-- Sports Performance SaaS — Rugby & Hockey clubs
-- =========================================================

-- 1. Plantillas de Formularios Dinámicos
create table if not exists public.form_templates (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name            text not null,
  description     text,
  sport           public.sport_type, -- nulo para todo el club, o específico
  fields          jsonb not null default '[]'::jsonb, -- Estructura de campos
  permissions     jsonb not null default '{"view_roles": ["owner", "coach", "medical", "nutritionist", "player"], "write_roles": ["owner", "coach", "medical", "nutritionist"]}'::jsonb,
  version         integer not null default 1,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- 2. Respuestas a Formularios (Submissions)
create table if not exists public.form_responses (
  id                uuid primary key default gen_random_uuid(),
  template_id       uuid not null references public.form_templates(id) on delete cascade,
  player_id         uuid not null references public.players(id) on delete cascade,
  submitted_by      uuid references public.profiles(id) on delete set null,
  timestamp         timestamptz not null default now(),
  values            jsonb not null default '{}'::jsonb, -- Valores dinámicos
  template_version  integer not null,
  created_at        timestamptz not null default now()
);

-- 3. Estado de Return to Play (RTP) para Lesionados
create table if not exists public.player_rtp_status (
  id                uuid primary key default gen_random_uuid(),
  player_id         uuid not null references public.players(id) on delete cascade,
  current_stage     integer not null default 1, -- 1 a 5
  checklist         jsonb not null default '{}'::jsonb, -- Respuestas por etapa
  approved_by       uuid references public.profiles(id) on delete set null,
  updated_at        timestamptz not null default now()
);

-- 4. Registro de Alertas (Umbrales superados)
create table if not exists public.alerts_log (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references public.organizations(id) on delete cascade,
  player_id         uuid not null references public.players(id) on delete cascade,
  response_id       uuid not null references public.form_responses(id) on delete cascade,
  message           text not null,
  resolved          boolean not null default false,
  created_at        timestamptz not null default now()
);

-- -------------------------------------------------
-- Indexes
-- -------------------------------------------------
create index if not exists idx_form_templates_org on public.form_templates(organization_id);
create index if not exists idx_form_responses_template on public.form_responses(template_id);
create index if not exists idx_form_responses_player on public.form_responses(player_id);
create index if not exists idx_form_responses_timestamp on public.form_responses(timestamp desc);
create index if not exists idx_player_rtp_player on public.player_rtp_status(player_id);
create index if not exists idx_alerts_log_org on public.alerts_log(organization_id);
create index if not exists idx_alerts_log_player on public.alerts_log(player_id);

-- -------------------------------------------------
-- Row Level Security (RLS)
-- -------------------------------------------------
alter table public.form_templates enable row level security;
alter table public.form_responses enable row level security;
alter table public.player_rtp_status enable row level security;
alter table public.alerts_log enable row level security;

-- Templates Policies
create policy "form_templates_select"
  on public.form_templates for select
  using (
    organization_id = public.current_org_id()
    and (
      permissions->'view_roles' ? public.current_role()::text
      or public.current_role() = 'owner'
    )
  );

create policy "form_templates_write"
  on public.form_templates for all
  using (
    organization_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach')
  )
  with check (
    organization_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach')
  );

-- Responses Policies
create policy "form_responses_select"
  on public.form_responses for select
  using (
    exists (
      select 1 from public.form_templates t
      where t.id = form_responses.template_id
      and t.organization_id = public.current_org_id()
      and (
        t.permissions->'view_roles' ? public.current_role()::text
        or (
          public.current_role() = 'player'
          and form_responses.player_id = auth.uid()
        )
      )
    )
  );

create policy "form_responses_write"
  on public.form_responses for all
  using (
    exists (
      select 1 from public.form_templates t
      where t.id = form_responses.template_id
      and t.organization_id = public.current_org_id()
      and (
        t.permissions->'write_roles' ? public.current_role()::text
        or (
          public.current_role() = 'player'
          and form_responses.player_id = auth.uid()
        )
      )
    )
  )
  with check (
    exists (
      select 1 from public.form_templates t
      where t.id = form_responses.template_id
      and t.organization_id = public.current_org_id()
      and (
        t.permissions->'write_roles' ? public.current_role()::text
        or (
          public.current_role() = 'player'
          and form_responses.player_id = auth.uid()
        )
      )
    )
  );

-- RTP Policies
create policy "player_rtp_status_select"
  on public.player_rtp_status for select
  using (
    exists (
      select 1 from public.players p
      where p.id = player_rtp_status.player_id
      and p.organization_id = public.current_org_id()
    )
  );

create policy "player_rtp_status_write"
  on public.player_rtp_status for all
  using (
    public.current_role() in ('owner', 'coach', 'medical')
    and exists (
      select 1 from public.players p
      where p.id = player_rtp_status.player_id
      and p.organization_id = public.current_org_id()
    )
  )
  with check (
    public.current_role() in ('owner', 'coach', 'medical')
    and exists (
      select 1 from public.players p
      where p.id = player_rtp_status.player_id
      and p.organization_id = public.current_org_id()
    )
  );

-- Alerts Policies
create policy "alerts_log_select"
  on public.alerts_log for select
  using (
    organization_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach', 'medical', 'nutritionist')
  );

create policy "alerts_log_write"
  on public.alerts_log for all
  using (
    organization_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach', 'medical', 'nutritionist')
  )
  with check (
    organization_id = public.current_org_id()
    and public.current_role() in ('owner', 'coach', 'medical', 'nutritionist')
  );
