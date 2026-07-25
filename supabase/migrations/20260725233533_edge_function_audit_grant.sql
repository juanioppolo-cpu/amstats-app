revoke all privileges
on table
  public.organization_invitations,
  public.audit_log
from service_role;

grant select (
  id,
  organization_id,
  email_normalized,
  roles,
  status,
  provider_invitation_id,
  expires_at
)
on table public.organization_invitations
to service_role;

grant insert (
  organization_id,
  email_normalized,
  roles,
  status,
  invited_by,
  expires_at
)
on table public.organization_invitations
to service_role;

grant update (
  status,
  provider_invitation_id
)
on table public.organization_invitations
to service_role;

grant insert (
  organization_id,
  actor_user_id,
  action,
  target_type,
  target_id,
  metadata
)
on table public.audit_log
to service_role;

revoke all privileges
on sequence public.audit_log_id_seq
from service_role;

grant usage
on sequence public.audit_log_id_seq
to service_role;

grant usage
on schema app_private
to service_role;

grant execute
on function app_private.organization_roles_are_unique(
  public.organization_role[]
)
to service_role;
