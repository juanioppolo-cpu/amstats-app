import { describe, expect, it } from 'vitest';
import { mapOrganizationTemplateRow, parseFormFields } from './formsMappers';

describe('parseFormFields', () => {
  it('rejects two fields sharing a key', () => {
    expect(() =>
      parseFormFields([
        { key: 'rpe', label: 'RPE', type: 'scale', min: 1, max: 10, required: true },
        { key: 'rpe', label: 'RPE otra vez', type: 'scale', min: 1, max: 10, required: true },
      ]),
    ).toThrow('duplicate form field key: rpe');
  });

  it('parses every supported field type', () => {
    const fields = parseFormFields([
      { key: 'rpe', label: 'RPE', type: 'scale', min: 1, max: 10, required: true },
      { key: 'weight', label: 'Peso', type: 'number', min: 20, unit: 'kg', required: false },
      { key: 'note', label: 'Nota', type: 'text', maxLength: 10, required: false },
      { key: 'ok', label: 'OK', type: 'boolean', required: false },
      { key: 'day', label: 'Día', type: 'date', required: false },
      { key: 'zone', label: 'Zona', type: 'enum', options: ['knee'], required: true },
    ]);

    expect(fields).toHaveLength(6);
    expect(fields[0]).toEqual({
      key: 'rpe',
      label: 'RPE',
      type: 'scale',
      min: 1,
      max: 10,
      required: true,
    });
    expect(fields[5]).toEqual({
      key: 'zone',
      label: 'Zona',
      type: 'enum',
      options: ['knee'],
      required: true,
    });
  });

  it('rejects an unsupported field type', () => {
    expect(() =>
      parseFormFields([{ key: 'a', label: 'A', type: 'signature', required: false }]),
    ).toThrow('unsupported form field type: signature');
  });

  it('rejects a non-boolean required flag', () => {
    expect(() =>
      parseFormFields([
        { key: 'mood', label: 'Ánimo', type: 'boolean', required: 'true' },
      ]),
    ).toThrow('field mood requires a boolean required');
  });
});

describe('row mappers', () => {
  it('maps an organization template row', () => {
    expect(
      mapOrganizationTemplateRow({
        id: 'activation-1',
        organization_id: 'org-1',
        definition_key: 'wellness.daily-checkin',
        definition_version: 1,
        domain: 'wellness',
        status: 'published',
        published_at: '2026-07-26T00:00:00Z',
        created_at: '2026-07-26T00:00:00Z',
        updated_at: '2026-07-26T00:00:00Z',
      }),
    ).toEqual({
      id: 'activation-1',
      organizationId: 'org-1',
      definitionKey: 'wellness.daily-checkin',
      definitionVersion: 1,
      domain: 'wellness',
      status: 'published',
      publishedAt: '2026-07-26T00:00:00Z',
    });
  });
});
