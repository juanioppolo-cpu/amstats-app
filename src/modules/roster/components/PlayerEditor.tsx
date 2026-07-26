import { useRef, useState, type FormEvent } from 'react';
import type { Player } from '../roster.types';
import { dateOfBirthError, localIsoDate } from './playerValidation';

export type PlayerEditorInput = Omit<Player, 'id' | 'active'>;

interface PlayerEditorProps {
  organizationId: string;
  player?: Player;
  onSubmit(input: PlayerEditorInput): Promise<unknown> | void;
}

type FieldErrors = Partial<Record<'fullName' | 'dateOfBirth' | 'sport' | 'position', string>>;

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
  const submitting = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (submitting.current) return;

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

    submitting.current = true;
    setIsSubmitting(true);
    try {
      await onSubmit(input);
    } catch {
      setSubmitError('No pudimos guardar el atleta. Intentá nuevamente.');
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <form className="workspace-form" onSubmit={handleSubmit} noValidate>
      <fieldset className="workspace-grid" disabled={isSubmitting}>
      <div className="workspace-field workspace-grid__wide">
        <label htmlFor="player-full-name">Nombre completo</label>
        <input
          id="player-full-name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          aria-describedby={errors.fullName ? 'player-full-name-error' : undefined}
          aria-invalid={Boolean(errors.fullName)}
          autoComplete="name"
        />
        {errors.fullName && <p className="workspace-field__error" id="player-full-name-error" role="alert">{errors.fullName}</p>}
      </div>
      <div className="workspace-field">
        <label htmlFor="player-date-of-birth">Fecha de nacimiento</label>
        <input
          id="player-date-of-birth"
          type="date"
          max={localIsoDate()}
          value={dateOfBirth}
          onChange={(event) => setDateOfBirth(event.target.value)}
          aria-describedby={errors.dateOfBirth ? 'player-date-of-birth-error' : undefined}
          aria-invalid={Boolean(errors.dateOfBirth)}
        />
        {errors.dateOfBirth && <p className="workspace-field__error" id="player-date-of-birth-error" role="alert">{errors.dateOfBirth}</p>}
      </div>
      <div className="workspace-field">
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
        {errors.sport && <p className="workspace-field__error" id="player-sport-error" role="alert">{errors.sport}</p>}
      </div>
      <div className="workspace-field workspace-grid__wide">
        <label htmlFor="player-position">Posición</label>
        <input
          id="player-position"
          value={position}
          onChange={(event) => setPosition(event.target.value)}
          aria-describedby={errors.position ? 'player-position-error' : undefined}
          aria-invalid={Boolean(errors.position)}
        />
        {errors.position && <p className="workspace-field__error" id="player-position-error" role="alert">{errors.position}</p>}
      </div>
      <div className="workspace-actions workspace-grid__full">
        <button className="workspace-button workspace-button--primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Guardando atleta…' : 'Guardar atleta'}
        </button>
      </div>
      </fieldset>
      {submitError && <p className="workspace-alert" role="alert">{submitError}</p>}
    </form>
  );
}
