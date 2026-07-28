begin;
select plan(3);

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

select * from finish();
rollback;
