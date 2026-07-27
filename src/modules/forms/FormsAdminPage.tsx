import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import { createFormsRepository } from './formsRepository';
import type { FormDomain, OrganizationFormTemplate } from './forms.types';

const domainLabels: Readonly<Record<FormDomain, string>> = {
  wellness: 'Bienestar',
  nutrition: 'Nutrición',
  medical: 'Medicina',
  physical: 'Preparación física',
  attendance: 'Asistencia',
};

const statusLabels: Readonly<Record<OrganizationFormTemplate['status'], string>> = {
  draft: 'Borrador',
  published: 'Publicado',
  retired: 'Retirado',
};

export function FormsAdminPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const repository = useMemo(
    () => createFormsRepository(getSupabaseBrowserClient()),
    [],
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const organizationId =
    session.status === 'active' ? session.activeOrganizationId : null;
  const allowed = session.status === 'active' && can(session.roles, 'forms.manage');
  const enabled = Boolean(organizationId && allowed);

  const definitions = useQuery({
    queryKey: ['form-definitions'] as const,
    queryFn: () => repository.listDefinitions(),
    enabled,
  });
  const activations = useQuery({
    queryKey: ['organization', organizationId, 'form-templates'] as const,
    queryFn: () => repository.listOrganizationTemplates(organizationId!),
    enabled,
  });

  const invalidateActivations = (targetOrganizationId: string) =>
    queryClient.invalidateQueries({
      queryKey: ['organization', targetOrganizationId, 'form-templates'],
    });

  const publish = useMutation({
    mutationFn: (input: {
      organizationId: string;
      definitionKey: string;
      definitionVersion: number;
    }) =>
      repository.publishTemplate(
        input.organizationId,
        input.definitionKey,
        input.definitionVersion,
      ),
    onSuccess: (_data, variables) =>
      invalidateActivations(variables.organizationId),
  });
  const retire = useMutation({
    mutationFn: (input: { organizationId: string; definitionKey: string }) =>
      repository.retireTemplate(input.organizationId, input.definitionKey),
    onSuccess: (_data, variables) =>
      invalidateActivations(variables.organizationId),
  });

  if (isAuthLoading) {
    return <p aria-live="polite">Cargando administración de formularios…</p>;
  }
  if (!organizationId || !allowed) {
    return <p>No tenés permisos para administrar los formularios.</p>;
  }

  async function runAction(action: () => Promise<unknown>): Promise<void> {
    setActionError(null);
    try {
      await action();
    } catch {
      setActionError('No pudimos completar la acción. Intentá nuevamente.');
    }
  }

  const activationByKey = new Map(
    (activations.data ?? []).map((activation) => [
      activation.definitionKey,
      activation,
    ]),
  );
  const isPending = publish.isPending || retire.isPending;

  return (
    <section className="workspace-page" aria-labelledby="forms-admin-heading">
      <header className="workspace-header">
        <span className="production-eyebrow">Catálogo de datos</span>
        <h1 id="forms-admin-heading">Formularios</h1>
        <p>
          Publicá los formularios del catálogo para habilitarlos en tu
          organización, o retiralos para dejar de recibir nuevas cargas.
        </p>
      </header>

      {actionError && (
        <p className="workspace-alert" role="alert">
          {actionError}
        </p>
      )}

      <article className="workspace-card">
        <div className="workspace-card__header">
          <div>
            <span className="workspace-card__kicker">Catálogo</span>
            <h2>Formularios disponibles</h2>
          </div>
          <span className="workspace-count">{definitions.data?.length ?? 0}</span>
        </div>

        {definitions.isLoading || activations.isLoading ? (
          <p className="workspace-status">Cargando el catálogo…</p>
        ) : definitions.isError || activations.isError ? (
          <p className="workspace-alert" role="alert">
            No pudimos cargar el catálogo de formularios.
          </p>
        ) : !definitions.data?.length ? (
          <p className="workspace-status">
            Todavía no hay formularios en el catálogo.
          </p>
        ) : (
          <ul className="workspace-list">
            {definitions.data.map((definition) => {
              const activation = activationByKey.get(definition.key);
              const isPublished =
                activation?.status === 'published' &&
                activation.definitionVersion === definition.version;

              return (
                <li
                  className="workspace-list__item"
                  key={`${definition.key}@${definition.version}`}
                >
                  <div>
                    <strong>{definition.title}</strong>
                    <span>
                      {domainLabels[definition.domain]} · versión{' '}
                      {definition.version} ·{' '}
                      {activation
                        ? statusLabels[activation.status]
                        : 'Sin publicar'}
                    </span>
                  </div>
                  <div className="workspace-actions">
                    <button
                      className="workspace-button workspace-button--primary"
                      type="button"
                      disabled={isPending || isPublished}
                      onClick={() =>
                        void runAction(() =>
                          publish.mutateAsync({
                            organizationId,
                            definitionKey: definition.key,
                            definitionVersion: definition.version,
                          }),
                        )
                      }
                    >
                      Publicar
                    </button>
                    <button
                      className="workspace-button workspace-button--danger"
                      type="button"
                      disabled={isPending || !isPublished}
                      onClick={() =>
                        void runAction(() =>
                          retire.mutateAsync({
                            organizationId,
                            definitionKey: definition.key,
                          }),
                        )
                      }
                    >
                      Retirar
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </article>
    </section>
  );
}
