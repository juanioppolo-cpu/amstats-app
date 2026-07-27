begin;
select plan(26);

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

select ok(
  not has_function_privilege(
    'authenticated',
    'app_private.validate_form_answers(jsonb, jsonb)',
    'EXECUTE'
  ),
  'authenticated cannot execute the answer validator directly'
);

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

select throws_ok(
  $$
    select public.submit_form_response(
      '10000000-0000-4000-8000-000000000001',
      pg_temp.activation_id(
        '10000000-0000-4000-8000-000000000001',
        'wellness.daily-checkin'
      ),
      '40000000-0000-4000-8000-000000000001',
      '{"sleep_quality": 9, "fatigue": 2, "muscle_soreness": 2, "stress": 1, "mood": 4}'::jsonb,
      pg_catalog.now()
    )
  $$,
  'P0001',
  'field sleep_quality is outside its allowed range',
  'an out-of-range scale value is rejected'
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

-- A pgTAP file runs inside one transaction, so now() is frozen for its
-- whole duration. To prove republishing preserves published_at rather
-- than comparing a value to itself, seed a distinct timestamp first,
-- outside any impersonation so RLS cannot block the update.
update public.organization_form_templates
set published_at = timestamptz '2001-01-01 00:00:00+00'
where organization_id = '10000000-0000-4000-8000-000000000001'
  and definition_key = 'attendance.session';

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
select is(
  (
    select activation.published_at
    from public.organization_form_templates activation
    where activation.organization_id
          = '10000000-0000-4000-8000-000000000001'
      and activation.definition_key = 'attendance.session'
  ),
  timestamptz '2001-01-01 00:00:00+00',
  'republishing an already-published activation preserves published_at'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
