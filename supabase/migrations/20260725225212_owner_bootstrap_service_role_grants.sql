revoke all privileges
on table
  public.profiles,
  public.organizations,
  public.organization_memberships,
  public.membership_roles
from service_role;

grant select (id, name, slug, status)
on table public.organizations
to service_role;

grant insert (name, slug, status)
on table public.organizations
to service_role;

grant select (id, organization_id, user_id, status)
on table public.organization_memberships
to service_role;

grant insert (organization_id, user_id, status)
on table public.organization_memberships
to service_role;

grant insert (id, display_name)
on table public.profiles
to service_role;

grant select (id)
on table public.profiles
to service_role;

grant insert (organization_id, membership_id, role)
on table public.membership_roles
to service_role;

grant select (membership_id, role)
on table public.membership_roles
to service_role;
