import { useRef, useState, type FormEvent } from 'react';
import type { Team } from '../roster.types';

export type TeamEditorInput = Omit<Team, 'id' | 'active'>;

interface TeamEditorProps {
  organizationId: string;
  onSubmit(input: TeamEditorInput): Promise<unknown> | void;
}

export function TeamEditor({ organizationId, onSubmit }: TeamEditorProps) {
  const [name, setName] = useState('');
  const [sport, setSport] = useState('rugby');
  const [category, setCategory] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'sport' | 'category', string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitting = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting.current) return;
    const trimmedName = name.trim();
    const trimmedCategory = category.trim();
    const nextErrors: Partial<Record<'name' | 'sport' | 'category', string>> = {};
    if (trimmedName.length < 1 || trimmedName.length > 120) {
      nextErrors.name = 'El nombre debe tener entre 1 y 120 caracteres.';
    }
    if (sport !== 'rugby' && sport !== 'hockey') {
      nextErrors.sport = 'Seleccioná rugby o hockey.';
    }
    if (trimmedCategory.length > 80) {
      nextErrors.category = 'La categoría puede tener hasta 80 caracteres.';
    }
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;
    const validSport: Team['sport'] = sport === 'rugby' ? 'rugby' : 'hockey';
    const input: TeamEditorInput = {
      organizationId,
      name: trimmedName,
      sport: validSport,
      category: trimmedCategory || null,
    };

    submitting.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit(input);
      setName('');
      setCategory('');
    } catch {
      setSubmitError('No pudimos guardar el equipo. Intentá nuevamente.');
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form className="workspace-form" onSubmit={handleSubmit} noValidate>
      <fieldset className="workspace-grid" disabled={isSubmitting}>
      <div className="workspace-field workspace-grid__wide">
        <label htmlFor="team-name">Nombre del equipo</label>
        <input id="team-name" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'team-name-error' : undefined} />
        {errors.name && <p className="workspace-field__error" id="team-name-error" role="alert">{errors.name}</p>}
      </div>
      <div className="workspace-field">
        <label htmlFor="team-sport">Deporte</label>
        <select id="team-sport" value={sport} onChange={(event) => setSport(event.target.value)} aria-invalid={Boolean(errors.sport)} aria-describedby={errors.sport ? 'team-sport-error' : undefined}>
          <option value="rugby">Rugby</option>
          <option value="hockey">Hockey</option>
        </select>
        {errors.sport && <p className="workspace-field__error" id="team-sport-error" role="alert">{errors.sport}</p>}
      </div>
      <div className="workspace-field">
        <label htmlFor="team-category">Categoría</label>
        <input id="team-category" value={category} onChange={(event) => setCategory(event.target.value)} aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'team-category-error' : undefined} />
        {errors.category && <p className="workspace-field__error" id="team-category-error" role="alert">{errors.category}</p>}
      </div>
      <div className="workspace-actions workspace-grid__full">
        <button className="workspace-button workspace-button--primary" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Guardando equipo…' : 'Guardar equipo'}</button>
      </div>
      </fieldset>
      {submitError && <p className="workspace-alert" role="alert">{submitError}</p>}
    </form>
  );
}
