import { useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import type { OrganizationRole } from './organization.types';
import { createInvitationRepository } from './invitationRepository';

const availableRoles: readonly OrganizationRole[] = ['owner', 'coach', 'medical', 'nutritionist', 'analyst', 'player'];

export function MembersPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const client = useMemo(() => getSupabaseBrowserClient(), []);
  const invitations = useMemo(() => createInvitationRepository(client), [client]);
  const organizationId = session.status === 'active' ? session.activeOrganizationId : null;
  const isOwner = session.status === 'active' && can(session.roles, 'members.manage');
  const mayReadDirectory = session.status === 'active' && can(session.roles, 'directory.read-limited');
  const membersKey = ['organization', organizationId, 'members'] as const;
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<OrganizationRole[]>(['coach']);
  const [actionError, setActionError] = useState<string | null>(null);

  const directoryQuery = useQuery({
    queryKey: membersKey,
    queryFn: async () => {
      const { data, error } = await client
        .from('member_directory')
        .select('user_id, display_name, active_roles, team_names')
        .eq('organization_id', organizationId!);
      if (error) throw error;
      return data;
    },
    enabled: Boolean(organizationId && mayReadDirectory && !isOwner),
  });
  const adminQuery = useQuery({
    queryKey: membersKey,
    queryFn: () => invitations.listAdminMembers(organizationId!),
    enabled: Boolean(organizationId && isOwner),
  });
  const invalidateMembers = () => queryClient.invalidateQueries({ queryKey: membersKey });
  const invite = useMutation({
    mutationFn: () => invitations.inviteMember({ organizationId: organizationId!, email: email.trim(), roles }),
    onSuccess: async () => { setEmail(''); setRoles(['coach']); await invalidateMembers(); },
  });
  const updateRoles = useMutation({
    mutationFn: ({ membershipId, nextRoles }: { membershipId: string; nextRoles: OrganizationRole[] }) => invitations.setMembershipRoles(organizationId!, membershipId, nextRoles),
    onSuccess: invalidateMembers,
  });

  function toggleRole(role: OrganizationRole): void {
    setRoles((current) => current.includes(role) ? current.filter((item) => item !== role) : [...current, role]);
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setActionError(null);
    if (!email.trim() || roles.length === 0) { setActionError('Ingresá un correo y al menos un rol.'); return; }
    try { await invite.mutateAsync(); } catch { setActionError('No pudimos enviar la invitación. Intentá nuevamente.'); }
  }

  if (isAuthLoading) return <p aria-live="polite">Cargando miembros…</p>;
  if (!organizationId || !mayReadDirectory) return <p>No tenés acceso al directorio de miembros.</p>;
  const membersError = isOwner ? adminQuery.isError : directoryQuery.isError;
  const membersLoading = isOwner ? adminQuery.isLoading : directoryQuery.isLoading;

  return (
    <section aria-labelledby="members-heading">
      <h1 id="members-heading">Miembros</h1>
      {actionError && <p role="alert">{actionError}</p>}
      {isOwner && (
        <form onSubmit={handleInvite} noValidate>
          <h2>Invitar miembro</h2>
          <label htmlFor="invite-email">Correo electrónico</label>
          <input id="invite-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
          <fieldset><legend>Roles</legend>{availableRoles.map((role) => <label key={role}><input type="checkbox" checked={roles.includes(role)} onChange={() => toggleRole(role)} /> {role}</label>)}</fieldset>
          <button type="submit" disabled={invite.isPending}>{invite.isPending ? 'Enviando invitación…' : 'Enviar invitación'}</button>
        </form>
      )}
      <h2>Directorio</h2>
      {membersLoading ? <p>Cargando miembros…</p> : membersError ? <p role="alert">No pudimos cargar los miembros.</p> : isOwner ? (
        !adminQuery.data?.length ? <p>No hay miembros para mostrar.</p> : <ul>{adminQuery.data.map((member) => <li key={member.membershipId}><strong>{member.displayName}</strong> — {member.email} ({member.status}) <RoleEditor roles={member.roles} onSave={(nextRoles) => void updateRoles.mutateAsync({ membershipId: member.membershipId, nextRoles }).catch(() => setActionError('No pudimos actualizar los roles. Intentá nuevamente.'))} disabled={updateRoles.isPending} /></li>)}</ul>
      ) : (
        !directoryQuery.data?.length ? <p>No hay miembros para mostrar.</p> : <ul>{directoryQuery.data.map((member) => <li key={member.user_id}><strong>{member.display_name ?? 'Miembro'}</strong> — {(member.active_roles ?? []).join(', ') || 'sin rol'}{member.team_names?.length ? ` · ${member.team_names.join(', ')}` : ''}</li>)}</ul>
      )}
    </section>
  );
}

interface RoleEditorProps { roles: readonly OrganizationRole[]; onSave(roles: OrganizationRole[]): void; disabled: boolean; }

function RoleEditor({ roles, onSave, disabled }: RoleEditorProps) {
  const [selected, setSelected] = useState<OrganizationRole[]>([...roles]);
  return <fieldset><legend>Roles de miembro</legend>{availableRoles.map((role) => <label key={role}><input type="checkbox" checked={selected.includes(role)} disabled={disabled} onChange={() => setSelected((current) => current.includes(role) ? current.filter((item) => item !== role) : [...current, role])} /> {role}</label>)}<button type="button" disabled={disabled || selected.length === 0} onClick={() => onSave(selected)}>Guardar roles</button></fieldset>;
}
