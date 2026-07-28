import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { createFormsRepository } from '@/modules/forms/formsRepository';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import type { WritableTemplate } from './dataEntry.types';
import {
  domainLabels,
  entryPathFor,
  resolveWritableTemplates,
  writeCapabilityFor,
} from './dataEntryCatalog';

export function DataEntryHubPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const repository = useMemo(
    () => createFormsRepository(getSupabaseBrowserClient()),
    [],
  );

  const organizationId =
    session.status === 'active' ? session.activeOrganizationId : null;
  // Memoised because an inline `[]` fallback would be a new reference on every
  // render, invalidating the memo below.
  const roles = useMemo(
    () => (session.status === 'active' ? session.roles : []),
    [session],
  );
  const allowed = session.status === 'active' && can(roles, 'data-entry.access');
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

  const writable: WritableTemplate[] = useMemo(
    () =>
      resolveWritableTemplates(
        definitions.data ?? [],
        activations.data ?? [],
        (domain) => can(roles, writeCapabilityFor(domain)),
      ),
    [activations.data, definitions.data, roles],
  );

  if (isAuthLoading) {
    return <p aria-live="polite">Cargando carga de datos…</p>;
  }
  if (!organizationId || !allowed) {
    return <p>No tenés permisos para cargar datos.</p>;
  }

  return (
    <section className="workspace-page" aria-labelledby="data-entry-heading">
      <header className="workspace-header">
        <span className="production-eyebrow">Carga de datos</span>
        <h1 id="data-entry-heading">Formularios para completar</h1>
        <p>
          Registrá la información de las sesiones. Solo aparecen los
          formularios publicados que podés completar según tu rol.
        </p>
      </header>

      <article className="workspace-card">
        <div className="workspace-card__header">
          <div>
            <span className="workspace-card__kicker">Disponibles</span>
            <h2>Formularios habilitados</h2>
          </div>
          <span className="workspace-count">{writable.length}</span>
        </div>

        {definitions.isLoading || activations.isLoading ? (
          <p className="workspace-status">Cargando formularios…</p>
        ) : definitions.isError || activations.isError ? (
          <p className="workspace-alert" role="alert">
            No pudimos cargar los formularios.
          </p>
        ) : writable.length === 0 ? (
          <p className="workspace-status">
            No hay formularios publicados que puedas completar.
          </p>
        ) : (
          <ul className="workspace-list">
            {writable.map((entry) => (
              <li
                className="workspace-list__item"
                key={entry.template.definitionKey}
              >
                <div>
                  <strong>{entry.definition.title}</strong>
                  <span>
                    {domainLabels[entry.definition.domain]} · versión{' '}
                    {entry.definition.version}
                  </span>
                </div>
                <div className="workspace-actions">
                  <Link
                    className="workspace-button workspace-button--primary"
                    to={entryPathFor(entry)}
                  >
                    Completar
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  );
}
