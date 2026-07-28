import type {
  FormTemplateDefinition,
  OrganizationFormTemplate,
} from '@/modules/forms/forms.types';

/**
 * Form controls produce strings, so a draft holds strings and is coerced to
 * the JSON types the SQL validator expects only at submit time.
 */
export type AnswerDraft = Record<string, string>;

/** Per-field messages, keyed by field key. Absent means the field is valid. */
export type AnswerErrors = Record<string, string>;

/** A published activation paired with the catalog definition it activates. */
export interface WritableTemplate {
  template: OrganizationFormTemplate;
  definition: FormTemplateDefinition;
}
