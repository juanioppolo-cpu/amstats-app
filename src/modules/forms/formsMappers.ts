import type { Database } from '@/shared/api/database.types';
import type {
  FormFieldDefinition,
  FormResponse,
  FormTemplateDefinition,
  FormTemplateStatus,
  OrganizationFormTemplate,
} from './forms.types';

type DefinitionRow =
  Database['public']['Tables']['form_template_definitions']['Row'];
type OrganizationTemplateRow =
  Database['public']['Tables']['organization_form_templates']['Row'];
type ResponseRow = Database['public']['Tables']['form_responses']['Row'];

function readString(source: Record<string, unknown>, property: string): string {
  const value = source[property];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`form field is missing ${property}`);
  }
  return value;
}

function readOptionalNumber(
  source: Record<string, unknown>,
  property: string,
): number | undefined {
  const value = source[property];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number') {
    throw new Error(`form field property ${property} must be a number`);
  }
  return value;
}

function readRequiredNumber(
  source: Record<string, unknown>,
  property: string,
  fieldKey: string,
): number {
  const value = readOptionalNumber(source, property);
  if (value === undefined) {
    throw new Error(`field ${fieldKey} requires ${property}`);
  }
  return value;
}

function readBoolean(
  source: Record<string, unknown>,
  property: string,
  fieldKey: string,
): boolean {
  const value = source[property];
  if (typeof value !== 'boolean') {
    throw new Error(`field ${fieldKey} requires a boolean ${property}`);
  }
  return value;
}

export function parseFormFields(payload: unknown): FormFieldDefinition[] {
  if (!Array.isArray(payload)) {
    throw new Error('form fields must be an array');
  }

  const fields = payload.map((entry) => {
    if (typeof entry !== 'object' || entry === null) {
      throw new Error('form fields must be an array');
    }
    const source = entry as Record<string, unknown>;
    const key = readString(source, 'key');
    const label = readString(source, 'label');
    const required = readBoolean(source, 'required', key);
    const type = readString(source, 'type');

    switch (type) {
      case 'scale':
        return {
          key,
          label,
          required,
          type,
          min: readRequiredNumber(source, 'min', key),
          max: readRequiredNumber(source, 'max', key),
        };
      case 'number': {
        const min = readOptionalNumber(source, 'min');
        const max = readOptionalNumber(source, 'max');
        const unit = typeof source.unit === 'string' ? source.unit : undefined;
        return {
          key,
          label,
          required,
          type,
          ...(min !== undefined ? { min } : {}),
          ...(max !== undefined ? { max } : {}),
          ...(unit !== undefined ? { unit } : {}),
        };
      }
      case 'text': {
        const maxLength = readOptionalNumber(source, 'maxLength');
        return {
          key,
          label,
          required,
          type,
          ...(maxLength !== undefined ? { maxLength } : {}),
        };
      }
      case 'boolean':
      case 'date':
        return { key, label, required, type };
      case 'enum': {
        const options = source.options;
        if (
          !Array.isArray(options) ||
          options.length === 0 ||
          options.some((option) => typeof option !== 'string')
        ) {
          throw new Error(`enum field ${key} requires options`);
        }
        return { key, label, required, type, options: options as string[] };
      }
      default:
        throw new Error(`unsupported form field type: ${type}`);
    }
  });

  // The entry runner renders one control per field. Two controls sharing a key
  // would write a silently ambiguous answers object, so a duplicate is refused
  // here as well as by the catalog's check constraint.
  const seen = new Set<string>();
  for (const field of fields) {
    if (seen.has(field.key)) {
      throw new Error(`duplicate form field key: ${field.key}`);
    }
    seen.add(field.key);
  }

  return fields;
}

export function mapDefinitionRow(row: DefinitionRow): FormTemplateDefinition {
  return {
    key: row.key,
    version: row.version,
    domain: row.domain,
    title: row.title,
    description: row.description,
    fields: parseFormFields(row.fields),
  };
}

export function mapOrganizationTemplateRow(
  row: OrganizationTemplateRow,
): OrganizationFormTemplate {
  return {
    id: row.id,
    organizationId: row.organization_id,
    definitionKey: row.definition_key,
    definitionVersion: row.definition_version,
    domain: row.domain,
    status: row.status as FormTemplateStatus,
    publishedAt: row.published_at,
  };
}

export function mapResponseRow(row: ResponseRow): FormResponse {
  return {
    id: row.id,
    organizationId: row.organization_id,
    organizationFormTemplateId: row.organization_form_template_id,
    domain: row.domain,
    definitionKey: row.definition_key,
    definitionVersion: row.definition_version,
    playerId: row.player_id,
    submittedByUserId: row.submitted_by_user_id,
    recordedAt: row.recorded_at,
    answers: (row.answers ?? {}) as Record<string, unknown>,
  };
}
