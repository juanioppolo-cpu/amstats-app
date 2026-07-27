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
