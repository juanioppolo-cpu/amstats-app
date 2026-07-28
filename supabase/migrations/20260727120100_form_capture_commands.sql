-- Phase 2 capture commands.

-- The matrix function reads no table directly: it only calls has_org_role,
-- which is itself security definer with execute granted to authenticated.
-- Dropping the privilege here shrinks the privileged surface and lets Postgres
-- inline the function inside the response policy. The body is otherwise
-- identical to 20260726120100_form_catalog_security.sql.
create or replace function app_private.has_form_domain_access(
  target_organization_id uuid,
  target_domain public.form_domain,
  access_mode text
)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select app_private.has_org_role(
    target_organization_id,
    (
      case
        when access_mode = 'read' then
          case target_domain
            when 'wellness' then
              array['owner', 'coach', 'medical', 'nutritionist', 'analyst']
            when 'nutrition' then array['owner', 'nutritionist']
            when 'medical' then array['owner', 'medical']
            when 'physical' then array['owner', 'coach', 'medical', 'analyst']
            when 'attendance' then array['owner', 'coach', 'analyst']
          end
        when access_mode = 'write' then
          case target_domain
            when 'wellness' then array['owner']
            when 'nutrition' then array['owner', 'nutritionist']
            when 'medical' then array['owner', 'medical']
            when 'physical' then array['owner', 'coach']
            when 'attendance' then array['owner', 'coach']
          end
        else array[]::text[]
      end
    )::public.organization_role[]
  );
$$;

-- create or replace preserves existing grants, but the migration must be
-- self-contained when replayed onto a fresh database.
revoke execute on function app_private.has_form_domain_access(
  uuid,
  public.form_domain,
  text
)
from public, anon;
grant execute on function app_private.has_form_domain_access(
  uuid,
  public.form_domain,
  text
)
to authenticated;

-- submit_form_response becomes an upsert on the natural key. Every permission,
-- publication, player, and validation check above the write is unchanged from
-- 20260726120200_form_catalog_commands.sql. Correcting a response means
-- resubmitting it with the same recorded_at, so there is one write path per
-- shape rather than two that can drift.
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
  existing_response_id uuid;
  recorded_instant timestamptz := coalesce(
    response_recorded_at,
    pg_catalog.now()
  );
  response_was_updated boolean;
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

  -- PL/pgSQL forbids a rowtype variable in a multiple-item INTO list, so the
  -- insert cannot return both the row and `xmax <> 0`. Locking the existing
  -- row first answers the same question and serialises concurrent corrections
  -- of the same response. Two simultaneous first-time submissions for one
  -- athlete and instant can still both read no row, in which case the loser
  -- audits `submitted` for what became an update — a mislabelled audit action,
  -- never a lost or duplicated response.
  select response.id
  into existing_response_id
  from public.form_responses response
  where response.organization_id = target_organization_id
    and response.organization_form_template_id = activation.id
    and response.player_id = target_player_id
    and response.recorded_at = recorded_instant
  for update;

  response_was_updated := existing_response_id is not null;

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
    recorded_instant,
    response_answers
  )
  on conflict (
    organization_id,
    organization_form_template_id,
    player_id,
    recorded_at
  ) do update
  set
    answers = excluded.answers,
    submitted_by_user_id = excluded.submitted_by_user_id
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
    case
      when response_was_updated then 'form_response.updated'
      else 'form_response.submitted'
    end,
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

-- The batch command backs the attendance grid: one permission check, one
-- publication check, then a validated upsert per entry, all in one
-- transaction. A single failing entry stores nothing.
create or replace function public.submit_form_response_batch(
  target_organization_id uuid,
  target_organization_form_template_id uuid,
  response_recorded_at timestamptz,
  response_entries jsonb
)
returns setof public.form_responses
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
  activation public.organization_form_templates%rowtype;
  definition_fields jsonb;
  entry jsonb;
  entry_player_id uuid;
  entry_answers jsonb;
  entry_count integer;
  existing_response_id uuid;
  recorded_instant timestamptz := coalesce(
    response_recorded_at,
    pg_catalog.now()
  );
  created_count integer := 0;
  updated_count integer := 0;
  written_response public.form_responses%rowtype;
  response_was_updated boolean;
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  if pg_catalog.jsonb_typeof(response_entries) <> 'array' then
    raise exception using
      errcode = 'P0001',
      message = 'entries must be a JSON array';
  end if;

  entry_count := pg_catalog.jsonb_array_length(response_entries);

  if entry_count = 0 then
    raise exception using
      errcode = 'P0001',
      message = 'batch is empty';
  end if;

  if entry_count > 200 then
    raise exception using
      errcode = 'P0001',
      message = 'batch exceeds 200 entries';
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

  if not app_private.has_form_domain_access(
    target_organization_id,
    activation.domain,
    'write'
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

  -- Two entries for one player at one instant would silently collapse through
  -- the natural key, so the caller is told instead.
  if (
    select pg_catalog.count(distinct candidate ->> 'player_id')
    from pg_catalog.jsonb_array_elements(response_entries) as candidate
  ) <> entry_count then
    raise exception using
      errcode = 'P0001',
      message = 'batch repeats a player';
  end if;

  for entry in
    select * from pg_catalog.jsonb_array_elements(response_entries)
  loop
    entry_player_id := (entry ->> 'player_id')::uuid;
    entry_answers := entry -> 'answers';

    if entry_player_id is null then
      raise exception using
        errcode = 'P0001',
        message = 'entry is missing player_id';
    end if;

    if not exists (
      select 1
      from public.players player
      where player.organization_id = target_organization_id
        and player.id = entry_player_id
    ) then
      raise exception using
        errcode = 'P0001',
        message = pg_catalog.format(
          'player not found in organization: %s',
          entry_player_id
        );
    end if;

    perform app_private.validate_form_answers(
      definition_fields,
      entry_answers
    );

    -- Same constraint as submit_form_response: a rowtype variable cannot share
    -- an INTO list, so the prior row is looked up and locked instead.
    select response.id
    into existing_response_id
    from public.form_responses response
    where response.organization_id = target_organization_id
      and response.organization_form_template_id = activation.id
      and response.player_id = entry_player_id
      and response.recorded_at = recorded_instant
    for update;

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
      entry_player_id,
      actor_user_id,
      recorded_instant,
      entry_answers
    )
    on conflict (
      organization_id,
      organization_form_template_id,
      player_id,
      recorded_at
    ) do update
    set
      answers = excluded.answers,
      submitted_by_user_id = excluded.submitted_by_user_id
    returning * into written_response;

    response_was_updated := existing_response_id is not null;

    if response_was_updated then
      updated_count := updated_count + 1;
    else
      created_count := created_count + 1;
    end if;

    return next written_response;
  end loop;

  -- One audit row per batch, carrying counts and identifiers but never
  -- answers, which may be medical data. Per-response provenance already lives
  -- on each row as submitted_by_user_id and updated_at. The batch has no
  -- single response to point at, so it targets the template.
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
    'form_response.batch_submitted',
    'form_template',
    activation.id::text,
    pg_catalog.jsonb_build_object(
      'domain', activation.domain,
      'definition_key', activation.definition_key,
      'recorded_at', recorded_instant,
      'player_count', entry_count,
      'created_count', created_count,
      'updated_count', updated_count
    )
  );

  return;
end;
$$;

revoke execute on function public.submit_form_response_batch(
  uuid,
  uuid,
  timestamptz,
  jsonb
)
from public, anon;
grant execute on function public.submit_form_response_batch(
  uuid,
  uuid,
  timestamptz,
  jsonb
)
to authenticated;
