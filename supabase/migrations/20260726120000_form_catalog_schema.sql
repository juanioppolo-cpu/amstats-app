create type public.form_domain as enum (
  'wellness',
  'nutrition',
  'medical',
  'physical',
  'attendance'
);

create table public.form_template_definitions (
  key text not null
    check (key ~ '^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$'),
  version integer not null check (version >= 1),
  domain public.form_domain not null,
  title text not null check (length(trim(title)) between 1 and 160),
  description text,
  fields jsonb not null
    check (
      jsonb_typeof(fields) = 'array'
      and jsonb_array_length(fields) > 0
    ),
  created_at timestamptz not null default now(),
  primary key (key, version),
  unique (key, version, domain)
);

create table public.organization_form_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null
    references public.organizations(id) on delete cascade,
  definition_key text not null,
  definition_version integer not null,
  domain public.form_domain not null,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'retired')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organization_form_templates_published_at_present
    check (status <> 'published' or published_at is not null),
  foreign key (definition_key, definition_version, domain)
    references public.form_template_definitions (key, version, domain),
  unique (organization_id, id),
  unique (organization_id, id, domain),
  unique (organization_id, definition_key)
);

create table public.form_responses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  organization_form_template_id uuid not null,
  domain public.form_domain not null,
  definition_key text not null,
  definition_version integer not null,
  player_id uuid not null,
  submitted_by_user_id uuid,
  recorded_at timestamptz not null default now(),
  answers jsonb not null default '{}'::jsonb
    check (jsonb_typeof(answers) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (organization_id, organization_form_template_id, domain)
    references public.organization_form_templates (organization_id, id, domain)
    on delete cascade,
  foreign key (organization_id, player_id)
    references public.players (organization_id, id)
    on delete cascade,
  foreign key (organization_id, submitted_by_user_id)
    references public.organization_memberships (organization_id, user_id),
  unique (organization_id, id)
);

create index organization_form_templates_org_status_idx
  on public.organization_form_templates (organization_id, status);
create index form_responses_org_domain_recorded_idx
  on public.form_responses (organization_id, domain, recorded_at desc);
create index form_responses_org_player_recorded_idx
  on public.form_responses (organization_id, player_id, recorded_at desc);
create index form_responses_org_template_idx
  on public.form_responses (organization_id, organization_form_template_id);

create trigger organization_form_templates_set_updated_at
before update on public.organization_form_templates
for each row execute function app_private.set_updated_at();

create trigger form_responses_set_updated_at
before update on public.form_responses
for each row execute function app_private.set_updated_at();

insert into public.form_template_definitions (
  key,
  version,
  domain,
  title,
  description,
  fields
)
values
  (
    'wellness.daily-checkin',
    1,
    'wellness',
    'Check-in diario de bienestar',
    'Percepción diaria de sueño, fatiga, dolor muscular, estrés y ánimo.',
    '[
      {"key": "sleep_quality", "label": "Calidad del sueño", "type": "scale", "min": 1, "max": 5, "required": true},
      {"key": "fatigue", "label": "Fatiga", "type": "scale", "min": 1, "max": 5, "required": true},
      {"key": "muscle_soreness", "label": "Dolor muscular", "type": "scale", "min": 1, "max": 5, "required": true},
      {"key": "stress", "label": "Estrés", "type": "scale", "min": 1, "max": 5, "required": true},
      {"key": "mood", "label": "Ánimo", "type": "scale", "min": 1, "max": 5, "required": true},
      {"key": "comment", "label": "Comentario", "type": "text", "maxLength": 500, "required": false}
    ]'::jsonb
  ),
  (
    'attendance.session',
    1,
    'attendance',
    'Asistencia a la sesión',
    'Registro de presencia por sesión de entrenamiento.',
    '[
      {"key": "status", "label": "Estado", "type": "enum", "options": ["present", "absent", "late", "injured"], "required": true},
      {"key": "note", "label": "Observación", "type": "text", "maxLength": 300, "required": false}
    ]'::jsonb
  ),
  (
    'physical.field-session',
    1,
    'physical',
    'Sesión de campo',
    'Carga percibida y volumen de la sesión de campo.',
    '[
      {"key": "rpe", "label": "RPE", "type": "scale", "min": 1, "max": 10, "required": true},
      {"key": "duration_minutes", "label": "Duración (minutos)", "type": "number", "min": 0, "max": 400, "unit": "min", "required": true},
      {"key": "distance_m", "label": "Distancia (metros)", "type": "number", "min": 0, "max": 30000, "unit": "m", "required": false},
      {"key": "note", "label": "Observación", "type": "text", "maxLength": 300, "required": false}
    ]'::jsonb
  ),
  (
    'nutrition.anthropometry',
    1,
    'nutrition',
    'Antropometría',
    'Mediciones antropométricas básicas.',
    '[
      {"key": "weight_kg", "label": "Peso (kg)", "type": "number", "min": 20, "max": 250, "unit": "kg", "required": true},
      {"key": "height_cm", "label": "Altura (cm)", "type": "number", "min": 100, "max": 250, "unit": "cm", "required": false},
      {"key": "body_fat_pct", "label": "Grasa corporal (%)", "type": "number", "min": 0, "max": 60, "unit": "%", "required": false},
      {"key": "note", "label": "Observación", "type": "text", "maxLength": 300, "required": false}
    ]'::jsonb
  ),
  (
    'medical.injury-report',
    1,
    'medical',
    'Parte de lesión',
    'Registro clínico de una lesión y su evolución esperada.',
    '[
      {"key": "body_area", "label": "Zona corporal", "type": "enum", "options": ["head", "neck", "shoulder", "arm", "trunk", "hip", "thigh", "knee", "lower_leg", "ankle", "foot"], "required": true},
      {"key": "injury_type", "label": "Tipo de lesión", "type": "text", "maxLength": 160, "required": true},
      {"key": "severity", "label": "Severidad", "type": "enum", "options": ["minimal", "mild", "moderate", "severe"], "required": true},
      {"key": "expected_return_date", "label": "Retorno estimado", "type": "date", "required": false},
      {"key": "note", "label": "Observación", "type": "text", "maxLength": 1000, "required": false}
    ]'::jsonb
  );
