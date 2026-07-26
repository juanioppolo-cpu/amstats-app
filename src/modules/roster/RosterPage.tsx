import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import { createRosterRepository } from './rosterRepository';

export function RosterPage() {
  const { isLoading: isAuthLoading, session } = useAuth();
  const repository = useMemo(
    () => createRosterRepository(getSupabaseBrowserClient()),
    [],
  );
  const organizationId = session.status === 'active' ? session.activeOrganizationId : null;
  const roles = session.status === 'active' ? session.roles : [];
  const mayReadRoster = can(roles, 'roster.read-all') || can(roles, 'roster.read-self');
  const playersQuery = useQuery({
    queryKey: ['organization', organizationId, 'players'],
    queryFn: () => repository.listPlayers(organizationId!),
    enabled: Boolean(organizationId && mayReadRoster),
  });

  if (isAuthLoading) return <p aria-live="polite">Cargando plantel…</p>;
  if (!organizationId || !mayReadRoster) return <p>No tenés acceso al plantel.</p>;
  if (playersQuery.isLoading) return <p aria-live="polite">Cargando plantel…</p>;
  if (playersQuery.isError) return <p role="alert">No pudimos cargar el plantel. Intentá nuevamente.</p>;
  if (!playersQuery.data?.length) return <p>No hay atletas para mostrar.</p>;

  return (
    <section aria-labelledby="roster-heading">
      <h1 id="roster-heading">Plantel</h1>
      <ul>
        {playersQuery.data.map((player) => (
          <li key={player.id}>
            <strong>{player.fullName}</strong> — {player.sport}
            {player.position ? `, ${player.position}` : ''}
            {!player.active ? ' (archivado)' : ''}
          </li>
        ))}
      </ul>
    </section>
  );
}
