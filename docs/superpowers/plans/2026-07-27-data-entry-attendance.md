# Data Entry and Attendance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Phase 2 of the legacy feature promotion roadmap — an attendance grid, a generic dynamic form runner, and the upsert-based write path they need, so an authorized coach can record and correct responses while an unauthorized user is refused in both the interface and the database.

**Architecture:** Two additive SQL migrations turn `submit_form_response` into an upsert on a new natural key and add a batch command for the grid. A new `src/modules/dataEntry/` module holds three screens plus pure answer handling; data access stays in the existing `src/modules/forms/formsRepository.ts`.

**Tech Stack:** PostgreSQL 15 (Supabase), pgTAP, TypeScript, React 19, TanStack Query v5, React Router 8, Vite, Vitest, Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-07-27-data-entry-attendance-design.md`

## Execution mode: short cycle

Same shortened TDD cycle the Phase 1 plan used. It overrides the step structure
written inside each task:

- **Skip every "run the test to verify it fails" step.** Write the test file and
  the implementation together, then run the suite once.
- Each task collapses to: write test, write implementation, run the verification
  command once, commit.
- If that single run fails, debug normally — do not add a red-phase run to
  "confirm" a failure you already have.
- Coverage is not reduced. The pgTAP suite in Task 2 is the exit criterion for
  the write path and the only thing standing between a permission mistake and
  medical data being written by the wrong role.

## Global Constraints

- Migrations are additive. No `DROP TABLE`. The only `ALTER` statements target
  the three Phase 1 tables, which hold zero responses in production.
- The authorization matrix in the Phase 1 spec is unchanged and remains the
  single specification. SQL is the enforcement boundary; `capabilities.ts` only
  gates the interface.
- Every write goes through a `security definer` RPC. Do not add `insert`,
  `update`, or `delete` RLS policies to the three tables.
- Every RPC inserts exactly one `public.audit_log` row in the same transaction.
- Response audit metadata must never contain answer values; they may be medical
  data.
- All new SQL functions use `set search_path = ''` and schema-qualify every
  reference including `pg_catalog` builtins. The exception is SQL grammar —
  `coalesce`, `any`, `array[]`, casts — which performs no function lookup.
  `pg_catalog.coalesce(...)` is an error, not a hardening.
- New functions default to `execute` granted to `PUBLIC`. Every new function
  needs an explicit `revoke execute ... from public, anon` before any `grant`.
- Do not import from `src/pages`, `src/components`, `src/legacy`, or `src/lib`
  in any new file. Do not modify `src/app/DemoApp.tsx`.
- Spanish user-facing copy, UTF-8, matching the existing production screens.
  Route paths stay in English, matching `/admin/forms` and `/roster`.
- Write errors render as an inline `role="alert"`, matching `MembersPage` and
  `FormsAdminPage`. Do not introduce `sonner` toasts on these screens.
- `git config user.email` must be an email registered on the Vercel account
  (`mati.cirillo@gmail.com`), or the deployment is blocked before it builds.

## File structure

| File | Responsibility | Task |
|---|---|---|
| `supabase/migrations/20260727120000_form_capture_schema.sql` | natural key, submitter index, field-key uniqueness | 1 |
| `supabase/migrations/20260727120100_form_capture_commands.sql` | `invoker` matrix fn, upsert submit, batch submit | 2 |
| `supabase/tests/database/010_form_capture.test.sql` | pgTAP for both migrations | 1, 2 |
| `src/modules/forms/formsMappers.ts` | reject duplicate field keys | 3 |
| `src/modules/forms/formsRepository.ts` | `submitResponseBatch`, `listResponsesForTemplate` | 3 |
| `src/modules/dataEntry/dataEntry.types.ts` | `WritableTemplate`, `AnswerDraft`, `AnswerErrors` | 4 |
| `src/modules/dataEntry/formAnswers.ts` | pure draft build/hydrate/coerce/validate | 4 |
| `src/modules/dataEntry/FormFieldControl.tsx` | one control per field type | 4 |
| `src/modules/authorization/capabilities.ts` | `data-entry.access` | 5 |
| `src/app/router/routePolicy.ts`, `src/app/ProductionApp.tsx` | three routes, nav link, home card | 5, 8 |
| `src/modules/dataEntry/DataEntryHubPage.tsx` | writable published templates | 5 |
| `src/modules/dataEntry/AttendanceEntryPage.tsx` | squad × date grid, bulk submit | 6 |
| `src/modules/dataEntry/FormEntryPage.tsx` | generic runner | 7 |
| `tests/e2e/data-entry.spec.ts`, `tests/e2e/forms-admin.spec.ts` | browser coverage | 8 |

## Existing fixtures

`supabase/seed.sql` provides everything the database tests need. Do not modify
it.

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
| Player row (org one), linked | `40000000-0000-4000-8000-000000000001` |
| Player row (org two), unlinked | `40000000-0000-4000-8000-000000000002` |

Database tests need the stack running:

```powershell
npx supabase start
npm run test:db
```

---

### Task 1: Natural key, submitter index, and field-key uniqueness

**Files:**
- Create: `supabase/migrations/20260727120000_form_capture_schema.sql`
- Create: `supabase/tests/database/010_form_capture.test.sql`

**Interfaces:**
- Consumes: `public.form_responses`, `public.form_template_definitions` from Phase 1.
- Produces: unique index `form_responses_natural_key_idx` on
  `(organization_id, organization_form_template_id, player_id, recorded_at)`;
  index `form_responses_org_submitter_idx`; function
  `app_private.form_field_keys_are_unique(field_definitions jsonb) returns boolean`;
  constraint `form_template_definitions_distinct_field_keys`.

- [ ] **Step 1: Write the migration**

```sql
create unique index form_responses_natural_key_idx
  on public.form_responses (
    organization_id,
    organization_form_template_id,
    player_id,
    recorded_at
  );

create index form_responses_org_submitter_idx
  on public.form_responses (organization_id, submitted_by_user_id);

create or replace function app_private.form_field_keys_are_unique(
  field_definitions jsonb
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.count(distinct field ->> 'key')
       = pg_catalog.count(*)
  from pg_catalog.jsonb_array_elements(field_definitions) as field;
$$;

revoke execute on function app_private.form_field_keys_are_unique(jsonb)
from public, anon, authenticated;

alter table public.form_template_definitions
  add constraint form_template_definitions_distinct_field_keys
  check (app_private.form_field_keys_are_unique(fields));
```

A `check` constraint cannot contain a subquery, which is why the predicate is an
`immutable` function. `execute` is revoked from `authenticated` as well: the
constraint is evaluated by the system, not called from the client.

- [ ] **Step 2: Write the pgTAP file with the Task 1 assertions**

Create `supabase/tests/database/010_form_capture.test.sql` starting with
`begin; select plan(20);` and these three assertions. Task 2 appends the rest;
do not lower the plan count between tasks.

```sql
select throws_ok(
  $$
    insert into public.form_template_definitions (
      key, version, domain, title, fields
    )
    values (
      'wellness.duplicated', 1, 'wellness', 'Duplicated',
      '[
        {"key": "a", "label": "A", "type": "boolean", "required": false},
        {"key": "a", "label": "A again", "type": "boolean", "required": false}
      ]'::jsonb
    )
  $$,
  '23514',
  null,
  'a definition with duplicate field keys is rejected'
);

select lives_ok(
  $$
    insert into public.form_template_definitions (
      key, version, domain, title, fields
    )
    values (
      'wellness.distinct', 1, 'wellness', 'Distinct',
      '[
        {"key": "a", "label": "A", "type": "boolean", "required": false},
        {"key": "b", "label": "B", "type": "boolean", "required": false}
      ]'::jsonb
    )
  $$,
  'a definition with distinct field keys is accepted'
);

select has_index(
  'public',
  'form_responses',
  'form_responses_org_submitter_idx',
  'the submitter foreign key has a supporting index'
);
```

- [ ] **Step 3: Reset and run the database suite once**

```powershell
npx supabase db reset
npm run test:db
```

Expected: `010_form_capture.test.sql` reports three passing assertions and
`# Looks like you planned 20 tests but ran 3`, which is the placeholder state
until Task 2. All earlier files stay green — in particular
`009_form_catalog_commands.test.sql`, whose submissions must not trip the new
unique index.

- [ ] **Step 4: Regenerate types and commit**

```powershell
npm run db:types
git add supabase/migrations/20260727120000_form_capture_schema.sql supabase/tests/database/010_form_capture.test.sql src/shared/api/database.types.ts supabase/functions/_shared/database.types.ts
git commit -m "feat: add the form response natural key and field key uniqueness"
```

---

### Task 2: Upsert submission and the batch command

**Files:**
- Create: `supabase/migrations/20260727120100_form_capture_commands.sql`
- Modify: `supabase/tests/database/010_form_capture.test.sql` (append)

**Interfaces:**
- Consumes: Task 1 index; `app_private.has_org_role`, `app_private.is_active_member`, `app_private.is_linked_player`, `app_private.player_may_access_own`, `app_private.validate_form_answers`, `public.audit_log`.
- Produces: `app_private.has_form_domain_access` recreated as `security invoker`;
  `public.submit_form_response(uuid, uuid, uuid, jsonb, timestamptz) returns public.form_responses`
  as an upsert; `public.submit_form_response_batch(target_organization_id uuid, target_organization_form_template_id uuid, response_recorded_at timestamptz, response_entries jsonb) returns setof public.form_responses`,
  executable by `authenticated`. Audit actions `form_response.submitted`,
  `form_response.updated`, `form_response.batch_submitted`, target type
  `form_response` and `form_template` respectively for the batch.

- [ ] **Step 1: Recreate the matrix function as `invoker`**

Copy the body verbatim from
`supabase/migrations/20260726120100_form_catalog_security.sql`, changing only
`security definer` to `security invoker`. Re-issue the `revoke`/`grant` pair
afterwards, because `create or replace` does not reset them but the migration
must be self-contained when replayed onto a fresh database.

- [ ] **Step 2: Turn `submit_form_response` into an upsert**

Copy the existing body from
`supabase/migrations/20260726120200_form_catalog_commands.sql` and change only
the write and the audit. Every permission, publication, player, and validation
check above it stays exactly as written.

```sql
  insert into public.form_responses ( /* same column list */ )
  values ( /* same values, with coalesce(response_recorded_at, pg_catalog.now()) */ )
  on conflict (
    organization_id,
    organization_form_template_id,
    player_id,
    recorded_at
  ) do update
  set
    answers = excluded.answers,
    submitted_by_user_id = excluded.submitted_by_user_id
  returning *, (xmax <> 0) into created_response, response_was_updated;
```

Declare `response_was_updated boolean;` alongside the existing variables. The
audit action becomes:

```sql
    case when response_was_updated
      then 'form_response.updated'
      else 'form_response.submitted'
    end,
```

`xmax <> 0` distinguishes an updated row from an inserted one inside the same
statement, which is what lets one write path report two audit actions.

- [ ] **Step 3: Write the batch command**

```sql
create or replace function public.submit_form_response_batch(
  target_organization_id uuid,
  target_organization_form_template_id uuid,
  response_recorded_at timestamptz,
  response_entries jsonb
)
returns setof public.form_responses
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  activation public.organization_form_templates%rowtype;
  definition_fields jsonb;
  entry jsonb;
  entry_player_id uuid;
  entry_answers jsonb;
  entry_count integer;
  recorded_instant timestamptz := coalesce(
    response_recorded_at,
    pg_catalog.now()
  );
  created_count integer := 0;
  updated_count integer := 0;
  written_response public.form_responses%rowtype;
  response_was_updated boolean;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001', message = 'authentication required';
  end if;

  if pg_catalog.jsonb_typeof(response_entries) <> 'array' then
    raise exception using
      errcode = 'P0001', message = 'entries must be a JSON array';
  end if;

  entry_count := pg_catalog.jsonb_array_length(response_entries);
  if entry_count = 0 then
    raise exception using
      errcode = 'P0001', message = 'batch is empty';
  end if;
  if entry_count > 200 then
    raise exception using
      errcode = 'P0001', message = 'batch exceeds 200 entries';
  end if;

  if not app_private.is_active_member(target_organization_id) then
    raise exception using
      errcode = 'P0001', message = 'form write permission required';
  end if;

  select * into activation
  from public.organization_form_templates template
  where template.organization_id = target_organization_id
    and template.id = target_organization_form_template_id;

  if activation.id is null then
    raise exception using
      errcode = 'P0001', message = 'form template not found';
  end if;

  if not app_private.has_form_domain_access(
    target_organization_id, activation.domain, 'write'
  ) then
    raise exception using
      errcode = 'P0001', message = 'form write permission required';
  end if;

  if activation.status <> 'published' then
    raise exception using
      errcode = 'P0001', message = 'form template is not published';
  end if;

  select definition.fields into definition_fields
  from public.form_template_definitions definition
  where definition.key = activation.definition_key
    and definition.version = activation.definition_version;

  if definition_fields is null then
    raise exception using
      errcode = 'P0001', message = 'form template definition not found';
  end if;

  if (
    select pg_catalog.count(distinct candidate ->> 'player_id')
    from pg_catalog.jsonb_array_elements(response_entries) as candidate
  ) <> entry_count then
    raise exception using
      errcode = 'P0001', message = 'batch repeats a player';
  end if;

  for entry in
    select * from pg_catalog.jsonb_array_elements(response_entries)
  loop
    entry_player_id := (entry ->> 'player_id')::uuid;
    entry_answers := entry -> 'answers';

    if entry_player_id is null then
      raise exception using
        errcode = 'P0001', message = 'entry is missing player_id';
    end if;

    if not exists (
      select 1 from public.players player
      where player.organization_id = target_organization_id
        and player.id = entry_player_id
    ) then
      raise exception using
        errcode = 'P0001',
        message = pg_catalog.format(
          'player not found in organization: %s', entry_player_id
        );
    end if;

    perform app_private.validate_form_answers(
      definition_fields, entry_answers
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
      entry_player_id,
      actor_user_id,
      recorded_instant,
      entry_answers
    )
    on conflict (
      organization_id,
      organization_form_template_id,
      player_id,
      recorded_at
    ) do update
    set
      answers = excluded.answers,
      submitted_by_user_id = excluded.submitted_by_user_id
    returning *, (xmax <> 0) into written_response, response_was_updated;

    if response_was_updated then
      updated_count := updated_count + 1;
    else
      created_count := created_count + 1;
    end if;

    return next written_response;
  end loop;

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
    'form_response.batch_submitted',
    'form_template',
    activation.id::text,
    pg_catalog.jsonb_build_object(
      'domain', activation.domain,
      'definition_key', activation.definition_key,
      'recorded_at', recorded_instant,
      'player_count', entry_count,
      'created_count', created_count,
      'updated_count', updated_count
    )
  );

  return;
end;
$$;

revoke execute on function public.submit_form_response_batch(
  uuid, uuid, timestamptz, jsonb
) from public, anon;
grant execute on function public.submit_form_response_batch(
  uuid, uuid, timestamptz, jsonb
) to authenticated;
```

The metadata carries counts and identifiers, never `answers`. The batch audits
against `form_template` rather than `form_response` because it has no single
response to point at; each written row carries its own `submitted_by_user_id`
and `updated_at` for per-response provenance.

- [ ] **Step 4: Append the remaining pgTAP assertions**

Append to `supabase/tests/database/010_form_capture.test.sql`, before
`select * from finish();`, covering in this order:

1. Owner publishes `attendance.session`; a coach submits one response at a fixed
   `recorded_at`; a second `submit_form_response` at the same `recorded_at`
   leaves exactly one row (`is(count, 1)`).
2. That row's `answers` reflects the second submission, not the first.
3. Exactly one `form_response.submitted` and one `form_response.updated` audit
   row exist for it.
4. A coach batch of three players at one `recorded_at` returns three rows and
   creates three responses.
5. Exactly one `form_response.batch_submitted` audit row exists, and
   `is_empty` over `audit_log where action = 'form_response.batch_submitted'
   and metadata ? 'answers'`.
6. That audit row's metadata reports `created_count` 3 and `updated_count` 0.
7. Rerunning the identical batch still leaves three responses, and the newest
   audit row reports `created_count` 0 and `updated_count` 3.
8. A batch whose third entry carries `{"status": "teleported"}` throws
   `field status is not an allowed option`, and afterwards the response count is
   unchanged — the atomicity assertion.
9. A coach batch against the `medical.injury-report` activation throws
   `form write permission required`.
10. Organization two's owner batching into organization one throws
    `form write permission required`.
11. A batch against a retired activation throws
    `form template is not published`.
12. An empty array throws `batch is empty`.
13. A 201-entry array throws `batch exceeds 200 entries`; build it with
    `pg_catalog.jsonb_agg` over `generate_series`.
14. A batch repeating one `player_id` throws `batch repeats a player`.
15. With `has_form_domain_access` now `invoker`: as the coach,
    `ok(has_form_domain_access(org_one, 'attendance', 'write'))`,
    `ok(not has_form_domain_access(org_one, 'medical', 'read'))`; as the
    nutritionist, `ok(has_form_domain_access(org_one, 'nutrition', 'write'))`
    and `ok(not has_form_domain_access(org_one, 'medical', 'read'))`.

Set the final plan count to the actual number of assertions written.

- [ ] **Step 5: Reset, run once, regenerate types, commit**

```powershell
npx supabase db reset
npm run test:db
npm run db:types
git add supabase/migrations/20260727120100_form_capture_commands.sql supabase/tests/database/010_form_capture.test.sql src/shared/api/database.types.ts supabase/functions/_shared/database.types.ts
git commit -m "feat: make form submission an upsert and add the batch command"
```

Expected: nine database test files pass. `009_form_catalog_commands.test.sql`
asserted `count(*) = 2` for `form_response.submitted`; confirm its two
submissions still insert rather than update, and adjust that file only if the
new upsert legitimately changed its outcome.

---

### Task 3: Repository and mapper support

**Files:**
- Modify: `src/modules/forms/formsRepository.ts`, `src/modules/forms/formsRepository.test.ts`
- Modify: `src/modules/forms/formsMappers.ts`, `src/modules/forms/formsMappers.test.ts`

**Interfaces:**
- Consumes: `submit_form_response_batch` from Task 2; `RepositoryError` from `@/modules/organizations/organization.types`.
- Produces:

```ts
export interface SubmitResponseBatchEntry {
  playerId: string;
  answers: Record<string, unknown>;
}

export interface SubmitResponseBatchInput {
  organizationId: string;
  organizationFormTemplateId: string;
  recordedAt: string;
  entries: SubmitResponseBatchEntry[];
}

// added to FormsRepository
submitResponseBatch(input: SubmitResponseBatchInput): Promise<FormResponse[]>;
listResponsesForTemplate(
  organizationId: string,
  organizationFormTemplateId: string,
  recordedAt: string,
): Promise<FormResponse[]>;
```

- [ ] **Step 1: Reject duplicate field keys in `parseFormFields`**

`parseFormFields` currently maps each entry independently. Collect the parsed
fields, then throw `` new Error(`duplicate form field key: ${key}`) `` when a key
repeats. This is the client-side half of the constraint added in Task 1; the
generic runner in Task 7 renders one control per field, and two controls sharing
a key would write a silently ambiguous `answers` object.

Add to `formsMappers.test.ts`: a `fields` array with two entries keyed `a`
throws, and the existing well-formed payload still parses.

- [ ] **Step 2: Add the two repository methods**

`submitResponseBatch` calls `client.rpc('submit_form_response_batch', {...})`
with `response_entries` built as `input.entries.map((entry) => ({ player_id:
entry.playerId, answers: entry.answers })) as never` — matching how
`submitResponse` already casts `response_answers`. It maps the returned array
with `mapResponseRow` through the existing `mapOrThrow` helper.

`listResponsesForTemplate` selects from `form_responses` filtered by
`organization_id`, `organization_form_template_id`, and `recorded_at`.

Both wrap failures in `RepositoryError`, matching every existing method.

- [ ] **Step 3: Extend the repository tests**

Add to `formsRepository.test.ts`, following the mocked-client pattern already in
the file: `submitResponseBatch` success mapping the returned rows,
`submitResponseBatch` wrapping an RPC error in `RepositoryError`,
`listResponsesForTemplate` success, and `listResponsesForTemplate` wrapping a
select error.

- [ ] **Step 4: Run once and commit**

```powershell
npx vitest run src/modules/forms
git add src/modules/forms
git commit -m "feat: add batch submission and per-template response reads"
```

---

### Task 4: Answer handling and field controls

**Files:**
- Create: `src/modules/dataEntry/dataEntry.types.ts`
- Create: `src/modules/dataEntry/formAnswers.ts`, `src/modules/dataEntry/formAnswers.test.ts`
- Create: `src/modules/dataEntry/FormFieldControl.tsx`

**Interfaces:**
- Consumes: `FormFieldDefinition`, `FormResponse` from `@/modules/forms/forms.types`.
- Produces:

```ts
// dataEntry.types.ts
export type AnswerDraft = Record<string, string>;
export type AnswerErrors = Record<string, string>;

export interface WritableTemplate {
  template: OrganizationFormTemplate;
  definition: FormTemplateDefinition;
}

// formAnswers.ts
export function buildEmptyDraft(fields: FormFieldDefinition[]): AnswerDraft;
export function hydrateDraft(
  fields: FormFieldDefinition[],
  response: FormResponse | undefined,
): AnswerDraft;
export function validateDraft(
  fields: FormFieldDefinition[],
  draft: AnswerDraft,
): AnswerErrors;
export function toAnswers(
  fields: FormFieldDefinition[],
  draft: AnswerDraft,
): Record<string, unknown>;
```

The draft holds strings because that is what form controls produce. `toAnswers`
coerces to the JSON types the SQL validator expects — number for `scale` and
`number`, boolean for `boolean`, string for `text`, `date`, and `enum` — and
omits any field left blank, so an optional field never reaches the database as
an empty string.

- [ ] **Step 1: Write `formAnswers.test.ts` and the implementation together**

`validateDraft` mirrors `app_private.validate_form_answers` field by field, so
the interface refuses what the database would refuse and the message lands next
to the control. The database stays the enforcement boundary; this is feedback,
not security. Cover, with Spanish messages:

- a blank required field of each type reports an error, and a blank optional
  field does not;
- `scale` rejects a non-integer and a value outside `[min, max]`;
- `number` rejects a non-numeric string, and a value under `min` or over `max`
  when those are present;
- `text` rejects a value longer than `maxLength`;
- `date` rejects a string that is not a calendar date;
- `enum` rejects a value absent from `options`;
- `toAnswers` emits `4` not `"4"` for a scale, `true` not `"true"` for a
  boolean, and omits a blank optional field entirely;
- `hydrateDraft` with no response returns the same shape as `buildEmptyDraft`,
  and with a response renders each stored value back as a string.

- [ ] **Step 2: Write `FormFieldControl.tsx`**

One presentational component, `{ field, value, error, disabled, onChange }`,
switching on `field.type`: `scale` as a radio group from `min` to `max`,
`number` as `input[type=number]` with the unit as a suffix, `text` as a
`textarea`, `boolean` as a checkbox, `date` as `input[type=date]`, `enum` as a
`select` of `options`. Each control is labelled with the field's `label`, marks
required fields, and links its error through `aria-describedby` with
`role="alert"`. Uses the existing `workspace-field` and `workspace-alert`
classes. No data fetching, no repository import.

- [ ] **Step 3: Run once and commit**

```powershell
npx vitest run src/modules/dataEntry
git add src/modules/dataEntry
git commit -m "feat: add form answer handling and field controls"
```

---

### Task 5: Capability, routes, and the data entry hub

**Files:**
- Modify: `src/modules/authorization/capabilities.ts`, `src/modules/authorization/capabilities.test.ts`
- Modify: `src/app/router/routePolicy.ts`, `src/app/ProductionApp.tsx`, `src/app/ProductionRoutes.test.tsx`
- Create: `src/modules/dataEntry/DataEntryHubPage.tsx`, `src/modules/dataEntry/DataEntryHubPage.test.tsx`

**Interfaces:**
- Consumes: `formsRepository.listDefinitions`, `listOrganizationTemplates`; `can` from `@/modules/authorization/capabilities`.
- Produces: capability `'data-entry.access'`; route policy entries for
  `/data-entry`, `/data-entry/attendance`, `/data-entry/form/:definitionKey`.

- [ ] **Step 1: Add the capability**

Add `'data-entry.access'` to the `Capability` union and grant it to `owner`,
`coach`, `medical`, and `nutritionist` — exactly the roles holding at least one
domain write. Not `analyst`, which holds only reads. Not `player`: player-facing
capture is Phase 3.

Extend `capabilities.test.ts` to assert that set, and that `analyst` and
`player` are refused.

- [ ] **Step 2: Register the routes**

```ts
// routePolicy.ts
'/data-entry': 'data-entry.access',
'/data-entry/attendance': 'attendance.write',
'/data-entry/form/:definitionKey': 'data-entry.access',
```

In `ProductionApp.tsx`, wrap each in `RequireCapability` exactly as
`/admin/forms` is wrapped, and add a `NavLink` to `/data-entry` labelled
`Carga de datos`, guarded by `can(roles, routePolicy['/data-entry'])`, placed
before the `Administrar plantel` link.

- [ ] **Step 3: Write the hub**

`DataEntryHubPage` loads definitions and activations through
`createFormsRepository`, joins them by `definitionKey`, and keeps only
activations whose `status` is `published` and whose `domain` the caller may
write per `can(roles, `${domain}.write`)`. Attendance entries link to
`/data-entry/attendance`; every other entry links to
`/data-entry/form/${definitionKey}`.

Reuse the `workspace-page`, `workspace-card`, and `workspace-list` structure
from `FormsAdminPage`. States: auth loading, refused, loading, load error,
empty (`No hay formularios publicados que puedas completar.`), populated.

- [ ] **Step 4: Write `DataEntryHubPage.test.tsx`**

Mock `./../forms/formsRepository` the way `FormsAdminPage.test.tsx` mocks its
own. Assert: a coach sees the attendance and physical entries but not the
medical one; the empty state renders when nothing published is writable; the
load error renders a `role="alert"`.

- [ ] **Step 5: Extend `ProductionRoutes.test.tsx`**

Each of the three routes is reachable with its capability and renders the
forbidden page without it.

- [ ] **Step 6: Run once and commit**

```powershell
npx vitest run src/modules/dataEntry src/modules/authorization src/app
git add src/modules/dataEntry src/modules/authorization src/app
git commit -m "feat: add the data entry hub and its routes"
```

---

### Task 6: Attendance grid

**Files:**
- Create: `src/modules/dataEntry/AttendanceEntryPage.tsx`, `src/modules/dataEntry/AttendanceEntryPage.test.tsx`

**Interfaces:**
- Consumes: `rosterRepository.listPlayers`; `formsRepository.listDefinitions`,
  `listOrganizationTemplates`, `listResponsesForTemplate`, `submitResponseBatch`;
  `toAnswers` from `formAnswers`.
- Produces: nothing other tasks consume.

- [ ] **Step 1: Write the screen**

A date input defaulting to today, and the active squad from
`rosterRepository.listPlayers` filtered to `player.active`, one row per athlete
with the four `attendance.session` states as a radio group
(`present`, `absent`, `late`, `injured`, labelled `Presente`, `Ausente`,
`Tarde`, `Lesionado`).

`recordedAt` is midnight UTC of the chosen date:
`new Date(`${date}T00:00:00.000Z`).toISOString()`. This is what makes
resubmission correct the same day rather than duplicate it, so it must be
derived from the date input and never from `Date.now()`.

On load, and whenever the date changes, `listResponsesForTemplate` preselects
each athlete's recorded state, so the screen opens showing what is already
there. One `submitResponseBatch` sends every athlete with a selected state;
athletes left unset are omitted rather than defaulted, because the legacy screen
silently defaulted everyone to present and that wrote data nobody entered.

States: auth loading, refused, loading, no published attendance template
(`Publicá el formulario de asistencia para registrar presencias.`), empty squad,
load error, saving, save error as inline `role="alert"`, and saved confirmation.

- [ ] **Step 2: Write the test**

Mock both repositories. Assert: the grid preselects a state already recorded for
the chosen date; submitting sends one batch containing exactly the athletes with
a selected state and the midnight-UTC `recordedAt`; a rejected batch renders a
`role="alert"` and leaves the selections intact; the no-template state renders
when attendance is not published.

- [ ] **Step 3: Run once and commit**

```powershell
npx vitest run src/modules/dataEntry
git add src/modules/dataEntry
git commit -m "feat: add the attendance capture grid"
```

---

### Task 7: Generic form runner

**Files:**
- Create: `src/modules/dataEntry/FormEntryPage.tsx`, `src/modules/dataEntry/FormEntryPage.test.tsx`

**Interfaces:**
- Consumes: `useParams` from `react-router`; `rosterRepository.listPlayers`;
  `formsRepository.listDefinitions`, `listOrganizationTemplates`,
  `listResponsesForTemplate`, `submitResponse`; every export of `formAnswers`;
  `FormFieldControl`.
- Produces: nothing other tasks consume.

- [ ] **Step 1: Write the screen**

Reads `definitionKey` from the route, resolves the published activation and its
definition, and refuses with a message when the caller lacks
`` `${domain}.write` `` — a user who types the URL for a domain they cannot
write is refused by the screen, and by the database if they get past it.

An athlete select, a date input, and one `FormFieldControl` per field. When a
response already exists for that athlete and date, `hydrateDraft` preloads it
and the submit button reads `Actualizar` instead of `Guardar`.

Submit runs `validateDraft` first and renders per-field errors without calling
the repository; only a clean draft reaches `submitResponse`, with `recordedAt`
derived from the date input the same way the grid derives it.

States: auth loading, refused (no capability, or a domain the caller cannot
write), loading, template not published, load error, per-field validation error,
saving, save error as inline `role="alert"`, and saved confirmation.

- [ ] **Step 2: Write the test**

Assert: controls render from the definition's `fields`, one per field; a missing
required field blocks submit and the repository is never called; an existing
response preloads and switches the button to `Actualizar`; a coach opening
`medical.injury-report` sees the refusal and no form; a successful submit sends
coerced answers with the midnight-UTC `recordedAt`.

- [ ] **Step 3: Run once and commit**

```powershell
npx vitest run src/modules/dataEntry
git add src/modules/dataEntry
git commit -m "feat: add the generic form entry runner"
```

---

### Task 8: Home, browser coverage, and status

**Files:**
- Modify: `src/app/ProductionApp.tsx`
- Create: `tests/e2e/data-entry.spec.ts`, `tests/e2e/forms-admin.spec.ts`
- Modify: `docs/production/legacy-feature-promotion-roadmap.md`
- Create: `docs/production/phase-2-status-and-open-items.md`

- [ ] **Step 1: Promote the feature on the home page**

Remove `Carga de datos` from the `Próximamente` list in `ProductionHome` and add
a feature card linking to `/data-entry`, following the existing
`production-feature-card` markup. Update the assertion in
`ProductionRoutes.test.tsx` if it pins that list.

- [ ] **Step 2: Write `tests/e2e/data-entry.spec.ts`**

Model it on `tests/e2e/roster.spec.ts`, including its `execFileSync` cleanup
block. Sign in, open `/data-entry`, enter the attendance grid, record a state
for one athlete, save, reload the route directly, confirm the state persisted,
change it, save again, and confirm it changed rather than duplicated. Clean up
by deleting the responses the run created, keyed by the run's `recorded_at`.

- [ ] **Step 3: Write `tests/e2e/forms-admin.spec.ts`**

Closes open item 1 from the Phase 1 status document, which left `/admin/forms`
with no browser coverage. Sign in as the owner, publish a template, confirm the
status changes, retire it, confirm it changes back. Clean up by retiring
anything the run published.

- [ ] **Step 4: Update the roadmap and write the status document**

In the roadmap, move data capture out of the pending inventory and record Phase
2 as delivered. Write `docs/production/phase-2-status-and-open-items.md`
following the shape of the Phase 1 document: what shipped, the deliberate
limits, production state, and remaining items in priority order.

- [ ] **Step 5: Full verification and commit**

```powershell
npm run lint
npm run typecheck
npm run typecheck:edge
npm test
npm run test:db
npm run build
npm run test:e2e
```

All seven must pass before the phase is claimed complete. Commit, then apply the
two migrations to production only after checking the migration ledger for the
kind of divergence Phase 1 found.

---

## Self-review

**Spec coverage.** Correction model → Tasks 1 and 2. Schema → Task 1. Commands →
Task 2. Authorization and routes → Task 5. Repository additions → Task 3. Module
files → Tasks 4, 5, 6, 7. States → Tasks 5, 6, 7. Home → Task 8. Types → Tasks 1
and 2 regenerate. pgTAP 1–11 → Tasks 1 and 2. Vitest list → Tasks 3–7. Playwright
→ Task 8. Verification, rollout, rollback → Task 8 and the spec. Phase 1 open
items: duplicate keys → Tasks 1 and 3; submitter index → Task 1; `invoker` →
Task 2; spec correction → already committed with the spec; `/admin/forms` e2e →
Task 8.

**Naming consistency.** `submitResponseBatch` and `listResponsesForTemplate` are
used identically in Tasks 3, 6, and 7. `buildEmptyDraft`, `hydrateDraft`,
`validateDraft`, and `toAnswers` are defined in Task 4 and consumed in Tasks 6
and 7. `data-entry.access` is spelled the same in Task 5 and the spec.
`form_response.batch_submitted` matches the spec.
