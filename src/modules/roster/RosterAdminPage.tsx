import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import type { Player } from './roster.types';
import { createRosterRepository } from './rosterRepository';
import { PlayerEditor, type PlayerEditorInput } from './components/PlayerEditor';
import { TeamEditor, type TeamEditorInput } from './components/TeamEditor';

export function RosterAdminPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const repository = useMemo(() => createRosterRepository(getSupabaseBrowserClient()), []);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const organizationId = session.status === 'active' ? session.activeOrganizationId : null;
  const allowed = session.status === 'active' && can(session.roles, 'roster.manage');
  const playersKey = ['organization', organizationId, 'players', 'all'] as const;
  const teamsKey = ['organization', organizationId, 'teams'] as const;
  const [actionError, setActionError] = useState<string | null>(null);

  const players = useQuery({ queryKey: playersKey, queryFn: () => repository.listPlayers(organizationId!), enabled: Boolean(organizationId && allowed) });
  const teams = useQuery({ queryKey: teamsKey, queryFn: () => repository.listTeams(organizationId!), enabled: Boolean(organizationId && allowed) });
  const playersKeyFor = (targetOrganizationId: string) => ['organization', targetOrganizationId, 'players', 'all'] as const;
  const teamsKeyFor = (targetOrganizationId: string) => ['organization', targetOrganizationId, 'teams'] as const;

  const createPlayer = useMutation({
    mutationFn: (input: PlayerEditorInput) => repository.createPlayer(input),
    onSuccess: (_data, variables) => queryClient.invalidateQueries({ queryKey: playersKeyFor(variables.organizationId) }),
  });
  const updatePlayer = useMutation({
    mutationFn: ({ organizationId: targetOrganizationId, input, player }: { organizationId: string; input: PlayerEditorInput; player: Player }) => repository.updatePlayer({ ...input, organizationId: targetOrganizationId, id: player.id, active: player.active }),
    onSuccess: async (_data, variables) => { setEditingPlayer(null); await queryClient.invalidateQueries({ queryKey: playersKeyFor(variables.organizationId) }); },
  });
  const archivePlayer = useMutation({
    mutationFn: ({ organizationId: targetOrganizationId, playerId }: { organizationId: string; playerId: string }) => repository.archivePlayer(targetOrganizationId, playerId),
    onSuccess: (_data, variables) => queryClient.invalidateQueries({ queryKey: playersKeyFor(variables.organizationId) }),
  });
  const createTeam = useMutation({
    mutationFn: (input: TeamEditorInput) => repository.createTeam(input),
    onSuccess: (_data, variables) => queryClient.invalidateQueries({ queryKey: teamsKeyFor(variables.organizationId) }),
  });
  const assignPlayer = useMutation({
    mutationFn: ({ organizationId: targetOrganizationId, teamId, playerId }: { organizationId: string; teamId: string; playerId: string }) => repository.assignPlayer(targetOrganizationId, teamId, playerId),
    onSuccess: async (_data, variables) => { await Promise.all([queryClient.invalidateQueries({ queryKey: playersKeyFor(variables.organizationId) }), queryClient.invalidateQueries({ queryKey: teamsKeyFor(variables.organizationId) })]); setSelectedPlayerId(''); setSelectedTeamId(''); },
  });

  if (isAuthLoading) return <p aria-live="polite">Cargando administración del plantel…</p>;
  if (!organizationId || !allowed) return <p>No tenés permisos para administrar el plantel.</p>;

  async function runAction(action: () => Promise<unknown>): Promise<void> {
    setActionError(null);
    try { await action(); } catch { setActionError('No pudimos completar la acción. Intentá nuevamente.'); }
  }

  return (
    <section className="workspace-page" aria-labelledby="roster-admin-heading">
      <header className="workspace-header">
        <span className="production-eyebrow">Gestión operativa</span>
        <h1 id="roster-admin-heading">Administrar plantel</h1>
        <p>Creá atletas y equipos, mantené sus datos y organizá las asignaciones.</p>
      </header>

      {actionError && <p className="workspace-alert" role="alert">{actionError}</p>}

      <div className="workspace-layout workspace-layout--split">
        <article className="workspace-card">
          <div className="workspace-card__header">
            <div>
              <span className="workspace-card__kicker">Atletas</span>
              <h2>{editingPlayer ? `Editar ${editingPlayer.fullName}` : 'Nuevo atleta'}</h2>
            </div>
            {editingPlayer && (
              <button className="workspace-button workspace-button--ghost" type="button" onClick={() => setEditingPlayer(null)}>
                Cancelar edición
              </button>
            )}
          </div>
          <PlayerEditor
            key={editingPlayer?.id ?? 'new-player'}
            organizationId={organizationId}
            player={editingPlayer ?? undefined}
            onSubmit={(input) => editingPlayer ? updatePlayer.mutateAsync({ organizationId: input.organizationId, input, player: editingPlayer }) : createPlayer.mutateAsync(input)}
          />
        </article>

        <article className="workspace-card">
          <div className="workspace-card__header">
            <div>
              <span className="workspace-card__kicker">Estructura</span>
              <h2>Nuevo equipo</h2>
            </div>
          </div>
          <TeamEditor organizationId={organizationId} onSubmit={createTeam.mutateAsync} />
        </article>
      </div>

      <div className="workspace-layout workspace-layout--split">
        <article className="workspace-card">
          <div className="workspace-card__header">
            <div>
              <span className="workspace-card__kicker">Directorio</span>
              <h2>Atletas</h2>
            </div>
            <span className="workspace-count">{players.data?.length ?? 0}</span>
          </div>
          {players.isLoading ? <p className="workspace-status">Cargando atletas…</p> : players.isError ? <p className="workspace-alert" role="alert">No pudimos cargar los atletas.</p> : !players.data?.length ? <p className="workspace-status">Todavía no hay atletas creados.</p> : (
            <ul className="workspace-list">{players.data.map((player) => <li className="workspace-list__item" key={player.id}><div><strong>{player.fullName}</strong><span>{player.sport}{player.position ? ` · ${player.position}` : ''} {!player.active && '· archivado'}</span></div><div className="workspace-actions"><button className="workspace-button workspace-button--ghost" type="button" onClick={() => setEditingPlayer(player)}>Editar</button><button className="workspace-button workspace-button--danger" type="button" disabled={!player.active || archivePlayer.isPending} onClick={() => void runAction(() => archivePlayer.mutateAsync({ organizationId, playerId: player.id }))}>Archivar</button></div></li>)}</ul>
          )}
        </article>

        <article className="workspace-card">
          <div className="workspace-card__header">
            <div>
              <span className="workspace-card__kicker">Equipos activos</span>
              <h2>Equipos</h2>
            </div>
            <span className="workspace-count">{teams.data?.length ?? 0}</span>
          </div>
          {teams.isLoading ? <p className="workspace-status">Cargando equipos…</p> : teams.isError ? <p className="workspace-alert" role="alert">No pudimos cargar los equipos.</p> : !teams.data?.length ? <p className="workspace-status">Todavía no hay equipos creados.</p> : <ul className="workspace-list">{teams.data.map((team) => <li className="workspace-list__item" key={team.id}><div><strong>{team.name}</strong><span>{team.sport}{team.category ? ` · ${team.category}` : ''}</span></div></li>)}</ul>}
        </article>
      </div>

      <article className="workspace-card">
        <div className="workspace-card__header">
          <div>
            <span className="workspace-card__kicker">Asignaciones</span>
            <h2>Asignar atleta a un equipo</h2>
          </div>
        </div>
        <form className="workspace-form" onSubmit={(event) => { event.preventDefault(); const playerId = selectedPlayerId; const teamId = selectedTeamId; if (!playerId || !teamId) { setActionError('Seleccioná un atleta y un equipo.'); return; } void runAction(() => assignPlayer.mutateAsync({ organizationId, teamId, playerId })); }}>
          <div className="workspace-grid workspace-grid--assignment">
            <div className="workspace-field">
              <label htmlFor="assign-player">Atleta</label>
              <select id="assign-player" value={selectedPlayerId} disabled={assignPlayer.isPending} onChange={(event) => setSelectedPlayerId(event.target.value)}><option value="">Seleccionar atleta</option>{players.data?.filter((player) => player.active).map((player) => <option key={player.id} value={player.id}>{player.fullName}</option>)}</select>
            </div>
            <div className="workspace-field">
              <label htmlFor="assign-team">Equipo</label>
              <select id="assign-team" value={selectedTeamId} disabled={assignPlayer.isPending} onChange={(event) => setSelectedTeamId(event.target.value)}><option value="">Seleccionar equipo</option>{teams.data?.filter((team) => team.active).map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select>
            </div>
            <div className="workspace-actions workspace-actions--end">
              <button className="workspace-button workspace-button--primary" type="submit" disabled={assignPlayer.isPending}>{assignPlayer.isPending ? 'Asignando…' : 'Asignar atleta'}</button>
            </div>
          </div>
        </form>
      </article>
    </section>
  );
}
