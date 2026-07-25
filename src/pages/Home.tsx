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
  const { templates, favorites, toggleFavorite, bgImage, athletes, responses } = useOutletContext<any>();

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
        
        // Relative time helper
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', color: '#fff' }}>
      
      {/* 1. HEADER WELCOME CARD */}
      <div className="card" style={{
        padding: '1.75rem 2rem',
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#ffffff' }}>
            ¡Bienvenido a AMStats!
          </h2>
          <p style={{ margin: '0.35rem 0 0', color: '#94a3b8', fontSize: '0.85rem', fontWeight: 500 }}>
            Centro operativo del club para análisis físico de rendimiento, antropometría corporal e informes de plantel.
          </p>
        </div>

        {/* Quick Metrics Bar */}
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <Users size={13} style={{ color: '#94a3b8' }} />
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#cbd5e1' }}>{stats.totalAthletes} Atletas</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.06)' }}>
            <Activity size={13} style={{ color: '#94a3b8' }} />
            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#cbd5e1' }}>{stats.totalSubmissions} Registros</span>
          </div>
          {stats.todaySubmissions > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', backgroundColor: 'rgba(16, 185, 129, 0.08)', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid rgba(16, 185, 129, 0.15)' }}>
              <div style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#10b981', boxShadow: '0 0 4px #10b981' }} />
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#10b981' }}>{stats.todaySubmissions} hoy</span>
            </div>
          )}
        </div>
      </div>

      {/* 2. MAIN HUB ACTIONS SECTION */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.25rem' }} className="responsive-editor-grid">
        
        {/* Left Side: Forms and Operational Data Entries */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Home Agenda Widget */}
          <HomeAgendaWidget />

          {/* Favorite Templates Grid */}
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              ⭐ Eventos / Formularios Favoritos
            </span>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
              {templates.map((t: any) => {
                const isFav = favorites.includes(t.id);
                return (
                  <div
                    key={t.id}
                    style={{
                      padding: '0.85rem 1rem', borderRadius: '12px',
                      backgroundColor: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.04)',
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      transition: 'all 0.15s ease', cursor: 'pointer'
                    }}
                    className="hover-card-premium"
                    onClick={() => navigate(`/forms/${t.id}`)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <FileText size={16} color="#f59e0b" />
                      <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>{t.name}</span>
                    </div>
                    
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(t.id);
                      }}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem',
                        color: isFav ? '#f59e0b' : '#64748b', display: 'flex', alignItems: 'center'
                      }}
                    >
                      <Star size={14} fill={isFav ? '#f59e0b' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Operational shortcuts */}
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              📥 Carga de Registros de Atletas
            </span>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <button
                onClick={() => navigate('/data-entry')}
                style={{
                  padding: '1rem 1.25rem', borderRadius: '10px', display: 'flex', flexDirection: 'column',
                  alignItems: 'center', gap: '0.4rem', backgroundColor: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.06)', color: '#cbd5e1', cursor: 'pointer',
                  transition: 'all 0.2s ease', background: 'none'
                }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'; }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'; }}
              >
                <FilePlus2 size={18} style={{ color: '#94a3b8' }} />
                <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>Carga de Atleta</span>
                <span style={{ fontSize: '0.62rem', color: '#64748b', fontWeight: 500 }}>Ficha y evaluación individual</span>
              </button>

              <button
                onClick={() => navigate('/data-entry')}
                style={{
                  padding: '1rem 1.25rem', borderRadius: '10px', display: 'flex', flexDirection: 'column',
                  alignItems: 'center', gap: '0.4rem', backgroundColor: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.06)', color: '#cbd5e1', cursor: 'pointer',
                  transition: 'all 0.2s ease', background: 'none'
                }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.06)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.12)'; }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.03)'; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.06)'; }}
              >
                <TableProperties size={18} style={{ color: '#94a3b8' }} />
                <span style={{ fontWeight: 700, fontSize: '0.82rem' }}>Importación Grupal</span>
                <span style={{ fontSize: '0.62rem', color: '#64748b', fontWeight: 500 }}>Carga masiva desde archivo CSV</span>
              </button>
            </div>
          </div>

        </div>

        {/* Right Side: Reports and Live activity feed */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Reports Navigation */}
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.06)' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              📊 Analytics & Reportes
            </span>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <button
                onClick={() => navigate('/reports')}
                className="btn-secondary"
                style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.65rem 0.85rem', borderRadius: '8px', fontSize: '0.8rem', textAlign: 'left', justifyContent: 'flex-start' }}
              >
                <BrainCircuit size={16} style={{ color: '#a78bfa' }} />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span style={{ fontWeight: 700 }}>Reportes de IA</span>
                  <span style={{ fontSize: '0.6rem', color: '#64748b' }}>Asistente médico inteligente (Gemini)</span>
                </div>
              </button>

              <button
                onClick={() => navigate('/dashboards')}
                className="btn-secondary"
                style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.65rem 0.85rem', borderRadius: '8px', fontSize: '0.8rem', textAlign: 'left', justifyContent: 'flex-start' }}
              >
                <LayoutDashboard size={16} style={{ color: '#34d399' }} />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span style={{ fontWeight: 700 }}>Tableros Analíticos</span>
                  <span style={{ fontSize: '0.6rem', color: '#64748b' }}>Acceso a KPIs colectivos</span>
                </div>
              </button>

              <button
                onClick={() => navigate('/dashboards/player')}
                className="btn-secondary"
                style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', padding: '0.65rem 0.85rem', borderRadius: '8px', fontSize: '0.8rem', textAlign: 'left', justifyContent: 'flex-start' }}
              >
                <UserCircle size={16} style={{ color: '#60a5fa' }} />
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                  <span style={{ fontWeight: 700 }}>Historial del Jugador</span>
                  <span style={{ fontSize: '0.6rem', color: '#64748b' }}>Ficha médica y de testeo del atleta</span>
                </div>
              </button>
            </div>
          </div>

          {/* 3. LIVE RECENT ACTIVITY FEED */}
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.06)', flex: 1 }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              🕒 Actividad Reciente Plantel
            </span>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.25rem' }}>
              {recentActivity.map((activity: any) => (
                <div 
                  key={activity.id}
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.01)',
                    border: '1px solid rgba(255,255,255,0.03)',
                    borderRadius: '8px',
                    padding: '0.55rem 0.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.15rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#cbd5e1' }}>{activity.playerName}</span>
                    <span style={{ fontSize: '0.62rem', color: '#64748b' }}>{activity.timeStr}</span>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: '#f59e0b', fontWeight: 600 }}>{activity.tplName}</span>
                </div>
              ))}

              {recentActivity.length === 0 && (
                <span style={{ fontSize: '0.7rem', color: '#64748b', fontStyle: 'italic', textAlign: 'center', padding: '1rem 0' }}>
                  Sin actividad registrada en los últimos días.
                </span>
              )}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}

export default Home;
