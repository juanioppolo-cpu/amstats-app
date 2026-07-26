import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useDivisionScope } from '@/hooks/useDivisionScope';
import { KPICard } from '@/components/shared/KPICard';
import { AthleteAvatar } from '@/components/shared/AthleteAvatar';
import { calculatePlayerAvailability } from '@/lib/calculations/availability';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { ShieldCheck, ShieldAlert, ArrowUpRight } from 'lucide-react';

export function ManagerDashboard() {
  const { selectedDivision } = useDivisionScope();
  const navigate = useNavigate();

  const [athletes, setAthletes] = useState<any[]>([]);

  // 1. Load Athletes
  useEffect(() => {
    const loadAthletes = async () => {
      if (!isSupabaseConfigured) {
        const mockPlayers = [
          { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
          { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
          { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar' },
          { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante' }
        ];
        setAthletes(mockPlayers);
      } else {
        try {
          const { data } = await supabase.from('players').select('id, full_name, sport, position');
          if (data) setAthletes(data);
        } catch (e) {
          console.error(e);
        }
      }
    };
    loadAthletes();
  }, []);

  // 2. Fetch all submissions to calculate availability
  const { data: teamAvailability, isLoading } = useQuery({
    queryKey: ['team-availability', selectedDivision, athletes],
    queryFn: async () => {
      // Load responses
      const stored = localStorage.getItem('mock_form_responses');
      const responses: any[] = stored ? JSON.parse(stored) : [];

      return athletes.map(athlete => {
        // Find medicals
        const medicals = responses
          .filter(r => r.player_id === athlete.id && r.template_id === 'medical-template-id')
          .map(r => ({
            readyToPlay: r.values.readyToPlay,
            injury: r.values.injuryType,
            notes: r.values.notes
          }));

        // Find wellness
        const wellness = responses
          .filter(r => r.player_id === athlete.id && r.template_id === 'wellness-template-id')
          .map(r => ({
            sleep: r.values.sleepHours,
            soreness: r.values.soreness,
            stress: r.values.stress
          }));

        // Load RTP status
        const storedRtp = localStorage.getItem(`rtp_status_${athlete.id}`);
        const rtpStatus = storedRtp ? JSON.parse(storedRtp) : null;

        const avail = calculatePlayerAvailability(wellness, medicals, rtpStatus);
        
        return {
          ...athlete,
          availability: avail
        };
      });
    },
    enabled: athletes.length > 0
  });

  const kpis = useMemo(() => {
    if (!teamAvailability) return { available: 0, controlled: 0, injured: 0, total: 0 };
    
    let available = 0;
    let controlled = 0;
    let injured = 0;

    teamAvailability.forEach(p => {
      if (p.availability.status === 'available') available++;
      else if (p.availability.status === 'controlled') controlled++;
      else injured++; // unavailable or rtp
    });

    return {
      available,
      controlled,
      injured,
      total: teamAvailability.length
    };
  }, [teamAvailability]);

  if (isLoading) return <div className="p-8" style={{ color: '#fff' }}>Cargando datos del plantel...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Team Readiness KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
        <KPICard label="Jugadores Disponibles" value={kpis.available} trend="Aptos para entrenamiento completo" trendType="positive" />
        <KPICard label="Carga Controlada" value={kpis.controlled} trend="Bajo seguimiento físico" trendType="warning" />
        <KPICard label="Lesionados / En RTP" value={kpis.injured} trend="Fuera de competencia" trendType="danger" />
        <KPICard label="Plantel Total" value={kpis.total} trend="Ficha completa activa" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }} className="responsive-dashboard-grid">
        
        {/* Availability Traffic Light Table */}
        <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>🟢 Semáforo de Disponibilidad del Plantel</h3>
            <p style={{ margin: 0, color: '#64748b', fontSize: '0.8rem' }}>Control médico e interno en vivo por jugador</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {teamAvailability?.map((player) => (
              <div
                key={player.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '1.25rem',
                  padding: '0.75rem 1rem',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(255,255,255,0.01)',
                  border: '1px solid rgba(255,255,255,0.03)',
                  transition: 'background-color 0.15s ease'
                }}
              >
                <AthleteAvatar name={player.full_name} />
                
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#f1f5f9' }}>{player.full_name}</div>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{player.position}</span>
                </div>

                {/* Status reasons */}
                <div style={{ flex: 2, display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  {player.availability.reasons.map((r: string, idx: number) => (
                    <span key={idx} style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      • {r}
                    </span>
                  ))}
                </div>

                {/* Availability Badge */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span style={{
                    fontSize: '0.7rem', padding: '0.2rem 0.6rem', borderRadius: '12px',
                    fontWeight: 700, color: player.availability.color, backgroundColor: player.availability.bgColor,
                    border: `1px solid ${player.availability.color}25`
                  }}>
                    {player.availability.label}
                  </span>
                  
                  {/* Action Link to Athlete Profile Timeline */}
                  <button
                    onClick={() => navigate('/dashboards/player')}
                    className="btn-secondary"
                    style={{
                      padding: '0.35rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)'
                    }}
                    title="Ver Ficha de Jugador"
                  >
                    <ArrowUpRight size={14} />
                  </button>
                </div>

              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Alerts Logs widget */}
        <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>⚠️ Notificaciones & Alertas</h3>
            <p style={{ margin: 0, color: '#64748b', fontSize: '0.8rem' }}>Últimas alertas de umbral cruzado</p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', overflowY: 'auto', maxHeight: '350px' }}>
            {(() => {
              const storedAlerts = localStorage.getItem('mock_alerts_log');
              const alerts = storedAlerts ? JSON.parse(storedAlerts) : [];

              return (
                <>
                  {alerts.map((item: any) => (
                    <div
                      key={item.id}
                      style={{
                        padding: '0.85rem',
                        borderRadius: '10px',
                        border: '1px solid rgba(239,68,68,0.15)',
                        backgroundColor: 'rgba(239,68,68,0.04)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.35rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.82rem', color: '#fca5a5' }}>
                          Alerta: {item.player_name}
                        </span>
                        <span style={{ fontSize: '0.65rem', color: '#64748b' }}>
                          {new Date(item.created_at).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.75rem', color: '#cbd5e1', lineHeight: 1.4 }}>
                        {item.message}
                      </span>
                    </div>
                  ))}
                  {alerts.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#64748b', fontStyle: 'italic', fontSize: '0.85rem' }}>
                      <ShieldCheck size={28} style={{ margin: '0 auto 0.5rem', opacity: 0.3 }} />
                      Sin alertas activas
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>

      </div>

    </div>
  );
}
export default ManagerDashboard;
