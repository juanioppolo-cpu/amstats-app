create or replace function public.get_my_active_memberships()
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  roles public.organization_role[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor_user_id uuid := (select auth.uid());
begin
  if actor_user_id is null then
    raise exception using
      errcode = 'P0001',
      message = 'authentication required';
  end if;

  return query
  select
    membership.id,
    membership.organization_id,
    organization.name,
    coalesce(
      pg_catalog.array_agg(assigned.role order by assigned.role)
        filter (where assigned.role is not null),
      '{}'::public.organization_role[]
    )
  from public.organization_memberships membership
  join public.organizations organization
    on organization.id = membership.organization_id
  left join public.membership_roles assigned
    on assigned.organization_id = membership.organization_id
   and assigned.membership_id = membership.id
  where membership.user_id = actor_user_id
    and membership.status = 'active'
  group by membership.id, membership.organization_id, organization.name
  order by organization.name, membership.organization_id;
end;
$$;

revoke execute on function public.get_my_active_memberships()
from public, anon;

grant execute on function public.get_my_active_memberships()
to authenticated;
