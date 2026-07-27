begin;
select plan(42);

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

-- A suspended membership grants no access, even within the same
-- organization.
select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000008',
  true
);
set local role authenticated;
select is(
  (
    select pg_catalog.count(*)::integer
    from public.form_responses
  ),
  0,
  'a suspended coach reads no form responses'
);
select is(
  (
    select pg_catalog.count(*)::integer
    from public.organization_form_templates
  ),
  0,
  'a suspended coach reads no template activations'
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

-- The matrix function, exercised across the previously untested cells.
select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000001',
  true
);
set local role authenticated;
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'physical',
    'read'
  ),
  'owner reads physical'
);
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'attendance',
    'read'
  ),
  'owner reads attendance'
);
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'medical',
    'write'
  ),
  'owner writes medical'
);
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'nutrition',
    'write'
  ),
  'owner writes nutrition'
);
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'physical',
    'write'
  ),
  'owner writes physical'
);
select is(
  (
    select pg_catalog.count(*)::integer
    from public.organization_form_templates
    where organization_id = '10000000-0000-4000-8000-000000000001'
  ),
  3,
  'an active member reads their own organization activations'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000003',
  true
);
set local role authenticated;
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'physical',
    'read'
  ),
  'medical reads physical'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'attendance',
    'read'
  ),
  'medical does not read attendance'
);
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'medical',
    'write'
  ),
  'medical writes medical'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'nutrition',
    'write'
  ),
  'medical does not write nutrition'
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
  'nutritionist writes nutrition'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'physical',
    'read'
  ),
  'nutritionist does not read physical'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select set_config(
  'request.jwt.claim.sub',
  '20000000-0000-4000-8000-000000000005',
  true
);
set local role authenticated;
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'physical',
    'read'
  ),
  'analyst reads physical'
);
select ok(
  app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'attendance',
    'read'
  ),
  'analyst reads attendance'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'attendance',
    'write'
  ),
  'analyst does not write attendance'
);
select ok(
  not app_private.has_form_domain_access(
    '10000000-0000-4000-8000-000000000001',
    'medical',
    'read'
  ),
  'analyst does not read medical'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

select * from finish();
rollback;
