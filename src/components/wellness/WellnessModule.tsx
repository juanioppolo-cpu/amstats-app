import React, { useState, useMemo, useEffect } from 'react';
import { 
  Sparkles, HeartPulse, Moon, Zap, Smile, ShieldAlert, CheckCircle2, 
  AlertCircle, ChevronRight, Activity, TrendingUp, TrendingDown, Users, 
  UserCheck, AlertTriangle, ArrowRight, RefreshCw, BarChart2, Filter, Info,
  Flame, BatteryCharging, Droplets, Dumbbell, Stethoscope, ChevronDown, Check
} from 'lucide-react';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend 
} from 'recharts';
import Body from '@mjcdev/react-body-highlighter';
import type { Slug } from '@mjcdev/react-body-highlighter';
import { toast } from 'sonner';

// --- TYPES & INTERFACES ---
export interface WellnessSubmission {
  id: string;
  date: string;
  athleteId: string;
  athleteName: string;
  sleep: number; // 1-5
  fatigue: number; // 1-5
  hasPain: boolean;
  painIntensity?: number; // 0-10
  painType?: 'Rigidez' | 'Dolor' | 'Inflamación' | 'Contractura';
  painRegion?: Slug;
  mood: number; // 1-5
  energy: number; // 1-5
  availability: number; // 1-10
  comments?: string;
  readinessScore: number; // 0-100
}

interface TeamMemberWellness {
  id: string;
  name: string;
  role: string;
  position: string;
  avatarUrl?: string;
  lastCheckin?: WellnessSubmission;
  riskStatus: 'optimal' | 'moderate' | 'high_risk';
}

// --- MOCK SEED DATA FOR TRENDS & STAFF DASHBOARD ---
const MOCK_ATHLETES_ROSTER: TeamMemberWellness[] = [
  {
    id: 'ath-1',
    name: 'Santiago Gómez',
    role: 'Jugador',
    position: 'Pilar Derecho',
    riskStatus: 'optimal',
    lastCheckin: {
      id: 'sub-1', date: new Date().toISOString().split('T')[0], athleteId: 'ath-1', athleteName: 'Santiago Gómez',
      sleep: 4, fatigue: 2, hasPain: false, mood: 4, energy: 4, availability: 9, readinessScore: 88
    }
  },
  {
    id: 'ath-2',
    name: 'Mateo Rossi',
    role: 'Jugador',
    position: 'Medio Scrum',
    riskStatus: 'moderate',
    lastCheckin: {
      id: 'sub-2', date: new Date().toISOString().split('T')[0], athleteId: 'ath-2', athleteName: 'Mateo Rossi',
      sleep: 2, fatigue: 4, hasPain: true, painIntensity: 6, painType: 'Contractura', painRegion: 'hamstring', mood: 3, energy: 2, availability: 6, readinessScore: 62
    }
  },
  {
    id: 'ath-3',
    name: 'Juan Cruz Mallía',
    role: 'Jugador',
    position: 'Apertura',
    riskStatus: 'high_risk',
    lastCheckin: {
      id: 'sub-3', date: new Date().toISOString().split('T')[0], athleteId: 'ath-3', athleteName: 'Juan Cruz Mallía',
      sleep: 1, fatigue: 5, hasPain: true, painIntensity: 8, painType: 'Inflamación', painRegion: 'knees', mood: 2, energy: 2, availability: 4, readinessScore: 45
    }
  },
  {
    id: 'ath-4',
    name: 'Agustín Creevy',
    role: 'Jugador',
    position: 'Hooker',
    riskStatus: 'optimal',
    lastCheckin: {
      id: 'sub-4', date: new Date().toISOString().split('T')[0], athleteId: 'ath-4', athleteName: 'Agustín Creevy',
      sleep: 5, fatigue: 1, hasPain: false, mood: 5, energy: 5, availability: 10, readinessScore: 95
    }
  },
  {
    id: 'ath-5',
    name: 'Tomás Lavanini',
    role: 'Jugador',
    position: 'Segunda Línea',
    riskStatus: 'moderate',
    lastCheckin: {
      id: 'sub-5', date: new Date().toISOString().split('T')[0], athleteId: 'ath-5', athleteName: 'Tomás Lavanini',
      sleep: 3, fatigue: 3, hasPain: true, painIntensity: 4, painType: 'Rigidez', painRegion: 'lower-back', mood: 3, energy: 3, availability: 7, readinessScore: 71
    }
  }
];

// Generate 30 days of mock trend data
const generate30DayTrends = () => {
  const data = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' });
    
    // Simulate realistic fluctuations
    const sleep = Number((3.5 + Math.sin(i * 0.5) * 0.8 + Math.random() * 0.5).toFixed(1));
    const fatigue = Number((2.8 + Math.cos(i * 0.4) * 0.7 + Math.random() * 0.4).toFixed(1));
    const mood = Number((3.8 + Math.sin(i * 0.3) * 0.6).toFixed(1));
    const energy = Number((3.6 + Math.cos(i * 0.5) * 0.7).toFixed(1));
    const pain = Number((1.5 + (i % 7 === 0 ? 2 : 0) + Math.random() * 0.5).toFixed(1));
    
    // Readiness formula: (sleep*15) + ((6-fatigue)*12) + (mood*10) + (energy*10) - (pain*5)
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

// --- MAIN WELLNESS MODULE ---
export function WellnessModule() {
  const [activeTab, setActiveTab] = useState<'checkin' | 'dashboard' | 'team'>('checkin');

  // --- CHECK-IN FORM STATES ---
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [sleepScore, setSleepScore] = useState<number | null>(4);
  const [fatigueScore, setFatigueScore] = useState<number | null>(2);
  
  // Pain states
  const [hasPain, setHasPain] = useState<boolean | null>(false);
  const [selectedPainRegion, setSelectedPainRegion] = useState<Slug | null>('hamstring');
  const [painIntensity, setPainIntensity] = useState<number>(3);
  const [painType, setPainType] = useState<'Rigidez' | 'Dolor' | 'Inflamación' | 'Contractura'>('Rigidez');

  const [moodScore, setMoodScore] = useState<number | null>(4);
  const [energyScore, setEnergyScore] = useState<number | null>(4);
  const [availabilityScore, setAvailabilityScore] = useState<number>(9);
  const [comments, setComments] = useState<string>('');

  // Submit Result State
  const [submittedCheckin, setSubmittedCheckin] = useState<WellnessSubmission | null>(null);

  // --- DASHBOARD FILTER STATES ---
  const [trendRange, setTrendRange] = useState<'7d' | '30d' | 'season'>('30d');

  // Calculate readiness score dynamically (0 to 100)
  const calculatedReadiness = useMemo(() => {
    const s = sleepScore || 3;
    const f = fatigueScore || 3;
    const p = hasPain ? (painIntensity || 5) : 0;
    const m = moodScore || 3;
    const e = energyScore || 3;
    const a = availabilityScore || 8;

    // Formula weighted for elite sports performance
    const score = Math.round(
      (s * 7) + 
      ((6 - f) * 6) + 
      (m * 3) + 
      (e * 4) + 
      (a * 3) - 
      (p * 2.5)
    );
    return Math.min(100, Math.max(25, score));
  }, [sleepScore, fatigueScore, hasPain, painIntensity, moodScore, energyScore, availabilityScore]);

  // Handle Submit Checkin
  const handleSubmitWellness = () => {
    if (!sleepScore || !fatigueScore || hasPain === null || !moodScore || !energyScore) {
      toast.error('Por favor, respondé todas las preguntas obligatorias.');
      return;
    }

    const submission: WellnessSubmission = {
      id: `sub-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      athleteId: 'ath-1',
      athleteName: 'Santiago Gómez',
      sleep: sleepScore,
      fatigue: fatigueScore,
      hasPain: !!hasPain,
      painIntensity: hasPain ? painIntensity : undefined,
      painType: hasPain ? painType : undefined,
      painRegion: hasPain && selectedPainRegion ? selectedPainRegion : undefined,
      mood: moodScore,
      energy: energyScore,
      availability: availabilityScore,
      comments: comments.trim() || undefined,
      readinessScore: calculatedReadiness
    };

    // Save to local storage for dynamic persistence
    const existingStr = localStorage.getItem('mock_wellness_submissions');
    const existing = existingStr ? JSON.parse(existingStr) : [];
    localStorage.setItem('mock_wellness_submissions', JSON.stringify([submission, ...existing]));

    setSubmittedCheckin(submission);
    toast.success('✨ Check-in de Wellness registrado exitosamente');
  };

  // Reset Checkin Form
  const handleResetForm = () => {
    setSubmittedCheckin(null);
    setCurrentStep(1);
    setSleepScore(4);
    setFatigueScore(2);
    setHasPain(false);
    setSelectedPainRegion(null);
    setPainIntensity(3);
    setPainType('Rigidez');
    setMoodScore(4);
    setEnergyScore(4);
    setAvailabilityScore(9);
    setComments('');
  };

  // --- DYNAMIC AI INSIGHTS & RECOVERY RECOMMENDATIONS GENERATOR ---
  const aiRecoveryData = useMemo(() => {
    if (!submittedCheckin) return null;

    const insights: string[] = [];
    const recommendations: Array<{ id: string; text: string; category: 'hydration' | 'mobility' | 'sleep' | 'nutrition' | 'medical' | 'recovery' }> = [];

    // Insights logic
    if (submittedCheckin.sleep >= 4) {
      insights.push('Dormiste mejor que ayer (calidad óptima de descanso).');
    } else {
      insights.push('Registraste pocas horas de descanso anoche.');
    }

    if (submittedCheckin.fatigue <= 2) {
      insights.push('Tu nivel de fatiga permanece bajo y estable.');
    } else if (submittedCheckin.fatigue >= 4) {
      insights.push('Detectamos un nivel elevado de fatiga acumulada.');
    }

    if (!submittedCheckin.hasPain) {
      insights.push('No reportaste molestias ni dolores musculares hoy.');
    } else {
      insights.push(`Reportaste molestia en área anatómica (${submittedCheckin.painType || 'Dolor'} nivel ${submittedCheckin.painIntensity}/10).`);
    }

    if (submittedCheckin.energy >= 4) {
      insights.push('Tu nivel de energía está por encima del promedio semanal.');
    }

    // Dynamic Recommendations logic
    recommendations.push({ id: 'rec-1', text: 'Hidratate con al menos 1.5L de agua e isotónica durante la mañana.', category: 'hydration' });
    recommendations.push({ id: 'rec-2', text: 'Realizá 10 minutos de movilidad articular activa previa al entreno.', category: 'mobility' });
    recommendations.push({ id: 'rec-3', text: 'Priorizá 8 horas de sueño esta noche sin pantallas 1h antes.', category: 'sleep' });
    recommendations.push({ id: 'rec-4', text: 'Consumí una ingesta rica en proteínas y aminoácidos post-entrenamiento.', category: 'nutrition' });

    // Conditional overrides
    if (submittedCheckin.hasPain) {
      recommendations.unshift({
        id: 'rec-med',
        text: '⚠️ Contactá al Staff Médico / Kinesiología para evaluación del área reportada antes del campo.',
        category: 'medical'
      });
    }

    if (submittedCheckin.fatigue >= 4) {
      recommendations.unshift({
        id: 'rec-fatigue',
        text: '⚡ Reducir carga de impacto y realizar 15 mins de contraste térmico / crioterapia post-sesión.',
        category: 'recovery'
      });
    }

    if (submittedCheckin.sleep <= 2) {
      recommendations.push({
        id: 'rec-sleep-hygiene',
        text: '💤 Aplicá protocolo de higiene del sueño: habitación oscura, 19°C y técnica de respiración 4-7-8.',
        category: 'sleep'
      });
    }

    return { insights, recommendations };
  }, [submittedCheckin]);

  // Filtered Trend Chart Data (7d vs 30d vs Season)
  const filteredTrendsData = useMemo(() => {
    if (trendRange === '7d') return INITIAL_TRENDS_30D.slice(-7);
    return INITIAL_TRENDS_30D;
  }, [trendRange]);

  return (
    <div style={{
      maxWidth: '1280px',
      margin: '0 auto',
      paddingBottom: '3rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5rem',
      color: '#f8fafc'
    }}>

      {/* --- TOP HEADER & NAVIGATION BAR (AMS DESIGN SYSTEM) --- */}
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
              Wellness & Pre-Entrenamiento
            </h1>
            <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>
              Control diario de predisposición física, sueño, carga y estado psicofísico del atleta.
            </p>
          </div>
        </div>

        {/* Navigation Tabs Bar (AMS Gold Pill Style) */}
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
            onClick={() => setActiveTab('checkin')}
            style={{
              padding: '0.55rem 1.25rem', fontSize: '0.82rem', fontWeight: activeTab === 'checkin' ? 800 : 600,
              borderRadius: '8px', border: 'none',
              backgroundColor: activeTab === 'checkin' ? '#f59e0b' : 'transparent',
              color: activeTab === 'checkin' ? '#000000' : '#cbd5e1',
              boxShadow: activeTab === 'checkin' ? '0 2px 10px rgba(245, 158, 11, 0.3)' : 'none',
              cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.4rem'
            }}
          >
            <Sparkles size={15} color={activeTab === 'checkin' ? '#000000' : '#f59e0b'} />
            Carga / Check-in (&lt;25s)
          </button>

          <button
            onClick={() => setActiveTab('dashboard')}
            style={{
              padding: '0.55rem 1.25rem', fontSize: '0.82rem', fontWeight: activeTab === 'dashboard' ? 800 : 600,
              borderRadius: '8px', border: 'none',
              backgroundColor: activeTab === 'dashboard' ? '#f59e0b' : 'transparent',
              color: activeTab === 'dashboard' ? '#000000' : '#cbd5e1',
              boxShadow: activeTab === 'dashboard' ? '0 2px 10px rgba(245, 158, 11, 0.3)' : 'none',
              cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.4rem'
            }}
          >
            <Activity size={15} color={activeTab === 'dashboard' ? '#000000' : '#f59e0b'} />
            Dashboard & Tendencias
          </button>

          <button
            onClick={() => setActiveTab('team')}
            style={{
              padding: '0.55rem 1.25rem', fontSize: '0.82rem', fontWeight: activeTab === 'team' ? 800 : 600,
              borderRadius: '8px', border: 'none',
              backgroundColor: activeTab === 'team' ? '#f59e0b' : 'transparent',
              color: activeTab === 'team' ? '#000000' : '#cbd5e1',
              boxShadow: activeTab === 'team' ? '0 2px 10px rgba(245, 158, 11, 0.3)' : 'none',
              cursor: 'pointer', transition: 'all 0.15s ease', display: 'flex', alignItems: 'center', gap: '0.4rem'
            }}
          >
            <Users size={15} color={activeTab === 'team' ? '#000000' : '#f59e0b'} />
            Vista Staff & Alertas
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODE 1: DAILY WELLNESS CHECK-IN (<25 SECONDS)                            */}
      {/* ========================================================================= */}
      {activeTab === 'checkin' && (
        <div style={{ maxWidth: '780px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {!submittedCheckin ? (
            <div style={{
              background: 'rgba(30, 41, 59, 0.45)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '20px',
              padding: '2.25rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.75rem',
              boxShadow: '0 8px 32px rgba(0,0,0,0.25)'
            }}>
              
              {/* Form Title & Progress Bar */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 900, color: '#f8fafc', letterSpacing: '-0.01em' }}>
                      Check-in Diario de Wellness
                    </h2>
                    <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>
                      Completá tu estado psicofísico antes de ingresar al vestuario. (Tiempo: ~20 seg)
                    </p>
                  </div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245,158,11,0.25)', padding: '0.3rem 0.75rem', borderRadius: '20px' }}>
                    Paso {currentStep} de 7
                  </span>
                </div>

                {/* Animated Progress Line */}
                <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '10px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%',
                    width: `${(currentStep / 7) * 100}%`,
                    backgroundColor: '#f59e0b',
                    borderRadius: '10px',
                    boxShadow: '0 0 12px rgba(245,158,11,0.5)',
                    transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                  }} />
                </div>
              </div>

              {/* QUESTIONS FLOW CONTAINER */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
                
                {/* QUESTION 1: SUEÑO */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>😴</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc' }}>1. Sueño & Descanso</span>
                  </div>
                  <label style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 600 }}>
                    ¿Cómo dormiste anoche?
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.6rem' }}>
                    {[
                      { score: 1, emoji: '😫', label: 'Muy mal' },
                      { score: 2, emoji: '😕', label: 'Mal' },
                      { score: 3, emoji: '😐', label: 'Regular' },
                      { score: 4, emoji: '🙂', label: 'Bien' },
                      { score: 5, emoji: '😁', label: 'Excelente' }
                    ].map(opt => {
                      const isSel = sleepScore === opt.score;
                      return (
                        <button
                          key={opt.score}
                          type="button"
                          onClick={() => {
                            setSleepScore(opt.score);
                            if (currentStep < 2) setCurrentStep(2);
                          }}
                          style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem',
                            padding: '0.85rem 0.5rem', borderRadius: '12px',
                            backgroundColor: isSel ? 'rgba(245, 158, 11, 0.15)' : 'rgba(30, 41, 59, 0.6)',
                            border: isSel ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                            boxShadow: isSel ? '0 0 16px rgba(245, 158, 11, 0.2)' : 'none',
                            cursor: 'pointer', transition: 'all 0.15s ease'
                          }}
                        >
                          <span style={{ fontSize: '1.5rem' }}>{opt.emoji}</span>
                          <span style={{ fontSize: '0.75rem', fontWeight: isSel ? 800 : 600, color: isSel ? '#f59e0b' : '#94a3b8' }}>
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* QUESTION 2: FATIGA */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>💪</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc' }}>2. Nivel de Fatiga</span>
                  </div>
                  <label style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 600 }}>
                    ¿Qué tan fatigado te sentís hoy? (1 = Mínima, 5 = Extrema)
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.6rem' }}>
                    {[
                      { score: 1, label: '1 - Mínima' },
                      { score: 2, label: '2 - Baja' },
                      { score: 3, label: '3 - Moderada' },
                      { score: 4, label: '4 - Alta' },
                      { score: 5, label: '5 - Extrema' }
                    ].map(opt => {
                      const isSel = fatigueScore === opt.score;
                      return (
                        <button
                          key={opt.score}
                          type="button"
                          onClick={() => {
                            setFatigueScore(opt.score);
                            if (currentStep < 3) setCurrentStep(3);
                          }}
                          style={{
                            padding: '0.85rem 0.5rem', borderRadius: '12px',
                            backgroundColor: isSel ? 'rgba(245, 158, 11, 0.15)' : 'rgba(30, 41, 59, 0.6)',
                            border: isSel ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                            fontSize: '0.78rem', fontWeight: isSel ? 800 : 600,
                            color: isSel ? '#f59e0b' : '#94a3b8',
                            cursor: 'pointer', transition: 'all 0.15s ease'
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* QUESTION 3: DOLOR & MAPA ANATÓMICO */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>🩹</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc' }}>3. Dolor o Molestia Corporal</span>
                  </div>
                  <label style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 600 }}>
                    ¿Tenés alguna molestia o dolor muscular/articular hoy?
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <button
                      type="button"
                      onClick={() => {
                        setHasPain(false);
                        setSelectedPainRegion(null);
                        if (currentStep < 4) setCurrentStep(4);
                      }}
                      style={{
                        padding: '0.85rem', borderRadius: '12px',
                        backgroundColor: hasPain === false ? 'rgba(16, 185, 129, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                        color: hasPain === false ? '#34d399' : '#94a3b8',
                        border: hasPain === false ? '2px solid #10b981' : '1px solid rgba(255,255,255,0.06)',
                        fontWeight: 800, fontSize: '0.88rem', cursor: 'pointer', transition: 'all 0.15s ease'
                      }}
                    >
                      No (Sin Dolor)
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setHasPain(true);
                        if (currentStep < 4) setCurrentStep(4);
                      }}
                      style={{
                        padding: '0.85rem', borderRadius: '12px',
                        backgroundColor: hasPain === true ? 'rgba(239, 68, 68, 0.2)' : 'rgba(30, 41, 59, 0.6)',
                        color: hasPain === true ? '#f87171' : '#94a3b8',
                        border: hasPain === true ? '2px solid #ef4444' : '1px solid rgba(255,255,255,0.06)',
                        fontWeight: 800, fontSize: '0.88rem', cursor: 'pointer', transition: 'all 0.15s ease'
                      }}
                    >
                      Sí (Reportar Molestia)
                    </button>
                  </div>

                  {/* INTERACTIVE ANATOMICAL BODY MAP & PAIN DETAILS */}
                  {hasPain && (
                    <div style={{
                      backgroundColor: 'rgba(30, 41, 59, 0.7)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '14px',
                      padding: '1.25rem', marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem'
                    }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f87171', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                        📍 Seleccioná la zona corporal en el Mapa Anatómico:
                      </span>

                      {/* Anatomical Map Grid Selector */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem', alignItems: 'center' }}>
                        {/* Body Highlighter Container */}
                        <div style={{
                          backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)',
                          display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '220px'
                        }}>
                          <Body
                            data={selectedPainRegion ? [{ slug: selectedPainRegion, intensity: 3 }] : []}
                            onBodyPartClick={(part: any) => setSelectedPainRegion(part.slug)}
                            scale={0.85}
                          />
                        </div>

                        {/* Quick Muscle Region Chips */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8' }}>Zonas Frecuentes:</span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                            {[
                              { slug: 'hamstring' as Slug, label: 'Isquiotibiales' },
                              { slug: 'quadriceps' as Slug, label: 'Cuádriceps' },
                              { slug: 'calves' as Slug, label: 'Gemelos' },
                              { slug: 'adductors' as Slug, label: 'Aductores' },
                              { slug: 'lower-back' as Slug, label: 'Zona Lumbar' },
                              { slug: 'knees' as Slug, label: 'Rodilla' },
                              { slug: 'ankles' as Slug, label: 'Tobillo' },
                              { slug: 'deltoids' as Slug, label: 'Hombro' }
                            ].map(reg => {
                              const isSel = selectedPainRegion === reg.slug;
                              return (
                                <button
                                  key={reg.slug}
                                  type="button"
                                  onClick={() => setSelectedPainRegion(reg.slug)}
                                  style={{
                                    padding: '0.35rem 0.65rem', borderRadius: '8px', fontSize: '0.75rem',
                                    fontWeight: isSel ? 800 : 600,
                                    backgroundColor: isSel ? '#ef4444' : 'rgba(255,255,255,0.05)',
                                    color: isSel ? '#ffffff' : '#cbd5e1',
                                    border: isSel ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.08)',
                                    cursor: 'pointer', transition: 'all 0.15s ease'
                                  }}
                                >
                                  {reg.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Pain Intensity Slider 0 to 10 */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f8fafc' }}>
                            Intensidad del Dolor (0 a 10):
                          </label>
                          <span style={{ fontSize: '1rem', fontWeight: 900, color: '#f87171', backgroundColor: 'rgba(239, 68, 68, 0.15)', padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                            {painIntensity} / 10
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="10"
                          value={painIntensity}
                          onChange={(e) => setPainIntensity(parseInt(e.target.value))}
                          style={{ width: '100%', accentColor: '#ef4444', cursor: 'pointer' }}
                        />
                      </div>

                      {/* Pain Type Choice Chips */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <label style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f8fafc' }}>
                          Tipo de Sintomatología:
                        </label>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                          {['Rigidez', 'Dolor', 'Inflamación', 'Contractura'].map((type) => {
                            const isSel = painType === type;
                            return (
                              <button
                                key={type}
                                type="button"
                                onClick={() => setPainType(type as any)}
                                style={{
                                  padding: '0.45rem 0.5rem', borderRadius: '8px', fontSize: '0.78rem',
                                  fontWeight: isSel ? 800 : 600,
                                  backgroundColor: isSel ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.03)',
                                  color: isSel ? '#f87171' : '#94a3b8',
                                  border: isSel ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.06)',
                                  cursor: 'pointer'
                                }}
                              >
                                {type}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                    </div>
                  )}
                </div>

                {/* QUESTION 4: ESTADO DE ÁNIMO */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>😊</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc' }}>4. Estado de Ánimo</span>
                  </div>
                  <label style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 600 }}>
                    ¿Cómo está tu predisposición y humor hoy?
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.6rem' }}>
                    {[
                      { score: 1, label: '1 - Muy bajo' },
                      { score: 2, label: '2 - Bajo' },
                      { score: 3, label: '3 - Normal' },
                      { score: 4, label: '4 - Bueno' },
                      { score: 5, label: '5 - Excelente' }
                    ].map(opt => {
                      const isSel = moodScore === opt.score;
                      return (
                        <button
                          key={opt.score}
                          type="button"
                          onClick={() => {
                            setMoodScore(opt.score);
                            if (currentStep < 5) setCurrentStep(5);
                          }}
                          style={{
                            padding: '0.85rem 0.5rem', borderRadius: '12px',
                            backgroundColor: isSel ? 'rgba(245, 158, 11, 0.15)' : 'rgba(30, 41, 59, 0.6)',
                            border: isSel ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                            fontSize: '0.78rem', fontWeight: isSel ? 800 : 600,
                            color: isSel ? '#f59e0b' : '#94a3b8',
                            cursor: 'pointer', transition: 'all 0.15s ease'
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* QUESTION 5: ENERGÍA */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>⚡</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc' }}>5. Nivel de Energía</span>
                  </div>
                  <label style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 600 }}>
                    ¿Cómo sentís tu nivel de energía hoy?
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.6rem' }}>
                    {[
                      { score: 1, label: '1 - Muy baja' },
                      { score: 2, label: '2 - Baja' },
                      { score: 3, label: '3 - Normal' },
                      { score: 4, label: '4 - Alta' },
                      { score: 5, label: '5 - Al Máximo' }
                    ].map(opt => {
                      const isSel = energyScore === opt.score;
                      return (
                        <button
                          key={opt.score}
                          type="button"
                          onClick={() => {
                            setEnergyScore(opt.score);
                            if (currentStep < 6) setCurrentStep(6);
                          }}
                          style={{
                            padding: '0.85rem 0.5rem', borderRadius: '12px',
                            backgroundColor: isSel ? 'rgba(245, 158, 11, 0.15)' : 'rgba(30, 41, 59, 0.6)',
                            border: isSel ? '2px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                            fontSize: '0.78rem', fontWeight: isSel ? 800 : 600,
                            color: isSel ? '#f59e0b' : '#94a3b8',
                            cursor: 'pointer', transition: 'all 0.15s ease'
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* QUESTION 6: DISPONIBILIDAD PARA ENTRENAR (SLIDER 1-10) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>🏋️</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc' }}>6. Disponibilidad para Entrenar</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ fontSize: '0.88rem', color: '#cbd5e1', fontWeight: 600 }}>
                      ¿Te sentís listo para entrenar al 100 % hoy?
                    </label>
                    <span style={{ fontSize: '1rem', fontWeight: 900, color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.15)', padding: '0.2rem 0.65rem', borderRadius: '8px' }}>
                      {availabilityScore} / 10
                    </span>
                  </div>

                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={availabilityScore}
                    onChange={(e) => {
                      setAvailabilityScore(parseInt(e.target.value));
                      if (currentStep < 7) setCurrentStep(7);
                    }}
                    style={{ width: '100%', accentColor: '#f59e0b', cursor: 'pointer' }}
                  />
                </div>

                {/* QUESTION 7: COMENTARIOS ADICIONALES */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>💬</span>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#f8fafc' }}>7. Comentarios (Opcional)</span>
                  </div>

                  <textarea
                    rows={3}
                    placeholder="¿Querés agregar algo para el staff técnico o médico?"
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    style={{
                      width: '100%', padding: '0.85rem', borderRadius: '10px',
                      border: '1px solid rgba(255,255,255,0.1)', backgroundColor: 'rgba(15, 23, 42, 0.6)',
                      fontSize: '0.88rem', color: '#ffffff', outline: 'none'
                    }}
                  />
                </div>

              </div>

              {/* SUBMIT BUTTON (AMS GOLD) */}
              <button
                type="button"
                onClick={handleSubmitWellness}
                style={{
                  width: '100%',
                  padding: '1.1rem',
                  borderRadius: '14px',
                  border: 'none',
                  backgroundColor: '#f59e0b',
                  color: '#000000',
                  fontSize: '1.05rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                  boxShadow: '0 8px 24px rgba(245, 158, 11, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.65rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <Sparkles size={20} color="#000000" />
                Enviar Wellness
              </button>

            </div>
          ) : (
            
            /* ========================================================================= */
            /* AFTER SUBMIT: AI RECOVERY CARD ("Tu estado hoy")                           */
            /* ========================================================================= */
            <div style={{
              background: 'rgba(30, 41, 59, 0.55)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '24px',
              padding: '2.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '2rem',
              boxShadow: '0 12px 40px rgba(0, 0, 0, 0.3)'
            }}>
              
              {/* Header Banner */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'rgba(245, 158, 11, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}>
                    <Sparkles size={22} />
                  </div>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 900, color: '#f8fafc' }}>Tu estado hoy</h2>
                    <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Diagnóstico inteligente generado automáticamente</span>
                  </div>
                </div>

                <button
                  onClick={handleResetForm}
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                    color: '#cbd5e1', padding: '0.45rem 0.95rem', borderRadius: '8px',
                    fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  Editar Check-in
                </button>
              </div>

              {/* READINESS SCORE BADGE & STATUS */}
              <div style={{
                backgroundColor: submittedCheckin.readinessScore >= 80 ? 'rgba(16,185,129,0.1)' : submittedCheckin.readinessScore >= 60 ? 'rgba(245,158,11,0.1)' : 'rgba(239,68,68,0.1)',
                border: `1.5px solid ${submittedCheckin.readinessScore >= 80 ? '#10b981' : submittedCheckin.readinessScore >= 60 ? '#f59e0b' : '#ef4444'}`,
                borderRadius: '16px',
                padding: '1.75rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '1.5rem'
              }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', color: '#94a3b8', letterSpacing: '0.05em' }}>
                    Índice de Disponibilidad (Readiness Score)
                  </span>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
                    <span style={{ fontSize: '3.4rem', fontWeight: 900, color: '#ffffff', lineHeight: 1 }}>
                      {submittedCheckin.readinessScore}
                    </span>
                    <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#64748b' }}>/100</span>
                  </div>
                </div>

                {/* Status Indicator Pill */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', backgroundColor: 'rgba(15, 23, 42, 0.7)', padding: '0.75rem 1.25rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{
                    width: '12px', height: '12px', borderRadius: '50%',
                    backgroundColor: submittedCheckin.readinessScore >= 80 ? '#10b981' : submittedCheckin.readinessScore >= 60 ? '#f59e0b' : '#ef4444'
                  }} />
                  <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#ffffff' }}>
                    {submittedCheckin.readinessScore >= 80 ? '🟢 Listo para entrenar al 100%' : submittedCheckin.readinessScore >= 60 ? '🟡 Carga de entrenamiento modulada' : '🔴 Protocolo de recuperación prioritaria'}
                  </span>
                </div>
              </div>

              {/* AI OBSERVATIONS & INSIGHTS */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <BrainIcon size={16} /> Observaciones Personalizadas de Hoy
                </span>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {aiRecoveryData?.insights.map((ins, idx) => (
                    <div key={idx} style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.5)', padding: '0.85rem 1.1rem', borderRadius: '10px',
                      fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.6rem',
                      borderLeft: '3px solid #f59e0b'
                    }}>
                      <span style={{ color: '#f59e0b' }}>•</span>
                      {ins}
                    </div>
                  ))}
                </div>
              </div>

              {/* DYNAMIC RECOVERY RECOMMENDATIONS */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <CheckCircle2 size={16} color="#34d399" /> Recomendaciones de Recuperación para tu Jornada
                </span>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  {aiRecoveryData?.recommendations.map((rec) => (
                    <div key={rec.id} style={{
                      backgroundColor: rec.category === 'medical' ? 'rgba(239, 68, 68, 0.1)' : rec.category === 'recovery' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(15, 23, 42, 0.5)',
                      border: `1px solid ${rec.category === 'medical' ? 'rgba(239, 68, 68, 0.3)' : rec.category === 'recovery' ? 'rgba(245, 158, 11, 0.3)' : 'rgba(255, 255, 255, 0.05)'}`,
                      padding: '0.95rem 1.25rem', borderRadius: '12px', fontSize: '0.88rem', fontWeight: 700,
                      color: rec.category === 'medical' ? '#f87171' : rec.category === 'recovery' ? '#f59e0b' : '#f1f5f9',
                      display: 'flex', alignItems: 'center', gap: '0.75rem'
                    }}>
                      <span style={{ fontSize: '1.1rem' }}>
                        {rec.category === 'hydration' ? '💧' : rec.category === 'mobility' ? '🧘' : rec.category === 'sleep' ? '💤' : rec.category === 'nutrition' ? '🥗' : rec.category === 'medical' ? '🩺' : '⚡'}
                      </span>
                      {rec.text}
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

        </div>
      )}

      {/* ========================================================================= */}
      {/* MODE 2: INDIVIDUAL WELLNESS DASHBOARD & 30-DAY TRENDS                     */}
      {/* ========================================================================= */}
      {activeTab === 'dashboard' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* TOP CARDS GRID (Readiness, Sueño, Fatiga, Dolor, Ánimo, Energía) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            
            {/* Card 1: Readiness */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1.25rem', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Readiness Score</span>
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
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Sueño</span>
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
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Fatiga</span>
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
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>Dolor</span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span style={{ fontSize: '2.2rem', fontWeight: 900, color: '#10b981' }}>0.0</span>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>/10</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: '#10b981', fontWeight: 700, marginTop: '0.2rem' }}>
                <CheckCircle2 size={12} /> Sin dolor reportado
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
                <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#f8fafc' }}>
                  Tendencia de Carga & Readiness (Últimos 30 Días)
                </h3>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Evolución longitudinal de variables psicofísicas</span>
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

        </div>
      )}

      {/* ========================================================================= */}
      {/* MODE 3: TEAM & STAFF DASHBOARD (COACHES & PERFORMANCE STAFF VIEW)          */}
      {/* ========================================================================= */}
      {activeTab === 'team' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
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

          {/* TEAM WELLNESS METRICS & RISK ALERTS */}
          <div style={{ display: 'grid', gridTemplateColumns: '2.2fr 1.2fr', gap: '1.5rem' }} className="responsive-dashboard-grid">
            
            {/* Left: Roster Table */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', borderRadius: '20px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#f8fafc' }}>
                    Estado Wellness del Plantel ({MOCK_ATHLETES_ROSTER.length} Atletas)
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Monitoreo de semáforo de riesgo individual</span>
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
                      const c = ath.lastCheckin;
                      return (
                        <tr key={ath.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 800, color: '#f8fafc' }}>{ath.name}</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#94a3b8' }}>{ath.position}</td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 900, color: (c?.readinessScore || 80) >= 80 ? '#34d399' : (c?.readinessScore || 80) >= 60 ? '#f59e0b' : '#f87171' }}>
                            {c?.readinessScore || 80} /100
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: '#cbd5e1' }}>{c?.sleep || 4}/5</td>
                          <td style={{ padding: '0.75rem 1rem', color: '#cbd5e1' }}>{c?.fatigue || 2}/5</td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            {c?.hasPain ? (
                              <span style={{ color: '#f87171', fontWeight: 800 }}>⚠️ {c.painType} ({c.painIntensity}/10)</span>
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

// Helper icon component for AI
function BrainIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2a5 5 0 0 0-5 5v14a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5z" />
      <path d="M12 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
    </svg>
  );
}

export default WellnessModule;
