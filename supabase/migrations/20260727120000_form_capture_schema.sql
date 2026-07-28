-- Phase 2 capture schema.
--
-- The natural key is what makes capture idempotent: the attendance grid
-- normalises recorded_at to midnight UTC of the chosen date, so resubmitting a
-- session corrects it instead of duplicating it. A response recorded at a
-- different instant keeps a different recorded_at and does not collide, so
-- genuinely repeated responses within one day are still possible.
create unique index form_responses_natural_key_idx
  on public.form_responses (
    organization_id,
    organization_form_template_id,
    player_id,
    recorded_at
  );

-- Supports the (organization_id, submitted_by_user_id) foreign key, which was
-- a sequential scan on membership deletion.
create index form_responses_org_submitter_idx
  on public.form_responses (organization_id, submitted_by_user_id);

-- A check constraint cannot contain a subquery, so the predicate lives in an
-- immutable function. Field keys must be distinct within a definition: the
-- generic runner renders one control per field, and two controls sharing a key
-- would write a silently ambiguous answers object.
create or replace function app_private.form_field_keys_are_unique(
  field_definitions jsonb
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.count(distinct field ->> 'key') = pg_catalog.count(*)
  from pg_catalog.jsonb_array_elements(field_definitions) as field;
$$;

-- Evaluated by the system as part of the constraint, never called from a
-- client, so authenticated is revoked alongside public and anon.
revoke execute on function app_private.form_field_keys_are_unique(jsonb)
from public, anon, authenticated;

alter table public.form_template_definitions
  add constraint form_template_definitions_distinct_field_keys
  check (app_private.form_field_keys_are_unique(fields));
