import React, { useState, useMemo } from 'react';
import { 
  HeartPulse, Sparkles, TrendingUp, TrendingDown, CheckCircle2, 
  BatteryCharging, ShieldAlert, Activity, User, Users, ChevronDown, Stethoscope, AlertTriangle
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend 
} from 'recharts';
import Body from '@mjcdev/react-body-highlighter';
import type { Slug } from '@mjcdev/react-body-highlighter';

// --- TYPES & INTERFACES ---
interface TeamMemberWellness {
  id: string;
  name: string;
  position: string;
  readinessScore: number;
  sleep: number;
  fatigue: number;
  hasPain: boolean;
  painType?: string;
  painIntensity?: number;
  painRegion?: Slug;
  riskStatus: 'optimal' | 'moderate' | 'high_risk';
}

const MOCK_ATHLETES_ROSTER: TeamMemberWellness[] = [
  { id: 'ath-1', name: 'Santiago Gómez', position: 'Pilar Derecho', readinessScore: 88, sleep: 4, fatigue: 2, hasPain: false, riskStatus: 'optimal' },
  { id: 'ath-2', name: 'Mateo Rossi', position: 'Medio Scrum', readinessScore: 62, sleep: 2, fatigue: 4, hasPain: true, painType: 'Contractura', painIntensity: 6, painRegion: 'hamstring', riskStatus: 'moderate' },
  { id: 'ath-3', name: 'Juan Cruz Mallía', position: 'Apertura', readinessScore: 45, sleep: 1, fatigue: 5, hasPain: true, painType: 'Inflamación', painIntensity: 8, painRegion: 'knees', riskStatus: 'high_risk' },
  { id: 'ath-4', name: 'Agustín Creevy', position: 'Hooker', readinessScore: 95, sleep: 5, fatigue: 1, hasPain: false, riskStatus: 'optimal' },
  { id: 'ath-5', name: 'Tomás Lavanini', position: 'Segunda Línea', readinessScore: 71, sleep: 3, fatigue: 3, hasPain: true, painType: 'Rigidez', painIntensity: 4, painRegion: 'lower-back', riskStatus: 'moderate' },
  { id: 'vattuone-id-12345', name: 'Agustin Leonel Vattuone', position: 'Arquero', readinessScore: 91, sleep: 5, fatigue: 2, hasPain: false, riskStatus: 'optimal' }
];

// Generate 30 days of mock trend data
const generate30DayTrends = () => {
  const data = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
    
    const sleep = Number((3.5 + Math.sin(i * 0.5) * 0.8 + Math.random() * 0.5).toFixed(1));
    const fatigue = Number((2.8 + Math.cos(i * 0.4) * 0.7 + Math.random() * 0.4).toFixed(1));
    const mood = Number((3.8 + Math.sin(i * 0.3) * 0.6).toFixed(1));
    const energy = Number((3.6 + Math.cos(i * 0.5) * 0.7).toFixed(1));
    const pain = Number((1.5 + (i % 7 === 0 ? 2 : 0) + Math.random() * 0.5).toFixed(1));
    
    const readiness = Math.min(100, Math.max(30, Math.round((sleep * 12) + ((6 - fatigue) * 10) + (mood * 4) + (energy * 4) - (pain * 3))));

    data.push({
      date: dateStr,
      readiness,
      sleep,
      fatigue,
      mood,
      energy,
      pain
    });
  }
  return data;
};

const INITIAL_TRENDS_30D = generate30DayTrends();

export function WellnessDashboard() {
  // Top Toggle: 'team' | 'individual'
  const [viewMode, setViewMode] = useState<'team' | 'individual'>('team');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('ath-1');
  const [trendRange, setTrendRange] = useState<'7d' | '30d' | 'season'>('30d');

  const selectedAthlete = useMemo(() => {
    return MOCK_ATHLETES_ROSTER.find(a => a.id === selectedPlayerId) || MOCK_ATHLETES_ROSTER[0];
  }, [selectedPlayerId]);

  const filteredTrendsData = useMemo(() => {
    if (trendRange === '7d') return INITIAL_TRENDS_30D.slice(-7);
    return INITIAL_TRENDS_30D;
  }, [trendRange]);

  // Dynamic AI Recovery Recommendations depending strictly on athlete's individual state
  const athleteAiRecommendations = useMemo(() => {
    const recs = [];
    const ath = selectedAthlete;

    if (ath.readinessScore >= 80) {
      recs.push({
        type: 'optimal',
        icon: '🟢',
        title: 'Estado Óptimo de Rendimiento',
        desc: `${ath.name} presenta un Readiness de ${ath.readinessScore}/100. Se recomienda completar la sesión principal al 100% de intensidad.`
      });
      recs.push({
        type: 'hydration',
        icon: '💧',
        title: 'Plan de Hidratación Estándar',
        desc: 'Ingesta de 2.5L de líquidos + sales de rehidratación isotónica pre-entreno.'
      });
      recs.push({
        type: 'prevention',
        icon: '🧘',
        title: 'Prevención Activa',
        desc: '10 minutos de movilidad articular dinámica pre-competitiva.'
      });
    } else if (ath.readinessScore >= 60) {
      recs.push({
        type: 'moderate',
        icon: '🟡',
        title: 'Modulación de Carga Sugerida',
        desc: `${ath.name} registra fatiga moderada. Reducir el volumen de sprints máxima velocidad a un 85%.`
      });
      recs.push({
        type: 'contrast',
        icon: '⚡',
        title: 'Contraste Térmico Post-Sesión',
        desc: '15 minutos de inmersión en agua fría / crioterapia a 10°C para reducir sobrecarga metabólica.'
      });
      recs.push({
        type: 'sleep',
        icon: '💤',
        title: 'Higiene del Sueño Prioritaria',
        desc: 'Suplementar con bisglicinato de magnesio y descanso sin pantallas 1h antes de dormir.'
      });
    } else {
      recs.push({
        type: 'risk',
        icon: '🔴',
        title: 'Protocolo de Recuperación Prioritaria',
        desc: `Readiness crítico (${ath.readinessScore}/100). Restringir cargas de contacto e impacto elevado.`
      });
      recs.push({
        type: 'medical',
        icon: '🩺',
        title: 'Evaluación Kinésica Obligatoria',
        desc: `Presentarse con el staff médico antes del ingreso al campo para revisión de zonas afectadas.`
      });
      recs.push({
        type: 'active_recovery',
        icon: '🚴',
        title: 'Carga Sustituida / Regenerativo',
        desc: 'Reemplazar sesión de campo por 30 mins de ciclismo regenerativo de bajo impacto en zona 1.'
      });
    }

    if (ath.hasPain) {
      recs.unshift({
        type: 'pain_alert',
        icon: '🚨',
        title: `Atención Médica por ${ath.painType || 'Molestia'}`,
        desc: `Se detectó ${ath.painType} (Intensidad ${ath.painIntensity}/10) en la zona roja de ${ath.painRegion || 'músculo'}. Aplicar compresión e hielo localizado.`
      });
    }

    return recs;
  }, [selectedAthlete]);

  return (
    <div style={{
      maxWidth: '1280px',
      margin: '0 auto',
      paddingBottom: '3rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '1.75rem',
      color: '#f8fafc'
    }}>

      {/* --- HEADER WITH MODE TOGGLE (GRUPAL vs INDIVIDUAL) --- */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        paddingBottom: '1.25rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div style={{
            width: '44px', height: '44px', borderRadius: '12px',
            backgroundColor: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.25)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b'
          }}>
            <HeartPulse size={24} />
          </div>
          <div>
            <h1 style={{
              margin: 0, fontSize: '2rem', fontWeight: 900,
              background: 'linear-gradient(to right, #f1f5f9, #94a3b8)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
            }}>
              Dashboard de Wellness & Predisposición
            </h1>
            <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>
              Análisis de predisposición física, zonas afectadas y recomendaciones IA a nivel grupal e individual.
            </p>
          </div>
        </div>

        {/* View Mode Switcher: Grupal vs Individual */}
        <div style={{
          display: 'flex',
          backgroundColor: 'rgba(30, 41, 59, 0.6)',
          backdropFilter: 'blur(12px)',
          padding: '0.35rem',
          borderRadius: '12px',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          gap: '0.35rem'
        }}>
          <button
            onClick={() => setViewMode('team')}
            style={{
              padding: '0.55rem 1.25rem', fontSize: '0.82rem', fontWeight: viewMode === 'team' ? 800 : 600,
              borderRadius: '8px', border: 'none',
              backgroundColor: viewMode === 'team' ? '#f59e0b' : 'transparent',
              color: viewMode === 'team' ? '#000000' : '#cbd5e1',
              boxShadow: viewMode === 'team' ? '0 2px 10px rgba(245, 158, 11, 0.3)' : 'none',
              cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.4rem'
            }}
          >
            <Users size={15} color={viewMode === 'team' ? '#000000' : '#f59e0b'} />
            👥 Vista Grupal / Plantel
          </button>

          <button
            onClick={() => setViewMode('individual')}
            style={{
              padding: '0.55rem 1.25rem', fontSize: '0.82rem', fontWeight: viewMode === 'individual' ? 800 : 600,
              borderRadius: '8px', border: 'none',
              backgroundColor: viewMode === 'individual' ? '#f59e0b' : 'transparent',
              color: viewMode === 'individual' ? '#000000' : '#cbd5e1',
              boxShadow: viewMode === 'individual' ? '0 2px 10px rgba(245, 158, 11, 0.3)' : 'none',
              cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.4rem'
            }}
          >
            <User size={15} color={viewMode === 'individual' ? '#000000' : '#f59e0b'} />
            👤 Vista Individual
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VISTA INDIVIDUAL (SELECCIÓN POR JUGADOR + IA DE RECUPERACIÓN)             */}
      {/* ========================================================================= */}
      {viewMode === 'individual' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          
          {/* Player Selector Bar */}
          <div style={{
            backgroundColor: 'rgba(30, 41, 59, 0.45)',
            backdropFilter: 'blur(16px)',
            borderRadius: '16px',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            padding: '1.25rem 1.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '1rem', fontWeight: 900, color: '#f59e0b' }}>
                👤 Seleccionar Jugador / Atleta:
              </span>
              <select
                value={selectedPlayerId}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
                style={{
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '10px',
                  padding: '0.65rem 1.25rem',
                  fontSize: '0.92rem',
                  fontWeight: 800,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                {MOCK_ATHLETES_ROSTER.map(ath => (
                  <option key={ath.id} value={ath.id} style={{ background: '#1e293b', color: '#ffffff' }}>
                    {ath.name} ({ath.position})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>Posición:</span>
              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#ffffff', backgroundColor: 'rgba(255,255,255,0.06)', padding: '0.3rem 0.75rem', borderRadius: '8px' }}>
                {selectedAthlete.position}
              </span>
            </div>
          </div>

          {/* Individual Player Summary Header Card */}
          <div style={{
            backgroundColor: 'rgba(30, 41, 59, 0.55)',
            backdropFilter: 'blur(16px)',
            borderRadius: '20px',
            border: `1.5px solid ${selectedAthlete.readinessScore >= 80 ? '#10b981' : selectedAthlete.readinessScore >= 60 ? '#f59e0b' : '#ef4444'}`,
            padding: '2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1.5rem'
          }}>
            <div>
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Readiness Score de {selectedAthlete.name}
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', marginTop: '0.3rem' }}>
                <span style={{ fontSize: '3.6rem', fontWeight: 900, color: '#ffffff', lineHeight: 1 }}>
                  {selectedAthlete.readinessScore}
                </span>
                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#64748b' }}>/100</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', alignItems: 'flex-end' }}>
              <span style={{
                padding: '0.6rem 1.25rem', borderRadius: '12px', fontSize: '0.9rem', fontWeight: 800,
                backgroundColor: selectedAthlete.readinessScore >= 80 ? 'rgba(16,185,129,0.15)' : selectedAthlete.readinessScore >= 60 ? 'rgba(245,158,11,0.15)' : 'rgba(239,68,68,0.15)',
                color: selectedAthlete.readinessScore >= 80 ? '#34d399' : selectedAthlete.readinessScore >= 60 ? '#f59e0b' : '#f87171',
                border: `1px solid ${selectedAthlete.readinessScore >= 80 ? '#10b981' : selectedAthlete.readinessScore >= 60 ? '#f59e0b' : '#ef4444'}`
              }}>
                {selectedAthlete.readinessScore >= 80 ? '🟢 Listo para Entrenar al 100%' : selectedAthlete.readinessScore >= 60 ? '🟡 Carga Modulada' : '🔴 Recuperación Prioritaria'}
              </span>
              <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                Última actualización: Hoy (Hace 35 minutos)
              </span>
            </div>
          </div>

          {/* AI RECOVERY RECOMMENDATIONS CARD TAILORED TO ATHLETE STATE */}
          <div style={{
            backgroundColor: 'rgba(30, 41, 59, 0.45)',
            backdropFilter: 'blur(16px)',
            borderRadius: '20px',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            padding: '1.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'rgba(245,158,11,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}>
                <Sparkles size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#f59e0b' }}>
                  Recomendaciones de Recuperación por IA (Para {selectedAthlete.name})
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                  Protocolo personalizado según el estado psicofísico reportado hoy
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {athleteAiRecommendations.map((rec, idx) => (
                <div key={idx} style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.6)',
                  border: `1px solid ${rec.type === 'pain_alert' || rec.type === 'risk' ? 'rgba(239, 68, 68, 0.3)' : rec.type === 'moderate' ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`,
                  borderRadius: '14px',
                  padding: '1.1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>{rec.icon}</span>
                    <span style={{
                      fontSize: '0.88rem', fontWeight: 800,
                      color: rec.type === 'pain_alert' || rec.type === 'risk' ? '#f87171' : rec.type === 'moderate' ? '#f59e0b' : '#34d399'
                    }}>
                      {rec.title}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: '#cbd5e1', lineHeight: 1.45 }}>
                    {rec.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Individual Metrics Grid + Body Map "Zonas Afectadas" */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '1.5rem' }} className="responsive-dashboard-grid">
            
            {/* Left: Individual Scores Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1rem' }}>
              <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Sueño & Calidad</span>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: '#38bdf8', marginTop: '0.3rem' }}>{selectedAthlete.sleep} / 5</div>
                <span style={{ fontSize: '0.72rem', color: '#10b981' }}>+0.5h vs promedio semanal</span>
              </div>

              <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Fatiga Subjetiva</span>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: selectedAthlete.fatigue >= 4 ? '#f87171' : '#f59e0b', marginTop: '0.3rem' }}>{selectedAthlete.fatigue} / 5</div>
                <span style={{ fontSize: '0.72rem', color: selectedAthlete.fatigue >= 4 ? '#f87171' : '#10b981' }}>
                  {selectedAthlete.fatigue >= 4 ? '⚠ Fatiga Elevada' : 'Estable'}
                </span>
              </div>

              <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Dolor / Molestia</span>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: selectedAthlete.hasPain ? '#f87171' : '#34d399', marginTop: '0.3rem' }}>
                  {selectedAthlete.hasPain ? `${selectedAthlete.painIntensity}/10` : '0/10'}
                </div>
                <span style={{ fontSize: '0.72rem', color: selectedAthlete.hasPain ? '#f87171' : '#34d399' }}>
                  {selectedAthlete.hasPain ? `⚠️ ${selectedAthlete.painType}` : 'Sin dolor reportado'}
                </span>
              </div>

              <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.06)' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Predisposición 1-10</span>
                <div style={{ fontSize: '2rem', fontWeight: 900, color: '#a78bfa', marginTop: '0.3rem' }}>9 / 10</div>
                <span style={{ fontSize: '0.72rem', color: '#a78bfa' }}>Alta motivación</span>
              </div>
            </div>

            {/* Right: Individual Body Map Highlighting - "ZONAS AFECTADAS" */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', borderRadius: '20px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#f87171', textTransform: 'uppercase', width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                📍 Zonas Afectadas ({selectedAthlete.name})
              </span>

              <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '1rem', borderRadius: '14px', width: '100%', display: 'flex', justifyContent: 'center', border: '1px solid rgba(239, 68, 68, 0.3)' }}>
                <Body
                  data={selectedAthlete.hasPain && selectedAthlete.painRegion ? [{ slug: selectedAthlete.painRegion, intensity: 3 }] : []}
                  colors={['#ef4444', '#ef4444', '#ef4444']}
                  scale={0.85}
                />
              </div>

              {selectedAthlete.hasPain ? (
                <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239,68,68,0.4)', padding: '0.75rem 1rem', borderRadius: '10px', width: '100%', fontSize: '0.8rem', color: '#f87171', fontWeight: 800 }}>
                  ⚠️ Zona Afectada: {selectedAthlete.painType} en {selectedAthlete.painRegion} (Intensidad {selectedAthlete.painIntensity}/10 en Rojo)
                </div>
              ) : (
                <div style={{ backgroundColor: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16,185,129,0.3)', padding: '0.75rem 1rem', borderRadius: '10px', width: '100%', fontSize: '0.8rem', color: '#34d399', fontWeight: 700, textAlign: 'center' }}>
                  🟢 El atleta no presenta zonas afectadas registradas hoy.
                </div>
              )}
            </div>

          </div>

          {/* Individual 30-Day Trend Chart */}
          <div style={{
            backgroundColor: 'rgba(30, 41, 59, 0.45)',
            backdropFilter: 'blur(16px)',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            padding: '1.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#f8fafc' }}>
                  📈 Histórico de Readiness de {selectedAthlete.name} (Últimos 30 Días)
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Tendencia individual de recuperación y sueño</span>
              </div>
            </div>

            <div style={{ width: '100%', height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={filteredTrendsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorReadinessInd" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem' }} />
                  <Area type="monotone" dataKey="readiness" name="Readiness Score" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorReadinessInd)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* VISTA GRUPAL / PLANTEL COMPLETO                                           */}
      {/* ========================================================================= */}
      {viewMode === 'team' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          
          {/* TOP 6 KPI CARDS (Readiness, Sueño, Fatiga, Dolor, Ánimo, Energía) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            
            {/* Card 1: Readiness */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Readiness Score Promedio</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 900, color: '#10b981' }}>87</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/100</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '0.2rem' }}>
                <TrendingUp size={12} /> +4 ptos vs ayer
              </div>
            </div>

            {/* Card 2: Sueño */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Sueño Promedio</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 900, color: '#38bdf8' }}>4.0</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/5</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#38bdf8', fontWeight: 700, marginTop: '0.2rem' }}>
                <TrendingUp size={12} /> +0.5 vs ayer (7.8 hrs)
              </div>
            </div>

            {/* Card 3: Fatiga */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Fatiga Promedio</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 900, color: '#f59e0b' }}>2.0</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/5</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '0.2rem' }}>
                <TrendingDown size={12} /> -0.3 (Estable)
              </div>
            </div>

            {/* Card 4: Dolor */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Índice de Dolor</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 900, color: '#10b981' }}>0.0</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/10</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '0.2rem' }}>
                <CheckCircle2 size={12} /> Sin dolor severo
              </div>
            </div>

            {/* Card 5: Estado de Ánimo */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Estado de Ánimo</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 900, color: '#a78bfa' }}>4.2</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/5</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#a78bfa', fontWeight: 700, marginTop: '0.2rem' }}>
                <TrendingUp size={12} /> Motivación Alta
              </div>
            </div>

            {/* Card 6: Energía */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Nivel de Energía</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 900, color: '#38bdf8' }}>4.0</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/5</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#38bdf8', fontWeight: 700, marginTop: '0.2rem' }}>
                <BatteryCharging size={12} /> Nivel Óptimo
              </div>
            </div>

          </div>

          {/* TREND CHART CONTAINER WITH FILTERS */}
          <div style={{
            backgroundColor: 'rgba(30, 41, 59, 0.45)',
            backdropFilter: 'blur(16px)',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            padding: '1.75rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.25rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#f8fafc' }}>
                  📈 Tendencia de Carga & Readiness (Últimos 30 Días)
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Evolución longitudinal de variables psicofísicas del plantel</span>
              </div>

              {/* Filters 7d / 30d / Temporada */}
              <div style={{ display: 'flex', backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '0.25rem', borderRadius: '10px', gap: '0.2rem', border: '1px solid rgba(255,255,255,0.06)' }}>
                {(['7d', '30d', 'season'] as const).map(range => (
                  <button
                    key={range}
                    onClick={() => setTrendRange(range)}
                    style={{
                      padding: '0.35rem 0.85rem', fontSize: '0.78rem',
                      fontWeight: trendRange === range ? 800 : 600,
                      borderRadius: '7px', border: 'none',
                      backgroundColor: trendRange === range ? '#f59e0b' : 'transparent',
                      color: trendRange === range ? '#000000' : '#94a3b8',
                      cursor: 'pointer'
                    }}
                  >
                    {range === '7d' ? '7 Días' : range === '30d' ? '30 Días' : 'Temporada'}
                  </button>
                ))}
              </div>
            </div>

            {/* Recharts Area Chart */}
            <div style={{ width: '100%', height: '320px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={filteredTrendsData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorReadiness" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorSleep" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} domain={[0, 100]} />
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem' }} />
                  <Legend wrapperStyle={{ fontSize: '0.78rem', paddingTop: '10px' }} />
                  <Area type="monotone" dataKey="readiness" name="Readiness Score" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorReadiness)" />
                  <Area type="monotone" dataKey="sleep" name="Sueño (x20)" stroke="#38bdf8" strokeWidth={2} fillOpacity={1} fill="url(#colorSleep)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* STAFF AI INSIGHTS BANNER */}
          <div style={{
            backgroundColor: 'rgba(30, 41, 59, 0.45)',
            backdropFilter: 'blur(16px)',
            borderRadius: '20px',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            padding: '1.75rem',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div style={{ width: '38px', height: '38px', borderRadius: '10px', backgroundColor: 'rgba(245,158,11,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}>
                <Sparkles size={22} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#f59e0b' }}>Inteligencia Artificial para el Staff</h3>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Resumen diagnóstico automático del plantel hoy</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {[
                { title: '⚠️ Alta Fatiga', desc: 'Tres jugadores (M. Rossi, J. C. Mallía, T. Lavanini) presentan fatiga mayor a 4.' },
                { title: '📉 Calidad de Sueño', desc: 'La calidad de descanso del plantel disminuyó un 12% en los últimos 3 días.' },
                { title: '🩺 Molestia Reportada', desc: 'Dos atletas reportaron nueva molestia localizada en isquiotibiales y rodilla.' },
                { title: '📈 Nivel de Recuperación', desc: 'El Readiness general del Plantel Superior mejoró 6% respecto a la semana pasada.' }
              ].map((ins, idx) => (
                <div key={idx} style={{ backgroundColor: 'rgba(15, 23, 42, 0.5)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b' }}>{ins.title}</span>
                  <span style={{ fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.4 }}>{ins.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* TEAM WELLNESS METRICS & RISK ALERTS GRID */}
          <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 1.2fr', gap: '1.5rem' }} className="responsive-dashboard-grid">
            
            {/* Left: Roster Table */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', borderRadius: '20px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#f8fafc' }}>
                    🟢 Semáforo de Estado del Plantel ({MOCK_ATHLETES_ROSTER.length} Atletas)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Hacé click en cualquier jugador para ver su perfil e IA individual</span>
                </div>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#94a3b8' }}>
                      <th style={{ padding: '0.75rem 1rem' }}>Jugador</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Posición</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Readiness</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Sueño</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Fatiga</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Dolor</th>
                      <th style={{ padding: '0.75rem 1rem' }}>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {MOCK_ATHLETES_ROSTER.map(ath => {
                      return (
                        <tr
                          key={ath.id}
                          onClick={() => {
                            setSelectedPlayerId(ath.id);
                            setViewMode('individual');
                          }}
                          style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', cursor: 'pointer' }}
                        >
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#f59e0b' }}>{ath.name}</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#94a3b8' }}>{ath.position}</td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 900, color: ath.readinessScore >= 80 ? '#34d399' : ath.readinessScore >= 60 ? '#f59e0b' : '#f87171' }}>
                            {ath.readinessScore} /100
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: '#cbd5e1' }}>{ath.sleep}/5</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#cbd5e1' }}>{ath.fatigue}/5</td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            {ath.hasPain ? (
                              <span style={{ color: '#f87171', fontWeight: 800 }}>⚠️ {ath.painType} ({ath.painIntensity}/10)</span>
                            ) : (
                              <span style={{ color: '#34d399', fontWeight: 700 }}>Sin dolor</span>
                            )}
                          </td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            <span style={{
                              padding: '0.2rem 0.6rem', borderRadius: '12px', fontSize: '0.72rem', fontWeight: 800,
                              backgroundColor: ath.riskStatus === 'optimal' ? 'rgba(16,185,129,0.15)' : ath.riskStatus === 'moderate' ? 'rgba(245,158,11,0.15)' : 'rgba(239,68,68,0.15)',
                              color: ath.riskStatus === 'optimal' ? '#34d399' : ath.riskStatus === 'moderate' ? '#f59e0b' : '#f87171'
                            }}>
                              {ath.riskStatus === 'optimal' ? '🟢 Listo' : ath.riskStatus === 'moderate' ? '🟡 Precaución' : '🔴 Riesgo / Restringido'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right: Automated Risk Alerts Widget */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', borderRadius: '20px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.75rem' }}>
                <ShieldAlert size={20} color="#f87171" />
                <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#f8fafc' }}>Alertas de Riesgo</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { title: 'Alta Fatiga Acumulada', text: 'Mateo Rossi reporta 4/5 de fatiga consecutiva.', color: '#f59e0b' },
                  { title: 'Sueño Deficiente', text: 'Juan Cruz Mallía durmió < 5 horas anoche.', color: '#f87171' },
                  { title: 'Nueva Molestia en Rodilla', text: 'Juan Cruz Mallía reportó inflamación grado 8/10.', color: '#f87171' },
                  { title: 'Riesgo de Sobrecarga', text: 'Tomás Lavanini suma 3 días con fatiga en aumento.', color: '#f59e0b' }
                ].map((alt, idx) => (
                  <div key={idx} style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.6)', borderLeft: `3px solid ${alt.color}`,
                    padding: '0.85rem 1rem', borderRadius: '10px', display: 'flex', flexDirection: 'column', gap: '0.2rem'
                  }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, color: alt.color }}>{alt.title}</span>
                    <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>{alt.text}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}

export default WellnessDashboard;
