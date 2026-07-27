create or replace function public.publish_form_template(
  target_organization_id uuid,
  target_definition_key text,
  target_definition_version integer
)
returns public.organization_form_templates
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  target_domain public.form_domain;
  published_template public.organization_form_templates%rowtype;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'form catalog permission required';
  end if;

  select definition.domain
  into target_domain
  from public.form_template_definitions definition
  where definition.key = target_definition_key
    and definition.version = target_definition_version;

  if target_domain is null then
    raise exception using
      errcode = 'P0001',
      message = 'form template definition not found';
  end if;

  insert into public.organization_form_templates as activation (
    organization_id,
    definition_key,
    definition_version,
    domain,
    status,
    published_at
  )
  values (
    target_organization_id,
    target_definition_key,
    target_definition_version,
    target_domain,
    'published',
    pg_catalog.now()
  )
  on conflict (organization_id, definition_key) do update
  set
    definition_version = excluded.definition_version,
    domain = excluded.domain,
    status = 'published',
    published_at = case
      when activation.status = 'published' then activation.published_at
      else excluded.published_at
    end
  returning * into published_template;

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
    'form_template.published',
    'form_template',
    published_template.id::text,
    pg_catalog.jsonb_build_object(
      'definition_key', published_template.definition_key,
      'definition_version', published_template.definition_version,
      'domain', published_template.domain
    )
  );

  return published_template;
end;
$$;

create or replace function public.retire_form_template(
  target_organization_id uuid,
  target_definition_key text
)
returns public.organization_form_templates
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  retired_template public.organization_form_templates%rowtype;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.has_org_role(
    target_organization_id,
    array['owner']::public.organization_role[]
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'form catalog permission required';
  end if;

  update public.organization_form_templates as activation
  set status = 'retired'
  where activation.organization_id = target_organization_id
    and activation.definition_key = target_definition_key
  returning * into retired_template;

  if retired_template.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'form template activation not found';
  end if;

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
    'form_template.retired',
    'form_template',
    retired_template.id::text,
    pg_catalog.jsonb_build_object(
      'definition_key', retired_template.definition_key,
      'domain', retired_template.domain
    )
  );

  return retired_template;
end;
$$;

revoke execute on function public.publish_form_template(uuid, text, integer)
from public, anon;
revoke execute on function public.retire_form_template(uuid, text)
from public, anon;

grant execute on function public.publish_form_template(uuid, text, integer)
to authenticated;
grant execute on function public.retire_form_template(uuid, text)
to authenticated;

create or replace function app_private.validate_form_answers(
  field_definitions jsonb,
  submitted_answers jsonb
)
returns void
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  field jsonb;
  field_key text;
  field_type text;
  answer jsonb;
  answer_type text;
  answer_text text;
  numeric_value numeric;
  known_keys text[] := array[]::text[];
  extra_key text;
begin
  if submitted_answers is null
    or pg_catalog.jsonb_typeof(submitted_answers) <> 'object'
  then
    raise exception using
      errcode = 'P0001',
      message = 'answers must be a JSON object';
  end if;

  for field in
    select * from pg_catalog.jsonb_array_elements(field_definitions)
  loop
    field_key := field ->> 'key';
    field_type := field ->> 'type';
    known_keys := known_keys || field_key;
    answer := submitted_answers -> field_key;
    answer_type := pg_catalog.jsonb_typeof(answer);

    if answer is null or answer_type = 'null' then
      if coalesce((field ->> 'required')::boolean, false) then
        raise exception using
          errcode = 'P0001',
          message = pg_catalog.format(
            'missing required field: %s',
            field_key
          );
      end if;
      continue;
    end if;

    answer_text := answer #>> '{}';

    case field_type
      when 'scale' then
        if answer_type <> 'number' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects a number',
              field_key
            );
        end if;
        numeric_value := answer_text::numeric;
        if not (field ? 'min') or not (field ? 'max') then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s has an incomplete scale definition',
              field_key
            );
        end if;
        if numeric_value <> pg_catalog.trunc(numeric_value)
          or numeric_value < (field ->> 'min')::numeric
          or numeric_value > (field ->> 'max')::numeric
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s is outside its allowed range',
              field_key
            );
        end if;
      when 'number' then
        if answer_type <> 'number' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects a number',
              field_key
            );
        end if;
        numeric_value := answer_text::numeric;
        if (field ? 'min' and numeric_value < (field ->> 'min')::numeric)
          or (field ? 'max' and numeric_value > (field ->> 'max')::numeric)
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s is outside its allowed range',
              field_key
            );
        end if;
      when 'text' then
        if answer_type <> 'string' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects text',
              field_key
            );
        end if;
        if field ? 'maxLength'
          and pg_catalog.length(answer_text) > (field ->> 'maxLength')::integer
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format('field %s is too long', field_key);
        end if;
      when 'boolean' then
        if answer_type <> 'boolean' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s expects a boolean',
              field_key
            );
        end if;
      when 'date' then
        if answer_type <> 'string' then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format('field %s expects a date', field_key);
        end if;
        begin
          perform answer_text::date;
        exception
          when others then
            raise exception using
              errcode = 'P0001',
              message = pg_catalog.format(
                'field %s is not a valid date',
                field_key
              );
        end;
      when 'enum' then
        if not (field ? 'options') then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s has an incomplete enum definition',
              field_key
            );
        end if;
        if answer_type <> 'string'
          or not (field -> 'options' ? answer_text)
        then
          raise exception using
            errcode = 'P0001',
            message = pg_catalog.format(
              'field %s is not an allowed option',
              field_key
            );
        end if;
      else
        raise exception using
          errcode = 'P0001',
          message = pg_catalog.format(
            'unsupported field type: %s',
            field_type
          );
    end case;
  end loop;

  for extra_key in
    select * from pg_catalog.jsonb_object_keys(submitted_answers)
  loop
    if not (extra_key = any(known_keys)) then
      raise exception using
        errcode = 'P0001',
        message = pg_catalog.format('unknown field: %s', extra_key);
    end if;
  end loop;
end;
$$;

create or replace function public.submit_form_response(
  target_organization_id uuid,
  target_organization_form_template_id uuid,
  target_player_id uuid,
  response_answers jsonb,
  response_recorded_at timestamptz
)
returns public.form_responses
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  activation public.organization_form_templates%rowtype;
  definition_fields jsonb;
  created_response public.form_responses%rowtype;
  writes_as_staff boolean;
  writes_as_player boolean;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if not app_private.is_active_member(target_organization_id) then
    raise exception using
      errcode = 'P0001',
      message = 'form write permission required';
  end if;

  select *
  into activation
  from public.organization_form_templates template
  where template.organization_id = target_organization_id
    and template.id = target_organization_form_template_id;

  if activation.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'form template not found';
  end if;

  writes_as_staff := app_private.has_form_domain_access(
    target_organization_id,
    activation.domain,
    'write'
  );
  writes_as_player := app_private.player_may_access_own(
      activation.domain,
      'write'
    )
    and app_private.is_linked_player(
      target_organization_id,
      target_player_id
    );

  if not (
    coalesce(writes_as_staff, false)
    or coalesce(writes_as_player, false)
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'form write permission required';
  end if;

  if activation.status <> 'published' then
    raise exception using
      errcode = 'P0001',
      message = 'form template is not published';
  end if;

  if not exists (
    select 1
    from public.players player
    where player.organization_id = target_organization_id
      and player.id = target_player_id
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'player not found in organization';
  end if;

  select definition.fields
  into definition_fields
  from public.form_template_definitions definition
  where definition.key = activation.definition_key
    and definition.version = activation.definition_version;

  if definition_fields is null then
    raise exception using
      errcode = 'P0001',
      message = 'form template definition not found';
  end if;

  perform app_private.validate_form_answers(
    definition_fields,
    response_answers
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
    target_player_id,
    actor_user_id,
    coalesce(response_recorded_at, pg_catalog.now()),
    response_answers
  )
  returning * into created_response;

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
    'form_response.submitted',
    'form_response',
    created_response.id::text,
    pg_catalog.jsonb_build_object(
      'domain', activation.domain,
      'definition_key', activation.definition_key,
      'definition_version', activation.definition_version,
      'player_id', target_player_id
    )
  );

  return created_response;
end;
$$;

revoke execute on function app_private.validate_form_answers(jsonb, jsonb)
from public, anon, authenticated;

revoke execute on function public.submit_form_response(
  uuid,
  uuid,
  uuid,
  jsonb,
  timestamptz
)
from public, anon;

grant execute on function public.submit_form_response(
  uuid,
  uuid,
  uuid,
  jsonb,
  timestamptz
)
to authenticated;
