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
    toast.success('Check-in de Wellness registrado con éxito');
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

    if (submittedCheckin.sleep >= 4) {
      insights.push('Calidad óptima de descanso registrada anoche.');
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
      insights.push(`Reportaste molestia localizada (${submittedCheckin.painType || 'Dolor'} nivel ${submittedCheckin.painIntensity}/10).`);
    }

    if (submittedCheckin.energy >= 4) {
      insights.push('Nivel de energía por encima del promedio semanal.');
    }

    recommendations.push({ id: 'rec-1', text: 'Hidratate con al menos 1.5L de agua e isotónica durante la mañana.', category: 'hydration' });
    recommendations.push({ id: 'rec-2', text: 'Realizá 10 minutos de movilidad articular activa previa al entreno.', category: 'mobility' });
    recommendations.push({ id: 'rec-3', text: 'Priorizá 8 horas de sueño esta noche sin pantallas 1h antes.', category: 'sleep' });
    recommendations.push({ id: 'rec-4', text: 'Consumí una ingesta rica en proteínas y aminoácidos post-entrenamiento.', category: 'nutrition' });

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

    return { insights, recommendations };
  }, [submittedCheckin]);

  return (
    <div style={{ maxWidth: '780px', width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem', color: '#f8fafc' }}>
      
      {!submittedCheckin ? (
        <div className="card" style={{
          padding: '2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.75rem'
        }}>
          
          {/* Form Title & Progress Bar */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 className="text-h1" style={{ margin: 0 }}>
                  Wellness Diario
                </h2>
                <p className="text-secondary" style={{ margin: '0.25rem 0 0', color: '#94a3b8' }}>
                  Completá el estado psicofísico del atleta antes del entrenamiento. (Tiempo: ~25 seg)
                </p>
              </div>
              <span className="text-caption" style={{ color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245,158,11,0.2)', padding: '0.25rem 0.65rem', borderRadius: '12px', fontWeight: 500 }}>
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
              borderRadius: '10px',
              border: '1px solid rgba(245, 158, 11, 0.25)',
              gap: '1rem'
            }}>
              <label className="text-secondary" style={{ color: '#f59e0b', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>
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
                className="text-body"
                style={{
                  flex: 1,
                  backgroundColor: '#1e293b',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '6px',
                  padding: '0.45rem 0.75rem',
                  fontWeight: 500,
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

            {/* Progress Line */}
            <div style={{ width: '100%', height: '4px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${(currentStep / 7) * 100}%`,
                backgroundColor: '#f59e0b',
                transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
              }} />
            </div>
          </div>

          {/* QUESTIONS FLOW CONTAINER */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* QUESTION 1: SUEÑO */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>😴</span>
                <span className="text-card-title" style={{ fontSize: '15px' }}>1. Sueño & descanso</span>
              </div>
              <label className="text-secondary" style={{ color: '#cbd5e1' }}>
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
                        padding: '0.75rem 0.5rem', borderRadius: '8px',
                        backgroundColor: isSel ? 'rgba(245, 158, 11, 0.12)' : 'rgba(30, 41, 59, 0.6)',
                        border: isSel ? '1.5px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                        cursor: 'pointer', transition: 'all 0.15s ease'
                      }}
                    >
                      <span style={{ fontSize: '1.4rem' }}>{opt.emoji}</span>
                      <span className="text-caption" style={{ color: isSel ? '#f59e0b' : '#94a3b8', fontWeight: isSel ? 500 : 400 }}>
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* QUESTION 2: FATIGA */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>💪</span>
                <span className="text-card-title" style={{ fontSize: '15px' }}>2. Nivel de fatiga</span>
              </div>
              <label className="text-secondary" style={{ color: '#cbd5e1' }}>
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
                      className="text-secondary"
                      style={{
                        padding: '0.75rem 0.5rem', borderRadius: '8px',
                        backgroundColor: isSel ? 'rgba(245, 158, 11, 0.12)' : 'rgba(30, 41, 59, 0.6)',
                        border: isSel ? '1.5px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                        fontWeight: isSel ? 500 : 400,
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>🩹</span>
                <span className="text-card-title" style={{ fontSize: '15px' }}>3. Dolor o molestia corporal</span>
              </div>
              <label className="text-secondary" style={{ color: '#cbd5e1' }}>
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
                  className="text-secondary"
                  style={{
                    padding: '0.75rem', borderRadius: '8px',
                    backgroundColor: hasPain === false ? 'rgba(16, 185, 129, 0.15)' : 'rgba(30, 41, 59, 0.6)',
                    color: hasPain === false ? '#34d399' : '#94a3b8',
                    border: hasPain === false ? '1.5px solid #10b981' : '1px solid rgba(255,255,255,0.06)',
                    fontWeight: 500, cursor: 'pointer', transition: 'all 0.15s ease'
                  }}
                >
                  No (sin dolor)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHasPain(true);
                    if (currentStep < 4) setCurrentStep(4);
                  }}
                  className="text-secondary"
                  style={{
                    padding: '0.75rem', borderRadius: '8px',
                    backgroundColor: hasPain === true ? 'rgba(239, 68, 68, 0.15)' : 'rgba(30, 41, 59, 0.6)',
                    color: hasPain === true ? '#f87171' : '#94a3b8',
                    border: hasPain === true ? '1.5px solid #ef4444' : '1px solid rgba(255,255,255,0.06)',
                    fontWeight: 500, cursor: 'pointer', transition: 'all 0.15s ease'
                  }}
                >
                  Sí (reportar molestia)
                </button>
              </div>

              {/* INTERACTIVE ANATOMICAL BODY MAP & PAIN DETAILS */}
              {hasPain && (
                <div style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.6)', border: '1px solid rgba(239, 68, 68, 0.25)', borderRadius: '12px',
                  padding: '1.25rem', marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem'
                }}>
                  <span className="text-small-label" style={{ color: '#f87171' }}>
                    📍 Zonas afectadas (Mapa anatómico):
                  </span>

                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem', alignItems: 'center' }}>
                    <div style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '1rem', borderRadius: '10px', border: '1px solid rgba(239, 68, 68, 0.2)',
                      display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '220px'
                    }}>
                      <Body
                        data={selectedPainRegion ? [{ slug: selectedPainRegion, intensity: 3 }] : []}
                        onBodyPartClick={(part: any) => setSelectedPainRegion(part.slug)}
                        colors={['#ef4444', '#ef4444', '#ef4444']}
                        scale={0.85}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <span className="text-caption" style={{ color: '#94a3b8' }}>Zonas frecuentes:</span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                        {[
                          { slug: 'hamstring' as Slug, label: 'Isquiotibiales' },
                          { slug: 'quadriceps' as Slug, label: 'Cuádriceps' },
                          { slug: 'calves' as Slug, label: 'Gemelos' },
                          { slug: 'adductors' as Slug, label: 'Aductores' },
                          { slug: 'lower-back' as Slug, label: 'Zona lumbar' },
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
                              className="text-caption"
                              style={{
                                padding: '0.3rem 0.6rem', borderRadius: '6px',
                                fontWeight: isSel ? 500 : 400,
                                backgroundColor: isSel ? '#ef4444' : 'rgba(255,255,255,0.04)',
                                color: isSel ? '#ffffff' : '#cbd5e1',
                                border: isSel ? '1px solid #ef4444' : '1px solid rgba(255,255,255,0.06)',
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

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="text-secondary" style={{ color: '#f8fafc' }}>
                        Intensidad del dolor (0 a 10):
                      </label>
                      <span className="text-secondary tabular-nums" style={{ color: '#f87171', backgroundColor: 'rgba(239, 68, 68, 0.15)', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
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

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <label className="text-secondary" style={{ color: '#f8fafc' }}>
                      Tipo de sintomatología:
                    </label>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                      {['Rigidez', 'Dolor', 'Inflamación', 'Contractura'].map((type) => {
                        const isSel = painType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setPainType(type as any)}
                            className="text-caption"
                            style={{
                              padding: '0.4rem 0.5rem', borderRadius: '6px',
                              fontWeight: isSel ? 500 : 400,
                              backgroundColor: isSel ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.03)',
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>😊</span>
                <span className="text-card-title" style={{ fontSize: '15px' }}>4. Estado de ánimo</span>
              </div>
              <label className="text-secondary" style={{ color: '#cbd5e1' }}>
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
                      className="text-secondary"
                      style={{
                        padding: '0.75rem 0.5rem', borderRadius: '8px',
                        backgroundColor: isSel ? 'rgba(245, 158, 11, 0.12)' : 'rgba(30, 41, 59, 0.6)',
                        border: isSel ? '1.5px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                        fontWeight: isSel ? 500 : 400,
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>⚡</span>
                <span className="text-card-title" style={{ fontSize: '15px' }}>5. Nivel de energía</span>
              </div>
              <label className="text-secondary" style={{ color: '#cbd5e1' }}>
                ¿Cómo sentís tu nivel de energía hoy?
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.6rem' }}>
                {[
                  { score: 1, label: '1 - Muy baja' },
                  { score: 2, label: '2 - Baja' },
                  { score: 3, label: '3 - Normal' },
                  { score: 4, label: '4 - Alta' },
                  { score: 5, label: '5 - Al máximo' }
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
                      className="text-secondary"
                      style={{
                        padding: '0.75rem 0.5rem', borderRadius: '8px',
                        backgroundColor: isSel ? 'rgba(245, 158, 11, 0.12)' : 'rgba(30, 41, 59, 0.6)',
                        border: isSel ? '1.5px solid #f59e0b' : '1px solid rgba(255,255,255,0.06)',
                        fontWeight: isSel ? 500 : 400,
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>🏋️</span>
                <span className="text-card-title" style={{ fontSize: '15px' }}>6. Disponibilidad para entrenar</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="text-secondary" style={{ color: '#cbd5e1' }}>
                  ¿Te sentís listo para entrenar al 100% hoy?
                </label>
                <span className="text-secondary tabular-nums" style={{ color: '#f59e0b', backgroundColor: 'rgba(245, 158, 11, 0.12)', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.25rem', backgroundColor: 'rgba(15, 23, 42, 0.4)', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.1rem' }}>💬</span>
                <span className="text-card-title" style={{ fontSize: '15px' }}>7. Comentarios (opcional)</span>
              </div>

              <textarea
                rows={3}
                placeholder="¿Querés agregar algo para el staff técnico o médico?"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                className="text-body"
                style={{
                  width: '100%', padding: '0.75rem', borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.08)', backgroundColor: 'rgba(15, 23, 42, 0.6)',
                  color: '#ffffff', outline: 'none'
                }}
              />
            </div>

          </div>

          {/* SUBMIT BUTTON */}
          <button
            type="button"
            onClick={handleSubmitWellness}
            className="btn-primary"
            style={{
              width: '100%',
              padding: '1rem',
              borderRadius: '10px',
              fontSize: '15px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem'
            }}
          >
            <Sparkles size={18} color="#000000" />
            Enviar Wellness
          </button>

        </div>
      ) : (
        
        /* ========================================================================= */
        /* AFTER SUBMIT: AI RECOVERY CARD ("Tu estado hoy")                           */
        /* ========================================================================= */
        <div className="card" style={{
          padding: '2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.75rem'
        }}>
          
          {/* Header Banner */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '1.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <Sparkles size={20} color="#f59e0b" />
              <div>
                <h2 className="text-h2" style={{ margin: 0 }}>Tu estado hoy</h2>
                <span className="text-secondary" style={{ color: '#64748b' }}>Diagnóstico inteligente generado automáticamente</span>
              </div>
            </div>

            <button
              onClick={handleResetForm}
              className="btn-secondary text-caption"
              style={{ padding: '0.4rem 0.85rem' }}
            >
              Editar Check-in
            </button>
          </div>

          {/* READINESS SCORE BADGE & STATUS */}
          <div style={{
            backgroundColor: submittedCheckin.readinessScore >= 80 ? 'rgba(16,185,129,0.08)' : submittedCheckin.readinessScore >= 60 ? 'rgba(245,158,11,0.08)' : 'rgba(239,68,68,0.08)',
            border: `1px solid ${submittedCheckin.readinessScore >= 80 ? 'rgba(16,185,129,0.25)' : submittedCheckin.readinessScore >= 60 ? 'rgba(245,158,11,0.25)' : 'rgba(239,68,68,0.25)'}`,
            borderRadius: '12px',
            padding: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1.5rem'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span className="text-small-label">
                Readiness Score
              </span>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.3rem' }}>
                <span className="metric-large tabular-nums" style={{ fontSize: '36px' }}>
                  {submittedCheckin.readinessScore}
                </span>
                <span className="text-caption" style={{ color: '#64748b' }}>/100</span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '0.65rem 1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{
                width: '10px', height: '10px', borderRadius: '50%',
                backgroundColor: submittedCheckin.readinessScore >= 80 ? '#10b981' : submittedCheckin.readinessScore >= 60 ? '#f59e0b' : '#ef4444'
              }} />
              <span className="text-body" style={{ fontWeight: 500, color: '#ffffff' }}>
                {submittedCheckin.readinessScore >= 80 ? '🟢 Listo para entrenar al 100%' : submittedCheckin.readinessScore >= 60 ? '🟡 Carga modulada' : '🔴 Protocolo de recuperación prioritaria'}
              </span>
            </div>
          </div>

          {/* AI OBSERVATIONS & INSIGHTS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <span className="text-small-label" style={{ color: '#f59e0b' }}>
              Observaciones de hoy
            </span>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {aiRecoveryData?.insights.map((ins, idx) => (
                <div key={idx} className="text-secondary" style={{
                  backgroundColor: 'rgba(15, 23, 42, 0.4)', padding: '0.75rem 1rem', borderRadius: '8px',
                  color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.5rem',
                  borderLeft: '2px solid #f59e0b'
                }}>
                  <span style={{ color: '#f59e0b' }}>•</span>
                  {ins}
                </div>
              ))}
            </div>
          </div>

          {/* DYNAMIC RECOVERY RECOMMENDATIONS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <span className="text-small-label" style={{ color: '#34d399' }}>
              Recomendaciones de recuperación
            </span>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {aiRecoveryData?.recommendations.map((rec) => (
                <div key={rec.id} className="text-secondary" style={{
                  backgroundColor: rec.category === 'medical' ? 'rgba(239, 68, 68, 0.08)' : rec.category === 'recovery' ? 'rgba(245, 158, 11, 0.08)' : 'rgba(15, 23, 42, 0.4)',
                  border: `1px solid ${rec.category === 'medical' ? 'rgba(239, 68, 68, 0.2)' : rec.category === 'recovery' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255, 255, 255, 0.04)'}`,
                  padding: '0.85rem 1rem', borderRadius: '8px',
                  color: rec.category === 'medical' ? '#f87171' : rec.category === 'recovery' ? '#f59e0b' : '#e2e8f0',
                  display: 'flex', alignItems: 'center', gap: '0.65rem'
                }}>
                  <span style={{ fontSize: '1rem' }}>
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
