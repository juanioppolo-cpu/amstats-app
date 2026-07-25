import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/shared/api/database.types';
import { RepositoryError } from '@/modules/organizations/organization.types';
import { mapPlayerRow, mapTeamRow } from './rosterMappers';
import type { Player, Team } from './roster.types';

export interface RosterRepository {
  listPlayers(organizationId: string): Promise<Player[]>;
  createPlayer(input: Omit<Player, 'id' | 'active'>): Promise<Player>;
  updatePlayer(player: Player): Promise<Player>;
  archivePlayer(organizationId: string, playerId: string): Promise<void>;
  listTeams(organizationId: string): Promise<Team[]>;
  createTeam(input: Omit<Team, 'id' | 'active'>): Promise<Team>;
  assignPlayer(
    organizationId: string,
    teamId: string,
    playerId: string,
  ): Promise<void>;
}

export function createRosterRepository(
  client: SupabaseClient<Database>,
): RosterRepository {
  return {
    async listPlayers(organizationId) {
      const { data, error } = await client
        .from('players')
        .select('*')
        .eq('organization_id', organizationId)
        .order('full_name');

      if (error) {
        throw new RepositoryError('list players', error);
      }

      return data.map(mapPlayerRow);
    },

    async createPlayer(input) {
      const { data, error } = await client.rpc('create_player', {
        target_organization_id: input.organizationId,
        player_full_name: input.fullName,
        player_date_of_birth: input.dateOfBirth as never,
        player_sport: input.sport,
        player_position: input.position as never,
      });

      if (error) {
        throw new RepositoryError('create player', error);
      }

      return mapPlayerRow(data);
    },

    async updatePlayer(player) {
      const { data, error } = await client.rpc('update_player', {
        target_organization_id: player.organizationId,
        target_player_id: player.id,
        player_full_name: player.fullName,
        player_date_of_birth: player.dateOfBirth as never,
        player_sport: player.sport,
        player_position: player.position as never,
      });

      if (error) {
        throw new RepositoryError('update player', error);
      }

      return mapPlayerRow(data);
    },

    async archivePlayer(organizationId, playerId) {
      const { error } = await client.rpc('archive_player', {
        target_organization_id: organizationId,
        target_player_id: playerId,
      });

      if (error) {
        throw new RepositoryError('archive player', error);
      }
    },

    async listTeams(organizationId) {
      const { data, error } = await client
        .from('teams')
        .select('*')
        .eq('organization_id', organizationId)
        .order('name');

      if (error) {
        throw new RepositoryError('list teams', error);
      }

      return data.map(mapTeamRow);
    },

    async createTeam(input) {
      const { data, error } = await client.rpc('create_team', {
        target_organization_id: input.organizationId,
        team_name: input.name,
        team_sport: input.sport,
        team_category: input.category as never,
      });

      if (error) {
        throw new RepositoryError('create team', error);
      }

      return mapTeamRow(data);
    },

    async assignPlayer(organizationId, teamId, playerId) {
      const { error } = await client.rpc('assign_player_to_team', {
        target_organization_id: organizationId,
        target_team_id: teamId,
        target_player_id: playerId,
      });

      if (error) {
        throw new RepositoryError('assign player to team', error);
      }
    },
  };
}
