import { useState, type FormEvent } from 'react';
import type { Team } from '../roster.types';

export type TeamEditorInput = Omit<Team, 'id' | 'active'>;

interface TeamEditorProps {
  organizationId: string;
  onSubmit(input: TeamEditorInput): Promise<unknown> | void;
}

export function TeamEditor({ organizationId, onSubmit }: TeamEditorProps) {
  const [name, setName] = useState('');
  const [sport, setSport] = useState<Team['sport']>('rugby');
  const [category, setCategory] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'category', string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isSubmitting) return;
    const input: TeamEditorInput = {
      organizationId,
      name: name.trim(),
      sport,
      category: category.trim() || null,
    };
    const nextErrors: Partial<Record<'name' | 'category', string>> = {};
    if (input.name.length < 1 || input.name.length > 120) {
      nextErrors.name = 'El nombre debe tener entre 1 y 120 caracteres.';
    }
    if (input.category && input.category.length > 80) {
      nextErrors.category = 'La categoría puede tener hasta 80 caracteres.';
    }
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await onSubmit(input);
      setName('');
      setCategory('');
    } catch {
      setSubmitError('No pudimos guardar el equipo. Intentá nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor="team-name">Nombre del equipo</label>
        <input id="team-name" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(errors.name)} />
        {errors.name && <p role="alert">{errors.name}</p>}
      </div>
      <div>
        <label htmlFor="team-sport">Deporte</label>
        <select id="team-sport" value={sport} onChange={(event) => setSport(event.target.value as Team['sport'])}>
          <option value="rugby">Rugby</option>
          <option value="hockey">Hockey</option>
        </select>
      </div>
      <div>
        <label htmlFor="team-category">Categoría</label>
        <input id="team-category" value={category} onChange={(event) => setCategory(event.target.value)} aria-invalid={Boolean(errors.category)} />
        {errors.category && <p role="alert">{errors.category}</p>}
      </div>
      {submitError && <p role="alert">{submitError}</p>}
      <button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Guardando equipo…' : 'Guardar equipo'}</button>
    </form>
  );
}
