import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import type { Match, GameSequence } from '@/components/video-tagging/types';

export function useGameSequencesData(activeDivision: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['gameSequencesData', activeDivision],
    queryFn: async () => {
      if (!isSupabaseConfigured) {
        const storedMatches = localStorage.getItem('mock_matches');
        const storedSeqs = localStorage.getItem('mock_game_sequences');

        const matchesList: Match[] = storedMatches ? JSON.parse(storedMatches) : [];
        const seqsList: GameSequence[] = storedSeqs ? JSON.parse(storedSeqs) : [];

        const teamId = activeDivision === 'Plantel Superior'
          ? '22222222-1111-1111-1111-111111111111'
          : '33333333-1111-1111-1111-111111111111';

        const divisionMatches = matchesList.filter(m => m.team_id === teamId);
        return { matches: divisionMatches, allMatches: matchesList, sequences: seqsList };
      }

      const { data: mList, error: mErr } = await supabase.from('matches').select('*').order('date', { ascending: false });
      const { data: sList, error: sErr } = await supabase.from('game_sequences').select('*');

      if (mErr) throw mErr;
      if (sErr) throw sErr;

      const teamId = activeDivision === 'Plantel Superior'
        ? '22222222-1111-1111-1111-111111111111'
        : '33333333-1111-1111-1111-111111111111';

      const matchesList: Match[] = mList || [];
      const seqsList: GameSequence[] = sList || [];
      const divisionMatches = matchesList.filter(m => m.team_id === teamId);

      return { matches: divisionMatches, allMatches: matchesList, sequences: seqsList };
    },
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['gameSequencesData'] });
  };

  return {
    ...query,
    invalidate,
  };
}
