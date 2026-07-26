import { useMemo } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import {
  FilePlus2,
  LayoutDashboard,
  Activity,
  ChevronRight,
  Clock,
  CheckSquare
} from 'lucide-react';
import { HomeAgendaWidget } from '@/components/calendar/widgets/HomeAgendaWidget';

export function Home() {
  const navigate = useNavigate();
  
  // Consume data context from global layout
  const { templates, athletes, responses } = useOutletContext<any>();

  // Calculate dynamic operational statistics
  const stats = useMemo(() => {
    const totalSubmissions = responses?.length || 0;
    const todayStr = new Date().toISOString().split('T')[0];
    const todaySubmissions = responses?.filter((r: any) => r.timestamp?.startsWith(todayStr)).length || 0;

    return {
      totalSubmissions,
      todaySubmissions
    };
  }, [responses]);

  // Extract 3 most recent activity records
  const recentActivity = useMemo(() => {
    if (!responses) return [];
    return [...responses]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 3)
      .map((r: any) => {
        const player = athletes?.find((a: any) => a.id === r.player_id);
        const playerName = player ? player.full_name : (r.player_name || 'Atleta');
        const tpl = templates?.find((t: any) => t.id === r.template_id);
        const tplName = tpl ? tpl.name : 'Evaluación';
        
        let timeStr = 'Hace momentos';
        if (r.timestamp) {
          const diffMs = new Date().getTime() - new Date(r.timestamp).getTime();
          const diffMins = Math.floor(diffMs / (1000 * 60));
          const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
          if (diffMins < 60) {
            timeStr = diffMins <= 1 ? 'Hace un instante' : `Hace ${diffMins} min`;
          } else if (diffHours < 24) {
            timeStr = diffHours === 1 ? 'Hace 1 hora' : `Hace ${diffHours} horas`;
          } else {
            timeStr = new Date(r.timestamp).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
          }
        }

        return {
          id: r.id,
          playerName,
          tplName,
          timeStr
        };
      });
  }, [responses, athletes, templates]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', color: '#fff' }}>
      
      {/* 1. OPERATIONAL WELCOME HEADER */}
      <div className="card" style={{
        padding: '20px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem',
      }}>
        <div>
          <h1 className="text-h1" style={{ margin: 0, fontSize: '24px' }}>
            Buenos días, Staff
          </h1>
          <div className="text-secondary" style={{ marginTop: '0.25rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <span style={{ color: '#cbd5e1', fontWeight: 500 }}>4 actividades hoy</span>
            <span>•</span>
            <span style={{ color: '#f59e0b', fontWeight: 500 }}>2 formularios pendientes</span>
            <span>•</span>
            <span style={{ color: '#34d399', fontWeight: 500 }}>Próxima actividad 07:30</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={() => navigate('/data-entry')} className="btn-primary">
            Carga de datos
          </button>
          <button onClick={() => navigate('/dashboards/wellness')} className="btn-secondary">
            Wellness
          </button>
        </div>
      </div>

      {/* 2. MAIN OPERATIONAL GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: '1.5rem' }} className="responsive-editor-grid">
        
        {/* AGENDA WIDGET */}
        <div>
          <HomeAgendaWidget />
        </div>

        {/* RIGHT PANELS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* RECENT ACTIVITY */}
          <div className="card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <span className="text-small-label">Actividad reciente</span>
              <Activity size={18} strokeWidth={1.75} color="#94a3b8" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {recentActivity.length > 0 ? (
                recentActivity.map(act => (
                  <div key={act.id} style={{
                    padding: '0.75rem 0.85rem',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid rgba(255, 255, 255, 0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.2rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="text-body" style={{ color: '#ffffff', fontWeight: 500 }}>{act.playerName}</span>
                      <span className="text-caption" style={{ color: '#64748b' }}>{act.timeStr}</span>
                    </div>
                    <span className="text-secondary" style={{ color: '#94a3b8' }}>{act.tplName}</span>
                  </div>
                ))
              ) : (
                <span className="text-caption" style={{ color: '#64748b' }}>Sin registros hoy</span>
              )}
            </div>
          </div>

          {/* QUICK ACTIONS */}
          <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <span className="text-small-label">Accesos rápidos</span>
            <button onClick={() => navigate('/data-entry')} className="btn-secondary text-secondary" style={{ width: '100%', justifyContent: 'space-between', display: 'flex', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#e2e8f0' }}>
                <FilePlus2 size={16} strokeWidth={1.75} color="#94a3b8" /> Formulario de carga
              </span>
              <ChevronRight size={16} strokeWidth={1.75} color="#64748b" />
            </button>
            <button onClick={() => navigate('/dashboards/wellness')} className="btn-secondary text-secondary" style={{ width: '100%', justifyContent: 'space-between', display: 'flex', alignItems: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#e2e8f0' }}>
                <LayoutDashboard size={16} strokeWidth={1.75} color="#94a3b8" /> Wellness dashboard
              </span>
              <ChevronRight size={16} strokeWidth={1.75} color="#64748b" />
            </button>
          </div>

        </div>

      </div>

    </div>
  );
}

export default Home;
