import type {
  FormFieldDefinition,
  FormResponse,
} from '@/modules/forms/forms.types';
import type { AnswerDraft, AnswerErrors } from './dataEntry.types';

/**
 * Mirrors `app_private.validate_form_answers` field by field, so the interface
 * refuses what the database would refuse and the message lands next to the
 * control instead of arriving as a failed request. The database remains the
 * enforcement boundary; this is feedback, not security.
 */

const dateShape = /^\d{4}-\d{2}-\d{2}$/;

export function buildEmptyDraft(fields: FormFieldDefinition[]): AnswerDraft {
  const draft: AnswerDraft = {};
  for (const field of fields) {
    draft[field.key] = field.type === 'boolean' ? 'false' : '';
  }
  return draft;
}

export function hydrateDraft(
  fields: FormFieldDefinition[],
  response: FormResponse | undefined,
): AnswerDraft {
  const draft = buildEmptyDraft(fields);
  if (!response) return draft;

  for (const field of fields) {
    const stored = response.answers[field.key];
    if (stored === undefined || stored === null) continue;
    draft[field.key] =
      typeof stored === 'string' ? stored : String(stored);
  }
  return draft;
}

function isBlank(value: string | undefined): boolean {
  return value === undefined || value.trim() === '';
}

function validateField(
  field: FormFieldDefinition,
  rawValue: string | undefined,
): string | null {
  // A boolean control always reports a value, so "required" cannot be checked
  // by blankness and an unchecked box is a legitimate false.
  if (field.type === 'boolean') return null;

  if (isBlank(rawValue)) {
    return field.required ? 'Completá este campo.' : null;
  }

  const value = (rawValue as string).trim();

  switch (field.type) {
    case 'scale': {
      const parsed = Number(value);
      if (!Number.isInteger(parsed)) {
        return 'Elegí un valor de la escala.';
      }
      if (parsed < field.min || parsed > field.max) {
        return `Elegí un valor entre ${field.min} y ${field.max}.`;
      }
      return null;
    }
    case 'number': {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        return 'Ingresá un número.';
      }
      if (field.min !== undefined && parsed < field.min) {
        return `El valor mínimo es ${field.min}.`;
      }
      if (field.max !== undefined && parsed > field.max) {
        return `El valor máximo es ${field.max}.`;
      }
      return null;
    }
    case 'text': {
      if (field.maxLength !== undefined && value.length > field.maxLength) {
        return `Máximo ${field.maxLength} caracteres.`;
      }
      return null;
    }
    case 'date': {
      if (!dateShape.test(value) || Number.isNaN(Date.parse(value))) {
        return 'Ingresá una fecha válida.';
      }
      return null;
    }
    case 'enum': {
      if (!field.options.includes(value)) {
        return 'Elegí una de las opciones.';
      }
      return null;
    }
  }
}

export function validateDraft(
  fields: FormFieldDefinition[],
  draft: AnswerDraft,
): AnswerErrors {
  const errors: AnswerErrors = {};
  for (const field of fields) {
    const message = validateField(field, draft[field.key]);
    if (message) {
      errors[field.key] = message;
    }
  }
  return errors;
}

export function toAnswers(
  fields: FormFieldDefinition[],
  draft: AnswerDraft,
): Record<string, unknown> {
  const answers: Record<string, unknown> = {};

  for (const field of fields) {
    const rawValue = draft[field.key];

    if (field.type === 'boolean') {
      answers[field.key] = rawValue === 'true';
      continue;
    }

    // A blank optional field is omitted rather than sent as an empty string,
    // which the SQL validator would reject as the wrong type.
    if (isBlank(rawValue)) continue;

    const value = (rawValue as string).trim();
    answers[field.key] =
      field.type === 'scale' || field.type === 'number'
        ? Number(value)
        : value;
  }

  return answers;
}
