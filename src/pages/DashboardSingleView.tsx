import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronRight, ArrowLeft } from 'lucide-react';
import { dashboardService } from '@/services/dashboardService';
import type { AMStatsDashboard } from '@/services/dashboardService';
import { DynamicDashboardViewer } from '@/components/dashboards/DynamicDashboardViewer';

export function DashboardSingleView() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState<AMStatsDashboard | null>(null);

  useEffect(() => {
    const all = dashboardService.getDashboards();
    if (slug === 'gps') {
      const gpsDash = all.find(d => d.id === 'dash_catapult_gps') || all[0];
      setDashboard(gpsDash);
    } else if (slug === 'force-plate') {
      const forceDash = all.find(d => d.id === 'dash_vald_strength') || all[1];
      setDashboard(forceDash);
    } else {
      const found = all.find(d => d.id === slug) || all[0];
      setDashboard(found);
    }
  }, [slug]);

  if (!dashboard) {
    return (
      <div style={{ padding: '3rem', color: '#73809B', textAlign: 'center' }}>
        Cargando dashboard...
      </div>
    );
  }

  const titleDisplayName = slug === 'gps' ? 'GPS' : slug === 'force-plate' ? 'FORCE PLATE' : dashboard.name;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '1280px', margin: '0 auto' }}>
      
      {/* Breadcrumb Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '13px' }}>
          <button
            onClick={() => navigate('/dashboards')}
            className="btn-ghost"
            style={{ padding: 0, color: '#A8B3C7', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <ArrowLeft size={14} /> Dashboards
          </button>
          <ChevronRight size={14} strokeWidth={1.75} color="#73809B" />
          <span style={{ color: '#F8FAFC', fontWeight: 600 }}>{titleDisplayName}</span>
        </div>
      </div>

      {/* Dynamic Dashboard BI Viewer */}
      <DynamicDashboardViewer
        dashboard={dashboard}
        onDashboardUpdated={updated => {
          setDashboard(updated);
        }}
      />
    </div>
  );
}

export default DashboardSingleView;
