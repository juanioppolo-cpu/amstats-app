import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useAuth } from '@/modules/auth/useAuth';
import { can, type Capability } from '@/modules/authorization/capabilities';
import { createFormsRepository } from '@/modules/forms/formsRepository';
import type { FormDomain } from '@/modules/forms/forms.types';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import type { WritableTemplate } from './dataEntry.types';

export const domainLabels: Readonly<Record<FormDomain, string>> = {
  wellness: 'Bienestar',
  nutrition: 'Nutrición',
  medical: 'Medicina',
  physical: 'Preparación física',
  attendance: 'Asistencia',
};

export function writeCapabilityFor(domain: FormDomain): Capability {
  return `${domain}.write` as Capability;
}

export function entryPathFor(template: WritableTemplate): string {
  return template.definition.domain === 'attendance'
    ? '/data-entry/attendance'
    : `/data-entry/form/${template.template.definitionKey}`;
}

export function DataEntryHubPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const repository = useMemo(
    () => createFormsRepository(getSupabaseBrowserClient()),
    [],
  );

  const organizationId =
    session.status === 'active' ? session.activeOrganizationId : null;
  const roles = session.status === 'active' ? session.roles : [];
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

  const writable: WritableTemplate[] = useMemo(() => {
    const definitionByKeyVersion = new Map(
      (definitions.data ?? []).map((definition) => [
        `${definition.key}@${definition.version}`,
        definition,
      ]),
    );

    return (activations.data ?? [])
      .filter((activation) => activation.status === 'published')
      .flatMap((activation) => {
        const definition = definitionByKeyVersion.get(
          `${activation.definitionKey}@${activation.definitionVersion}`,
        );
        if (!definition) return [];
        // Seeing that a template is activated never implies being able to
        // write to it: activation metadata is readable by any active member.
        if (!can(roles, writeCapabilityFor(definition.domain))) return [];
        return [{ template: activation, definition }];
      });
  }, [activations.data, definitions.data, roles]);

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
