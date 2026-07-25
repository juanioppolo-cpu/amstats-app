import React, { useState, useMemo } from 'react';
import { Sparkles, HeartPulse, CheckCircle2 } from 'lucide-react';
import Body from '@mjcdev/react-body-highlighter';
import type { Slug } from '@mjcdev/react-body-highlighter';
import { toast } from 'sonner';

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

export function WellnessCheckin() {
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>('ath-1');
  const [selectedAthleteName, setSelectedAthleteName] = useState<string>('Santiago Gómez');

  const athletesList = [
    { id: 'ath-1', name: 'Santiago Gómez', position: 'Pilar Derecho' },
    { id: 'ath-2', name: 'Mateo Rossi', position: 'Medio Scrum' },
    { id: 'ath-3', name: 'Juan Cruz Mallía', position: 'Apertura' },
    { id: 'ath-4', name: 'Agustín Creevy', position: 'Hooker' },
    { id: 'ath-5', name: 'Tomás Lavanini', position: 'Segunda Línea' },
    { id: '55555555-1111-1111-1111-111111111111', name: 'John Doe', position: 'Apertura' },
    { id: '66666666-1111-1111-1111-111111111111', name: 'Jane Smith', position: 'Delantera' },
    { id: 'vattuone-id-12345', name: 'Agustin Leonel Vattuone', position: 'Arquero' }
  ];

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

  // Calculate readiness score dynamically (0 to 100)
  const calculatedReadiness = useMemo(() => {
    const s = sleepScore || 3;
    const f = fatigueScore || 3;
    const p = hasPain ? (painIntensity || 5) : 0;
    const m = moodScore || 3;
    const e = energyScore || 3;
    const a = availabilityScore || 8;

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
      athleteId: selectedAthleteId,
      athleteName: selectedAthleteName,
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

    // Save to local storage for dynamic persistence across AMS
    const existingStr = localStorage.getItem('mock_wellness_submissions');
    const existing = existingStr ? JSON.parse(existingStr) : [];
    localStorage.setItem('mock_wellness_submissions', JSON.stringify([submission, ...existing]));

    // Also persist in mock_form_responses format so Dashboards Hub auto-syncs
    const responsesRaw = localStorage.getItem('mock_form_responses');
    const responsesList = responsesRaw ? JSON.parse(responsesRaw) : [];
    responsesList.unshift({
      id: submission.id,
      player_id: selectedAthleteId,
      player_name: selectedAthleteName,
      template_id: 'wellness-template-id',
      timestamp: new Date().toISOString(),
      values: {
        sleepHours: sleepScore * 1.6,
        sleepQuality: sleepScore,
        soreness: fatigueScore * 2,
        stress: (6 - moodScore) * 2,
        notes: comments
      }
    });
    localStorage.setItem('mock_form_responses', JSON.stringify(responsesList));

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

  return (
    <div style={{ maxWidth: '780px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem', color: '#f8fafc' }}>
      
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
                <h2 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 900, color: '#f8fafc', letterSpacing: '-0.01em' }}>
                  Wellness Diario
                </h2>
                <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.88rem' }}>
                  Completá el estado psicofísico del atleta antes del entrenamiento. (Tiempo: ~25 seg)
                </p>
              </div>
              <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245,158,11,0.25)', padding: '0.3rem 0.75rem', borderRadius: '20px' }}>
                Paso {currentStep} de 7
              </span>
            </div>

            {/* PLAYER SELECTOR DROPDOWN */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: 'rgba(15, 23, 42, 0.6)',
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              gap: '1rem'
            }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>
                👤 Atleta / Jugador:
              </label>
              <select
                value={selectedAthleteId}
                onChange={(e) => {
                  const id = e.target.value;
                  const found = athletesList.find(a => a.id === id);
                  setSelectedAthleteId(id);
                  if (found) setSelectedAthleteName(found.name);
                }}
                style={{
                  flex: 1,
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '8px',
                  padding: '0.5rem 0.75rem',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                {athletesList.map(ath => (
                  <option key={ath.id} value={ath.id} style={{ background: '#1e293b', color: '#ffffff' }}>
                    {ath.name} ({ath.position})
                  </option>
                ))}
              </select>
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
                    📍 Zonas Afectadas (Mapa Anatómico):
                  </span>

                  {/* Anatomical Map Grid Selector */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem', alignItems: 'center' }}>
                    {/* Body Highlighter Container */}
                    <div style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '1rem', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.3)',
                      display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '220px'
                    }}>
                      <Body
                        data={selectedPainRegion ? [{ slug: selectedPainRegion, intensity: 3 }] : []}
                        onBodyPartClick={(part: any) => setSelectedPainRegion(part.slug)}
                        colors={['#ef4444', '#ef4444', '#ef4444']}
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
              <Sparkles size={16} /> Observaciones Personalizadas de Hoy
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
  );
}

export default WellnessCheckin;
