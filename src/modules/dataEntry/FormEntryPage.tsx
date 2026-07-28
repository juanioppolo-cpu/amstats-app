import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { createFormsRepository } from '@/modules/forms/formsRepository';
import { createRosterRepository } from '@/modules/roster/rosterRepository';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import type { AnswerDraft, AnswerErrors } from './dataEntry.types';
import { domainLabels, writeCapabilityFor } from './dataEntryCatalog';
import { FormFieldControl } from './FormFieldControl';
import { hydrateDraft, toAnswers, validateDraft } from './formAnswers';
import { toRecordedAt, todayAsDateInput } from './recordedAt';

export function FormEntryPage() {
  const { definitionKey = '' } = useParams();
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

  const [playerId, setPlayerId] = useState('');
  const [date, setDate] = useState(todayAsDateInput);
  const [edits, setEdits] = useState<AnswerDraft>({});
  const [errors, setErrors] = useState<AnswerErrors>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  const organizationId =
    session.status === 'active' ? session.activeOrganizationId : null;
  const roles = useMemo(
    () => (session.status === 'active' ? session.roles : []),
    [session],
  );
  const allowed = session.status === 'active' && can(roles, 'data-entry.access');
  const enabled = Boolean(organizationId && allowed);
  const recordedAt = toRecordedAt(date);

  const definitions = useQuery({
    queryKey: ['form-definitions'] as const,
    queryFn: () => formsRepository.listDefinitions(),
    enabled,
  });
  const activations = useQuery({
    queryKey: ['organization', organizationId, 'form-templates'] as const,
    queryFn: () => formsRepository.listOrganizationTemplates(organizationId!),
    enabled,
  });
  const players = useQuery({
    queryKey: ['organization', organizationId, 'players', 'all'] as const,
    queryFn: () => rosterRepository.listPlayers(organizationId!),
    enabled,
  });

  const activation = (activations.data ?? []).find(
    (candidate) => candidate.definitionKey === definitionKey,
  );
  const definition = (definitions.data ?? []).find(
    (candidate) =>
      candidate.key === definitionKey &&
      candidate.version === activation?.definitionVersion,
  );
  const mayWriteDomain = definition
    ? can(roles, writeCapabilityFor(definition.domain))
    : false;

  const existing = useQuery({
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
    enabled: enabled && Boolean(activation) && mayWriteDomain,
  });

  const currentResponse = (existing.data ?? []).find(
    (response) => response.playerId === playerId,
  );

  // Stored answers layered under whatever the user has typed, so switching
  // athlete or date always reflects the server without copying it into state.
  const draft: AnswerDraft = useMemo(() => {
    const fields = definition?.fields ?? [];
    return { ...hydrateDraft(fields, currentResponse), ...edits };
  }, [currentResponse, definition?.fields, edits]);

  const submit = useMutation({
    mutationFn: (input: {
      organizationId: string;
      activationId: string;
      playerId: string;
      recordedAt: string;
      answers: Record<string, unknown>;
    }) =>
      formsRepository.submitResponse({
        organizationId: input.organizationId,
        organizationFormTemplateId: input.activationId,
        playerId: input.playerId,
        answers: input.answers,
        recordedAt: input.recordedAt,
      }),
    onSuccess: async (_data, variables) => {
      setSavedKey(`${variables.playerId}@${variables.recordedAt}`);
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
    return <p aria-live="polite">Cargando formulario…</p>;
  }
  if (!organizationId || !allowed) {
    return <p>No tenés permisos para cargar datos.</p>;
  }

  const isLoading =
    definitions.isLoading || activations.isLoading || players.isLoading;
  const isError = definitions.isError || activations.isError || players.isError;

  if (isLoading) {
    return <p className="workspace-status">Cargando formulario…</p>;
  }
  if (isError) {
    return (
      <p className="workspace-alert" role="alert">
        No pudimos cargar el formulario.
      </p>
    );
  }
  if (!activation || !definition || activation.status !== 'published') {
    return (
      <section className="workspace-page">
        <h1>Formulario no disponible</h1>
        <p>Este formulario no está publicado en tu organización.</p>
      </section>
    );
  }
  // A caller who types the URL for a domain they cannot write is refused here,
  // and by the database if they get past it.
  if (!mayWriteDomain) {
    return (
      <section className="workspace-page">
        <h1>{definition.title}</h1>
        <p>No tenés permisos para completar este formulario.</p>
      </section>
    );
  }

  const activePlayers = (players.data ?? []).filter((player) => player.active);
  const isUpdate = Boolean(currentResponse);
  const wasJustSaved = savedKey === `${playerId}@${recordedAt}`;

  async function handleSubmit(): Promise<void> {
    setActionError(null);
    setSavedKey(null);

    if (!playerId) {
      setActionError('Elegí un atleta.');
      return;
    }

    const found = validateDraft(definition!.fields, draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    try {
      await submit.mutateAsync({
        organizationId: organizationId!,
        activationId: activation!.id,
        playerId,
        recordedAt,
        answers: toAnswers(definition!.fields, draft),
      });
    } catch {
      setActionError('No pudimos guardar la respuesta. Intentá nuevamente.');
    }
  }

  return (
    <section className="workspace-page" aria-labelledby="form-entry-heading">
      <header className="workspace-header">
        <span className="production-eyebrow">
          Carga de datos · {domainLabels[definition.domain]}
        </span>
        <h1 id="form-entry-heading">{definition.title}</h1>
        {definition.description && <p>{definition.description}</p>}
      </header>

      {actionError && (
        <p className="workspace-alert" role="alert">
          {actionError}
        </p>
      )}
      {wasJustSaved && !actionError && (
        <p className="workspace-status" role="status">
          Respuesta guardada.
        </p>
      )}

      <article className="workspace-card">
        <div className="workspace-grid">
          <div className="workspace-field">
            <label htmlFor="entry-player">Atleta</label>
            <select
              disabled={submit.isPending}
              id="entry-player"
              onChange={(event) => {
                setPlayerId(event.target.value);
                setEdits({});
                setErrors({});
              }}
              value={playerId}
            >
              <option value="">Seleccionar atleta</option>
              {activePlayers.map((player) => (
                <option key={player.id} value={player.id}>
                  {player.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="workspace-field">
            <label htmlFor="entry-date">Fecha</label>
            <input
              disabled={submit.isPending}
              id="entry-date"
              onChange={(event) => {
                setDate(event.target.value);
                setEdits({});
                setErrors({});
              }}
              type="date"
              value={date}
            />
          </div>
        </div>

        <div className="workspace-form">
          {definition.fields.map((field) => (
            <FormFieldControl
              disabled={submit.isPending}
              error={errors[field.key]}
              field={field}
              key={field.key}
              onChange={(value) =>
                setEdits((current) => ({ ...current, [field.key]: value }))
              }
              value={draft[field.key] ?? ''}
            />
          ))}
        </div>

        <div className="workspace-actions workspace-actions--end">
          <button
            className="workspace-button workspace-button--primary"
            disabled={submit.isPending}
            onClick={() => void handleSubmit()}
            type="button"
          >
            {submit.isPending
              ? 'Guardando…'
              : isUpdate
                ? 'Actualizar'
                : 'Guardar'}
          </button>
        </div>
      </article>
    </section>
  );
}
