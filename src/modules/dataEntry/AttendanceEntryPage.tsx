import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { createFormsRepository } from '@/modules/forms/formsRepository';
import { createRosterRepository } from '@/modules/roster/rosterRepository';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import { attendanceDefinitionKey } from './dataEntryCatalog';
import { toRecordedAt, todayAsDateInput } from './recordedAt';

const attendanceStates = [
  { value: 'present', label: 'Presente' },
  { value: 'absent', label: 'Ausente' },
  { value: 'late', label: 'Tarde' },
  { value: 'injured', label: 'Lesionado' },
] as const;

export function AttendanceEntryPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const formsRepository = useMemo(
    () => createFormsRepository(getSupabaseBrowserClient()),
    [],
  );
  const rosterRepository = useMemo(
    () => createRosterRepository(getSupabaseBrowserClient()),
    [],
  );

  const [date, setDate] = useState(todayAsDateInput);
  // Only what the coach changed in this sitting. What is displayed is this
  // laid over what the server already holds, so the recorded state never has
  // to be copied into state and cannot go stale.
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const organizationId =
    session.status === 'active' ? session.activeOrganizationId : null;
  const roles = useMemo(
    () => (session.status === 'active' ? session.roles : []),
    [session],
  );
  const allowed = session.status === 'active' && can(roles, 'attendance.write');
  const enabled = Boolean(organizationId && allowed);
  const recordedAt = toRecordedAt(date);

  const players = useQuery({
    queryKey: ['organization', organizationId, 'players', 'all'] as const,
    queryFn: () => rosterRepository.listPlayers(organizationId!),
    enabled,
  });
  const activations = useQuery({
    queryKey: ['organization', organizationId, 'form-templates'] as const,
    queryFn: () => formsRepository.listOrganizationTemplates(organizationId!),
    enabled,
  });

  const activation = (activations.data ?? []).find(
    (candidate) =>
      candidate.definitionKey === attendanceDefinitionKey &&
      candidate.status === 'published',
  );

  const recorded = useQuery({
    queryKey: [
      'organization',
      organizationId,
      'form-responses',
      activation?.id,
      recordedAt,
    ] as const,
    queryFn: () =>
      formsRepository.listResponsesForTemplate(
        organizationId!,
        activation!.id,
        recordedAt,
      ),
    enabled: enabled && Boolean(activation),
  });

  // The grid opens showing what is already recorded for the chosen date, so a
  // correction starts from the current state rather than from blank.
  const statusByPlayerId = useMemo(() => {
    const merged: Record<string, string> = {};
    for (const response of recorded.data ?? []) {
      const status = response.answers.status;
      if (typeof status === 'string') {
        merged[response.playerId] = status;
      }
    }
    return { ...merged, ...edits };
  }, [edits, recorded.data]);

  const submit = useMutation({
    mutationFn: (input: {
      organizationId: string;
      activationId: string;
      recordedAt: string;
      entries: { playerId: string; answers: Record<string, unknown> }[];
    }) =>
      formsRepository.submitResponseBatch({
        organizationId: input.organizationId,
        organizationFormTemplateId: input.activationId,
        recordedAt: input.recordedAt,
        entries: input.entries,
      }),
    onSuccess: async (_data, variables) => {
      setSavedAt(variables.recordedAt);
      // The server is now the source of truth for what was just written.
      setEdits({});
      await queryClient.invalidateQueries({
        queryKey: [
          'organization',
          variables.organizationId,
          'form-responses',
          variables.activationId,
          variables.recordedAt,
        ],
      });
    },
  });

  if (isAuthLoading) {
    return <p aria-live="polite">Cargando asistencia…</p>;
  }
  if (!organizationId || !allowed) {
    return <p>No tenés permisos para registrar asistencia.</p>;
  }

  const activePlayers = (players.data ?? []).filter((player) => player.active);
  const selectedEntries = activePlayers
    .filter((player) => statusByPlayerId[player.id])
    .map((player) => ({
      playerId: player.id,
      answers: { status: statusByPlayerId[player.id] } as Record<
        string,
        unknown
      >,
    }));

  async function handleSubmit(): Promise<void> {
    setActionError(null);
    if (!activation) return;
    if (selectedEntries.length === 0) {
      setActionError('Marcá al menos un atleta antes de guardar.');
      return;
    }
    try {
      await submit.mutateAsync({
        organizationId: organizationId!,
        activationId: activation.id,
        recordedAt,
        entries: selectedEntries,
      });
    } catch {
      setActionError('No pudimos guardar la asistencia. Intentá nuevamente.');
    }
  }

  return (
    <section className="workspace-page" aria-labelledby="attendance-heading">
      <header className="workspace-header">
        <span className="production-eyebrow">Carga de datos</span>
        <h1 id="attendance-heading">Asistencia</h1>
        <p>
          Registrá la presencia del plantel en una sesión. Volver a guardar la
          misma fecha corrige lo registrado, no lo duplica.
        </p>
      </header>

      {actionError && (
        <p className="workspace-alert" role="alert">
          {actionError}
        </p>
      )}
      {savedAt === recordedAt && !actionError && (
        <p className="workspace-status" role="status">
          Asistencia guardada.
        </p>
      )}

      <article className="workspace-card">
        <div className="workspace-card__header">
          <div>
            <span className="workspace-card__kicker">Sesión</span>
            <h2>Plantel</h2>
          </div>
          <div className="workspace-field">
            <label htmlFor="attendance-date">Fecha</label>
            <input
              disabled={submit.isPending}
              id="attendance-date"
              onChange={(event) => {
                setDate(event.target.value);
                setEdits({});
                setActionError(null);
              }}
              type="date"
              value={date}
            />
          </div>
        </div>

        {!activations.isLoading && !activation ? (
          <p className="workspace-status">
            Publicá el formulario de asistencia para registrar presencias.
          </p>
        ) : players.isLoading || activations.isLoading || recorded.isLoading ? (
          <p className="workspace-status">Cargando el plantel…</p>
        ) : players.isError || activations.isError || recorded.isError ? (
          <p className="workspace-alert" role="alert">
            No pudimos cargar la asistencia.
          </p>
        ) : activePlayers.length === 0 ? (
          <p className="workspace-status">
            Todavía no hay atletas activos en el plantel.
          </p>
        ) : (
          <>
            <ul className="workspace-list">
              {activePlayers.map((player) => (
                <li className="workspace-list__item" key={player.id}>
                  <div>
                    <strong>{player.fullName}</strong>
                    <span>
                      {player.sport}
                      {player.position ? ` · ${player.position}` : ''}
                    </span>
                  </div>
                  <fieldset className="workspace-actions">
                    <legend className="workspace-visually-hidden">
                      Estado de {player.fullName}
                    </legend>
                    {attendanceStates.map((state) => (
                      <label
                        className="workspace-choice"
                        key={state.value}
                      >
                        <input
                          checked={statusByPlayerId[player.id] === state.value}
                          disabled={submit.isPending}
                          name={`attendance-${player.id}`}
                          onChange={() =>
                            setEdits((current) => ({
                              ...current,
                              [player.id]: state.value,
                            }))
                          }
                          type="radio"
                          value={state.value}
                        />
                        {state.label}
                      </label>
                    ))}
                  </fieldset>
                </li>
              ))}
            </ul>

            <div className="workspace-actions workspace-actions--end">
              <button
                className="workspace-button workspace-button--primary"
                disabled={submit.isPending}
                onClick={() => void handleSubmit()}
                type="button"
              >
                {submit.isPending ? 'Guardando…' : 'Guardar asistencia'}
              </button>
            </div>
          </>
        )}
      </article>
    </section>
  );
}
