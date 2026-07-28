import { describe, expect, it } from 'vitest';
import type {
  FormFieldDefinition,
  FormResponse,
} from '@/modules/forms/forms.types';
import {
  buildEmptyDraft,
  hydrateDraft,
  toAnswers,
  validateDraft,
} from './formAnswers';

const fields: FormFieldDefinition[] = [
  { key: 'rpe', label: 'RPE', type: 'scale', min: 1, max: 10, required: true },
  {
    key: 'duration',
    label: 'Duración',
    type: 'number',
    min: 0,
    max: 400,
    unit: 'min',
    required: true,
  },
  { key: 'note', label: 'Nota', type: 'text', maxLength: 10, required: false },
  { key: 'checked', label: 'Revisado', type: 'boolean', required: false },
  { key: 'day', label: 'Fecha', type: 'date', required: false },
  {
    key: 'status',
    label: 'Estado',
    type: 'enum',
    options: ['present', 'absent'],
    required: true,
  },
];

function draftWith(overrides: Record<string, string>): Record<string, string> {
  return {
    ...buildEmptyDraft(fields),
    rpe: '5',
    duration: '60',
    status: 'present',
    ...overrides,
  };
}

describe('buildEmptyDraft', () => {
  it('starts every field blank except booleans, which start false', () => {
    expect(buildEmptyDraft(fields)).toEqual({
      rpe: '',
      duration: '',
      note: '',
      checked: 'false',
      day: '',
      status: '',
    });
  });
});

describe('hydrateDraft', () => {
  it('returns an empty draft when there is no response', () => {
    expect(hydrateDraft(fields, undefined)).toEqual(buildEmptyDraft(fields));
  });

  it('renders every stored value back as a string', () => {
    const response = {
      id: 'response-1',
      organizationId: 'org-1',
      organizationFormTemplateId: 'activation-1',
      domain: 'physical',
      definitionKey: 'physical.field-session',
      definitionVersion: 1,
      playerId: 'player-1',
      submittedByUserId: 'user-1',
      recordedAt: '2026-07-27T00:00:00.000Z',
      answers: { rpe: 7, duration: 90, checked: true, status: 'absent' },
    } as FormResponse;

    expect(hydrateDraft(fields, response)).toEqual({
      rpe: '7',
      duration: '90',
      note: '',
      checked: 'true',
      day: '',
      status: 'absent',
    });
  });
});

describe('validateDraft', () => {
  it('accepts a complete draft', () => {
    expect(validateDraft(fields, draftWith({}))).toEqual({});
  });

  it('reports every blank required field and ignores blank optional ones', () => {
    const errors = validateDraft(fields, buildEmptyDraft(fields));

    expect(Object.keys(errors).sort()).toEqual(['duration', 'rpe', 'status']);
    expect(errors.rpe).toBe('Completá este campo.');
  });

  it('rejects a non-integer scale value', () => {
    expect(validateDraft(fields, draftWith({ rpe: '5.5' })).rpe).toBe(
      'Elegí un valor de la escala.',
    );
  });

  it('rejects a scale value outside its bounds', () => {
    expect(validateDraft(fields, draftWith({ rpe: '11' })).rpe).toBe(
      'Elegí un valor entre 1 y 10.',
    );
  });

  it('rejects a non-numeric number', () => {
    expect(validateDraft(fields, draftWith({ duration: 'mucho' })).duration).toBe(
      'Ingresá un número.',
    );
  });

  it('rejects a number under its minimum and over its maximum', () => {
    expect(validateDraft(fields, draftWith({ duration: '-1' })).duration).toBe(
      'El valor mínimo es 0.',
    );
    expect(validateDraft(fields, draftWith({ duration: '401' })).duration).toBe(
      'El valor máximo es 400.',
    );
  });

  it('rejects text longer than its maximum length', () => {
    expect(
      validateDraft(fields, draftWith({ note: 'x'.repeat(11) })).note,
    ).toBe('Máximo 10 caracteres.');
  });

  it('rejects a value that is not a calendar date', () => {
    expect(validateDraft(fields, draftWith({ day: '2026-13-45' })).day).toBe(
      'Ingresá una fecha válida.',
    );
    expect(validateDraft(fields, draftWith({ day: 'ayer' })).day).toBe(
      'Ingresá una fecha válida.',
    );
  });

  it('rejects a value absent from the enum options', () => {
    expect(validateDraft(fields, draftWith({ status: 'teleported' })).status).toBe(
      'Elegí una de las opciones.',
    );
  });
});

describe('toAnswers', () => {
  it('coerces each field to the JSON type the validator expects', () => {
    const answers = toAnswers(
      fields,
      draftWith({ checked: 'true', day: '2026-07-27', note: 'ok' }),
    );

    expect(answers).toEqual({
      rpe: 5,
      duration: 60,
      note: 'ok',
      checked: true,
      day: '2026-07-27',
      status: 'present',
    });
  });

  it('omits a blank optional field rather than sending an empty string', () => {
    const answers = toAnswers(fields, draftWith({}));

    expect(answers).not.toHaveProperty('note');
    expect(answers).not.toHaveProperty('day');
    expect(answers.checked).toBe(false);
  });
});
