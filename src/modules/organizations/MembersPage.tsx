import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
  const previousOrganizationId = useRef<string | null>(null);
  useEffect(() => {
    const previous = previousOrganizationId.current;
    if (previous && (previous !== organizationId || !isOwner)) {
      queryClient.removeQueries({ queryKey: ['organization', previous, 'members', 'admin'], exact: true });
    }
    if (!isOwner && organizationId) {
      queryClient.removeQueries({ queryKey: ['organization', organizationId, 'members', 'admin'], exact: true });
    }
    previousOrganizationId.current = organizationId;
  }, [isOwner, organizationId, queryClient]);
  const [email, setEmail] = useState('');
  const [roles, setRoles] = useState<OrganizationRole[]>(['coach']);
  const [actionError, setActionError] = useState<string | null>(null);

  const directoryQuery = useQuery({
    queryKey: ['organization', organizationId, 'members', 'directory'],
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
    queryKey: ['organization', organizationId, 'members', 'admin'],
    queryFn: () => invitations.listAdminMembers(organizationId!),
    enabled: Boolean(organizationId && isOwner),
  });
  const invite = useMutation({
    mutationFn: (input: { organizationId: string; email: string; roles: OrganizationRole[] }) => invitations.inviteMember(input),
    onSuccess: async (_data, variables) => { setEmail(''); setRoles(['coach']); await queryClient.invalidateQueries({ queryKey: ['organization', variables.organizationId, 'members', 'admin'] }); },
  });
  const updateRoles = useMutation({
    mutationFn: ({ organizationId: targetOrganizationId, membershipId, nextRoles }: { organizationId: string; membershipId: string; nextRoles: OrganizationRole[] }) => invitations.setMembershipRoles(targetOrganizationId, membershipId, nextRoles),
    onSuccess: (_data, variables) => queryClient.invalidateQueries({ queryKey: ['organization', variables.organizationId, 'members', 'admin'] }),
  });

  function toggleRole(role: OrganizationRole): void {
    setRoles((current) => current.includes(role) ? current.filter((item) => item !== role) : [...current, role]);
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setActionError(null);
    if (!email.trim() || roles.length === 0) { setActionError('Ingresá un correo y al menos un rol.'); return; }
    try { await invite.mutateAsync({ organizationId: organizationId!, email: email.trim(), roles: [...roles] }); } catch { setActionError('No pudimos enviar la invitación. Intentá nuevamente.'); }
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
          <input id="invite-email" type="email" disabled={invite.isPending} value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
          <fieldset disabled={invite.isPending}><legend>Roles</legend>{availableRoles.map((role) => <label key={role}><input type="checkbox" checked={roles.includes(role)} onChange={() => toggleRole(role)} /> {role}</label>)}</fieldset>
          <button type="submit" disabled={invite.isPending}>{invite.isPending ? 'Enviando invitación…' : 'Enviar invitación'}</button>
        </form>
      )}
      <h2>Directorio</h2>
      {membersLoading ? <p>Cargando miembros…</p> : membersError ? <p role="alert">No pudimos cargar los miembros.</p> : isOwner ? (
        !adminQuery.data?.length ? <p>No hay miembros para mostrar.</p> : <ul>{adminQuery.data.map((member) => <li key={member.membershipId}><strong>{member.displayName}</strong> — {member.email} ({member.status}) <RoleEditor memberId={member.membershipId} memberName={member.displayName} roles={member.roles} onSave={(nextRoles) => void updateRoles.mutateAsync({ organizationId, membershipId: member.membershipId, nextRoles: [...nextRoles] }).catch(() => setActionError('No pudimos actualizar los roles. Intentá nuevamente.'))} disabled={updateRoles.isPending} /></li>)}</ul>
      ) : (
        !directoryQuery.data?.length ? <p>No hay miembros para mostrar.</p> : <ul>{directoryQuery.data.map((member) => <li key={member.user_id}><strong>{member.display_name ?? 'Miembro'}</strong> — {(member.active_roles ?? []).join(', ') || 'sin rol'}{member.team_names?.length ? ` · ${member.team_names.join(', ')}` : ''}</li>)}</ul>
      )}
    </section>
  );
}

interface RoleEditorProps { memberId: string; memberName: string; roles: readonly OrganizationRole[]; onSave(roles: OrganizationRole[]): void; disabled: boolean; }

function RoleEditor({ memberId, memberName, roles, onSave, disabled }: RoleEditorProps) {
  const [selected, setSelected] = useState<OrganizationRole[]>([...roles]);
  const legendId = `member-roles-${memberId}`;
  return <fieldset aria-labelledby={legendId}><legend id={legendId}>Roles de {memberName}</legend>{availableRoles.map((role) => <label key={role}><input type="checkbox" checked={selected.includes(role)} disabled={disabled} onChange={() => setSelected((current) => current.includes(role) ? current.filter((item) => item !== role) : [...current, role])} /> {role}</label>)}<button type="button" disabled={disabled || selected.length === 0} onClick={() => onSave(selected)}>Guardar roles de {memberName}</button></fieldset>;
}
