import type { Capability } from '@/modules/authorization/capabilities';
import type {
  FormDomain,
  FormTemplateDefinition,
  OrganizationFormTemplate,
} from '@/modules/forms/forms.types';
import type { WritableTemplate } from './dataEntry.types';

export const domainLabels: Readonly<Record<FormDomain, string>> = {
  wellness: 'Bienestar',
  nutrition: 'Nutrición',
  medical: 'Medicina',
  physical: 'Preparación física',
  attendance: 'Asistencia',
};

export const attendanceDefinitionKey = 'attendance.session';

export function writeCapabilityFor(domain: FormDomain): Capability {
  return `${domain}.write` as Capability;
}

export function entryPathFor(entry: WritableTemplate): string {
  return entry.definition.domain === 'attendance'
    ? '/data-entry/attendance'
    : `/data-entry/form/${entry.template.definitionKey}`;
}

/**
 * Pairs each published activation with the catalog definition it activates,
 * keeping only those the caller may write. Seeing that a template is activated
 * never implies being able to write to it: activation metadata is readable by
 * any active member of the organization.
 */
export function resolveWritableTemplates(
  definitions: readonly FormTemplateDefinition[],
  activations: readonly OrganizationFormTemplate[],
  mayWrite: (domain: FormDomain) => boolean,
): WritableTemplate[] {
  const definitionByKeyVersion = new Map(
    definitions.map((definition) => [
      `${definition.key}@${definition.version}`,
      definition,
    ]),
  );

  return activations
    .filter((activation) => activation.status === 'published')
    .flatMap((activation) => {
      const definition = definitionByKeyVersion.get(
        `${activation.definitionKey}@${activation.definitionVersion}`,
      );
      if (!definition) return [];
      if (!mayWrite(definition.domain)) return [];
      return [{ template: activation, definition }];
    });
}
