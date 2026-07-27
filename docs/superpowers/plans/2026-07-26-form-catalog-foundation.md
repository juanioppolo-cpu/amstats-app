# Form Catalog Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Phase 1 of the legacy feature promotion roadmap — a global versioned form template catalog, per-organization activation, response storage with domain-scoped row level security, audited write commands, and a `/admin/forms` route.

**Architecture:** Three additive SQL migrations (schema, security, commands) create a global `form_template_definitions` catalog, a per-organization `organization_form_templates` activation table, and a `form_responses` table whose `domain` column is denormalized and held consistent by a composite foreign key so RLS policies never join. One SQL function, `app_private.has_form_domain_access`, holds the entire role-to-domain matrix. A new `src/modules/forms` module mirrors `src/modules/roster` with typed mappers, a repository, and one admin screen.

**Tech Stack:** PostgreSQL 15 (Supabase), pgTAP, TypeScript, React 19, TanStack Query v5, Vite, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-07-26-form-catalog-foundation-design.md`

## Global Constraints

- Migrations are strictly additive. No `DROP`, and no `ALTER` against any table created before this phase.
- The authorization matrix in the spec is the single specification. SQL is the enforcement boundary; `capabilities.ts` only gates UI.
- Every write goes through a `security definer` RPC. Do not create `insert`, `update`, or `delete` RLS policies on the three new tables.
- Every RPC inserts exactly one `public.audit_log` row in the same transaction.
- `form_response.submitted` audit metadata must never contain answer values; they may be medical data.
- All new SQL functions use `set search_path = ''` and schema-qualify every reference, including `pg_catalog` builtins.
- New functions default to `execute` granted to `PUBLIC`. Every new function needs an explicit `revoke execute ... from public, anon` (and `authenticated` where it must stay internal) before any `grant`.
- The response answers column is named `answers`, not `values`; `VALUES` is a reserved word in Postgres.
- Do not import from `src/pages`, `src/components`, `src/legacy`, or `src/lib` in any new file.
- Do not modify `src/app/DemoApp.tsx`.
- Leave the production home's "Próximamente" list unchanged. No end-user domain screen ships in this phase, so nothing graduates off that list.
- Spanish user-facing copy, UTF-8, matching the existing production screens.

## Migration and test file names

Created in this order:

| File | Task |
|---|---|
| `supabase/migrations/20260726120000_form_catalog_schema.sql` | 1 |
| `supabase/tests/database/007_form_catalog_schema.test.sql` | 1 |
| `supabase/migrations/20260726120100_form_catalog_security.sql` | 2 |
| `supabase/tests/database/008_form_catalog_rls.test.sql` | 2 |
| `supabase/migrations/20260726120200_form_catalog_commands.sql` | 3, 4 |
| `supabase/tests/database/009_form_catalog_commands.test.sql` | 3, 4 |

The spec describes one pgTAP file with twelve assertion groups. This plan splits them across three files along task boundaries: groups 12 and the structural checks go to `007`, groups 1 through 8 to `008`, and groups 9 through 11 to `009`. Coverage is identical.

## Existing fixtures

`supabase/seed.sql` already provides everything the tests need. Do not modify it.

| Fixture | UUID |
|---|---|
| Organization One | `10000000-0000-4000-8000-000000000001` |
| Organization Two | `10000000-0000-4000-8000-000000000002` |
| Owner (org one) | `20000000-0000-4000-8000-000000000001` |
| Coach (org one) | `20000000-0000-4000-8000-000000000002` |
| Medical (org one) | `20000000-0000-4000-8000-000000000003` |
| Nutritionist (org one) | `20000000-0000-4000-8000-000000000004` |
| Analyst (org one) | `20000000-0000-4000-8000-000000000005` |
| Player user (org one) | `20000000-0000-4000-8000-000000000006` |
| Owner (org two) | `20000000-0000-4000-8000-000000000009` |
| Player row (org one), linked to player user | `40000000-0000-4000-8000-000000000001` |
| Player row (org two), unlinked | `40000000-0000-4000-8000-000000000002` |

Local database tests need the stack running:

```powershell
npx supabase start
npm run test:db
```

---

### Task 1: Schema and seed catalog

**Files:**
- Create: `supabase/migrations/20260726120000_form_catalog_schema.sql`
- Create: `supabase/tests/database/007_form_catalog_schema.test.sql`

**Interfaces:**
- Consumes: `public.organizations`, `public.players`, `public.organization_memberships`, `app_private.set_updated_at()`.
- Produces: enum `public.form_domain`; tables `public.form_template_definitions (key, version, domain, title, description, fields, created_at)`, `public.organization_form_templates (id, organization_id, definition_key, definition_version, domain, status, published_at, created_at, updated_at)`, `public.form_responses (id, organization_id, organization_form_template_id, domain, definition_key, definition_version, player_id, submitted_by_user_id, recorded_at, answers, created_at, updated_at)`; five seeded definitions keyed `wellness.daily-checkin`, `attendance.session`, `physical.field-session`, `nutrition.anthropometry`, `medical.injury-report`, all at version 1.

- [ ] **Step 1: Write the failing schema test**

Create `supabase/tests/database/007_form_catalog_schema.test.sql`:

```sql
begin;
select plan(9);

select has_table('public', 'form_template_definitions', 'definition catalog exists');
select has_table('public', 'organization_form_templates', 'activation table exists');
select has_table('public', 'form_responses', 'response table exists');

select is(
  (select pg_catalog.count(*)::integer from public.form_template_definitions),
  5,
  'five catalog definitions are seeded'
);

select is(
  (
    select definition.domain::text
    from public.form_template_definitions definition
    where definition.key = 'wellness.daily-checkin'
      and definition.version = 1
  ),
  'wellness',
  'the wellness definition carries the wellness domain'
);

select throws_ok(
  $$
    insert into public.organization_form_templates (
      organization_id,
      definition_key,
      definition_version,
      domain,
      status
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      'wellness.daily-checkin',
      1,
      'medical',
      'draft'
    )
  $$,
  '23503',
  null,
  'an activation cannot claim a domain the definition does not have'
);

insert into public.organization_form_templates (
  id,
  organization_id,
  definition_key,
  definition_version,
  domain,
  status,
  published_at
)
values (
  '70000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'wellness.daily-checkin',
  1,
  'wellness',
  'published',
  pg_catalog.now()
);

select throws_ok(
  $$
    insert into public.form_responses (
      organization_id,
      organization_form_template_id,
      domain,
      definition_key,
      definition_version,
      player_id,
      answers
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      '70000000-0000-4000-8000-000000000001',
      'medical',
      'wellness.daily-checkin',
      1,
      '40000000-0000-4000-8000-000000000001',
      '{}'::jsonb
    )
  $$,
  '23503',
  null,
  'a response domain cannot disagree with its template domain'
);

select throws_ok(
  $$
    insert into public.form_responses (
      organization_id,
      organization_form_template_id,
      domain,
      definition_key,
      definition_version,
      player_id,
      answers
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      '70000000-0000-4000-8000-000000000001',
      'wellness',
      'wellness.daily-checkin',
      1,
      '40000000-0000-4000-8000-000000000002',
      '{}'::jsonb
    )
  $$,
  '23503',
  null,
  'a response cannot reference a player from another organization'
);

select throws_ok(
  $$
    insert into public.organization_form_templates (
      organization_id,
      definition_key,
      definition_version,
      domain,
      status
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      'wellness.daily-checkin',
      1,
      'wellness',
      'published'
    )
  $$,
  '23514',
  null,
  'a published activation requires a publication timestamp'
);

select * from finish();
rollback;
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npm run test:db
```

Expected: `007_form_catalog_schema.test.sql` fails; the first failure reports that relation `public.form_template_definitions` does not exist.

- [ ] **Step 3: Write the schema migration**

Create `supabase/migrations/20260726120000_form_catalog_schema.sql`:

```sql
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
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```powershell
npx supabase db reset
npm run test:db
```

Expected: all six database test files pass, including nine passing assertions in `007_form_catalog_schema.test.sql`.

- [ ] **Step 5: Commit**

```powershell
git add supabase/migrations/20260726120000_form_catalog_schema.sql supabase/tests/database/007_form_catalog_schema.test.sql
git commit -m "feat: add form catalog schema and seed definitions"
```

---

### Task 2: Authorization matrix and row level security

**Files:**
- Create: `supabase/migrations/20260726120100_form_catalog_security.sql`
- Create: `supabase/tests/database/008_form_catalog_rls.test.sql`

**Interfaces:**
- Consumes: the three tables from Task 1; `app_private.has_org_role(uuid, public.organization_role[])`, `app_private.is_active_member(uuid)`, `app_private.is_linked_player(uuid, uuid)`.
- Produces: `app_private.has_form_domain_access(target_organization_id uuid, target_domain public.form_domain, access_mode text) returns boolean` and `app_private.player_may_access_own(target_domain public.form_domain, access_mode text) returns boolean`, both executable by `authenticated`; `select`-only RLS on the three tables.

- [ ] **Step 1: Write the failing RLS test**

Create `supabase/tests/database/008_form_catalog_rls.test.sql`:

```sql
begin;
select plan(24);

insert into public.organization_form_templates (
  id,
  organization_id,
  definition_key,
  definition_version,
  domain,
  status,
  published_at
)
values
  (
    '70000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'wellness.daily-checkin',
    1,
    'wellness',
    'published',
    pg_catalog.now()
  ),
  (
    '70000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    'medical.injury-report',
    1,
    'medical',
    'published',
    pg_catalog.now()
  ),
  (
    '70000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    'nutrition.anthropometry',
    1,
    'nutrition',
    'published',
    pg_catalog.now()
  ),
  (
    '70000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000002',
    'wellness.daily-checkin',
    1,
    'wellness',
    'published',
    pg_catalog.now()
  );

insert into public.form_responses (
  id,
  organization_id,
  organization_form_template_id,
  domain,
  definition_key,
  definition_version,
  player_id,
  answers
)
values
  (
    '80000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000001',
    'wellness',
    'wellness.daily-checkin',
    1,
    '40000000-0000-4000-8000-000000000001',
    '{"sleep_quality": 4, "fatigue": 2, "muscle_soreness": 2, "stress": 1, "mood": 4}'::jsonb
  ),
  (
    '80000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000002',
    'medical',
    'medical.injury-report',
    1,
    '40000000-0000-4000-8000-000000000001',
    '{"body_area": "knee", "injury_type": "Esguince", "severity": "moderate"}'::jsonb
  ),
  (
    '80000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000001',
    '70000000-0000-4000-8000-000000000003',
    'nutrition',
    'nutrition.anthropometry',
    1,
    '40000000-0000-4000-8000-000000000001',
    '{"weight_kg": 82.4}'::jsonb
  ),
  (
    '80000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000002',
    '70000000-0000-4000-8000-000000000004',
    'wellness',
    'wellness.daily-checkin',
    1,
    '40000000-0000-4000-8000-000000000002',
    '{"sleep_quality": 3, "fatigue": 3, "muscle_soreness": 3, "stress": 3, "mood": 3}'::jsonb
  );

-- Matrix: read access, evaluated as each role of organization one.
select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.count(*)::integer
    from public.form_responses
    where organization_id = '10000000-0000-4000-8000-000000000001'
  ),
  3,
  'owner reads every domain in the organization'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.string_agg(domain::text, ',' order by domain::text)
    from public.form_responses
  ),
  'wellness',
  'coach reads wellness but not medical or nutrition'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000003',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.string_agg(domain::text, ',' order by domain::text)
    from public.form_responses
  ),
  'medical,wellness',
  'medical reads medical and wellness but not nutrition'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000004',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.string_agg(domain::text, ',' order by domain::text)
    from public.form_responses
  ),
  'nutrition,wellness',
  'nutritionist reads nutrition and wellness but not medical'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000005',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.string_agg(domain::text, ',' order by domain::text)
    from public.form_responses
  ),
  'wellness',
  'analyst reads wellness but never medical or nutrition'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000006',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.string_agg(id::text, ',' order by id::text)
    from public.form_responses
  ),
  '80000000-0000-4000-8000-000000000001',
  'player reads only their own wellness response'
);
select is_empty(
  $$
    select id
    from public.form_responses
    where domain = 'medical'
  $$,
  'player never reads a medical response about themselves'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- Cross-organization isolation.
select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000009',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.count(*)::integer
    from public.form_responses
    where organization_id = '10000000-0000-4000-8000-000000000001'
  ),
  0,
  'organization two reads no response from organization one'
);
select is(
  (
    select pg_catalog.count(*)::integer
    from public.organization_form_templates
    where organization_id = '10000000-0000-4000-8000-000000000001'
  ),
  0,
  'organization two reads no template activation from organization one'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.count(*)::integer
    from public.organization_form_templates
    where organization_id = '10000000-0000-4000-8000-000000000002'
  ),
  0,
  'organization one reads no template activation from organization two'
);
select is(
  (select pg_catalog.count(*)::integer from public.form_template_definitions),
  5,
  'the global catalog is readable by any active member'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- Anonymous access is denied outright.
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select throws_ok(
  $$ select id from public.form_responses $$,
  '42501',
  null,
  'anonymous response read is denied'
);
select throws_ok(
  $$ select key from public.form_template_definitions $$,
  '42501',
  null,
  'anonymous catalog read is denied'
);
reset role;

-- No write policies exist, so direct writes are denied for every role.
select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select throws_ok(
  $$
    insert into public.form_responses (
      organization_id,
      organization_form_template_id,
      domain,
      definition_key,
      definition_version,
      player_id,
      answers
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      '70000000-0000-4000-8000-000000000001',
      'wellness',
      'wellness.daily-checkin',
      1,
      '40000000-0000-4000-8000-000000000001',
      '{}'::jsonb
    )
  $$,
  '42501',
  null,
  'owner cannot insert a response directly'
);
select throws_ok(
  $$
    update public.form_responses
    set answers = '{}'::jsonb
    where id = '80000000-0000-4000-8000-000000000001'
  $$,
  '42501',
  null,
  'owner cannot update a response directly'
);
select throws_ok(
  $$
    delete from public.form_responses
    where id = '80000000-0000-4000-8000-000000000001'
  $$,
  '42501',
  null,
  'owner cannot delete a response directly'
);
select throws_ok(
  $$
    insert into public.organization_form_templates (
      organization_id,
      definition_key,
      definition_version,
      domain,
      status
    )
    values (
      '10000000-0000-4000-8000-000000000001',
      'physical.field-session',
      1,
      'physical',
      'draft'
    )
  $$,
  '42501',
  null,
  'owner cannot activate a template directly'
);
select throws_ok(
  $$
    insert into public.form_template_definitions (
      key,
      version,
      domain,
      title,
      fields
    )
    values (
      'wellness.injected',
      1,
      'wellness',
      'Injected',
      '[{"key": "a", "label": "A", "type": "boolean", "required": false}]'::jsonb
    )
  $$,
  '42501',
  null,
  'the global catalog is not writable from the client'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- The matrix function itself, checked directly.
select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'attendance',
    'write'
  ),
  'coach writes attendance'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'wellness',
    'write'
  ),
  'coach does not write wellness'
);
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'physical',
    'write'
  ),
  'coach writes physical'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000006',
  true
);
set local role authenticated;
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'wellness',
    'read'
  ),
  'the matrix function grants a player no organization-wide reach'
);
select ok(
  app_private.player_may_access_own('wellness', 'write'),
  'a player may write their own wellness'
);
select ok(
  not app_private.player_may_access_own('medical', 'read'),
  'a player may not read their own medical data'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npm run test:db
```

Expected: `008_form_catalog_rls.test.sql` fails; the first failures report that function `app_private.has_form_domain_access` does not exist and that reads return unfiltered rows.

- [ ] **Step 3: Write the security migration**

Create `supabase/migrations/20260726120100_form_catalog_security.sql`:

```sql
create or replace function app_private.has_form_domain_access(
  target_organization_id uuid,
  target_domain public.form_domain,
  access_mode text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app_private.has_org_role(
    target_organization_id,
    (
      case
        when access_mode = 'read' then
          case target_domain
            when 'wellness' then
              array['owner', 'coach', 'medical', 'nutritionist', 'analyst']
            when 'nutrition' then array['owner', 'nutritionist']
            when 'medical' then array['owner', 'medical']
            when 'physical' then array['owner', 'coach', 'medical', 'analyst']
            when 'attendance' then array['owner', 'coach', 'analyst']
          end
        when access_mode = 'write' then
          case target_domain
            when 'wellness' then array['owner']
            when 'nutrition' then array['owner', 'nutritionist']
            when 'medical' then array['owner', 'medical']
            when 'physical' then array['owner', 'coach']
            when 'attendance' then array['owner', 'coach']
          end
        else array[]::text[]
      end
    )::public.organization_role[]
  );
$$;

create or replace function app_private.player_may_access_own(
  target_domain public.form_domain,
  access_mode text
)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when access_mode = 'read'
      then target_domain in ('wellness', 'physical', 'attendance')
    when access_mode = 'write'
      then target_domain = 'wellness'
    else false
  end;
$$;

revoke execute on function app_private.has_form_domain_access(
  uuid,
  public.form_domain,
  text
)
from public, anon;
revoke execute on function app_private.player_may_access_own(
  public.form_domain,
  text
)
from public, anon;

grant execute on function app_private.has_form_domain_access(
  uuid,
  public.form_domain,
  text
)
to authenticated;
grant execute on function app_private.player_may_access_own(
  public.form_domain,
  text
)
to authenticated;

revoke all on table
  public.form_template_definitions,
  public.organization_form_templates,
  public.form_responses
from public, anon, authenticated;

grant select on public.form_template_definitions to authenticated;
grant select on public.organization_form_templates to authenticated;
grant select on public.form_responses to authenticated;

alter table public.form_template_definitions enable row level security;
alter table public.organization_form_templates enable row level security;
alter table public.form_responses enable row level security;

create policy form_template_definitions_select_authenticated
on public.form_template_definitions
for select
to authenticated
using (true);

create policy organization_form_templates_select_active_member
on public.organization_form_templates
for select
to authenticated
using ((select app_private.is_active_member(organization_id)));

create policy form_responses_select_authorized
on public.form_responses
for select
to authenticated
using (
  (select app_private.has_form_domain_access(organization_id, domain, 'read'))
  or (
    (select app_private.player_may_access_own(domain, 'read'))
    and (select app_private.is_linked_player(organization_id, player_id))
  )
);
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```powershell
npx supabase db reset
npm run test:db
```

Expected: all seven database test files pass, including twenty-four passing assertions in `008_form_catalog_rls.test.sql`.

- [ ] **Step 5: Commit**

```powershell
git add supabase/migrations/20260726120100_form_catalog_security.sql supabase/tests/database/008_form_catalog_rls.test.sql
git commit -m "feat: enforce form domain authorization in the database"
```

---

### Task 3: Template publication commands

**Files:**
- Create: `supabase/migrations/20260726120200_form_catalog_commands.sql`
- Create: `supabase/tests/database/009_form_catalog_commands.test.sql`

**Interfaces:**
- Consumes: Task 1 tables, Task 2 functions, `app_private.has_org_role`, `public.audit_log`.
- Produces: `public.publish_form_template(target_organization_id uuid, target_definition_key text, target_definition_version integer) returns public.organization_form_templates` and `public.retire_form_template(target_organization_id uuid, target_definition_key text) returns public.organization_form_templates`, both executable by `authenticated`. Audit actions `form_template.published` and `form_template.retired`, target type `form_template`.

- [ ] **Step 1: Write the failing command test**

Create `supabase/tests/database/009_form_catalog_commands.test.sql`:

```sql
begin;
select plan(10);

create function pg_temp.audit_event_count(
  requested_action text,
  requested_target_id text
)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*)
  from public.audit_log event
  where event.action = requested_action
    and event.target_id = requested_target_id;
$$;

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;

select is(
  (
    select template.status
    from public.publish_form_template(
      '10000000-0000-4000-8000-000000000001',
      'wellness.daily-checkin',
      1
    ) as template
  ),
  'published',
  'the owner publishes a catalog definition'
);

select is(
  (
    select pg_temp.audit_event_count(
      'form_template.published',
      (
        select activation.id::text
        from public.organization_form_templates activation
        where activation.organization_id
              = '10000000-0000-4000-8000-000000000001'
          and activation.definition_key = 'wellness.daily-checkin'
      )
    )::integer
  ),
  1,
  'publishing writes exactly one audit event'
);

select lives_ok(
  $$
    select public.publish_form_template(
      '10000000-0000-4000-8000-000000000001',
      'wellness.daily-checkin',
      1
    )
  $$,
  'republishing the same version is idempotent'
);

select is(
  (
    select pg_catalog.count(*)::integer
    from public.organization_form_templates activation
    where activation.organization_id
          = '10000000-0000-4000-8000-000000000001'
      and activation.definition_key = 'wellness.daily-checkin'
  ),
  1,
  'republishing does not create a second activation row'
);

select throws_ok(
  $$
    select public.publish_form_template(
      '10000000-0000-4000-8000-000000000001',
      'wellness.daily-checkin',
      99
    )
  $$,
  'P0001',
  'form template definition not found',
  'publishing an unknown version is rejected'
);

select throws_ok(
  $$
    select public.publish_form_template(
      '10000000-0000-4000-8000-000000000002',
      'wellness.daily-checkin',
      1
    )
  $$,
  'P0001',
  'form catalog permission required',
  'an owner cannot publish into another organization'
);

select is(
  (
    select template.status
    from public.retire_form_template(
      '10000000-0000-4000-8000-000000000001',
      'wellness.daily-checkin'
    ) as template
  ),
  'retired',
  'the owner retires an activation'
);

reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.publish_form_template(
      '10000000-0000-4000-8000-000000000001',
      'attendance.session',
      1
    )
  $$,
  'P0001',
  'form catalog permission required',
  'a coach cannot publish a template'
);
select throws_ok(
  $$
    select public.retire_form_template(
      '10000000-0000-4000-8000-000000000001',
      'wellness.daily-checkin'
    )
  $$,
  'P0001',
  'form catalog permission required',
  'a coach cannot retire a template'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.retire_form_template(
      '10000000-0000-4000-8000-000000000001',
      'medical.injury-report'
    )
  $$,
  'P0001',
  'form template activation not found',
  'retiring a template that was never activated is rejected'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npm run test:db
```

Expected: `009_form_catalog_commands.test.sql` fails reporting that function `public.publish_form_template` does not exist.

- [ ] **Step 3: Write the publication commands**

Create `supabase/migrations/20260726120200_form_catalog_commands.sql`:

```sql
create or replace function public.publish_form_template(
  target_organization_id uuid,
  target_definition_key text,
  target_definition_version integer
)
returns public.organization_form_templates
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  target_domain public.form_domain;
  published_template public.organization_form_templates%rowtype;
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
      message = 'form catalog permission required';
  end if;

  select definition.domain
  into target_domain
  from public.form_template_definitions definition
  where definition.key = target_definition_key
    and definition.version = target_definition_version;

  if target_domain is null then
    raise exception using
      errcode = 'P0001',
      message = 'form template definition not found';
  end if;

  insert into public.organization_form_templates as activation (
    organization_id,
    definition_key,
    definition_version,
    domain,
    status,
    published_at
  )
  values (
    target_organization_id,
    target_definition_key,
    target_definition_version,
    target_domain,
    'published',
    pg_catalog.now()
  )
  on conflict (organization_id, definition_key) do update
  set
    definition_version = excluded.definition_version,
    domain = excluded.domain,
    status = 'published',
    published_at = case
      when activation.status = 'published' then activation.published_at
      else excluded.published_at
    end
  returning * into published_template;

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
    'form_template.published',
    'form_template',
    published_template.id::text,
    pg_catalog.jsonb_build_object(
      'definition_key', published_template.definition_key,
      'definition_version', published_template.definition_version,
      'domain', published_template.domain
    )
  );

  return published_template;
end;
$$;

create or replace function public.retire_form_template(
  target_organization_id uuid,
  target_definition_key text
)
returns public.organization_form_templates
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  retired_template public.organization_form_templates%rowtype;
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
      message = 'form catalog permission required';
  end if;

  update public.organization_form_templates as activation
  set status = 'retired'
  where activation.organization_id = target_organization_id
    and activation.definition_key = target_definition_key
  returning * into retired_template;

  if retired_template.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'form template activation not found';
  end if;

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
    'form_template.retired',
    'form_template',
    retired_template.id::text,
    pg_catalog.jsonb_build_object(
      'definition_key', retired_template.definition_key,
      'domain', retired_template.domain
    )
  );

  return retired_template;
end;
$$;

revoke execute on function public.publish_form_template(uuid, text, integer)
from public, anon;
revoke execute on function public.retire_form_template(uuid, text)
from public, anon;

grant execute on function public.publish_form_template(uuid, text, integer)
to authenticated;
grant execute on function public.retire_form_template(uuid, text)
to authenticated;
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```powershell
npx supabase db reset
npm run test:db
```

Expected: all eight database test files pass, including ten passing assertions in `009_form_catalog_commands.test.sql`.

- [ ] **Step 5: Commit**

```powershell
git add supabase/migrations/20260726120200_form_catalog_commands.sql supabase/tests/database/009_form_catalog_commands.test.sql
git commit -m "feat: add audited form template publication commands"
```

---

### Task 4: Answer validation and response submission

**Files:**
- Modify: `supabase/migrations/20260726120200_form_catalog_commands.sql` (append)
- Modify: `supabase/tests/database/009_form_catalog_commands.test.sql` (append assertions, raise the plan count)

**Interfaces:**
- Consumes: everything from Tasks 1 through 3.
- Produces: `app_private.validate_form_answers(field_definitions jsonb, submitted_answers jsonb) returns void`, internal only; `public.submit_form_response(target_organization_id uuid, target_organization_form_template_id uuid, target_player_id uuid, response_answers jsonb, response_recorded_at timestamptz) returns public.form_responses`, executable by `authenticated`. Audit action `form_response.submitted`, target type `form_response`.

- [ ] **Step 1: Write the failing submission test**

In `supabase/tests/database/009_form_catalog_commands.test.sql`, change `select plan(10);` to `select plan(23);`, and insert the following block immediately before the final `select * from finish();`:

```sql
-- Resolving an activation id must not itself be subject to RLS, or an
-- assertion about a cross-organization caller would fail on a null argument
-- instead of on the permission boundary it is meant to prove.
create function pg_temp.activation_id(
  target_organization_id uuid,
  target_definition_key text
)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select activation.id
  from public.organization_form_templates activation
  where activation.organization_id = target_organization_id
    and activation.definition_key = target_definition_key;
$$;

insert into public.players (
  id,
  organization_id,
  full_name,
  sport,
  position
)
values (
  '40000000-0000-4000-8000-000000000009',
  '10000000-0000-4000-8000-000000000001',
  'Player Other Local',
  'rugby',
  'Center'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select public.publish_form_template(
  '10000000-0000-4000-8000-000000000001',
  'attendance.session',
  1
);
select public.publish_form_template(
  '10000000-0000-4000-8000-000000000001',
  'medical.injury-report',
  1
);

-- The owner holds wellness write, so this reaches the publication check
-- rather than stopping at the permission check.
select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'wellness.daily-checkin'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"sleep_quality": 4, "fatigue": 2, "muscle_soreness": 2, "stress": 1, "mood": 4}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'form template is not published',
  'a retired template rejects new submissions'
);

select public.publish_form_template(
  '10000000-0000-4000-8000-000000000001',
  'wellness.daily-checkin',
  1
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;

select is(
  (
    select response.domain::text
    from public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"status": "present"}'::jsonb,
      pg_catalog.now()
    ) as response
  ),
  'attendance',
  'a coach submits an attendance response'
);

select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'medical.injury-report'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"body_area": "knee", "injury_type": "Esguince", "severity": "moderate"}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'form write permission required',
  'a coach cannot submit a medical response'
);

select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'missing required field: status',
  'a missing required field is rejected'
);

select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"status": "present", "smuggled": 1}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'unknown field: smuggled',
  'an unknown field is rejected'
);

select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"status": "teleported"}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'field status is not an allowed option',
  'an out-of-enum value is rejected'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000006',
  true
);
set local role authenticated;

select is(
  (
    select response.domain::text
    from public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'wellness.daily-checkin'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"sleep_quality": 4, "fatigue": 2, "muscle_soreness": 2, "stress": 1, "mood": 4}'::jsonb,
      pg_catalog.now()
    ) as response
  ),
  'wellness',
  'a player submits their own wellness check-in'
);

select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"status": "present"}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'form write permission required',
  'a player cannot submit outside wellness'
);

select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'wellness.daily-checkin'
      ),
      '40000000-0000-4000-8000-000000000009',
      '{"sleep_quality": 4, "fatigue": 2, "muscle_soreness": 2, "stress": 1, "mood": 4}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'form write permission required',
  'a player cannot submit wellness for another player'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000009',
  true
);
set local role authenticated;
select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"status": "present"}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'form write permission required',
  'organization two cannot submit a response into organization one'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- Audit assertions run outside impersonation so that the audit_log policy
-- cannot make an is_empty assertion pass for the wrong reason.
select is(
  (
    select pg_temp.audit_event_count(
      'form_response.submitted',
      (
        select response.id::text
        from public.form_responses response
        where response.domain = 'attendance'
      )
    )::integer
  ),
  1,
  'submitting writes exactly one audit event'
);

select is_empty(
  $$
    select event.id
    from public.audit_log event
    where event.action = 'form_response.submitted'
      and event.metadata ? 'answers'
  $$,
  'the submission audit event never carries answer values'
);

select is(
  (
    select pg_catalog.count(*)::integer
    from public.audit_log event
    where event.action = 'form_response.submitted'
  ),
  2,
  'exactly the two successful submissions were audited'
);
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npm run test:db
```

Expected: `009_form_catalog_commands.test.sql` fails reporting that function `public.submit_form_response` does not exist.

- [ ] **Step 3: Write the validator and the submission command**

Append to `supabase/migrations/20260726120200_form_catalog_commands.sql`:

```sql
create or replace function app_private.validate_form_answers(
  field_definitions jsonb,
  submitted_answers jsonb
)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  field jsonb;
  field_key text;
  field_type text;
  answer jsonb;
  answer_type text;
  answer_text text;
  numeric_value numeric;
  known_keys text[] := array[]::text[];
  extra_key text;
begin
  if pg_catalog.jsonb_typeof(submitted_answers) <> 'object' then
    raise exception using
      errcode = 'P0001',
      message = 'answers must be a JSON object';
  end if;

  for field in
    select * from pg_catalog.jsonb_array_elements(field_definitions)
  loop
    field_key := field ->> 'key';
    field_type := field ->> 'type';
    known_keys := known_keys || field_key;
    answer := submitted_answers -> field_key;
    answer_type := pg_catalog.jsonb_typeof(answer);

    if answer is null or answer_type = 'null' then
      if pg_catalog.coalesce((field ->> 'required')::boolean, false) then
        raise exception using
          errcode = 'P0001',
          message = pg_catalog.format(
            'missing required field: %s',
            field_key
          );
      end if;
      continue;
    end if;

    answer_text := answer #>> '{}';

    case field_type
      when 'scale' then
        if answer_type <> 'number' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects a number',
              field_key
            );
        end if;
        numeric_value := answer_text::numeric;
        if numeric_value <> pg_catalog.trunc(numeric_value)
          or numeric_value < (field ->> 'min')::numeric
          or numeric_value > (field ->> 'max')::numeric
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s is outside its allowed range',
              field_key
            );
        end if;
      when 'number' then
        if answer_type <> 'number' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects a number',
              field_key
            );
        end if;
        numeric_value := answer_text::numeric;
        if (field ? 'min' and numeric_value < (field ->> 'min')::numeric)
          or (field ? 'max' and numeric_value > (field ->> 'max')::numeric)
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s is outside its allowed range',
              field_key
            );
        end if;
      when 'text' then
        if answer_type <> 'string' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects text',
              field_key
            );
        end if;
        if field ? 'maxLength'
          and pg_catalog.length(answer_text) > (field ->> 'maxLength')::integer
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format('field %s is too long', field_key);
        end if;
      when 'boolean' then
        if answer_type <> 'boolean' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects a boolean',
              field_key
            );
        end if;
      when 'date' then
        if answer_type <> 'string' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format('field %s expects a date', field_key);
        end if;
        begin
          perform answer_text::date;
        exception
          when others then
            raise exception using
              errcode = 'P0001',
              message = pg_catalog.format(
                'field %s is not a valid date',
                field_key
              );
        end;
      when 'enum' then
        if answer_type <> 'string'
          or not (field -> 'options' ? answer_text)
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s is not an allowed option',
              field_key
            );
        end if;
      else
        raise exception using
          errcode = 'P0001',
          message = pg_catalog.format(
            'unsupported field type: %s',
            field_type
          );
    end case;
  end loop;

  for extra_key in
    select * from pg_catalog.jsonb_object_keys(submitted_answers)
  loop
    if not (extra_key = any(known_keys)) then
      raise exception using
        errcode = 'P0001',
        message = pg_catalog.format('unknown field: %s', extra_key);
    end if;
  end loop;
end;
$$;

create or replace function public.submit_form_response(
  target_organization_id uuid,
  target_organization_form_template_id uuid,
  target_player_id uuid,
  response_answers jsonb,
  response_recorded_at timestamptz
)
returns public.form_responses
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  activation public.organization_form_templates%rowtype;
  definition_fields jsonb;
  created_response public.form_responses%rowtype;
  writes_as_staff boolean;
  writes_as_player boolean;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  select *
  into activation
  from public.organization_form_templates template
  where template.organization_id = target_organization_id
    and template.id = target_organization_form_template_id;

  if activation.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'form template not found';
  end if;

  writes_as_staff := app_private.has_form_domain_access(
    target_organization_id,
    activation.domain,
    'write'
  );
  writes_as_player := app_private.player_may_access_own(
      activation.domain,
      'write'
    )
    and app_private.is_linked_player(
      target_organization_id,
      target_player_id
    );

  if not (writes_as_staff or writes_as_player) then
    raise exception using
      errcode = 'P0001',
      message = 'form write permission required';
  end if;

  if activation.status <> 'published' then
    raise exception using
      errcode = 'P0001',
      message = 'form template is not published';
  end if;

  if not exists (
    select 1
    from public.players player
    where player.organization_id = target_organization_id
      and player.id = target_player_id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'player not found in organization';
  end if;

  select definition.fields
  into definition_fields
  from public.form_template_definitions definition
  where definition.key = activation.definition_key
    and definition.version = activation.definition_version;

  perform app_private.validate_form_answers(
    definition_fields,
    response_answers
  );

  insert into public.form_responses (
    organization_id,
    organization_form_template_id,
    domain,
    definition_key,
    definition_version,
    player_id,
    submitted_by_user_id,
    recorded_at,
    answers
  )
  values (
    target_organization_id,
    activation.id,
    activation.domain,
    activation.definition_key,
    activation.definition_version,
    target_player_id,
    actor_user_id,
    pg_catalog.coalesce(response_recorded_at, pg_catalog.now()),
    response_answers
  )
  returning * into created_response;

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
    'form_response.submitted',
    'form_response',
    created_response.id::text,
    pg_catalog.jsonb_build_object(
      'domain', activation.domain,
      'definition_key', activation.definition_key,
      'definition_version', activation.definition_version,
      'player_id', target_player_id
    )
  );

  return created_response;
end;
$$;

revoke execute on function app_private.validate_form_answers(jsonb, jsonb)
from public, anon, authenticated;

revoke execute on function public.submit_form_response(
  uuid,
  uuid,
  uuid,
  jsonb,
  timestamptz
)
from public, anon;

grant execute on function public.submit_form_response(
  uuid,
  uuid,
  uuid,
  jsonb,
  timestamptz
)
to authenticated;
```

The permission check deliberately precedes the publication check so that a
caller without write access learns nothing about the template's publication
state.

- [ ] **Step 4: Run the test to verify it passes**

Run:

```powershell
npx supabase db reset
npm run test:db
```

Expected: all eight database test files pass, including twenty-three passing assertions in `009_form_catalog_commands.test.sql`.

- [ ] **Step 5: Commit**

```powershell
git add supabase/migrations/20260726120200_form_catalog_commands.sql supabase/tests/database/009_form_catalog_commands.test.sql
git commit -m "feat: validate and audit form response submission"
```

---

### Task 5: Generated database types

**Files:**
- Modify: `package.json`
- Modify: `src/shared/api/database.types.ts`

**Interfaces:**
- Consumes: the applied migrations from Tasks 1 through 4.
- Produces: `Database['public']['Tables']['form_template_definitions']['Row']`, `Database['public']['Tables']['organization_form_templates']['Row']`, `Database['public']['Tables']['form_responses']['Row']`, `Database['public']['Enums']['form_domain']`, and the `Args`/`Returns` types for `publish_form_template`, `retire_form_template`, and `submit_form_response`.

- [ ] **Step 1: Add the type generation script**

In `package.json`, add this entry to `scripts`, immediately after the `"typecheck:edge"` line:

```json
    "db:types": "supabase gen types typescript --local > src/shared/api/database.types.ts",
```

- [ ] **Step 2: Regenerate the types**

Run:

```powershell
npx supabase start
npm run db:types
```

Expected: `src/shared/api/database.types.ts` is rewritten and now contains `form_template_definitions`, `organization_form_templates`, `form_responses`, and `form_domain`.

- [ ] **Step 3: Verify the file is UTF-8 without a BOM and diff-clean elsewhere**

Run:

```powershell
git diff --stat src/shared/api/database.types.ts
rg -c "form_responses|form_domain|organization_form_templates" src/shared/api/database.types.ts
```

Expected: the diff touches only `database.types.ts`, and the count is greater than zero. If the generator emitted a BOM, strip it before committing:

```powershell
$content = Get-Content -Raw src/shared/api/database.types.ts
[System.IO.File]::WriteAllText((Resolve-Path src/shared/api/database.types.ts), $content.TrimStart([char]0xFEFF), (New-Object System.Text.UTF8Encoding $false))
```

- [ ] **Step 4: Confirm the project still typechecks**

Run:

```powershell
npm run typecheck
```

Expected: exit code 0.

- [ ] **Step 5: Commit**

```powershell
git add package.json src/shared/api/database.types.ts
git commit -m "chore: regenerate database types for the form catalog"
```

---

### Task 6: TypeScript capability matrix

**Files:**
- Modify: `src/modules/authorization/capabilities.ts`
- Modify: `src/modules/authorization/capabilities.test.ts`

**Interfaces:**
- Consumes: `OrganizationRole`.
- Produces: fifteen new members of the `Capability` union — `wellness.read`, `wellness.write`, `wellness.read-self`, `wellness.write-self`, `nutrition.read`, `nutrition.write`, `medical.read`, `medical.write`, `physical.read`, `physical.write`, `physical.read-self`, `attendance.read`, `attendance.write`, `attendance.read-self`, `forms.manage` — consumed by Tasks 9 and 10.

- [ ] **Step 1: Extend the failing capability test**

In `src/modules/authorization/capabilities.test.ts`, add these entries to the `expected` record, after the `'audit.read'` line:

```ts
  'forms.manage': ['owner'],
  'wellness.read': ['owner', 'coach', 'medical', 'nutritionist', 'analyst'],
  'wellness.write': ['owner'],
  'wellness.read-self': ['player'],
  'wellness.write-self': ['player'],
  'nutrition.read': ['owner', 'nutritionist'],
  'nutrition.write': ['owner', 'nutritionist'],
  'medical.read': ['owner', 'medical'],
  'medical.write': ['owner', 'medical'],
  'physical.read': ['owner', 'coach', 'medical', 'analyst'],
  'physical.write': ['owner', 'coach'],
  'physical.read-self': ['player'],
  'attendance.read': ['owner', 'coach', 'analyst'],
  'attendance.write': ['owner', 'coach'],
  'attendance.read-self': ['player'],
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npx vitest run src/modules/authorization/capabilities.test.ts
```

Expected: FAIL — TypeScript reports that the object literal specifies properties not present in `Record<Capability, readonly OrganizationRole[]>`.

- [ ] **Step 3: Extend the capability union and role map**

In `src/modules/authorization/capabilities.ts`, replace the `Capability` type and `capabilitiesByRole` constant with:

```ts
export type Capability =
  | 'organization.read'
  | 'organization.update'
  | 'members.manage'
  | 'directory.read-limited'
  | 'roster.read-all'
  | 'roster.read-self'
  | 'roster.manage'
  | 'audit.read'
  | 'forms.manage'
  | 'wellness.read'
  | 'wellness.write'
  | 'wellness.read-self'
  | 'wellness.write-self'
  | 'nutrition.read'
  | 'nutrition.write'
  | 'medical.read'
  | 'medical.write'
  | 'physical.read'
  | 'physical.write'
  | 'physical.read-self'
  | 'attendance.read'
  | 'attendance.write'
  | 'attendance.read-self';

const capabilitiesByRole: Readonly<Record<OrganizationRole, readonly Capability[]>> = {
  owner: [
    'organization.read',
    'organization.update',
    'members.manage',
    'directory.read-limited',
    'roster.read-all',
    'roster.manage',
    'audit.read',
    'forms.manage',
    'wellness.read',
    'wellness.write',
    'nutrition.read',
    'nutrition.write',
    'medical.read',
    'medical.write',
    'physical.read',
    'physical.write',
    'attendance.read',
    'attendance.write',
  ],
  coach: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
    'roster.manage',
    'wellness.read',
    'physical.read',
    'physical.write',
    'attendance.read',
    'attendance.write',
  ],
  medical: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
    'wellness.read',
    'medical.read',
    'medical.write',
    'physical.read',
  ],
  nutritionist: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
    'wellness.read',
    'nutrition.read',
    'nutrition.write',
  ],
  analyst: [
    'organization.read',
    'directory.read-limited',
    'roster.read-all',
    'wellness.read',
    'physical.read',
    'attendance.read',
  ],
  player: [
    'organization.read',
    'roster.read-self',
    'wellness.read-self',
    'wellness.write-self',
    'physical.read-self',
    'attendance.read-self',
  ],
};
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```powershell
npx vitest run src/modules/authorization/capabilities.test.ts
npm run typecheck
```

Expected: all capability tests pass and typecheck exits 0.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/authorization/capabilities.ts src/modules/authorization/capabilities.test.ts
git commit -m "feat: add form domain capabilities to the authorization map"
```

---

### Task 7: Forms domain types and mappers

**Files:**
- Create: `src/modules/forms/forms.types.ts`
- Create: `src/modules/forms/formsMappers.ts`
- Create: `src/modules/forms/formsMappers.test.ts`

**Interfaces:**
- Consumes: `Database` from Task 5.
- Produces: `FormDomain`, `FormFieldDefinition`, `FormTemplateDefinition`, `OrganizationFormTemplate`, `FormTemplateStatus`, `FormResponse`; and `mapDefinitionRow`, `mapOrganizationTemplateRow`, `mapResponseRow`, `parseFormFields`. Consumed by Tasks 8 and 9.

- [ ] **Step 1: Write the failing mapper test**

Create `src/modules/forms/formsMappers.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  mapDefinitionRow,
  mapOrganizationTemplateRow,
  mapResponseRow,
  parseFormFields,
} from './formsMappers';

describe('parseFormFields', () => {
  it('parses every supported field type', () => {
    const fields = parseFormFields([
      { key: 'rpe', label: 'RPE', type: 'scale', min: 1, max: 10, required: true },
      { key: 'weight', label: 'Peso', type: 'number', min: 20, unit: 'kg', required: false },
      { key: 'note', label: 'Nota', type: 'text', maxLength: 10, required: false },
      { key: 'ok', label: 'OK', type: 'boolean', required: false },
      { key: 'day', label: 'Día', type: 'date', required: false },
      { key: 'zone', label: 'Zona', type: 'enum', options: ['knee'], required: true },
    ]);

    expect(fields).toHaveLength(6);
    expect(fields[0]).toEqual({
      key: 'rpe',
      label: 'RPE',
      type: 'scale',
      min: 1,
      max: 10,
      required: true,
    });
    expect(fields[5]).toEqual({
      key: 'zone',
      label: 'Zona',
      type: 'enum',
      options: ['knee'],
      required: true,
    });
  });

  it('rejects a payload that is not an array', () => {
    expect(() => parseFormFields({ key: 'rpe' })).toThrow(
      'form fields must be an array',
    );
  });

  it('rejects an unsupported field type', () => {
    expect(() =>
      parseFormFields([{ key: 'a', label: 'A', type: 'signature', required: false }]),
    ).toThrow('unsupported form field type: signature');
  });

  it('rejects an enum field without options', () => {
    expect(() =>
      parseFormFields([{ key: 'a', label: 'A', type: 'enum', required: true }]),
    ).toThrow('enum field a requires options');
  });
});

describe('row mappers', () => {
  it('maps a definition row', () => {
    expect(
      mapDefinitionRow({
        key: 'wellness.daily-checkin',
        version: 1,
        domain: 'wellness',
        title: 'Check-in',
        description: null,
        fields: [{ key: 'mood', label: 'Ánimo', type: 'scale', min: 1, max: 5, required: true }],
        created_at: '2026-07-26T00:00:00Z',
      }),
    ).toEqual({
      key: 'wellness.daily-checkin',
      version: 1,
      domain: 'wellness',
      title: 'Check-in',
      description: null,
      fields: [
        { key: 'mood', label: 'Ánimo', type: 'scale', min: 1, max: 5, required: true },
      ],
    });
  });

  it('maps an organization template row', () => {
    expect(
      mapOrganizationTemplateRow({
        id: 'activation-1',
        organization_id: 'org-1',
        definition_key: 'wellness.daily-checkin',
        definition_version: 1,
        domain: 'wellness',
        status: 'published',
        published_at: '2026-07-26T00:00:00Z',
        created_at: '2026-07-26T00:00:00Z',
        updated_at: '2026-07-26T00:00:00Z',
      }),
    ).toEqual({
      id: 'activation-1',
      organizationId: 'org-1',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 1,
      domain: 'wellness',
      status: 'published',
      publishedAt: '2026-07-26T00:00:00Z',
    });
  });

  it('maps a response row', () => {
    expect(
      mapResponseRow({
        id: 'response-1',
        organization_id: 'org-1',
        organization_form_template_id: 'activation-1',
        domain: 'wellness',
        definition_key: 'wellness.daily-checkin',
        definition_version: 1,
        player_id: 'player-1',
        submitted_by_user_id: 'user-1',
        recorded_at: '2026-07-26T06:00:00Z',
        answers: { mood: 4 },
        created_at: '2026-07-26T06:00:00Z',
        updated_at: '2026-07-26T06:00:00Z',
      }),
    ).toEqual({
      id: 'response-1',
      organizationId: 'org-1',
      organizationFormTemplateId: 'activation-1',
      domain: 'wellness',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 1,
      playerId: 'player-1',
      submittedByUserId: 'user-1',
      recordedAt: '2026-07-26T06:00:00Z',
      answers: { mood: 4 },
    });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npx vitest run src/modules/forms/formsMappers.test.ts
```

Expected: FAIL — cannot resolve `./formsMappers`.

- [ ] **Step 3: Write the types**

Create `src/modules/forms/forms.types.ts`:

```ts
import type { Database } from '@/shared/api/database.types';

export type FormDomain = Database['public']['Enums']['form_domain'];

export type FormTemplateStatus = 'draft' | 'published' | 'retired';

export type FormFieldDefinition =
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'scale';
      min: number;
      max: number;
    }
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'number';
      min?: number;
      max?: number;
      unit?: string;
    }
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'text';
      maxLength?: number;
    }
  | { key: string; label: string; required: boolean; type: 'boolean' }
  | { key: string; label: string; required: boolean; type: 'date' }
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'enum';
      options: string[];
    };

export interface FormTemplateDefinition {
  key: string;
  version: number;
  domain: FormDomain;
  title: string;
  description: string | null;
  fields: FormFieldDefinition[];
}

export interface OrganizationFormTemplate {
  id: string;
  organizationId: string;
  definitionKey: string;
  definitionVersion: number;
  domain: FormDomain;
  status: FormTemplateStatus;
  publishedAt: string | null;
}

export interface FormResponse {
  id: string;
  organizationId: string;
  organizationFormTemplateId: string;
  domain: FormDomain;
  definitionKey: string;
  definitionVersion: number;
  playerId: string;
  submittedByUserId: string | null;
  recordedAt: string;
  answers: Record<string, unknown>;
}
```

- [ ] **Step 4: Write the mappers**

Create `src/modules/forms/formsMappers.ts`:

```ts
import type { Database } from '@/shared/api/database.types';
import type {
  FormFieldDefinition,
  FormResponse,
  FormTemplateDefinition,
  FormTemplateStatus,
  OrganizationFormTemplate,
} from './forms.types';

type DefinitionRow =
  Database['public']['Tables']['form_template_definitions']['Row'];
type OrganizationTemplateRow =
  Database['public']['Tables']['organization_form_templates']['Row'];
type ResponseRow = Database['public']['Tables']['form_responses']['Row'];

function readString(source: Record<string, unknown>, property: string): string {
  const value = source[property];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`form field is missing ${property}`);
  }
  return value;
}

function readOptionalNumber(
  source: Record<string, unknown>,
  property: string,
): number | undefined {
  const value = source[property];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number') {
    throw new Error(`form field property ${property} must be a number`);
  }
  return value;
}

function readRequiredNumber(
  source: Record<string, unknown>,
  property: string,
  fieldKey: string,
): number {
  const value = readOptionalNumber(source, property);
  if (value === undefined) {
    throw new Error(`field ${fieldKey} requires ${property}`);
  }
  return value;
}

export function parseFormFields(payload: unknown): FormFieldDefinition[] {
  if (!Array.isArray(payload)) {
    throw new Error('form fields must be an array');
  }

  return payload.map((entry) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error('form fields must be an array');
    }
    const source = entry as Record<string, unknown>;
    const key = readString(source, 'key');
    const label = readString(source, 'label');
    const required = source.required === true;
    const type = readString(source, 'type');

    switch (type) {
      case 'scale':
        return {
          key,
          label,
          required,
          type,
          min: readRequiredNumber(source, 'min', key),
          max: readRequiredNumber(source, 'max', key),
        };
      case 'number': {
        const field: FormFieldDefinition = { key, label, required, type };
        const min = readOptionalNumber(source, 'min');
        const max = readOptionalNumber(source, 'max');
        if (min !== undefined) field.min = min;
        if (max !== undefined) field.max = max;
        if (typeof source.unit === 'string') field.unit = source.unit;
        return field;
      }
      case 'text': {
        const field: FormFieldDefinition = { key, label, required, type };
        const maxLength = readOptionalNumber(source, 'maxLength');
        if (maxLength !== undefined) field.maxLength = maxLength;
        return field;
      }
      case 'boolean':
      case 'date':
        return { key, label, required, type };
      case 'enum': {
        const options = source.options;
        if (
          !Array.isArray(options) ||
          options.length === 0 ||
          options.some((option) => typeof option !== 'string')
        ) {
          throw new Error(`enum field ${key} requires options`);
        }
        return { key, label, required, type, options: options as string[] };
      }
      default:
        throw new Error(`unsupported form field type: ${type}`);
    }
  });
}

export function mapDefinitionRow(row: DefinitionRow): FormTemplateDefinition {
  return {
    key: row.key,
    version: row.version,
    domain: row.domain,
    title: row.title,
    description: row.description,
    fields: parseFormFields(row.fields),
  };
}

export function mapOrganizationTemplateRow(
  row: OrganizationTemplateRow,
): OrganizationFormTemplate {
  return {
    id: row.id,
    organizationId: row.organization_id,
    definitionKey: row.definition_key,
    definitionVersion: row.definition_version,
    domain: row.domain,
    status: row.status as FormTemplateStatus,
    publishedAt: row.published_at,
  };
}

export function mapResponseRow(row: ResponseRow): FormResponse {
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationFormTemplateId: row.organization_form_template_id,
    domain: row.domain,
    definitionKey: row.definition_key,
    definitionVersion: row.definition_version,
    playerId: row.player_id,
    submittedByUserId: row.submitted_by_user_id,
    recordedAt: row.recorded_at,
    answers: (row.answers ?? {}) as Record<string, unknown>,
  };
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run:

```powershell
npx vitest run src/modules/forms/formsMappers.test.ts
npm run typecheck
```

Expected: all mapper tests pass and typecheck exits 0. If the generated `fields`/`answers` columns are typed as `Json`, the `parseFormFields(row.fields)` and `row.answers` casts above already accept that; no `as never` escapes are needed.

- [ ] **Step 6: Commit**

```powershell
git add src/modules/forms/forms.types.ts src/modules/forms/formsMappers.ts src/modules/forms/formsMappers.test.ts
git commit -m "feat: add form catalog types and row mappers"
```

---

### Task 8: Forms repository

**Files:**
- Create: `src/modules/forms/formsRepository.ts`
- Create: `src/modules/forms/formsRepository.test.ts`

**Interfaces:**
- Consumes: Task 7 types and mappers, `RepositoryError` from `@/modules/organizations/organization.types`, `Database` from Task 5.
- Produces: `createFormsRepository(client: SupabaseClient<Database>): FormsRepository` with `listDefinitions()`, `listOrganizationTemplates(organizationId)`, `publishTemplate(organizationId, definitionKey, definitionVersion)`, `retireTemplate(organizationId, definitionKey)`, `submitResponse(input: SubmitResponseInput)`, and `listResponses(organizationId, domain)`. Consumed by Task 9.

- [ ] **Step 1: Write the failing repository test**

Create `src/modules/forms/formsRepository.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { RepositoryError } from '@/modules/organizations/organization.types';
import { createFormsRepository } from './formsRepository';

const definitionRow = {
  key: 'wellness.daily-checkin',
  version: 1,
  domain: 'wellness',
  title: 'Check-in',
  description: null,
  fields: [
    { key: 'mood', label: 'Ánimo', type: 'scale', min: 1, max: 5, required: true },
  ],
  created_at: '2026-07-26T00:00:00Z',
};

const activationRow = {
  id: 'activation-1',
  organization_id: 'org-1',
  definition_key: 'wellness.daily-checkin',
  definition_version: 1,
  domain: 'wellness',
  status: 'published',
  published_at: '2026-07-26T00:00:00Z',
  created_at: '2026-07-26T00:00:00Z',
  updated_at: '2026-07-26T00:00:00Z',
};

function selectClient(result: { data: unknown; error: unknown }) {
  const order = vi.fn().mockResolvedValue(result);
  const eq = vi.fn(() => ({ order }));
  const select = vi.fn(() => ({ order, eq }));
  const from = vi.fn(() => ({ select }));
  return { client: { from } as never, from, select, eq, order };
}

describe('formsRepository reads', () => {
  it('lists catalog definitions ordered by key', async () => {
    const { client, from, order } = selectClient({
      data: [definitionRow],
      error: null,
    });

    const definitions = await createFormsRepository(client).listDefinitions();

    expect(from).toHaveBeenCalledWith('form_template_definitions');
    expect(order).toHaveBeenCalledWith('key');
    expect(definitions).toEqual([
      {
        key: 'wellness.daily-checkin',
        version: 1,
        domain: 'wellness',
        title: 'Check-in',
        description: null,
        fields: [
          { key: 'mood', label: 'Ánimo', type: 'scale', min: 1, max: 5, required: true },
        ],
      },
    ]);
  });

  it('scopes activations to the requested organization', async () => {
    const { client, eq } = selectClient({ data: [activationRow], error: null });

    const templates =
      await createFormsRepository(client).listOrganizationTemplates('org-1');

    expect(eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(templates[0]?.id).toBe('activation-1');
  });

  it('wraps a read failure in RepositoryError', async () => {
    const { client } = selectClient({
      data: null,
      error: { code: '42501', message: 'denied' },
    });

    await expect(
      createFormsRepository(client).listDefinitions(),
    ).rejects.toBeInstanceOf(RepositoryError);
  });
});

describe('formsRepository writes', () => {
  it('publishes through the RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: activationRow, error: null });

    const published = await createFormsRepository({ rpc } as never).publishTemplate(
      'org-1',
      'wellness.daily-checkin',
      1,
    );

    expect(rpc).toHaveBeenCalledWith('publish_form_template', {
      target_organization_id: 'org-1',
      target_definition_key: 'wellness.daily-checkin',
      target_definition_version: 1,
    });
    expect(published.status).toBe('published');
  });

  it('retires through the RPC', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: { ...activationRow, status: 'retired' }, error: null });

    const retired = await createFormsRepository({ rpc } as never).retireTemplate(
      'org-1',
      'wellness.daily-checkin',
    );

    expect(rpc).toHaveBeenCalledWith('retire_form_template', {
      target_organization_id: 'org-1',
      target_definition_key: 'wellness.daily-checkin',
    });
    expect(retired.status).toBe('retired');
  });

  it('submits a response through the RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        id: 'response-1',
        organization_id: 'org-1',
        organization_form_template_id: 'activation-1',
        domain: 'wellness',
        definition_key: 'wellness.daily-checkin',
        definition_version: 1,
        player_id: 'player-1',
        submitted_by_user_id: 'user-1',
        recorded_at: '2026-07-26T06:00:00Z',
        answers: { mood: 4 },
        created_at: '2026-07-26T06:00:00Z',
        updated_at: '2026-07-26T06:00:00Z',
      },
      error: null,
    });

    const response = await createFormsRepository({ rpc } as never).submitResponse({
      organizationId: 'org-1',
      organizationFormTemplateId: 'activation-1',
      playerId: 'player-1',
      answers: { mood: 4 },
      recordedAt: '2026-07-26T06:00:00Z',
    });

    expect(rpc).toHaveBeenCalledWith('submit_form_response', {
      target_organization_id: 'org-1',
      target_organization_form_template_id: 'activation-1',
      target_player_id: 'player-1',
      response_answers: { mood: 4 },
      response_recorded_at: '2026-07-26T06:00:00Z',
    });
    expect(response.id).toBe('response-1');
  });

  it('wraps a write failure in RepositoryError', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: null, error: { code: 'P0001', message: 'denied' } });

    await expect(
      createFormsRepository({ rpc } as never).publishTemplate(
        'org-1',
        'wellness.daily-checkin',
        1,
      ),
    ).rejects.toBeInstanceOf(RepositoryError);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npx vitest run src/modules/forms/formsRepository.test.ts
```

Expected: FAIL — cannot resolve `./formsRepository`.

- [ ] **Step 3: Write the repository**

Create `src/modules/forms/formsRepository.ts`:

```ts
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/api/database.types';
import { RepositoryError } from '@/modules/organizations/organization.types';
import {
  mapDefinitionRow,
  mapOrganizationTemplateRow,
  mapResponseRow,
} from './formsMappers';
import type {
  FormDomain,
  FormResponse,
  FormTemplateDefinition,
  OrganizationFormTemplate,
} from './forms.types';

export interface SubmitResponseInput {
  organizationId: string;
  organizationFormTemplateId: string;
  playerId: string;
  answers: Record<string, unknown>;
  recordedAt: string;
}

export interface FormsRepository {
  listDefinitions(): Promise<FormTemplateDefinition[]>;
  listOrganizationTemplates(
    organizationId: string,
  ): Promise<OrganizationFormTemplate[]>;
  publishTemplate(
    organizationId: string,
    definitionKey: string,
    definitionVersion: number,
  ): Promise<OrganizationFormTemplate>;
  retireTemplate(
    organizationId: string,
    definitionKey: string,
  ): Promise<OrganizationFormTemplate>;
  submitResponse(input: SubmitResponseInput): Promise<FormResponse>;
  listResponses(
    organizationId: string,
    domain: FormDomain,
  ): Promise<FormResponse[]>;
}

export function createFormsRepository(
  client: SupabaseClient<Database>,
): FormsRepository {
  return {
    async listDefinitions() {
      const { data, error } = await client
        .from('form_template_definitions')
        .select('*')
        .order('key');

      if (error) {
        throw new RepositoryError('list form definitions', error);
      }

      return data.map(mapDefinitionRow);
    },

    async listOrganizationTemplates(organizationId) {
      const { data, error } = await client
        .from('organization_form_templates')
        .select('*')
        .eq('organization_id', organizationId)
        .order('definition_key');

      if (error) {
        throw new RepositoryError('list organization form templates', error);
      }

      return data.map(mapOrganizationTemplateRow);
    },

    async publishTemplate(organizationId, definitionKey, definitionVersion) {
      const { data, error } = await client.rpc('publish_form_template', {
        target_organization_id: organizationId,
        target_definition_key: definitionKey,
        target_definition_version: definitionVersion,
      });

      if (error) {
        throw new RepositoryError('publish form template', error);
      }

      return mapOrganizationTemplateRow(data);
    },

    async retireTemplate(organizationId, definitionKey) {
      const { data, error } = await client.rpc('retire_form_template', {
        target_organization_id: organizationId,
        target_definition_key: definitionKey,
      });

      if (error) {
        throw new RepositoryError('retire form template', error);
      }

      return mapOrganizationTemplateRow(data);
    },

    async submitResponse(input) {
      const { data, error } = await client.rpc('submit_form_response', {
        target_organization_id: input.organizationId,
        target_organization_form_template_id: input.organizationFormTemplateId,
        target_player_id: input.playerId,
        response_answers: input.answers as never,
        response_recorded_at: input.recordedAt,
      });

      if (error) {
        throw new RepositoryError('submit form response', error);
      }

      return mapResponseRow(data);
    },

    async listResponses(organizationId, domain) {
      const { data, error } = await client
        .from('form_responses')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('domain', domain)
        .order('recorded_at', { ascending: false });

      if (error) {
        throw new RepositoryError('list form responses', error);
      }

      return data.map(mapResponseRow);
    },
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```powershell
npx vitest run src/modules/forms/formsRepository.test.ts
npm run typecheck
```

Expected: all repository tests pass and typecheck exits 0.

The `listResponses` chain calls `.eq()` twice, which the test double in Step 1 does not exercise; that method is covered by the pgTAP policy tests and by Phase 2. If `npm run lint` objects to the unused `FormDomain` import in a future edit, keep it — it is part of the exported signature.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/forms/formsRepository.ts src/modules/forms/formsRepository.test.ts
git commit -m "feat: add typed forms repository"
```

---

### Task 9: Forms administration screen

**Files:**
- Create: `src/modules/forms/FormsAdminPage.tsx`
- Create: `src/modules/forms/FormsAdminPage.test.tsx`

**Interfaces:**
- Consumes: `createFormsRepository` from Task 8, `useAuth`, `can`, `getSupabaseBrowserClient`.
- Produces: `FormsAdminPage`, a named export rendering a heading named `Formularios`. Consumed by Task 10.

- [ ] **Step 1: Write the failing page test**

Create `src/modules/forms/FormsAdminPage.test.tsx`:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/modules/auth/authContext';
import type { OrganizationRole } from '@/modules/organizations/organization.types';
import { FormsAdminPage } from './FormsAdminPage';

const stubs = vi.hoisted(() => ({
  listDefinitions: vi.fn(),
  listOrganizationTemplates: vi.fn(),
  publishTemplate: vi.fn(),
  retireTemplate: vi.fn(),
}));

vi.mock('@/shared/api/supabase', () => ({
  getSupabaseBrowserClient: () => ({}),
}));
vi.mock('./formsRepository', () => ({
  createFormsRepository: () => ({
    listDefinitions: stubs.listDefinitions,
    listOrganizationTemplates: stubs.listOrganizationTemplates,
    publishTemplate: stubs.publishTemplate,
    retireTemplate: stubs.retireTemplate,
    submitResponse: vi.fn(),
    listResponses: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const definition = {
  key: 'wellness.daily-checkin',
  version: 1,
  domain: 'wellness' as const,
  title: 'Check-in diario de bienestar',
  description: 'Percepción diaria.',
  fields: [],
};

function authValue(roles: OrganizationRole[]): AuthContextValue {
  return {
    session: {
      status: 'active',
      userId: 'user-1',
      email: 'user@example.com',
      displayName: 'User',
      activeMembershipId: 'membership-1',
      activeOrganizationId: 'org-1',
      activeOrganizationName: 'Org',
      roles,
    },
    isLoading: false,
    error: null,
    signIn: vi.fn(),
    signOut: vi.fn(),
    reloadSession: vi.fn(),
  };
}

function renderPage(roles: OrganizationRole[] = ['owner']) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue(roles)}>
        <FormsAdminPage />
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('FormsAdminPage', () => {
  it('denies a role without forms.manage', () => {
    renderPage(['coach']);

    expect(
      screen.getByText('No tenés permisos para administrar los formularios.'),
    ).toBeInTheDocument();
  });

  it('shows the loading state while the catalog resolves', () => {
    stubs.listDefinitions.mockReturnValue(new Promise(() => {}));
    stubs.listOrganizationTemplates.mockReturnValue(new Promise(() => {}));

    renderPage();

    expect(screen.getByText('Cargando el catálogo…')).toBeInTheDocument();
  });

  it('shows the empty state when the catalog has no definitions', async () => {
    stubs.listDefinitions.mockResolvedValue([]);
    stubs.listOrganizationTemplates.mockResolvedValue([]);

    renderPage();

    expect(
      await screen.findByText('Todavía no hay formularios en el catálogo.'),
    ).toBeInTheDocument();
  });

  it('shows an error state when the catalog fails to load', async () => {
    stubs.listDefinitions.mockRejectedValue(new Error('nope'));
    stubs.listOrganizationTemplates.mockResolvedValue([]);

    renderPage();

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('No pudimos cargar el catálogo de formularios.');
  });

  it('publishes a definition that is not activated', async () => {
    const user = userEvent.setup();
    stubs.listDefinitions.mockResolvedValue([definition]);
    stubs.listOrganizationTemplates.mockResolvedValue([]);
    stubs.publishTemplate.mockResolvedValue({
      id: 'activation-1',
      organizationId: 'org-1',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 1,
      domain: 'wellness',
      status: 'published',
      publishedAt: '2026-07-26T00:00:00Z',
    });

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Publicar' }));

    await waitFor(() =>
      expect(stubs.publishTemplate).toHaveBeenCalledWith(
        'org-1',
        'wellness.daily-checkin',
        1,
      ),
    );
  });

  it('retires a published definition', async () => {
    const user = userEvent.setup();
    stubs.listDefinitions.mockResolvedValue([definition]);
    stubs.listOrganizationTemplates.mockResolvedValue([
      {
        id: 'activation-1',
        organizationId: 'org-1',
        definitionKey: 'wellness.daily-checkin',
        definitionVersion: 1,
        domain: 'wellness' as const,
        status: 'published' as const,
        publishedAt: '2026-07-26T00:00:00Z',
      },
    ]);
    stubs.retireTemplate.mockResolvedValue({
      id: 'activation-1',
      organizationId: 'org-1',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 1,
      domain: 'wellness',
      status: 'retired',
      publishedAt: '2026-07-26T00:00:00Z',
    });

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Retirar' }));

    await waitFor(() =>
      expect(stubs.retireTemplate).toHaveBeenCalledWith(
        'org-1',
        'wellness.daily-checkin',
      ),
    );
  });

  it('reports a failed publication without losing the list', async () => {
    const user = userEvent.setup();
    stubs.listDefinitions.mockResolvedValue([definition]);
    stubs.listOrganizationTemplates.mockResolvedValue([]);
    stubs.publishTemplate.mockRejectedValue(new Error('denied'));

    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Publicar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos completar la acción. Intentá nuevamente.',
    );
    expect(screen.getByText('Check-in diario de bienestar')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npx vitest run src/modules/forms/FormsAdminPage.test.tsx
```

Expected: FAIL — cannot resolve `./FormsAdminPage`.

- [ ] **Step 3: Write the page**

Create `src/modules/forms/FormsAdminPage.tsx`:

```tsx
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import { createFormsRepository } from './formsRepository';
import type { FormDomain, OrganizationFormTemplate } from './forms.types';

const domainLabels: Readonly<Record<FormDomain, string>> = {
  wellness: 'Bienestar',
  nutrition: 'Nutrición',
  medical: 'Medicina',
  physical: 'Preparación física',
  attendance: 'Asistencia',
};

const statusLabels: Readonly<Record<OrganizationFormTemplate['status'], string>> = {
  draft: 'Borrador',
  published: 'Publicado',
  retired: 'Retirado',
};

export function FormsAdminPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const repository = useMemo(
    () => createFormsRepository(getSupabaseBrowserClient()),
    [],
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const organizationId =
    session.status === 'active' ? session.activeOrganizationId : null;
  const allowed = session.status === 'active' && can(session.roles, 'forms.manage');
  const enabled = Boolean(organizationId && allowed);

  const definitions = useQuery({
    queryKey: ['form-definitions'] as const,
    queryFn: () => repository.listDefinitions(),
    enabled,
  });
  const activations = useQuery({
    queryKey: ['organization', organizationId, 'form-templates'] as const,
    queryFn: () => repository.listOrganizationTemplates(organizationId!),
    enabled,
  });

  const invalidateActivations = (targetOrganizationId: string) =>
    queryClient.invalidateQueries({
      queryKey: ['organization', targetOrganizationId, 'form-templates'],
    });

  const publish = useMutation({
    mutationFn: (input: {
      organizationId: string;
      definitionKey: string;
      definitionVersion: number;
    }) =>
      repository.publishTemplate(
        input.organizationId,
        input.definitionKey,
        input.definitionVersion,
      ),
    onSuccess: (_data, variables) =>
      invalidateActivations(variables.organizationId),
  });
  const retire = useMutation({
    mutationFn: (input: { organizationId: string; definitionKey: string }) =>
      repository.retireTemplate(input.organizationId, input.definitionKey),
    onSuccess: (_data, variables) =>
      invalidateActivations(variables.organizationId),
  });

  if (isAuthLoading) {
    return <p aria-live="polite">Cargando administración de formularios…</p>;
  }
  if (!organizationId || !allowed) {
    return <p>No tenés permisos para administrar los formularios.</p>;
  }

  async function runAction(action: () => Promise<unknown>): Promise<void> {
    setActionError(null);
    try {
      await action();
    } catch {
      setActionError('No pudimos completar la acción. Intentá nuevamente.');
    }
  }

  const activationByKey = new Map(
    (activations.data ?? []).map((activation) => [
      activation.definitionKey,
      activation,
    ]),
  );
  const isPending = publish.isPending || retire.isPending;

  return (
    <section className="workspace-page" aria-labelledby="forms-admin-heading">
      <header className="workspace-header">
        <span className="production-eyebrow">Catálogo de datos</span>
        <h1 id="forms-admin-heading">Formularios</h1>
        <p>
          Publicá los formularios del catálogo para habilitarlos en tu
          organización, o retiralos para dejar de recibir nuevas cargas.
        </p>
      </header>

      {actionError && (
        <p className="workspace-alert" role="alert">
          {actionError}
        </p>
      )}

      <article className="workspace-card">
        <div className="workspace-card__header">
          <div>
            <span className="workspace-card__kicker">Catálogo</span>
            <h2>Formularios disponibles</h2>
          </div>
          <span className="workspace-count">{definitions.data?.length ?? 0}</span>
        </div>

        {definitions.isLoading || activations.isLoading ? (
          <p className="workspace-status">Cargando el catálogo…</p>
        ) : definitions.isError || activations.isError ? (
          <p className="workspace-alert" role="alert">
            No pudimos cargar el catálogo de formularios.
          </p>
        ) : !definitions.data?.length ? (
          <p className="workspace-status">
            Todavía no hay formularios en el catálogo.
          </p>
        ) : (
          <ul className="workspace-list">
            {definitions.data.map((definition) => {
              const activation = activationByKey.get(definition.key);
              const isPublished = activation?.status === 'published';

              return (
                <li className="workspace-list__item" key={definition.key}>
                  <div>
                    <strong>{definition.title}</strong>
                    <span>
                      {domainLabels[definition.domain]} · versión{' '}
                      {definition.version} ·{' '}
                      {activation
                        ? statusLabels[activation.status]
                        : 'Sin publicar'}
                    </span>
                  </div>
                  <div className="workspace-actions">
                    <button
                      className="workspace-button workspace-button--primary"
                      type="button"
                      disabled={isPending || isPublished}
                      onClick={() =>
                        void runAction(() =>
                          publish.mutateAsync({
                            organizationId,
                            definitionKey: definition.key,
                            definitionVersion: definition.version,
                          }),
                        )
                      }
                    >
                      Publicar
                    </button>
                    <button
                      className="workspace-button workspace-button--danger"
                      type="button"
                      disabled={isPending || !isPublished}
                      onClick={() =>
                        void runAction(() =>
                          retire.mutateAsync({
                            organizationId,
                            definitionKey: definition.key,
                          }),
                        )
                      }
                    >
                      Retirar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>
    </section>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run:

```powershell
npx vitest run src/modules/forms/FormsAdminPage.test.tsx
npm run typecheck
```

Expected: all seven page tests pass and typecheck exits 0.

- [ ] **Step 5: Commit**

```powershell
git add src/modules/forms/FormsAdminPage.tsx src/modules/forms/FormsAdminPage.test.tsx
git commit -m "feat: add forms administration screen"
```

---

### Task 10: Route policy and shell wiring

**Files:**
- Modify: `src/app/router/routePolicy.ts`
- Modify: `src/app/ProductionApp.tsx`
- Modify: `src/app/ProductionRoutes.test.tsx`

**Interfaces:**
- Consumes: `FormsAdminPage` from Task 9, `forms.manage` from Task 6.
- Produces: the `/admin/forms` route, guarded by `RequireCapability`, and a navigation entry rendered only when `can(roles, 'forms.manage')`.

- [ ] **Step 1: Extend the failing route boundary test**

In `src/app/ProductionRoutes.test.tsx`, add these two cases to the `it.each` array, after the `/audit` owner case:

```ts
    {
      path: '/admin/forms',
      capability: 'forms.manage',
      roles: ['coach'] as OrganizationRole[],
      expectedHeading: '403 Forbidden',
    },
    {
      path: '/admin/forms',
      capability: 'forms.manage',
      roles: ['owner'] as OrganizationRole[],
      expectedHeading: 'Formularios',
    },
```

- [ ] **Step 2: Run the test to verify it fails**

Run:

```powershell
npx vitest run src/app/ProductionRoutes.test.tsx
```

Expected: FAIL — the owner case renders the not-found page rather than a heading named `Formularios`.

- [ ] **Step 3: Register the route policy**

In `src/app/router/routePolicy.ts`, replace the object with:

```ts
export const routePolicy = {
  '/admin/forms': 'forms.manage',
  '/admin/members': 'members.manage',
  '/admin/organization': 'organization.update',
  '/admin/roster': 'roster.manage',
  '/audit': 'audit.read',
} as const satisfies Record<string, Capability>;
```

- [ ] **Step 4: Wire the route and navigation**

In `src/app/ProductionApp.tsx`, add this import after the `AuthProvider` import group, keeping alphabetical order within the `@/modules` block:

```ts
import { FormsAdminPage } from '@/modules/forms/FormsAdminPage';
```

In `ProductionShell`, add this navigation entry immediately after the `/admin/roster` block:

```tsx
          {can(roles, routePolicy['/admin/forms']) && (
            <NavLink to="/admin/forms">Formularios</NavLink>
          )}
```

In `ProductionRoutes`, add this route immediately after the `/admin/roster` route element:

```tsx
            <Route
              element={
                <RequireCapability capability={routePolicy['/admin/forms']} />
              }
            >
              <Route path="/admin/forms" element={<FormsAdminPage />} />
            </Route>
```

- [ ] **Step 5: Run the test to verify it passes**

Run:

```powershell
npx vitest run src/app/ProductionRoutes.test.tsx
```

Expected: all route boundary cases pass, including both `/admin/forms` cases.

- [ ] **Step 6: Run the full verification suite**

Run:

```powershell
npm run lint
npm run typecheck
npm run typecheck:edge
npm test
npm run test:db
npm run build
```

Expected: every command exits 0.

- [ ] **Step 7: Commit**

```powershell
git add src/app/router/routePolicy.ts src/app/ProductionApp.tsx src/app/ProductionRoutes.test.tsx
git commit -m "feat: expose the forms administration route in production"
```

---

## Production rollout

Only after every task above is committed and `npm run test:db` passes locally.

- [ ] **Step 1: Confirm the remote project and review the pending migrations**

Run:

```powershell
npx supabase link --project-ref <production-project-ref>
npx supabase migration list
```

Expected: the three `20260726120000`, `20260726120100`, and `20260726120200` migrations appear as local-only.

- [ ] **Step 2: Apply the migrations**

Run:

```powershell
npx supabase db push
```

Expected: the three migrations apply. They create new objects only; no existing table is altered.

- [ ] **Step 3: Verify in the browser**

Sign in as an owner and check, in order: `/admin/forms` renders the five catalog entries; publishing one moves its status to `Publicado`; retiring it moves the status to `Retirado`; reloading `/admin/forms` directly keeps the state; a non-owner reaches `403 Forbidden`; the layout holds at a 375px viewport; a blocked network request surfaces the error state rather than a blank page; sign-out returns to the login screen.

- [ ] **Step 4: Rollback procedure, if needed**

Run against the production database only if the rollout must be reverted:

```sql
drop function if exists public.submit_form_response(uuid, uuid, uuid, jsonb, timestamptz);
drop function if exists public.retire_form_template(uuid, text);
drop function if exists public.publish_form_template(uuid, text, integer);
drop function if exists app_private.validate_form_answers(jsonb, jsonb);
drop table if exists public.form_responses;
drop table if exists public.organization_form_templates;
drop table if exists public.form_template_definitions;
drop function if exists app_private.player_may_access_own(public.form_domain, text);
drop function if exists app_private.has_form_domain_access(uuid, public.form_domain, text);
drop type if exists public.form_domain;
```

This touches no platform table. It loses only form catalog data created after the rollout.
