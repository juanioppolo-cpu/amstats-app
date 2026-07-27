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
