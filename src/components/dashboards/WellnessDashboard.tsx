import React, { useState, useMemo } from 'react';
import { 
  HeartPulse, Sparkles, TrendingUp, TrendingDown, CheckCircle2, 
  BatteryCharging, ShieldAlert, Activity, User, Users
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
        title: 'Estado óptimo de rendimiento',
        desc: `${ath.name} presenta un Readiness de ${ath.readinessScore}/100. Se recomienda completar la sesión principal al 100% de intensidad.`
      });
      recs.push({
        type: 'hydration',
        icon: '💧',
        title: 'Plan de hidratación estándar',
        desc: 'Ingesta de 2.5L de líquidos + sales de rehidratación isotónica pre-entreno.'
      });
      recs.push({
        type: 'prevention',
        icon: '🧘',
        title: 'Prevención activa',
        desc: '10 minutos de movilidad articular dinámica pre-competitiva.'
      });
    } else if (ath.readinessScore >= 60) {
      recs.push({
        type: 'moderate',
        icon: '🟡',
        title: 'Modulación de carga sugerida',
        desc: `${ath.name} registra fatiga moderada. Reducir el volumen de sprints máxima velocidad a un 85%.`
      });
      recs.push({
        type: 'contrast',
        icon: '⚡',
        title: 'Contraste térmico post-sesión',
        desc: '15 minutos de inmersión en agua fría / crioterapia a 10°C para reducir sobrecarga metabólica.'
      });
      recs.push({
        type: 'sleep',
        icon: '💤',
        title: 'Higiene del sueño prioritaria',
        desc: 'Suplementar con bisglicinato de magnesio y descanso sin pantallas 1h antes de dormir.'
      });
    } else {
      recs.push({
        type: 'risk',
        icon: '🔴',
        title: 'Protocolo de recuperación prioritaria',
        desc: `Readiness crítico (${ath.readinessScore}/100). Restringir cargas de contacto e impacto elevado.`
      });
      recs.push({
        type: 'medical',
        icon: '🩺',
        title: 'Evaluación kinésica obligatoria',
        desc: `Presentarse con el staff médico antes del ingreso al campo para revisión de zonas afectadas.`
      });
      recs.push({
        type: 'active_recovery',
        icon: '🚴',
        title: 'Carga sustituida / regenerativo',
        desc: 'Reemplazar sesión de campo por 30 mins de ciclismo regenerativo de bajo impacto en zona 1.'
      });
    }

    if (ath.hasPain) {
      recs.unshift({
        type: 'pain_alert',
        icon: '🚨',
        title: `Atención médica por ${ath.painType || 'molestia'}`,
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
            width: '40px', height: '40px', borderRadius: '10px',
            backgroundColor: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b'
          }}>
            <HeartPulse size={20} />
          </div>
          <div>
            <h1 className="text-h1" style={{ margin: 0 }}>
              Wellness & Predisposición
            </h1>
            <p className="text-secondary" style={{ margin: '0.2rem 0 0', color: '#64748b' }}>
              Análisis de predisposición física, zonas afectadas y recomendaciones IA a nivel grupal e individual.
            </p>
          </div>
        </div>

        {/* View Mode Switcher: Grupal vs Individual */}
        <div style={{
          display: 'flex',
          backgroundColor: 'rgba(30, 41, 59, 0.6)',
          padding: '0.3rem',
          borderRadius: '10px',
          border: '1px solid rgba(255, 255, 255, 0.06)',
          gap: '0.3rem'
        }}>
          <button
            onClick={() => setViewMode('team')}
            className="text-secondary"
            style={{
              padding: '0.5rem 1.1rem', fontSize: '13px', fontWeight: viewMode === 'team' ? 500 : 400,
              borderRadius: '7px', border: 'none',
              backgroundColor: viewMode === 'team' ? '#f59e0b' : 'transparent',
              color: viewMode === 'team' ? '#000000' : '#94a3b8',
              cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.4rem'
            }}
          >
            <Users size={14} color={viewMode === 'team' ? '#000000' : '#f59e0b'} />
            Vista grupal / plantel
          </button>

          <button
            onClick={() => setViewMode('individual')}
            className="text-secondary"
            style={{
              padding: '0.5rem 1.1rem', fontSize: '13px', fontWeight: viewMode === 'individual' ? 500 : 400,
              borderRadius: '7px', border: 'none',
              backgroundColor: viewMode === 'individual' ? '#f59e0b' : 'transparent',
              color: viewMode === 'individual' ? '#000000' : '#94a3b8',
              cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.4rem'
            }}
          >
            <User size={14} color={viewMode === 'individual' ? '#000000' : '#f59e0b'} />
            Vista individual
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VISTA INDIVIDUAL (SELECCIÓN POR JUGADOR + IA DE RECUPERACIÓN)             */}
      {/* ========================================================================= */}
      {viewMode === 'individual' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          
          {/* Player Selector Bar */}
          <div className="card" style={{
            padding: '1.25rem 1.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
            borderColor: 'rgba(245, 158, 11, 0.25)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span className="text-secondary" style={{ color: '#f59e0b', fontWeight: 500 }}>
                Seleccionar atleta:
              </span>
              <select
                value={selectedPlayerId}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
                className="text-body"
                style={{
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '8px',
                  padding: '0.5rem 1rem',
                  fontWeight: 500,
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="text-caption">Posición:</span>
              <span className="text-secondary" style={{ color: '#ffffff', backgroundColor: 'rgba(255,255,255,0.06)', padding: '0.25rem 0.65rem', borderRadius: '6px', fontWeight: 500 }}>
                {selectedAthlete.position}
              </span>
            </div>
          </div>

          {/* Individual Player Summary Header Card */}
          <div className="card" style={{
            borderLeft: `4px solid ${selectedAthlete.readinessScore >= 80 ? '#10b981' : selectedAthlete.readinessScore >= 60 ? '#f59e0b' : '#ef4444'}`,
            padding: '1.75rem 2rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1.5rem'
          }}>
            <div>
              <h1 className="text-display" style={{ margin: 0, fontSize: '32px', fontWeight: 700 }}>
                {selectedAthlete.name}
              </h1>
              <div className="text-secondary" style={{ marginTop: '0.2rem', color: '#64748b' }}>
                Actualizado hoy a las 08:30 HS • Readiness Score de Atleta
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                <span className="text-small-label">Readiness Index</span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.2rem' }}>
                  <span className="metric-large tabular-nums" style={{ fontSize: '40px', color: selectedAthlete.readinessScore >= 80 ? '#34d399' : selectedAthlete.readinessScore >= 60 ? '#f59e0b' : '#f87171' }}>
                    {selectedAthlete.readinessScore}
                  </span>
                  <span className="text-caption" style={{ color: '#64748b' }}>/100</span>
                </div>
              </div>

              <span className="text-secondary" style={{
                padding: '0.45rem 1rem', borderRadius: '8px', fontWeight: 500,
                backgroundColor: selectedAthlete.readinessScore >= 80 ? 'rgba(16,185,129,0.12)' : selectedAthlete.readinessScore >= 60 ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)',
                color: selectedAthlete.readinessScore >= 80 ? '#34d399' : selectedAthlete.readinessScore >= 60 ? '#f59e0b' : '#f87171',
                border: `1px solid ${selectedAthlete.readinessScore >= 80 ? 'rgba(16,185,129,0.25)' : selectedAthlete.readinessScore >= 60 ? 'rgba(245,158,11,0.25)' : 'rgba(239,68,68,0.25)'}`
              }}>
                {selectedAthlete.readinessScore >= 80 ? '🟢 Listo para entrenar' : selectedAthlete.readinessScore >= 60 ? '🟡 Carga modulada' : '🔴 Recuperación prioritaria'}
              </span>
            </div>
          </div>

          {/* AI RECOVERY RECOMMENDATIONS CARD TAILORED TO ATHLETE STATE */}
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Sparkles size={18} color="#f59e0b" />
              <div>
                <h3 className="text-card-title" style={{ margin: 0 }}>
                  Recomendaciones de recuperación por IA (para {selectedAthlete.name})
                </h3>
                <span className="text-secondary" style={{ color: '#64748b' }}>
                  Protocolo personalizado según el estado psicofísico reportado hoy
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {athleteAiRecommendations.map((rec, idx) => (
                <div key={idx} style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.5)',
                  border: `1px solid ${rec.type === 'pain_alert' || rec.type === 'risk' ? 'rgba(239, 68, 68, 0.25)' : rec.type === 'moderate' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(255, 255, 255, 0.05)'}`,
                  borderRadius: '10px',
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1rem' }}>{rec.icon}</span>
                    <span className="text-secondary" style={{
                      fontWeight: 600,
                      color: rec.type === 'pain_alert' || rec.type === 'risk' ? '#f87171' : rec.type === 'moderate' ? '#f59e0b' : '#34d399'
                    }}>
                      {rec.title}
                    </span>
                  </div>
                  <p className="text-secondary" style={{ margin: 0, color: '#94a3b8' }}>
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
              <div className="card" style={{ padding: '1.25rem' }}>
                <span className="text-small-label">Sueño & calidad</span>
                <div className="metric-large tabular-nums" style={{ fontSize: '32px', color: '#38bdf8', marginTop: '0.3rem' }}>{selectedAthlete.sleep} / 5</div>
                <span className="text-caption" style={{ color: '#34d399' }}>+0.5h vs promedio semanal</span>
              </div>

              <div className="card" style={{ padding: '1.25rem' }}>
                <span className="text-small-label">Fatiga subjetiva</span>
                <div className="metric-large tabular-nums" style={{ fontSize: '32px', color: selectedAthlete.fatigue >= 4 ? '#f87171' : '#f59e0b', marginTop: '0.3rem' }}>{selectedAthlete.fatigue} / 5</div>
                <span className="text-caption" style={{ color: selectedAthlete.fatigue >= 4 ? '#f87171' : '#34d399' }}>
                  {selectedAthlete.fatigue >= 4 ? 'Fatiga elevada' : 'Estable'}
                </span>
              </div>

              <div className="card" style={{ padding: '1.25rem' }}>
                <span className="text-small-label">Dolor / molestia</span>
                <div className="metric-large tabular-nums" style={{ fontSize: '32px', color: selectedAthlete.hasPain ? '#f87171' : '#34d399', marginTop: '0.3rem' }}>
                  {selectedAthlete.hasPain ? `${selectedAthlete.painIntensity}/10` : '0/10'}
                </div>
                <span className="text-caption" style={{ color: selectedAthlete.hasPain ? '#f87171' : '#34d399' }}>
                  {selectedAthlete.hasPain ? `${selectedAthlete.painType}` : 'Sin dolor reportado'}
                </span>
              </div>

              <div className="card" style={{ padding: '1.25rem' }}>
                <span className="text-small-label">Predisposición 1-10</span>
                <div className="metric-large tabular-nums" style={{ fontSize: '32px', color: '#a78bfa', marginTop: '0.3rem' }}>9 / 10</div>
                <span className="text-caption" style={{ color: '#a78bfa' }}>Alta motivación</span>
              </div>
            </div>

            {/* Right: Individual Body Map Highlighting - "ZONAS AFECTADAS" */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center' }}>
              <span className="text-small-label" style={{ color: '#f87171', width: '100%' }}>
                📍 Zonas afectadas ({selectedAthlete.name})
              </span>

              <div style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '1rem', borderRadius: '12px', width: '100%', display: 'flex', justifyContent: 'center', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                <Body
                  data={selectedAthlete.hasPain && selectedAthlete.painRegion ? [{ slug: selectedAthlete.painRegion, intensity: 3 }] : []}
                  colors={['#ef4444', '#ef4444', '#ef4444']}
                  scale={0.85}
                />
              </div>

              {selectedAthlete.hasPain ? (
                <div className="text-secondary" style={{ backgroundColor: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239,68,68,0.3)', padding: '0.65rem 0.85rem', borderRadius: '8px', width: '100%', color: '#f87171', fontWeight: 500 }}>
                  ⚠️ Zona afectada: {selectedAthlete.painType} en {selectedAthlete.painRegion} (Intensidad {selectedAthlete.painIntensity}/10)
                </div>
              ) : (
                <div className="text-secondary" style={{ backgroundColor: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16,185,129,0.2)', padding: '0.65rem 0.85rem', borderRadius: '8px', width: '100%', color: '#34d399', textAlign: 'center' }}>
                  Sin zonas afectadas registradas hoy.
                </div>
              )}
            </div>

          </div>

          {/* Individual 30-Day Trend Chart */}
          <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <h3 className="text-card-title" style={{ margin: 0 }}>
                Histórico de Readiness de {selectedAthlete.name} (últimos 30 días)
              </h3>
              <span className="text-secondary" style={{ color: '#64748b' }}>Tendencia individual de recuperación y descanso</span>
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
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '13px' }} />
                  <Area type="monotone" dataKey="readiness" name="Readiness Score" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReadinessInd)" />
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
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="text-small-label">Readiness promedio</span>
              <div className="metric-large tabular-nums" style={{ color: '#10b981' }}>87 <span className="text-caption" style={{ color: '#64748b', fontSize: '13px' }}>/100</span></div>
              <div className="text-caption" style={{ color: '#34d399', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <TrendingUp size={12} /> +4 ptos vs ayer
              </div>
            </div>

            {/* Card 2: Sueño */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="text-small-label">Sueño promedio</span>
              <div className="metric-large tabular-nums" style={{ color: '#38bdf8' }}>4.0 <span className="text-caption" style={{ color: '#64748b', fontSize: '13px' }}>/5</span></div>
              <div className="text-caption" style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <TrendingUp size={12} /> +0.5 vs ayer (7.8h)
              </div>
            </div>

            {/* Card 3: Fatiga */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="text-small-label">Fatiga promedio</span>
              <div className="metric-large tabular-nums" style={{ color: '#f59e0b' }}>2.0 <span className="text-caption" style={{ color: '#64748b', fontSize: '13px' }}>/5</span></div>
              <div className="text-caption" style={{ color: '#34d399', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <TrendingDown size={12} /> -0.3 (Estable)
              </div>
            </div>

            {/* Card 4: Dolor */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="text-small-label">Índice de dolor</span>
              <div className="metric-large tabular-nums" style={{ color: '#10b981' }}>0.0 <span className="text-caption" style={{ color: '#64748b', fontSize: '13px' }}>/10</span></div>
              <div className="text-caption" style={{ color: '#34d399', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <CheckCircle2 size={12} /> Sin dolor severo
              </div>
            </div>

            {/* Card 5: Estado de Ánimo */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="text-small-label">Estado de ánimo</span>
              <div className="metric-large tabular-nums" style={{ color: '#a78bfa' }}>4.2 <span className="text-caption" style={{ color: '#64748b', fontSize: '13px' }}>/5</span></div>
              <div className="text-caption" style={{ color: '#a78bfa', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <TrendingUp size={12} /> Motivación alta
              </div>
            </div>

            {/* Card 6: Energía */}
            <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="text-small-label">Nivel de energía</span>
              <div className="metric-large tabular-nums" style={{ color: '#38bdf8' }}>4.0 <span className="text-caption" style={{ color: '#64748b', fontSize: '13px' }}>/5</span></div>
              <div className="text-caption" style={{ color: '#38bdf8', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <BatteryCharging size={12} /> Nivel óptimo
              </div>
            </div>

          </div>

          {/* TREND CHART CONTAINER WITH FILTERS */}
          <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h3 className="text-card-title" style={{ margin: 0 }}>
                  Tendencia de carga & readiness (últimos 30 días)
                </h3>
                <span className="text-secondary" style={{ color: '#64748b' }}>Evolución longitudinal de variables psicofísicas del plantel</span>
              </div>

              {/* Filters 7d / 30d / Temporada */}
              <div style={{ display: 'flex', backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '0.25rem', borderRadius: '8px', gap: '0.2rem', border: '1px solid rgba(255,255,255,0.06)' }}>
                {(['7d', '30d', 'season'] as const).map(range => (
                  <button
                    key={range}
                    onClick={() => setTrendRange(range)}
                    className="text-caption"
                    style={{
                      padding: '0.3rem 0.75rem',
                      fontWeight: trendRange === range ? 500 : 400,
                      borderRadius: '6px', border: 'none',
                      backgroundColor: trendRange === range ? '#f59e0b' : 'transparent',
                      color: trendRange === range ? '#000000' : '#94a3b8',
                      cursor: 'pointer'
                    }}
                  >
                    {range === '7d' ? '7 días' : range === '30d' ? '30 días' : 'Temporada'}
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
                  <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderRadius: '10px', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', fontSize: '13px' }} />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                  <Area type="monotone" dataKey="readiness" name="Readiness Score" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorReadiness)" />
                  <Area type="monotone" dataKey="sleep" name="Sueño (x20)" stroke="#38bdf8" strokeWidth={2} fillOpacity={1} fill="url(#colorSleep)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* STAFF AI INSIGHTS BANNER */}
          <div className="card" style={{ borderColor: 'rgba(245, 158, 11, 0.2)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Sparkles size={18} color="#f59e0b" />
              <div>
                <h3 className="text-card-title" style={{ margin: 0, color: '#f59e0b' }}>Inteligencia artificial para el staff</h3>
                <span className="text-secondary" style={{ color: '#64748b' }}>Resumen diagnóstico automático del plantel hoy</span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {[
                { title: 'Alta fatiga acumulada', desc: 'Tres jugadores (M. Rossi, J. C. Mallía, T. Lavanini) presentan fatiga mayor a 4.' },
                { title: 'Calidad de sueño', desc: 'La calidad de descanso del plantel disminuyó un 12% en los últimos 3 días.' },
                { title: 'Molestia reportada', desc: 'Dos atletas reportaron nueva molestia localizada en isquiotibiales y rodilla.' },
                { title: 'Nivel de recuperación', desc: 'El Readiness general del Plantel Superior mejoró 6% respecto a la semana pasada.' }
              ].map((ins, idx) => (
                <div key={idx} style={{ backgroundColor: 'rgba(15, 23, 42, 0.5)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '10px', padding: '0.85rem 1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <span className="text-secondary" style={{ fontWeight: 600, color: '#f59e0b' }}>{ins.title}</span>
                  <span className="text-secondary" style={{ color: '#94a3b8' }}>{ins.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* TEAM WELLNESS METRICS & RISK ALERTS GRID */}
          <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 1.2fr', gap: '1.5rem' }} className="responsive-dashboard-grid">
            
            {/* Left: Roster Table */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <h3 className="text-card-title" style={{ margin: 0 }}>
                  Semáforo de estado del plantel ({MOCK_ATHLETES_ROSTER.length} atletas)
                </h3>
                <span className="text-secondary" style={{ color: '#64748b' }}>Hacé click en cualquier jugador para ver su perfil e IA individual</span>
              </div>

              <div style={{ overflowX: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Jugador</th>
                      <th>Posición</th>
                      <th>Readiness</th>
                      <th>Sueño</th>
                      <th>Fatiga</th>
                      <th>Dolor</th>
                      <th>Estado</th>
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
                          style={{ cursor: 'pointer' }}
                        >
                          <td style={{ fontWeight: 500, color: '#f59e0b' }}>{ath.name}</td>
                          <td style={{ color: '#94a3b8' }}>{ath.position}</td>
                          <td className="tabular-nums" style={{ fontWeight: 600, color: ath.readinessScore >= 80 ? '#34d399' : ath.readinessScore >= 60 ? '#f59e0b' : '#f87171' }}>
                            {ath.readinessScore} /100
                          </td>
                          <td className="tabular-nums">{ath.sleep}/5</td>
                          <td className="tabular-nums">{ath.fatigue}/5</td>
                          <td>
                            {ath.hasPain ? (
                              <span style={{ color: '#f87171', fontWeight: 500 }}>⚠️ {ath.painType} ({ath.painIntensity}/10)</span>
                            ) : (
                              <span style={{ color: '#34d399' }}>Sin dolor</span>
                            )}
                          </td>
                          <td>
                            <span style={{
                              padding: '0.25rem 0.65rem', borderRadius: '6px', fontSize: '11px', fontWeight: 500,
                              backgroundColor: ath.riskStatus === 'optimal' ? 'rgba(16,185,129,0.12)' : ath.riskStatus === 'moderate' ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)',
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
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.75rem' }}>
                <ShieldAlert size={18} color="#f87171" />
                <h3 className="text-card-title" style={{ margin: 0 }}>Alertas de riesgo</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { title: 'Alta fatiga acumulada', text: 'Mateo Rossi reporta 4/5 de fatiga consecutiva.', color: '#f59e0b' },
                  { title: 'Sueño deficiente', text: 'Juan Cruz Mallía durmió < 5 horas anoche.', color: '#f87171' },
                  { title: 'Nueva molestia en rodilla', text: 'Juan Cruz Mallía reportó inflamación grado 8/10.', color: '#f87171' },
                  { title: 'Riesgo de sobrecarga', text: 'Tomás Lavanini suma 3 días con fatiga en aumento.', color: '#f59e0b' }
                ].map((alt, idx) => (
                  <div key={idx} style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.6)', borderLeft: `3px solid ${alt.color}`,
                    padding: '0.75rem 0.9rem', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '0.2rem'
                  }}>
                    <span className="text-secondary" style={{ fontWeight: 500, color: alt.color }}>{alt.title}</span>
                    <span className="text-caption" style={{ color: '#cbd5e1' }}>{alt.text}</span>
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
