import { describe, expect, it } from 'vitest';
import { mapPlayerRow, mapTeamRow } from './rosterMappers';

describe('mapPlayerRow', () => {
  it('preserves the database birth-date contract', () => {
    expect(
      mapPlayerRow({
        id: 'player-1',
        organization_id: 'org-1',
        full_name: 'Ana Pérez',
        date_of_birth: '2001-02-03',
        sport: 'hockey',
        position: 'Arquera',
        active: true,
        created_at: '2026-07-25T00:00:00Z',
        updated_at: '2026-07-25T00:00:00Z',
      }),
    ).toMatchObject({
      id: 'player-1',
      organizationId: 'org-1',
      fullName: 'Ana Pérez',
      dateOfBirth: '2001-02-03',
    });
  });
});

describe('mapTeamRow', () => {
  it('preserves nullable categories from the database', () => {
    expect(
      mapTeamRow({
        id: 'team-1',
        organization_id: 'org-1',
        name: 'Primera',
        normalized_name: 'primera',
        sport: 'rugby',
        category: null,
        active: true,
        created_at: '2026-07-25T00:00:00Z',
        updated_at: '2026-07-25T00:00:00Z',
      }),
    ).toMatchObject({
      id: 'team-1',
      organizationId: 'org-1',
      category: null,
    });
  });
});
