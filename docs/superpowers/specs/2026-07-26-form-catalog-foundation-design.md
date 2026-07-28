# Form catalog foundation design

Phase 1 of `docs/production/legacy-feature-promotion-roadmap.md`: contracts and
data catalog. This spec is written in English to match the sibling documents in
`docs/superpowers/specs`; the governing roadmap remains in Spanish.

## Goal

Establish the schema, authorization matrix, write commands, and typed
repository that every form-backed domain (wellness, nutrition, medical,
physical, attendance) will build on, so later phases add screens rather than
inventing storage and access rules per domain.

The phase is complete when two test organizations cannot read or modify each
other's templates or responses, and an owner can publish a template from the
production application without mocks or manual SQL.

## Non-goals

- No data-entry screens. Phase 2 owns response capture.
- No visual form builder. Phase 8 owns organization-authored templates.
- No dashboards, reports, or aggregation over responses.
- No changes to existing platform tables, policies, or commands.

## Reference material

The historical `form_templates` / `form_responses` tables from
`origin/main@3738bdd` (`supabase/migrations/20260710000000_event_forms.sql`)
are inputs for analysis only. They are not portable because they assume a
single active organization (`current_org_id()`), a single role per user
(`current_role()`), permissions stored as JSONB inside the row and read by RLS,
responses without an `organization_id` column, and `player_id = auth.uid()`.
The production model has multi-organization membership, multiple roles per
membership, capability-based authorization, composite `(organization_id, id)`
keys, and a separate `player_accounts` link table.

## Schema

Three additive migrations follow the platform convention of separating schema,
security, and commands:

- `20260726xxxxxx_form_catalog_schema.sql`
- `20260726xxxxxx_form_catalog_security.sql`
- `20260726xxxxxx_form_catalog_commands.sql`

No `DROP`, and no `ALTER` against an existing table. Rollback removes the three
new tables and the new functions, leaving platform data untouched.

### Enum

```sql
create type public.form_domain as enum (
  'wellness', 'nutrition', 'medical', 'physical', 'attendance'
);
```

### `public.form_template_definitions`

The global, immutable, versioned catalog. It has no `organization_id`: a
definition is platform content seeded by migration, not tenant data.

| Column | Type | Notes |
|---|---|---|
| `key` | `text` | e.g. `wellness.daily-checkin`; lowercase, `domain.slug` shape |
| `version` | `integer` | starts at 1, monotonic per key |
| `domain` | `public.form_domain` | |
| `title` | `text` | |
| `description` | `text` | nullable |
| `fields` | `jsonb` | field definitions, see below |
| `created_at` | `timestamptz` | |

- Primary key `(key, version)`.
- `unique (key, version, domain)` exists solely as the target of the composite
  foreign key from `organization_form_templates`, so a row cannot claim a
  domain the definition does not have.
- `check` that `fields` is a non-empty JSON array.

A published definition is never edited. Corrections ship as a new `version`.

### `public.organization_form_templates`

Per-organization activation of a catalog definition.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | primary key, `gen_random_uuid()` |
| `organization_id` | `uuid` | `references organizations(id) on delete cascade` |
| `definition_key` | `text` | |
| `definition_version` | `integer` | |
| `domain` | `public.form_domain` | copied from the definition, enforced by FK |
| `status` | `text` | `draft` \| `published` \| `retired` |
| `published_at` | `timestamptz` | nullable |
| `created_at`, `updated_at` | `timestamptz` | `updated_at` via existing `app_private.set_updated_at()` trigger |

- `foreign key (definition_key, definition_version, domain)` references
  `form_template_definitions (key, version, domain)`.
- `unique (organization_id, id)` and `unique (organization_id, id, domain)` as
  composite foreign key targets.
- `unique (organization_id, definition_key)`: one activation row per definition
  per organization. Moving to a newer version updates `definition_version` in
  place rather than creating a second row.
- `check (status <> 'published' or published_at is not null)`.

### `public.form_responses`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | primary key |
| `organization_id` | `uuid` | |
| `organization_form_template_id` | `uuid` | |
| `domain` | `public.form_domain` | denormalized, see below |
| `definition_key` | `text` | snapshot of what was answered |
| `definition_version` | `integer` | snapshot |
| `player_id` | `uuid` | |
| `submitted_by_user_id` | `uuid` | nullable |
| `recorded_at` | `timestamptz` | when the observation happened |
| `answers` | `jsonb` | answers keyed by field `key`; named `answers` rather than `values` because `VALUES` is a reserved word in Postgres |
| `created_at`, `updated_at` | `timestamptz` | |

- `foreign key (organization_id, organization_form_template_id, domain)`
  references `organization_form_templates (organization_id, id, domain)`.
- `foreign key (organization_id, player_id)` references
  `players (organization_id, id)`.
- `foreign key (organization_id, submitted_by_user_id)` references
  `organization_memberships (organization_id, user_id)`.
- `unique (organization_id, id)`.

**Why `domain` is denormalized here.** Medical responses need a strictly
narrower policy than attendance responses. Deriving the domain through a join
to the template table inside every RLS policy is what made the legacy schema
hard to reason about and easy to get wrong. Storing the domain on the row makes
each policy a direct predicate, and the composite foreign key makes it
impossible for the stored domain to disagree with the template's domain. The
denormalization is enforced by the database, not by convention.

### Indexes

- `form_responses (organization_id, domain, recorded_at desc)`
- `form_responses (organization_id, player_id, recorded_at desc)`
- `form_responses (organization_id, organization_form_template_id)`
- `organization_form_templates (organization_id, status)`

### Field definition format

`fields` is a JSON array of objects. Every field has `key`, `label`, `type`,
and `required`. Supported types and their extra properties:

| `type` | Extra properties | Accepted value |
|---|---|---|
| `scale` | `min`, `max` (integers) | integer within `[min, max]` |
| `number` | `min`, `max`, `unit` (all optional) | numeric within bounds |
| `text` | `maxLength` | string no longer than `maxLength` |
| `boolean` | — | boolean |
| `date` | — | string castable to `date` |
| `enum` | `options` (non-empty array of strings) | string present in `options` |

Field `key` is unique within a definition and matches `^[a-z][a-z0-9_]*$`.

## Authorization matrix

This table is the specification. Both the SQL implementation and the
TypeScript capability map are derived from it, and both are tested against it.

| Role | wellness | nutrition | medical | physical | attendance | `forms.manage` |
|---|---|---|---|---|---|---|
| `owner` | rw | rw | rw | rw | rw | yes |
| `coach` | r | — | — | rw | rw | — |
| `medical` | r | — | rw | r | — | — |
| `nutritionist` | r | rw | — | — | — | — |
| `analyst` | r | — | — | r | r | — |
| `player` | own r + own w | — | — | own r | own r | — |

`own` means rows whose `player_id` resolves to the caller through
`app_private.is_linked_player()`. A player writes only `wellness`, and only for
their own linked player row.

`nutritionist` and `medical` deliberately do not read each other's domain.
`analyst` never reads `medical` or `nutrition`.

### SQL implementation

One function holds the matrix:

```sql
app_private.has_form_domain_access(
  target_organization_id uuid,
  target_domain public.form_domain,
  access_mode text  -- 'read' | 'write'
) returns boolean
```

It is `stable`, `security definer`, `set search_path = ''`, and built on the
existing `app_private.has_org_role()`. RLS policies call it rather than
restating role lists, so the matrix appears once in SQL.

This function answers organization-wide access only, and therefore returns
false for every `player` cell in the matrix. Player self-access is a separate
predicate combined with `or`, so a player never gains organization-wide reach
through this function. The domains a player may read for their own linked
player row are `wellness`, `physical`, and `attendance`; the only domain a
player may write is `wellness`. That set lives in a companion function,
`app_private.player_may_access_own(target_domain, access_mode)`.

### Duplication risk, stated plainly

The matrix exists in two places: this SQL function, which is the real
enforcement boundary, and `src/modules/authorization/capabilities.ts`, which
only decides which navigation and controls render. They can drift.

This mirrors the situation the repository already has with `has_org_role` and
the existing capability map. Unifying them would mean generating SQL from
TypeScript or vice versa, which is a platform-wide decision larger than this
phase. The mitigation here is that the table above is the single written
specification, and two tests walk it end to end: a Vitest test over the
capability map and a pgTAP test over the SQL function. A change to one that is
not made in the other fails a test.

### New capabilities

Added to `Capability` in `src/modules/authorization/capabilities.ts`:

```
wellness.read     wellness.write     wellness.read-self     wellness.write-self
nutrition.read    nutrition.write
medical.read      medical.write
physical.read     physical.write     physical.read-self
attendance.read   attendance.write   attendance.read-self
forms.manage
```

## Row level security

All three tables have RLS enabled.

- `form_template_definitions`: `select` granted to any authenticated user; it
  holds no tenant data. No insert, update, or delete policy, so the table is
  writable only by migrations and the service role.
- `organization_form_templates`: `select` for active members of the
  organization. No write policies; `publish` and `retire` go through RPC.
- `form_responses`: `select` where
  `has_form_domain_access(organization_id, domain, 'read')` is true, or
  `player_may_access_own(domain, 'read')` is true and
  `is_linked_player(organization_id, player_id)` is true. No insert, update, or
  delete policies; writes go through RPC.

Every write path is a `security definer` function. This keeps privilege checks
and audit writes in the same transaction and prevents a client from inserting a
response that no policy would have produced.

## Commands

All are `security definer`, `set search_path = ''`, and insert into
`public.audit_log` in the same transaction. All take the organization
explicitly and verify the caller's membership; none accept a role or capability
from the client.

### `public.publish_form_template(target_organization_id, definition_key, definition_version)`

Requires `owner`. Inserts or updates the activation row, sets `status` to
`published` and `published_at` to `now()`. Rejects an unknown
`(key, version)` pair. Idempotent: republishing an already published row at the
same version is a no-op that still records an audit event.
Audit action `form_template.published`.

### `public.retire_form_template(target_organization_id, definition_key)`

Requires `owner`. Sets `status` to `retired`. Existing responses are retained;
retiring blocks new submissions only. Audit action `form_template.retired`.

### `public.submit_form_response(target_organization_id, target_organization_form_template_id, target_player_id, response_answers, response_recorded_at)`

Authorizes as either staff write (`has_form_domain_access(..., 'write')`) or
player self-write (`is_linked_player()` and the template domain is `wellness`).
Then:

1. Loads the activation row and rejects anything not `published`.
2. Verifies the player belongs to the same organization.
3. Validates `response_answers` against the definition's `fields` via
   `app_private.validate_form_answers(fields, answers)`, which raises on a
   missing required field, an unknown key, or a value that does not match its
   field type and bounds.
4. Inserts the response, snapshotting `definition_key`, `definition_version`,
   and `domain`.
5. Records audit action `form_response.submitted` with the domain, template
   key, and player as metadata, and never the response values, because those
   may be medical data.

Returns the inserted row.

## Seed catalog

One representative definition per domain, seeded at version 1 by the schema
migration:

- `wellness.daily-checkin`: sleep quality, fatigue, muscle soreness, stress,
  and mood as 1-5 scales, plus an optional comment.
- `attendance.session`: an enum status (`present`, `absent`, `late`, `injured`)
  and an optional note.
- `physical.field-session`: RPE as a 1-10 scale, duration in minutes, distance
  in metres, and an optional note.
- `nutrition.anthropometry`: weight in kilograms, height in centimetres, body
  fat percentage, and an optional note.
- `medical.injury-report`: an enum body area, injury type, an enum severity, an
  optional expected return date, and a note.

## Frontend

A new `src/modules/forms/` module mirroring the structure of
`src/modules/roster/`:

- `forms.types.ts`: `FormDomain`, `FormFieldDefinition`, `FormTemplateDefinition`,
  `OrganizationFormTemplate`, `FormResponse`, and the discriminated union for
  field types.
- `formsMappers.ts`: database rows to domain types, including parsing and
  validating the `fields` JSON into typed field definitions.
- `formsRepository.ts`: `listDefinitions`, `listOrganizationTemplates`,
  `publishTemplate`, `retireTemplate`, `submitResponse`, `listResponses`.
  Reads use PostgREST selects; writes call the RPCs. Errors are wrapped in the
  existing `RepositoryError`.
- `FormsAdminPage.tsx`: the `/admin/forms` screen.

`submitResponse` and `listResponses` ship in this phase without a screen, so
Phase 2 adds capture UI against a repository that is already tested.

### `/admin/forms`

Guarded by `RequireCapability` with `forms.manage`, registered in
`routePolicy.ts`, and linked from the production shell navigation under the
same capability check used by the existing admin links.

The page lists the global catalog. Each definition shows its title, domain,
version, and the organization's current status, with an action to publish or
retire. It reuses the existing shell and visual tokens; no legacy styles are
imported.

States: loading, empty catalog, load error, write error as an inline
`role="alert"` matching `MembersPage`, and access denied through the route
guard.

The production home's "Próximamente" list is left unchanged, because no
end-user domain screen ships in this phase.

## Types

`src/shared/api/database.types.ts` is regenerated after the migrations. There
is no generation script today, so a `db:types` script is added to
`package.json` wrapping `supabase gen types typescript`.

## Testing

### pgTAP: `supabase/tests/database/007_form_catalog_rls.test.sql`

Fixtures build two organizations, A and B, each with an owner, a coach, a
medical user, a nutritionist, an analyst, and a player linked through
`player_accounts`.

Assertions:

1. Every cell of the authorization matrix, read and write, per role and domain.
2. Organization B reads no template activation or response belonging to A.
3. Organization B's owner cannot publish or retire a template in A.
4. A nutritionist cannot read a medical response; an analyst cannot read a
   medical or nutrition response.
5. A player reads only their own responses, and only in permitted domains.
6. A player's write to a non-wellness domain is rejected.
7. A player's wellness write for a different player is rejected.
8. Direct `insert`, `update`, and `delete` against `form_responses` are denied
   for every role, since no write policy exists.
9. `submit_form_response` rejects a draft or retired template.
10. `submit_form_response` rejects an unknown key, a missing required field,
    and an out-of-range scale value.
11. `publish_form_template` and `submit_form_response` each write exactly one
    audit row, and the response audit row contains no answer values.
12. The composite foreign key rejects a response whose `domain` disagrees with
    its template.

### Vitest

- `capabilities.test.ts`: extended to walk the full matrix table.
- `formsMappers.test.ts`: row mapping and field parsing, including rejection of
  a malformed `fields` payload.
- `formsRepository.test.ts`: each method against a mocked Supabase client,
  covering the success path and `RepositoryError` wrapping.
- `FormsAdminPage.test.tsx`: loading, empty, error, populated, and the publish
  and retire interactions.
- `ProductionRoutes.test.tsx`: extended so `/admin/forms` is reachable with
  `forms.manage` and denied without it, and so no legacy route leaked in.

### Commands

```powershell
npx vitest run src/modules/forms src/modules/authorization src/app
npm run lint
npm run typecheck
npm run test
npm run test:db
npm run build
```

## Verification and rollout

Migrations are applied to the production Supabase project, as decided for this
phase. The order is fixed: `npm run test:db` must pass locally before anything
is applied remotely. The tables are created empty and no existing object is
altered, so the blast radius is limited to the new objects.

Browser verification in production covers sign-in, direct reload of
`/admin/forms`, publish and retire, the denied state for a non-owner, the
mobile viewport, a network error, and sign-out.

Rollback drops the three tables, the enum, and the new functions. It does not
touch platform tables, and it loses only data created after this phase ships.

## Roadmap exit criteria

- Two test organizations cannot read or modify each other's data: covered by
  pgTAP assertions 2, 3, and 4.
- The catalog can be published without mocks: covered by `/admin/forms` calling
  `publish_form_template` against real rows.
- Typed repository and audited writes: covered by `formsRepository.ts` and the
  audit assertions in 11.
