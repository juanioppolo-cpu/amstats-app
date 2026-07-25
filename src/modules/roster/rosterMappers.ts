import type { Database } from '@/shared/api/database.types';
import type { Player, Team } from './roster.types';

type PlayerRow = Database['public']['Tables']['players']['Row'];
type TeamRow = Database['public']['Tables']['teams']['Row'];

export function mapPlayerRow(row: PlayerRow): Player {
  return {
    id: row.id,
    organizationId: row.organization_id,
    fullName: row.full_name,
    dateOfBirth: row.date_of_birth,
    sport: row.sport,
    position: row.position,
    active: row.active,
  };
}

export function mapTeamRow(row: TeamRow): Team {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    sport: row.sport,
    category: row.category,
    active: row.active,
  };
}
