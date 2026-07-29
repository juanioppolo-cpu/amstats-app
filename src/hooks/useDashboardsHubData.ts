import { useQuery } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_DASHBOARDS } from '@/components/dashboards/mockDashboards';
import type { CustomDashboard } from '@/components/dashboards/customTypes';

export function useDashboardsHubData() {
  return useQuery({
    queryKey: ['dashboardsHubData'],
    queryFn: async () => {
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_dashboards');
        const list: CustomDashboard[] = stored ? JSON.parse(stored) : DEFAULT_MOCK_DASHBOARDS;
        return list.filter(d => d.is_active && d.is_published);
      }

      const { data, error } = await supabase
        .from('dashboards')
        .select('*')
        .eq('is_active', true)
        .eq('is_published', true);

      if (error) throw error;
      return (data || []) as CustomDashboard[];
    },
    staleTime: 1000 * 60 * 5,
  });
}
