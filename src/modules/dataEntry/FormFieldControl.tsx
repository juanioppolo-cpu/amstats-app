import type { FormFieldDefinition } from '@/modules/forms/forms.types';

interface FormFieldControlProps {
  field: FormFieldDefinition;
  value: string;
  error?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

/**
 * Renders one control for one field definition. Presentational only: no data
 * fetching, no repository, no knowledge of which template it belongs to.
 */
export function FormFieldControl({
  field,
  value,
  error,
  disabled,
  onChange,
}: FormFieldControlProps) {
  const controlId = `field-${field.key}`;
  const errorId = `${controlId}-error`;
  const describedBy = error ? errorId : undefined;

  const label = (
    <label htmlFor={controlId}>
      {field.label}
      {field.required && <span aria-hidden="true"> *</span>}
    </label>
  );

  return (
    <div className="workspace-field">
      {field.type === 'scale' ? (
        <fieldset className="workspace-scale">
          <legend>
            {field.label}
            {field.required && <span aria-hidden="true"> *</span>}
          </legend>
          {Array.from(
            { length: field.max - field.min + 1 },
            (_unused, offset) => field.min + offset,
          ).map((step) => (
            <label className="workspace-scale__step" key={step}>
              <input
                aria-describedby={describedBy}
                checked={value === String(step)}
                disabled={disabled}
                name={controlId}
                onChange={() => onChange(String(step))}
                type="radio"
                value={String(step)}
              />
              {step}
            </label>
          ))}
        </fieldset>
      ) : field.type === 'number' ? (
        <>
          {label}
          <span className="workspace-field__control">
            <input
              aria-describedby={describedBy}
              disabled={disabled}
              id={controlId}
              max={field.max}
              min={field.min}
              onChange={(event) => onChange(event.target.value)}
              type="number"
              value={value}
            />
            {field.unit && (
              <span className="workspace-field__unit">{field.unit}</span>
            )}
          </span>
        </>
      ) : field.type === 'text' ? (
        <>
          {label}
          <textarea
            aria-describedby={describedBy}
            disabled={disabled}
            id={controlId}
            maxLength={field.maxLength}
            onChange={(event) => onChange(event.target.value)}
            rows={3}
            value={value}
          />
          {field.maxLength !== undefined && (
            <span className="workspace-field__hint">
              {value.length} / {field.maxLength}
            </span>
          )}
        </>
      ) : field.type === 'boolean' ? (
        <label className="workspace-field__checkbox" htmlFor={controlId}>
          <input
            aria-describedby={describedBy}
            checked={value === 'true'}
            disabled={disabled}
            id={controlId}
            onChange={(event) => onChange(String(event.target.checked))}
            type="checkbox"
          />
          {field.label}
        </label>
      ) : field.type === 'date' ? (
        <>
          {label}
          <input
            aria-describedby={describedBy}
            disabled={disabled}
            id={controlId}
            onChange={(event) => onChange(event.target.value)}
            type="date"
            value={value}
          />
        </>
      ) : (
        <>
          {label}
          <select
            aria-describedby={describedBy}
            disabled={disabled}
            id={controlId}
            onChange={(event) => onChange(event.target.value)}
            value={value}
          >
            <option value="">Seleccionar</option>
            {field.options.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </>
      )}

      {error && (
        <p className="workspace-alert" id={errorId} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
