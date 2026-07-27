import type { Database } from '@/shared/api/database.types';

export type FormDomain = Database['public']['Enums']['form_domain'];

export type FormTemplateStatus = 'draft' | 'published' | 'retired';

export type FormFieldDefinition =
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'scale';
      min: number;
      max: number;
    }
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'number';
      min?: number;
      max?: number;
      unit?: string;
    }
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'text';
      maxLength?: number;
    }
  | { key: string; label: string; required: boolean; type: 'boolean' }
  | { key: string; label: string; required: boolean; type: 'date' }
  | {
      key: string;
      label: string;
      required: boolean;
      type: 'enum';
      options: string[];
    };

export interface FormTemplateDefinition {
  key: string;
  version: number;
  domain: FormDomain;
  title: string;
  description: string | null;
  fields: FormFieldDefinition[];
}

export interface OrganizationFormTemplate {
  id: string;
  organizationId: string;
  definitionKey: string;
  definitionVersion: number;
  domain: FormDomain;
  status: FormTemplateStatus;
  publishedAt: string | null;
}

export interface FormResponse {
  id: string;
  organizationId: string;
  organizationFormTemplateId: string;
  domain: FormDomain;
  definitionKey: string;
  definitionVersion: number;
  playerId: string;
  submittedByUserId: string | null;
  recordedAt: string;
  answers: Record<string, unknown>;
}
