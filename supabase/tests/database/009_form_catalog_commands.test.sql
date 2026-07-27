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
