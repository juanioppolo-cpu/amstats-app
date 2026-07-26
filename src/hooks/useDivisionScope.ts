import { useState, useEffect } from 'react';
import { authStore } from '@/legacy/store/authStore';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';

export interface Team {
  id: string;
  name: string;
  sport: 'rugby' | 'hockey';
  category: string;
}

const MOCK_TEAMS: Team[] = [
  { id: '33333333-3333-3333-3333-333333333333', name: 'Plantel Superior Rugby', sport: 'rugby', category: 'Primera' },
  { id: '44444444-4444-4444-4444-444444444444', name: 'M19 Rugby', sport: 'rugby', category: 'M19' },
  { id: '55555555-5555-5555-5555-555555555555', name: 'Primera Damas Hockey', sport: 'hockey', category: 'Primera' },
  { id: '66666666-6666-6666-6666-666666666666', name: 'M17 Hockey', sport: 'hockey', category: 'M17' },
];

export function useDivisionScope() {
  const { user } = authStore();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedDivision, setSelectedDivision] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!user) return;

    const fetchTeams = async () => {
      setLoading(true);
      if (!isSupabaseConfigured) {
        // Mock mode fallback
        setTeams(MOCK_TEAMS);
        if (MOCK_TEAMS.length > 0) {
          setSelectedDivision(MOCK_TEAMS[0].id);
        }
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('teams')
          .select('id, name, sport, category')
          .eq('organization_id', user.organizationId);

        if (error) throw error;

        if (data) {
          setTeams(data);
          if (data.length > 0) {
            setSelectedDivision(data[0].id);
          }
        }
      } catch (err) {
        console.error('Error fetching teams:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchTeams();
  }, [user]);

  const availableDivisions = teams.map((t) => t.id);

  const canAccessDivision = (divisionId: string): boolean => {
    if (user?.role === 'owner') return true;
    return availableDivisions.includes(divisionId);
  };

  return {
    selectedDivision,
    setSelectedDivision,
    availableDivisions,
    canAccessDivision,
    teams,
    loading,
  };
}
