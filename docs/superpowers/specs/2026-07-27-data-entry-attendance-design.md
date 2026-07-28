# Data entry and attendance design

Phase 2 of `docs/production/legacy-feature-promotion-roadmap.md`: data capture
and attendance. Written in English to match its sibling documents in
`docs/superpowers/specs`; the governing roadmap stays in Spanish.

## Goal

Turn the Phase 1 catalog into something people can write to. Phase 1 shipped the
storage contract, the authorization matrix, and `submit_form_response`, but no
screen calls them: publishing a template activates it for the organization and
nothing more.

The phase is complete when an authorized coach can record attendance for a
squad and correct it afterwards, can fill one representative dynamic form, and a
user without the capability is refused both in the interface and in the
database.

## Non-goals

- No player-facing capture. A player writing their own wellness check-in is
  Phase 3, which owns the wellness experience end to end. The hub filters by
  write capability, so a player sees it empty.
- No response history screen, no filters, no export. Reading is limited to what
  correcting a response requires. Per-domain history is Phase 3; reports are
  Phase 4.
- No CSV import. The legacy attendance form had one; the roadmap requires every
  import to be idempotent, report per-row errors, and record actor, file, and
  outcome, which is its own delivery.
- No dashboards or aggregation.
- No visual form builder. Phase 8 owns organization-authored templates.

## Reference material

`src/components/forms/AttendanceForm.tsx` from the demo tree is the functional
reference for the attendance grid: one date, the squad listed down the page,
four states per athlete, one bulk publish action. It is not portable — it writes
to `localStorage`, falls back to hardcoded athletes, queries `players` with no
organization filter, and carries inline styles. Only its shape survives.

## Correction model

Phase 1 made `submit_form_response` a plain `insert`, and nothing stopped two
responses for the same athlete and session. A bulk grid breaks that the first
time someone presses publish twice, and "correct a response" had no path at all.

Phase 2 adds a natural key:

```sql
unique (organization_id, organization_form_template_id, player_id, recorded_at)
```

`submit_form_response` becomes an upsert on that key, and the batch command
shares the semantics. Correcting a response means resubmitting it with the same
`recorded_at`. The grid normalises `recorded_at` to midnight UTC of the chosen
date, so resubmitting Tuesday corrects Tuesday instead of duplicating it. An
injury report recorded at a different time keeps a different `recorded_at` and
does not collide, so genuinely repeated responses within a day are still
possible.

Audit distinguishes the two outcomes: `form_response.submitted` on insert,
`form_response.updated` on update, told apart by `xmax = 0` in the `returning`
clause. No separate correction RPC exists, so there is one write path per shape
rather than two that can drift.

## Schema

Two additive migrations. The only `ALTER` statements target the three Phase 1
tables, which hold zero responses in production.

### `20260727120000_form_capture_schema.sql`

```sql
create unique index form_responses_natural_key_idx
  on public.form_responses (
    organization_id, organization_form_template_id, player_id, recorded_at
  );

create index form_responses_org_submitter_idx
  on public.form_responses (organization_id, submitted_by_user_id);

create function app_private.form_field_keys_are_unique(field_definitions jsonb)
  returns boolean language sql immutable set search_path = '';

alter table public.form_template_definitions
  add constraint form_template_definitions_distinct_field_keys
  check (app_private.form_field_keys_are_unique(fields));
```

The submitter index closes open item 3 from
`docs/production/phase-1-status-and-open-items.md`: deleting a membership was a
sequential scan over `form_responses`, harmless while the table was empty and
not once this phase starts filling it.

The uniqueness check closes open item 2. The spec declares field `key` unique
within a definition, but nothing enforced it. Phase 1 could live with that
because nothing rendered `fields`; the generic runner does, and two controls
sharing a key produce a silently ambiguous `answers` object. Postgres forbids
subqueries inside `CHECK`, so the predicate lives in an `immutable` function.

### `20260727120100_form_capture_commands.sql`

`app_private.has_form_domain_access` is recreated as `security invoker`, closing
open item 4. It reads no table directly — it only calls
`app_private.has_org_role`, which is itself `security definer` with `execute`
granted to `authenticated`. Dropping the privilege shrinks the privileged
surface and lets Postgres inline the function inside the policy.

`public.submit_form_response` keeps its signature and becomes an upsert. Because
the signature is unchanged, `formsRepository.submitResponse` and its tests carry
over untouched.

`public.submit_form_response_batch(target_organization_id uuid, target_organization_form_template_id uuid, response_recorded_at timestamptz, response_entries jsonb) returns setof public.form_responses`

`response_entries` is a JSON array of `{"player_id": uuid, "answers": object}`.
The command checks the caller's domain write access and the template's
`published` status **once**, then validates and upserts each entry through the
existing `app_private.validate_form_answers`. It runs in one transaction: if the
eighteenth athlete fails validation, nothing is stored. It rejects an empty
array, a batch over 200 entries, and a duplicate `player_id` within one batch.

Batch audit is a single row, action `form_response.batch_submitted`, with
`{domain, definition_key, recorded_at, player_count, created_count,
updated_count}` as metadata and no answer values, matching the Phase 1 rule that
response audit never carries data that may be medical. Per-response provenance
already exists on each row through `submitted_by_user_id` and `updated_at`.

No new write policy. The three tables stay read-only from the client, and every
write remains a `security definer` RPC that audits in the same transaction.

## Authorization

The matrix in the Phase 1 spec is unchanged and remains the single
specification. Phase 2 adds one derived capability to
`src/modules/authorization/capabilities.ts`:

```
data-entry.access
```

It is granted to `owner`, `coach`, `medical`, and `nutritionist` — exactly the
roles holding at least one domain write. `analyst` holds only reads and does not
get it. `player` does not get it, per the non-goal above.

`data-entry.access` gates route reachability only. What a user may actually
write is still decided per domain, by `has_form_domain_access` in the database
and by the `<domain>.write` capabilities in the interface.

### Routes

```
/data-entry                      data-entry.access
/data-entry/attendance           attendance.write
/data-entry/form/:definitionKey  data-entry.access
```

Registered in `src/app/router/routePolicy.ts` and guarded by
`RequireCapability`, matching every existing production route. Paths are in
English like `/admin/forms` and `/roster`; the copy is Spanish.

The attendance grid gets an explicit path rather than sharing the
`:definitionKey` pattern, so no segment is ambiguous. The runner additionally
checks the loaded template's domain against the caller's write capability and
renders a refusal when it does not match; a user who types the URL for a domain
they cannot write is refused by the screen, and by the database if they get past
it.

`organization_form_templates` stays readable by any active member, as decided in
Phase 1 — a nutritionist can see that the club activated
`medical.injury-report`. That is activation metadata, not response data. The hub
filters what it offers by write capability, so visibility of an activation never
implies the ability to write to it.

## Frontend

A new `src/modules/dataEntry/` module. It owns screens and answer handling;
data access stays in `src/modules/forms/formsRepository.ts`, which is extended
rather than duplicated.

### Repository additions

- `submitResponseBatch(input)` calls `submit_form_response_batch`.
- `listResponsesForTemplate(organizationId, templateId, recordedAt)` selects the
  responses for one template at one instant, which is what both screens need to
  preload.

Both wrap failures in the existing `RepositoryError`, like every other method.

### Module files

- `dataEntry.types.ts` — `WritableTemplate`, `AnswerDraft`, `AnswerErrors`.
- `formAnswers.ts` — pure functions: build an empty draft from a definition,
  hydrate a draft from a stored response, coerce control values to JSON of the
  right type, and validate a draft. The validation mirrors
  `app_private.validate_form_answers` field for field, so the interface refuses
  what the database would refuse and the user sees the error next to the
  control instead of as a failed request. The database stays the enforcement
  boundary; this is feedback, not security.
- `FormFieldControl.tsx` — one control per field type: `scale` as a radio group
  from `min` to `max`, `number` as a numeric input with unit suffix, `text` as a
  textarea with a length counter, `boolean` as a checkbox, `date` as a date
  input, `enum` as a select.
- `DataEntryHubPage.tsx` — lists the organization's published templates the
  caller may write, each linking to its screen. Attendance links to the grid;
  everything else to the runner.
- `AttendanceEntryPage.tsx` — a date picker and the active squad, one row per
  athlete with the four `attendance.session` states. Loads existing responses
  for the chosen date and preselects them, so the screen opens showing what is
  already recorded. One submit sends the whole grid.
- `FormEntryPage.tsx` — athlete picker, date picker, and the controls generated
  from the definition's `fields`. When a response already exists for that
  athlete and date it preloads and the button reads "Actualizar" instead of
  "Guardar".

### States

Every screen covers: auth loading, refused (no capability), loading, empty (no
published template the caller may write; no active athletes in the squad), load
error, per-field validation error, write error, saving, and saved. Write errors
render as an inline `role="alert"`, matching `MembersPage` and `FormsAdminPage`
— the pattern the production code actually uses.

Both screens reuse the existing shell and `workspace-*` visual tokens. No legacy
styles are imported and nothing comes from `src/pages`, `src/components`,
`src/legacy`, or `src/lib`.

### Home

"Carga de datos" moves out of the "Próximamente" list on the production home and
becomes an available feature card, since an end-user screen ships in this phase.

## Types

`src/shared/api/database.types.ts` and its Edge Function copy at
`supabase/functions/_shared/database.types.ts` are regenerated after the
migrations with the existing `db:types` script, so
`submit_form_response_batch` is typed at the call site.

## Testing

### pgTAP: `supabase/tests/database/010_form_capture.test.sql`

1. Resubmitting the same `(template, player, recorded_at)` updates in place and
   leaves exactly one row.
2. The first submission audits `form_response.submitted`; the second audits
   `form_response.updated`.
3. A batch inserts one row per entry and audits exactly one
   `form_response.batch_submitted` row carrying no answers.
4. Rerunning the same batch updates every row and creates none.
5. A batch whose eighteenth entry fails validation stores nothing.
6. A coach's batch into `medical` is refused.
7. A batch from another organization is refused.
8. A batch against a retired template is refused.
9. An empty batch, a batch over 200 entries, and a batch repeating a
   `player_id` are each refused.
10. The authorization matrix still holds with `has_form_domain_access` as
    `invoker`, for read and write, in every domain.
11. A definition with duplicate field keys is rejected by the check constraint.

### Vitest

- `formAnswers.test.ts` — coercion and validation per field type, including the
  cases the SQL validator raises on, so the two stay aligned.
- `formsRepository.test.ts` — extended for the two new methods, success and
  `RepositoryError` wrapping.
- `formsMappers.test.ts` — extended: `parseFormFields` rejects duplicate keys.
- `DataEntryHubPage.test.tsx` — offers only writable published templates; empty
  when there are none.
- `AttendanceEntryPage.test.tsx` — preloads the chosen date, submits the whole
  grid once, surfaces a write error.
- `FormEntryPage.test.tsx` — renders controls from a definition, blocks submit on
  a validation error, switches to update mode when a response exists, refuses a
  domain the caller cannot write.
- `capabilities.test.ts` — extended for `data-entry.access`.
- `ProductionRoutes.test.tsx` — extended for the three routes, reachable with
  the capability and refused without it.

### Playwright

- `tests/e2e/data-entry.spec.ts` — record attendance, reload, correct it.
- `tests/e2e/forms-admin.spec.ts` — closes open item 1, which left `/admin/forms`
  without a spec. `tests/e2e/roster.spec.ts` is the model.

### Commands

```powershell
npx vitest run src/modules/dataEntry src/modules/forms src/app
npm run lint
npm run typecheck
npm run typecheck:edge
npm test
npm run test:db
npm run build
npm run test:e2e
```

## Verification and rollout

`npm run test:db` must pass locally before anything reaches the production
Supabase project. The migration ledger is checked before any `db push`: Phase 1
found production carrying seven platform migrations under versions absent from
the repository, repaired with `supabase migration repair`. A divergence like
that is checked for, not assumed away.

Browser verification in production covers sign-in, direct reload of each of the
three routes, recording and correcting attendance, one dynamic form submission,
the refusal for a role without the capability, the mobile viewport, a network
error, and sign-out.

Commits must be authored with an email registered on the Vercel account, or the
deployment is blocked before it builds.

## Rollback

Reversible without data loss, and re-appliable:

```sql
drop function if exists public.submit_form_response_batch(
  uuid, uuid, timestamptz, jsonb
);
alter table public.form_template_definitions
  drop constraint if exists form_template_definitions_distinct_field_keys;
drop function if exists app_private.form_field_keys_are_unique(jsonb);
drop index if exists public.form_responses_natural_key_idx;
drop index if exists public.form_responses_org_submitter_idx;
```

`submit_form_response` and `has_form_domain_access` are then restored with
`create or replace` to their Phase 1 bodies. No table is dropped and no response
is deleted; responses captured under Phase 2 survive the rollback as ordinary
rows.

Dropping the unique index cannot fail, but recreating it later can, if duplicate
natural keys accumulated while it was absent. Re-applying the migration
therefore checks for duplicates first and reports them rather than failing on
the index build.

## Phase 1 items deliberately left open

- The `(select ...)` wrappers in the Phase 1 policies are correlated SubPlans
  rather than hoisted InitPlans, so they are evaluated per row. Accepted as the
  cost of join-free policies; worth revisiting with a real execution plan once
  `form_responses` has grown, not before.
- The Phase 1 spec's claims that `/admin/forms` groups the catalog by domain and
  surfaces write errors through a `sonner` toast are corrected in that document
  to match the implementation, which renders a flat list and an inline
  `role="alert"`. The document changes, not the code.

## Roadmap exit criteria

- An authorized coach records and corrects responses: the attendance grid and
  the runner, both on the upsert path, covered by pgTAP 1 through 5 and the
  screen tests.
- A user without the capability is refused in the interface and in the database:
  `RequireCapability` plus the runner's domain check, covered by
  `ProductionRoutes.test.tsx` and `FormEntryPage.test.tsx`; and
  `has_form_domain_access`, covered by pgTAP 6, 7, and 10.
- Validation, submission states, controlled editing, and traceability:
  `formAnswers.ts` mirroring the SQL validator, the states listed above, the
  natural key, and the `submitted` / `updated` / `batch_submitted` audit
  actions.
