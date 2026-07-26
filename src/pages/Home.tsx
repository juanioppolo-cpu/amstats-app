import { useMemo } from 'react';
import { useOutletContext, useNavigate } from 'react-router-dom';
import {
  Star,
  FileText,
  FilePlus2,
  TableProperties,
  BrainCircuit,
  LayoutDashboard,
  UserCircle,
  Users,
  Activity,
  Calendar,
  ChevronRight
} from 'lucide-react';
import { HomeAgendaWidget } from '@/components/calendar/widgets/HomeAgendaWidget';

export function Home() {
  const navigate = useNavigate();
  
  // Consume data context from the global AppShell layout
  const { templates, favorites, toggleFavorite, athletes, responses } = useOutletContext<any>();

  // Calculate dynamic operational statistics
  const stats = useMemo(() => {
    const totalAthletes = athletes?.length || 0;
    const totalSubmissions = responses?.length || 0;
    
    // Count how many forms are active today
    const todayStr = new Date().toISOString().split('T')[0];
    const todaySubmissions = responses?.filter((r: any) => r.timestamp?.startsWith(todayStr)).length || 0;

    return {
      totalAthletes,
      totalSubmissions,
      todaySubmissions
    };
  }, [athletes, responses]);

  // Extract the 3 most recent submissions for the recent activity log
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
          timeStr,
          rawResponse: r
        };
      });
  }, [responses, athletes, templates]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', color: '#fff' }}>
      
      {/* 1. HEADER WELCOME CARD */}
      <div className="card" style={{
        padding: '1.75rem 2rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}>
        <div>
          <h1 className="text-h1" style={{ margin: 0 }}>
            Bienvenido a AMStats
          </h1>
          <p className="text-secondary" style={{ margin: '0.25rem 0 0', color: '#64748b' }}>
            Centro operativo del club para análisis físico de rendimiento, antropometría corporal e informes de plantel.
          </p>
        </div>

        {/* Quick Metrics Bar */}
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <Users size={14} color="#f59e0b" />
            <span className="text-caption" style={{ color: '#cbd5e1' }}>Plantel:</span>
            <span className="text-secondary tabular-nums" style={{ fontWeight: 600, color: '#ffffff' }}>{stats.totalAthletes} Atletas</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <Activity size={14} color="#10b981" />
            <span className="text-caption" style={{ color: '#cbd5e1' }}>Check-ins Hoy:</span>
            <span className="text-secondary tabular-nums" style={{ fontWeight: 600, color: '#34d399' }}>{stats.todaySubmissions} Registros</span>
          </div>
        </div>
      </div>

      {/* 2. MAIN GRID (AGENDA WIDGET + RECENT ACTIVITY) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: '1.5rem' }} className="responsive-editor-grid">
        
        {/* AGENDA WIDGET */}
        <div>
          <HomeAgendaWidget />
        </div>

        {/* RECENT ACTIVITY & QUICK ACTIONS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <span className="text-small-label">Actividad reciente</span>
              <Activity size={14} color="#94a3b8" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {recentActivity.length > 0 ? (
                recentActivity.map(act => (
                  <div key={act.id} style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.4)',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid rgba(255,255,255,0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.15rem'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="text-secondary" style={{ fontWeight: 500, color: '#ffffff' }}>{act.playerName}</span>
                      <span className="text-caption" style={{ color: '#64748b' }}>{act.timeStr}</span>
                    </div>
                    <span className="text-caption" style={{ color: '#94a3b8' }}>{act.tplName}</span>
                  </div>
                ))
              ) : (
                <span className="text-caption" style={{ color: '#64748b' }}>Sin registros de carga hoy</span>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <span className="text-small-label">Accesos rápidos</span>
            <button onClick={() => navigate('/data-entry')} className="btn-secondary text-secondary" style={{ width: '100%', justifyContent: 'flex-start', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <FilePlus2 size={15} color="#38bdf8" /> Carga de Datos
            </button>
            <button onClick={() => navigate('/dashboards/wellness')} className="btn-secondary text-secondary" style={{ width: '100%', justifyContent: 'flex-start', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <LayoutDashboard size={15} color="#f59e0b" /> Wellness Dashboard
            </button>
          </div>

        </div>

      </div>

    </div>
  );
}

export default Home;
