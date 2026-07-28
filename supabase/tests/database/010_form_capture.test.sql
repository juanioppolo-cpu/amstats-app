begin;
select plan(29);

-- Task 1: field key uniqueness and the supporting index.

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
      'wellness.duplicated',
      1,
      'wellness',
      'Duplicated',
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
      key,
      version,
      domain,
      title,
      fields
    )
    values (
      'wellness.distinct',
      1,
      'wellness',
      'Distinct',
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

-- Task 2 fixtures.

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

-- These counters must not see rows left behind by an end-to-end run, so they
-- are scoped to what this transaction creates. audit_log.created_at defaults
-- to now(), which is fixed at transaction start, so every event this file
-- writes lands on that instant and every earlier one is strictly below it.
create function pg_temp.audit_event_count(requested_action text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*)::integer
  from public.audit_log event
  where event.action = requested_action
    and event.created_at >= pg_catalog.now();
$$;

create function pg_temp.latest_batch_metadata()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select event.metadata
  from public.audit_log event
  where event.action = 'form_response.batch_submitted'
    and event.created_at >= pg_catalog.now()
  order by event.id desc
  limit 1;
$$;

-- The sessions this file records all fall inside one week of July 2026.
create function pg_temp.response_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.count(*)::integer
  from public.form_responses response
  where response.organization_id = '10000000-0000-4000-8000-000000000001'
    and response.recorded_at >= '2026-07-20T00:00:00Z'::timestamptz
    and response.recorded_at < '2026-07-23T00:00:00Z'::timestamptz;
$$;

create function pg_temp.stored_answers(target_player_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select response.answers
  from public.form_responses response
  where response.player_id = target_player_id
    and response.domain = 'attendance'
    and response.recorded_at = '2026-07-20T00:00:00Z'::timestamptz;
$$;

insert into public.players (id, organization_id, full_name, sport, position)
values
  (
    '40000000-0000-4000-8000-000000000011',
    '10000000-0000-4000-8000-000000000001',
    'Batch Player One',
    'rugby',
    'Pilar'
  ),
  (
    '40000000-0000-4000-8000-000000000012',
    '10000000-0000-4000-8000-000000000001',
    'Batch Player Two',
    'rugby',
    'Hooker'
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
select public.publish_form_template(
  '10000000-0000-4000-8000-000000000001',
  'physical.field-session',
  1
);
select public.retire_form_template(
  '10000000-0000-4000-8000-000000000001',
  'physical.field-session'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

-- The upsert path, as the coach who holds attendance write.

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;

select lives_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"status": "present"}'::jsonb,
      '2026-07-20T00:00:00Z'::timestamptz
    )
  $$,
  'a coach records an attendance response'
);

select lives_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"status": "late"}'::jsonb,
      '2026-07-20T00:00:00Z'::timestamptz
    )
  $$,
  'resubmitting the same session corrects it'
);

reset role;
select set_config('request.jwt.claim.sub', '', true);

select is(
  pg_temp.response_count(),
  1,
  'correcting a response leaves exactly one row'
);

select is(
  pg_temp.stored_answers('40000000-0000-4000-8000-000000000001'),
  '{"status": "late"}'::jsonb,
  'the stored answers reflect the correction'
);

select is(
  pg_temp.audit_event_count('form_response.submitted'),
  1,
  'the first submission audits form_response.submitted'
);

select is(
  pg_temp.audit_event_count('form_response.updated'),
  1,
  'the correction audits form_response.updated'
);

-- The batch path.

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;

select is(
  (
    select pg_catalog.count(*)::integer
    from public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '2026-07-21T00:00:00Z'::timestamptz,
      '[
        {"player_id": "40000000-0000-4000-8000-000000000001",
         "answers": {"status": "present"}},
        {"player_id": "40000000-0000-4000-8000-000000000011",
         "answers": {"status": "absent"}},
        {"player_id": "40000000-0000-4000-8000-000000000012",
         "answers": {"status": "late"}}
      ]'::jsonb
    )
  ),
  3,
  'a batch returns one row per entry'
);

reset role;
select set_config('request.jwt.claim.sub', '', true);

select is(
  pg_temp.response_count(),
  4,
  'the batch created three responses alongside the corrected one'
);

select is(
  pg_temp.audit_event_count('form_response.batch_submitted'),
  1,
  'a batch audits exactly one event'
);

select is_empty(
  $$
    select event.id
    from public.audit_log event
    where event.action = 'form_response.batch_submitted'
      and event.metadata ? 'answers'
  $$,
  'the batch audit event never carries answer values'
);

select is(
  pg_temp.latest_batch_metadata() -> 'created_count',
  '3'::jsonb,
  'the batch audit reports three creations'
);

select is(
  pg_temp.latest_batch_metadata() -> 'updated_count',
  '0'::jsonb,
  'the batch audit reports no updates'
);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;
select public.submit_form_response_batch(
  '10000000-0000-4000-8000-000000000001',
  pg_temp.activation_id(
    '10000000-0000-4000-8000-000000000001',
    'attendance.session'
  ),
  '2026-07-21T00:00:00Z'::timestamptz,
  '[
    {"player_id": "40000000-0000-4000-8000-000000000001",
     "answers": {"status": "late"}},
    {"player_id": "40000000-0000-4000-8000-000000000011",
     "answers": {"status": "present"}},
    {"player_id": "40000000-0000-4000-8000-000000000012",
     "answers": {"status": "injured"}}
  ]'::jsonb
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select is(
  pg_temp.response_count(),
  4,
  'rerunning the batch creates no new response'
);

select is(
  pg_temp.latest_batch_metadata() -> 'updated_count',
  '3'::jsonb,
  'the rerun audit reports three updates'
);

-- Atomicity: one invalid entry stores nothing.

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;

select throws_ok(
  $$
    select public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '2026-07-22T00:00:00Z'::timestamptz,
      '[
        {"player_id": "40000000-0000-4000-8000-000000000001",
         "answers": {"status": "present"}},
        {"player_id": "40000000-0000-4000-8000-000000000011",
         "answers": {"status": "present"}},
        {"player_id": "40000000-0000-4000-8000-000000000012",
         "answers": {"status": "teleported"}}
      ]'::jsonb
    )
  $$,
  'P0001',
  'field status is not an allowed option',
  'an invalid entry rejects the batch'
);

reset role;
select set_config('request.jwt.claim.sub', '', true);

select is(
  pg_temp.response_count(),
  4,
  'a rejected batch stores nothing at all'
);

-- Permission boundaries.

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000002',
  true
);
set local role authenticated;

select throws_ok(
  $$
    select public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'medical.injury-report'
      ),
      '2026-07-22T00:00:00Z'::timestamptz,
      '[
        {"player_id": "40000000-0000-4000-8000-000000000001",
         "answers": {"body_area": "knee", "injury_type": "Esguince",
                     "severity": "moderate"}}
      ]'::jsonb
    )
  $$,
  'P0001',
  'form write permission required',
  'a coach cannot batch into the medical domain'
);

select throws_ok(
  $$
    select public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'physical.field-session'
      ),
      '2026-07-22T00:00:00Z'::timestamptz,
      '[
        {"player_id": "40000000-0000-4000-8000-000000000001",
         "answers": {"rpe": 5, "duration_minutes": 60}}
      ]'::jsonb
    )
  $$,
  'P0001',
  'form template is not published',
  'a retired template rejects a batch'
);

select throws_ok(
  $$
    select public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '2026-07-22T00:00:00Z'::timestamptz,
      '[]'::jsonb
    )
  $$,
  'P0001',
  'batch is empty',
  'an empty batch is rejected'
);

select throws_ok(
  $$
    select public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '2026-07-22T00:00:00Z'::timestamptz,
      (
        select pg_catalog.jsonb_agg(
          pg_catalog.jsonb_build_object(
            'player_id', '40000000-0000-4000-8000-000000000001',
            'answers', '{"status": "present"}'::jsonb
          )
        )
        from pg_catalog.generate_series(1, 201)
      )
    )
  $$,
  'P0001',
  'batch exceeds 200 entries',
  'a batch over two hundred entries is rejected'
);

select throws_ok(
  $$
    select public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '2026-07-22T00:00:00Z'::timestamptz,
      '[
        {"player_id": "40000000-0000-4000-8000-000000000001",
         "answers": {"status": "present"}},
        {"player_id": "40000000-0000-4000-8000-000000000001",
         "answers": {"status": "absent"}}
      ]'::jsonb
    )
  $$,
  'P0001',
  'batch repeats a player',
  'a batch repeating a player is rejected'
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
    select public.submit_form_response_batch(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'attendance.session'
      ),
      '2026-07-22T00:00:00Z'::timestamptz,
      '[
        {"player_id": "40000000-0000-4000-8000-000000000001",
         "answers": {"status": "present"}}
      ]'::jsonb
    )
  $$,
  'P0001',
  'form write permission required',
  'organization two cannot batch into organization one'
);

reset role;
select set_config('request.jwt.claim.sub', '', true);

-- The matrix still holds with the function running as invoker.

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
  'as invoker, a coach still writes attendance'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'medical',
    'read'
  ),
  'as invoker, a coach still cannot read medical'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000004',
  true
);
set local role authenticated;
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'nutrition',
    'write'
  ),
  'as invoker, a nutritionist still writes nutrition'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'medical',
    'read'
  ),
  'as invoker, a nutritionist still cannot read medical'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
