import { useState, type FormEvent } from 'react';
import type { Player } from '../roster.types';

export type PlayerEditorInput = Omit<Player, 'id' | 'active'>;

interface PlayerEditorProps {
  organizationId: string;
  player?: Player;
  onSubmit(input: PlayerEditorInput): Promise<unknown> | void;
}

type FieldErrors = Partial<Record<'fullName' | 'dateOfBirth' | 'sport' | 'position', string>>;

function dateOfBirthError(value: string): string | undefined {
  if (!value) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return 'Ingresá una fecha válida.';
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    return 'Ingresá una fecha válida.';
  }
  if (value > new Date().toISOString().slice(0, 10)) {
    return 'La fecha de nacimiento no puede ser futura.';
  }
  return undefined;
}

function validate(input: PlayerEditorInput): FieldErrors {
  const errors: FieldErrors = {};
  if (input.fullName.length < 1 || input.fullName.length > 160) {
    errors.fullName = 'El nombre debe tener entre 1 y 160 caracteres.';
  }
  const birthDateError = dateOfBirthError(input.dateOfBirth ?? '');
  if (birthDateError) errors.dateOfBirth = birthDateError;
  if (input.sport !== 'rugby' && input.sport !== 'hockey') {
    errors.sport = 'Seleccioná rugby o hockey.';
  }
  if (input.position && input.position.length > 80) {
    errors.position = 'La posición puede tener hasta 80 caracteres.';
  }
  return errors;
}

export function PlayerEditor({ organizationId, player, onSubmit }: PlayerEditorProps) {
  const [fullName, setFullName] = useState(player?.fullName ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(player?.dateOfBirth ?? '');
  const [sport, setSport] = useState<Player['sport']>(player?.sport ?? 'rugby');
  const [position, setPosition] = useState(player?.position ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isSubmitting) return;

    const input: PlayerEditorInput = {
      organizationId,
      fullName: fullName.trim(),
      dateOfBirth: dateOfBirth || null,
      sport,
      position: position.trim() || null,
    };
    const nextErrors = validate(input);
    setErrors(nextErrors);
    setSubmitError(null);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      await onSubmit(input);
    } catch {
      setSubmitError('No pudimos guardar el atleta. Intentá nuevamente.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div>
        <label htmlFor="player-full-name">Nombre completo</label>
        <input
          id="player-full-name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          aria-describedby={errors.fullName ? 'player-full-name-error' : undefined}
          aria-invalid={Boolean(errors.fullName)}
          autoComplete="name"
        />
        {errors.fullName && <p id="player-full-name-error" role="alert">{errors.fullName}</p>}
      </div>
      <div>
        <label htmlFor="player-date-of-birth">Fecha de nacimiento</label>
        <input
          id="player-date-of-birth"
          type="date"
          value={dateOfBirth}
          onChange={(event) => setDateOfBirth(event.target.value)}
          aria-describedby={errors.dateOfBirth ? 'player-date-of-birth-error' : undefined}
          aria-invalid={Boolean(errors.dateOfBirth)}
        />
        {errors.dateOfBirth && <p id="player-date-of-birth-error" role="alert">{errors.dateOfBirth}</p>}
      </div>
      <div>
        <label htmlFor="player-sport">Deporte</label>
        <select
          id="player-sport"
          value={sport}
          onChange={(event) => setSport(event.target.value as Player['sport'])}
          aria-describedby={errors.sport ? 'player-sport-error' : undefined}
          aria-invalid={Boolean(errors.sport)}
        >
          <option value="rugby">Rugby</option>
          <option value="hockey">Hockey</option>
        </select>
        {errors.sport && <p id="player-sport-error" role="alert">{errors.sport}</p>}
      </div>
      <div>
        <label htmlFor="player-position">Posición</label>
        <input
          id="player-position"
          value={position}
          onChange={(event) => setPosition(event.target.value)}
          aria-describedby={errors.position ? 'player-position-error' : undefined}
          aria-invalid={Boolean(errors.position)}
        />
        {errors.position && <p id="player-position-error" role="alert">{errors.position}</p>}
      </div>
      {submitError && <p role="alert">{submitError}</p>}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Guardando atleta…' : 'Guardar atleta'}
      </button>
    </form>
  );
}
