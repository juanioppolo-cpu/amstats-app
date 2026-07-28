import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/api/database.types';
import { RepositoryError } from '@/modules/organizations/organization.types';
import {
  mapDefinitionRow,
  mapOrganizationTemplateRow,
  mapResponseRow,
} from './formsMappers';
import type {
  FormDomain,
  FormResponse,
  FormTemplateDefinition,
  OrganizationFormTemplate,
} from './forms.types';

function mapOrThrow<T>(operation: string, map: () => T): T {
  try {
    return map();
  } catch (cause) {
    throw new RepositoryError(operation, {
      code: 'MAPPING_FAILED',
      message: cause instanceof Error ? cause.message : String(cause),
    });
  }
}

export interface SubmitResponseInput {
  organizationId: string;
  organizationFormTemplateId: string;
  playerId: string;
  answers: Record<string, unknown>;
  recordedAt: string;
}

export interface SubmitResponseBatchEntry {
  playerId: string;
  answers: Record<string, unknown>;
}

export interface SubmitResponseBatchInput {
  organizationId: string;
  organizationFormTemplateId: string;
  recordedAt: string;
  entries: SubmitResponseBatchEntry[];
}

export interface FormsRepository {
  listDefinitions(): Promise<FormTemplateDefinition[]>;
  listOrganizationTemplates(
    organizationId: string,
  ): Promise<OrganizationFormTemplate[]>;
  publishTemplate(
    organizationId: string,
    definitionKey: string,
    definitionVersion: number,
  ): Promise<OrganizationFormTemplate>;
  retireTemplate(
    organizationId: string,
    definitionKey: string,
  ): Promise<OrganizationFormTemplate>;
  submitResponse(input: SubmitResponseInput): Promise<FormResponse>;
  submitResponseBatch(
    input: SubmitResponseBatchInput,
  ): Promise<FormResponse[]>;
  listResponses(
    organizationId: string,
    domain: FormDomain,
  ): Promise<FormResponse[]>;
  listResponsesForTemplate(
    organizationId: string,
    organizationFormTemplateId: string,
    recordedAt: string,
  ): Promise<FormResponse[]>;
}

export function createFormsRepository(
  client: SupabaseClient<Database>,
): FormsRepository {
  return {
    async listDefinitions() {
      const { data, error } = await client
        .from('form_template_definitions')
        .select('*')
        .order('key')
        .order('version', { ascending: false });

      if (error) {
        throw new RepositoryError('list form definitions', error);
      }

      return mapOrThrow('list form definitions', () => data.map(mapDefinitionRow));
    },

    async listOrganizationTemplates(organizationId) {
      const { data, error } = await client
        .from('organization_form_templates')
        .select('*')
        .eq('organization_id', organizationId)
        .order('definition_key');

      if (error) {
        throw new RepositoryError('list organization form templates', error);
      }

      return mapOrThrow('list organization form templates', () =>
        data.map(mapOrganizationTemplateRow),
      );
    },

    async publishTemplate(organizationId, definitionKey, definitionVersion) {
      const { data, error } = await client.rpc('publish_form_template', {
        target_organization_id: organizationId,
        target_definition_key: definitionKey,
        target_definition_version: definitionVersion,
      });

      if (error) {
        throw new RepositoryError('publish form template', error);
      }

      return mapOrThrow('publish form template', () =>
        mapOrganizationTemplateRow(data),
      );
    },

    async retireTemplate(organizationId, definitionKey) {
      const { data, error } = await client.rpc('retire_form_template', {
        target_organization_id: organizationId,
        target_definition_key: definitionKey,
      });

      if (error) {
        throw new RepositoryError('retire form template', error);
      }

      return mapOrThrow('retire form template', () =>
        mapOrganizationTemplateRow(data),
      );
    },

    async submitResponse(input) {
      const { data, error } = await client.rpc('submit_form_response', {
        target_organization_id: input.organizationId,
        target_organization_form_template_id: input.organizationFormTemplateId,
        target_player_id: input.playerId,
        response_answers: input.answers as never,
        response_recorded_at: input.recordedAt,
      });

      if (error) {
        throw new RepositoryError('submit form response', error);
      }

      return mapOrThrow('submit form response', () => mapResponseRow(data));
    },

    async submitResponseBatch(input) {
      const { data, error } = await client.rpc('submit_form_response_batch', {
        target_organization_id: input.organizationId,
        target_organization_form_template_id: input.organizationFormTemplateId,
        response_recorded_at: input.recordedAt,
        response_entries: input.entries.map((entry) => ({
          player_id: entry.playerId,
          answers: entry.answers,
        })) as never,
      });

      if (error) {
        throw new RepositoryError('submit form response batch', error);
      }

      return mapOrThrow('submit form response batch', () =>
        data.map(mapResponseRow),
      );
    },

    async listResponses(organizationId, domain) {
      const { data, error } = await client
        .from('form_responses')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('domain', domain)
        .order('recorded_at', { ascending: false });

      if (error) {
        throw new RepositoryError('list form responses', error);
      }

      return mapOrThrow('list form responses', () => data.map(mapResponseRow));
    },

    async listResponsesForTemplate(
      organizationId,
      organizationFormTemplateId,
      recordedAt,
    ) {
      const { data, error } = await client
        .from('form_responses')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('organization_form_template_id', organizationFormTemplateId)
        .eq('recorded_at', recordedAt);

      if (error) {
        throw new RepositoryError('list form responses for template', error);
      }

      return mapOrThrow('list form responses for template', () =>
        data.map(mapResponseRow),
      );
    },
  };
}
