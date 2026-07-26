import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/modules/auth/useAuth';
import { can } from '@/modules/authorization/capabilities';
import { getSupabaseBrowserClient } from '@/shared/api/supabase';
import type { OrganizationSummary } from './organization.types';
import { createOrganizationRepository } from './organizationRepository';

export function OrganizationSettingsPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const repository = useMemo(() => createOrganizationRepository(getSupabaseBrowserClient()), []);
  const organizationId = session.status === 'active' ? session.activeOrganizationId : null;
  const allowed = session.status === 'active' && can(session.roles, 'organization.update');
  const organizationKey = ['organization', organizationId, 'details'] as const;
  const organizationQuery = useQuery({ queryKey: organizationKey, queryFn: () => repository.getOrganization(organizationId!), enabled: Boolean(organizationId && allowed) });
  const updateOrganization = useMutation({ mutationFn: (organization: Pick<OrganizationSummary, 'id' | 'name' | 'slug'>) => repository.updateOrganization(organization), onSuccess: (_data, variables) => queryClient.invalidateQueries({ queryKey: ['organization', variables.id, 'details'] }) });

  if (isAuthLoading) return <p aria-live="polite">Cargando organización…</p>;
  if (!organizationId || !allowed) return <p>No tenés permisos para actualizar la organización.</p>;
  if (organizationQuery.isLoading) return <p aria-live="polite">Cargando organización…</p>;
  if (organizationQuery.isError || !organizationQuery.data) return <p role="alert">No pudimos cargar la organización.</p>;
  return <OrganizationSettingsForm key={organizationQuery.data.id} organization={organizationQuery.data} onSubmit={updateOrganization.mutateAsync} />;
}

interface OrganizationSettingsFormProps { organization: OrganizationSummary; onSubmit(organization: Pick<OrganizationSummary, 'id' | 'name' | 'slug'>): Promise<unknown>; }

export function OrganizationSettingsForm({ organization, onSubmit }: OrganizationSettingsFormProps) {
  const [name, setName] = useState(organization.name);
  const [slug, setSlug] = useState(organization.slug);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting.current) return;
    const nextName = name.trim(); const nextSlug = slug.trim();
    if (!nextName || !nextSlug) { setError('El nombre y el identificador son obligatorios.'); return; }
    setError(null); submitting.current = true; setIsSubmitting(true);
    try { await onSubmit({ id: organization.id, name: nextName, slug: nextSlug }); } catch { setError('No pudimos guardar la organización. Intentá nuevamente.'); } finally { submitting.current = false; setIsSubmitting(false); }
  }
  return (
    <section className="workspace-page" aria-labelledby="organization-settings-heading">
      <header className="workspace-header">
        <span className="production-eyebrow">Identidad institucional</span>
        <h1 id="organization-settings-heading">Configuración de la organización</h1>
        <p>Actualizá el nombre visible y el identificador único de tu espacio.</p>
      </header>

      <form className="workspace-card workspace-form" onSubmit={handleSubmit} noValidate>
        <div className="workspace-card__header">
          <div>
            <span className="workspace-card__kicker">Datos generales</span>
            <h2>Información principal</h2>
          </div>
          <span className="workspace-status-badge workspace-status-badge--active">Organización activa</span>
        </div>
        <fieldset className="workspace-grid" disabled={isSubmitting}>
          <div className="workspace-field">
            <label htmlFor="organization-name">Nombre</label>
            <input id="organization-name" value={name} onChange={(event) => setName(event.target.value)} />
            <span className="workspace-field__hint">Es el nombre que verán los miembros.</span>
          </div>
          <div className="workspace-field">
            <label htmlFor="organization-slug">Identificador</label>
            <input id="organization-slug" value={slug} onChange={(event) => setSlug(event.target.value)} />
            <span className="workspace-field__hint">Se utiliza internamente para identificar el club.</span>
          </div>
          <div className="workspace-actions workspace-grid__full">
            <button className="workspace-button workspace-button--primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Guardando…' : 'Guardar cambios'}</button>
          </div>
        </fieldset>
        {error && <p className="workspace-alert" role="alert">{error}</p>}
      </form>
    </section>
  );
}
