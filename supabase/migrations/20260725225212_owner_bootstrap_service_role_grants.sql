grant select, insert, update
on table
  public.profiles,
  public.organizations,
  public.organization_memberships,
  public.membership_roles
to service_role;
