import { describe, expect, it, vi } from 'vitest';
import { RepositoryError } from '@/modules/organizations/organization.types';
import { createFormsRepository } from './formsRepository';

const definitionRow = {
  key: 'wellness.daily-checkin',
  version: 1,
  domain: 'wellness',
  title: 'Check-in',
  description: null,
  fields: [
    { key: 'mood', label: 'Ánimo', type: 'scale', min: 1, max: 5, required: true },
  ],
  created_at: '2026-07-26T00:00:00Z',
};

const activationRow = {
  id: 'activation-1',
  organization_id: 'org-1',
  definition_key: 'wellness.daily-checkin',
  definition_version: 1,
  domain: 'wellness',
  status: 'published',
  published_at: '2026-07-26T00:00:00Z',
  created_at: '2026-07-26T00:00:00Z',
  updated_at: '2026-07-26T00:00:00Z',
};

function selectClient(result: { data: unknown; error: unknown }) {
  const builder: {
    eq: ReturnType<typeof vi.fn>;
    order: ReturnType<typeof vi.fn>;
    then: (
      onFulfilled?: (value: typeof result) => unknown,
      onRejected?: (reason: unknown) => unknown,
    ) => Promise<unknown>;
  } = {
    eq: vi.fn(() => builder),
    order: vi.fn(() => builder),
    then: (onFulfilled, onRejected) =>
      Promise.resolve(result).then(onFulfilled, onRejected),
  };
  const select = vi.fn(() => builder);
  const from = vi.fn(() => ({ select }));
  return {
    client: { from } as never,
    from,
    select,
    eq: builder.eq,
    order: builder.order,
  };
}

describe('formsRepository reads', () => {
  it('lists catalog definitions ordered by key', async () => {
    const { client, from, order } = selectClient({
      data: [definitionRow],
      error: null,
    });

    const definitions = await createFormsRepository(client).listDefinitions();

    expect(from).toHaveBeenCalledWith('form_template_definitions');
    expect(order).toHaveBeenNthCalledWith(1, 'key');
    expect(order).toHaveBeenNthCalledWith(2, 'version', { ascending: false });
    expect(definitions).toEqual([
      {
        key: 'wellness.daily-checkin',
        version: 1,
        domain: 'wellness',
        title: 'Check-in',
        description: null,
        fields: [
          { key: 'mood', label: 'Ánimo', type: 'scale', min: 1, max: 5, required: true },
        ],
      },
    ]);
  });

  it('scopes activations to the requested organization', async () => {
    const { client, eq } = selectClient({ data: [activationRow], error: null });

    const templates =
      await createFormsRepository(client).listOrganizationTemplates('org-1');

    expect(eq).toHaveBeenCalledWith('organization_id', 'org-1');
    expect(templates[0]?.id).toBe('activation-1');
  });

  it('narrows a template read to one organization, template and instant', async () => {
    const { client, from, eq } = selectClient({ data: [], error: null });

    await createFormsRepository(client).listResponsesForTemplate(
      'org-1',
      'activation-1',
      '2026-07-27T00:00:00.000Z',
    );

    expect(from).toHaveBeenCalledWith('form_responses');
    expect(eq).toHaveBeenNthCalledWith(1, 'organization_id', 'org-1');
    expect(eq).toHaveBeenNthCalledWith(
      2,
      'organization_form_template_id',
      'activation-1',
    );
    expect(eq).toHaveBeenNthCalledWith(
      3,
      'recorded_at',
      '2026-07-27T00:00:00.000Z',
    );
  });

  it('wraps a template read failure in RepositoryError', async () => {
    const { client } = selectClient({
      data: null,
      error: { code: '42501', message: 'denied' },
    });

    await expect(
      createFormsRepository(client).listResponsesForTemplate(
        'org-1',
        'activation-1',
        '2026-07-27T00:00:00.000Z',
      ),
    ).rejects.toBeInstanceOf(RepositoryError);
  });

  it('wraps a malformed fields payload in RepositoryError', async () => {
    const { client } = selectClient({
      data: [{ ...definitionRow, fields: [{ key: 'mood' }] }],
      error: null,
    });

    await expect(
      createFormsRepository(client).listDefinitions(),
    ).rejects.toBeInstanceOf(RepositoryError);
  });
});

describe('formsRepository writes', () => {
  it('publishes through the RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: activationRow, error: null });

    const published = await createFormsRepository({ rpc } as never).publishTemplate(
      'org-1',
      'wellness.daily-checkin',
      1,
    );

    expect(rpc).toHaveBeenCalledWith('publish_form_template', {
      target_organization_id: 'org-1',
      target_definition_key: 'wellness.daily-checkin',
      target_definition_version: 1,
    });
    expect(published.status).toBe('published');
  });

  it('submits a response through the RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: {
        id: 'response-1',
        organization_id: 'org-1',
        organization_form_template_id: 'activation-1',
        domain: 'wellness',
        definition_key: 'wellness.daily-checkin',
        definition_version: 1,
        player_id: 'player-1',
        submitted_by_user_id: 'user-1',
        recorded_at: '2026-07-26T06:00:00Z',
        answers: { mood: 4 },
        created_at: '2026-07-26T06:00:00Z',
        updated_at: '2026-07-26T06:00:00Z',
      },
      error: null,
    });

    const response = await createFormsRepository({ rpc } as never).submitResponse({
      organizationId: 'org-1',
      organizationFormTemplateId: 'activation-1',
      playerId: 'player-1',
      answers: { mood: 4 },
      recordedAt: '2026-07-26T06:00:00Z',
    });

    expect(rpc).toHaveBeenCalledWith('submit_form_response', {
      target_organization_id: 'org-1',
      target_organization_form_template_id: 'activation-1',
      target_player_id: 'player-1',
      response_answers: { mood: 4 },
      response_recorded_at: '2026-07-26T06:00:00Z',
    });
    expect(response.id).toBe('response-1');
  });

  it('submits a batch through the RPC', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'response-1',
          organization_id: 'org-1',
          organization_form_template_id: 'activation-1',
          domain: 'attendance',
          definition_key: 'attendance.session',
          definition_version: 1,
          player_id: 'player-1',
          submitted_by_user_id: 'user-1',
          recorded_at: '2026-07-27T00:00:00.000Z',
          answers: { status: 'present' },
          created_at: '2026-07-27T06:00:00Z',
          updated_at: '2026-07-27T06:00:00Z',
        },
      ],
      error: null,
    });

    const responses = await createFormsRepository({
      rpc,
    } as never).submitResponseBatch({
      organizationId: 'org-1',
      organizationFormTemplateId: 'activation-1',
      recordedAt: '2026-07-27T00:00:00.000Z',
      entries: [{ playerId: 'player-1', answers: { status: 'present' } }],
    });

    expect(rpc).toHaveBeenCalledWith('submit_form_response_batch', {
      target_organization_id: 'org-1',
      target_organization_form_template_id: 'activation-1',
      response_recorded_at: '2026-07-27T00:00:00.000Z',
      response_entries: [
        { player_id: 'player-1', answers: { status: 'present' } },
      ],
    });
    expect(responses).toHaveLength(1);
    expect(responses[0]?.playerId).toBe('player-1');
  });

  it('wraps a batch failure in RepositoryError', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'P0001', message: 'form write permission required' },
    });

    await expect(
      createFormsRepository({ rpc } as never).submitResponseBatch({
        organizationId: 'org-1',
        organizationFormTemplateId: 'activation-1',
        recordedAt: '2026-07-27T00:00:00.000Z',
        entries: [{ playerId: 'player-1', answers: { status: 'present' } }],
      }),
    ).rejects.toBeInstanceOf(RepositoryError);
  });

  it('wraps a write failure in RepositoryError', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValue({ data: null, error: { code: 'P0001', message: 'denied' } });

    await expect(
      createFormsRepository({ rpc } as never).publishTemplate(
        'org-1',
        'wellness.daily-checkin',
        1,
      ),
    ).rejects.toBeInstanceOf(RepositoryError);
  });
});
