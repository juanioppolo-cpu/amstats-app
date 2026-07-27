create or replace function app_private.has_form_domain_access(
  target_organization_id uuid,
  target_domain public.form_domain,
  access_mode text
)
returns boolean
language sql
stable
security definer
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

create or replace function app_private.player_may_access_own(
  target_domain public.form_domain,
  access_mode text
)
returns boolean
language sql
immutable
security invoker
set search_path = ''
as $$
  select case
    when access_mode = 'read'
      then target_domain in ('wellness', 'physical', 'attendance')
    when access_mode = 'write'
      then target_domain = 'wellness'
    else false
  end;
$$;

revoke execute on function app_private.has_form_domain_access(
  uuid,
  public.form_domain,
  text
)
from public, anon;
revoke execute on function app_private.player_may_access_own(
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
grant execute on function app_private.player_may_access_own(
  public.form_domain,
  text
)
to authenticated;

revoke all on table
  public.form_template_definitions,
  public.organization_form_templates,
  public.form_responses
from public, anon, authenticated, service_role;

grant select on public.form_template_definitions to authenticated;
grant select on public.organization_form_templates to authenticated;
grant select on public.form_responses to authenticated;

alter table public.form_template_definitions enable row level security;
alter table public.organization_form_templates enable row level security;
alter table public.form_responses enable row level security;

create policy form_template_definitions_select_active_member
on public.form_template_definitions
for select
to authenticated
using (
  (select exists (
    select 1
    from public.organization_memberships membership
    where membership.user_id = (select auth.uid())
      and membership.status = 'active'
  ))
);

create policy organization_form_templates_select_active_member
on public.organization_form_templates
for select
to authenticated
using ((select app_private.is_active_member(organization_id)));

create policy form_responses_select_authorized
on public.form_responses
for select
to authenticated
using (
  (select app_private.has_form_domain_access(organization_id, domain, 'read'))
  or (
    (select app_private.player_may_access_own(domain, 'read'))
    and (select app_private.is_linked_player(organization_id, player_id))
  )
);
