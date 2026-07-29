import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { useDivisionScope } from '@/hooks/useDivisionScope';
import { usePermissions } from '@/hooks/usePermissions';
import { KPICard } from '@/components/shared/KPICard';
import { AthleteAvatar } from '@/components/shared/AthleteAvatar';
import { calculatePlayerAvailability } from '@/lib/calculations/availability';
import { toast } from 'sonner';
import {
  Calendar,
  Activity,
  HeartPulse,
  Stethoscope,
  Apple,
  Dumbbell,
  Video,
  FileText,
  User,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  ListFilter
} from 'lucide-react';

interface TimelineItem {
  id: string;
  date: string;
  type: 'wellness' | 'rpe' | 'strength' | 'medical' | 'nutrition' | 'video_tag';
  title: string;
  summary: string;
  notes?: string;
  badgeColor: string;
  rawValues?: Record<string, any>;
}

export function PlayerDashboard() {
  const { selectedDivision } = useDivisionScope();
  const { isMedical, isAdmin } = usePermissions();
  const queryClient = useQueryClient();

  const [athletes, setAthletes] = useState<any[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  // RTP Checklist state (in offline mode, stored in LocalStorage)
  const [rtpStatus, setRtpStatus] = useState<any>(null);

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
        setSelectedPlayerId(mockPlayers[0].id);
      } else {
        try {
          const { data } = await supabase.from('players').select('id, full_name, sport, position');
          if (data && data.length > 0) {
            setAthletes(data);
            setSelectedPlayerId(data[0].id);
          }
        } catch (e) {
          console.error(e);
        }
      }
    };
    loadAthletes();
  }, []);

  const activeAthlete = athletes.find(a => a.id === selectedPlayerId);

  // 2. Load RTP Status from local storage
  useEffect(() => {
    if (!selectedPlayerId) return;
    const stored = localStorage.getItem(`rtp_status_${selectedPlayerId}`);
    if (stored) {
      setRtpStatus(JSON.parse(stored));
    } else {
      // Default RTP
      const def = {
        player_id: selectedPlayerId,
        current_stage: 1,
        checklist: {
          stage_1: [false, false],
          stage_2: [false, false],
          stage_3: [false, false],
          stage_4: [false, false]
        }
      };
      setRtpStatus(def);
    }
  }, [selectedPlayerId]);

  // 3. Query all submissions (unified query)
  const { data: timelineData, isLoading } = useQuery({
    queryKey: ['player-timeline', selectedPlayerId],
    queryFn: async () => {
      if (!selectedPlayerId) return [];

      const items: TimelineItem[] = [];

      // A. Load from mock_form_responses (Unified Event responses)
      const storedResponses = localStorage.getItem('mock_form_responses');
      const responses: any[] = storedResponses ? JSON.parse(storedResponses) : [];
      const playerResponses = responses.filter(r => r.player_id === selectedPlayerId);

      playerResponses.forEach(r => {
        if (r.template_id === 'wellness-template-id') {
          items.push({
            id: r.id,
            date: r.timestamp,
            type: 'wellness',
            title: 'Subjetivo Wellness',
            summary: `Sueño: ${r.values.sleepHours}h | Fatiga: ${r.values.sleepQuality}/5 | Dolores: ${r.values.soreness}/10`,
            notes: r.values.notes || r.values.custom_notes_extra,
            badgeColor: '#10b981',
            rawValues: r.values
          });
        } else if (r.template_id === 'rpe-template-id') {
          items.push({
            id: r.id,
            date: r.timestamp,
            type: 'rpe',
            title: `RPE Post-Sesión: ${r.values.sessionType}`,
            summary: `Carga Interna RPE: ${r.values.rpe}/10 | Duración: ${r.values.duration} mins`,
            notes: r.values.notes,
            badgeColor: '#ec4899',
            rawValues: r.values
          });
        } else if (r.template_id === 'strength-template-id') {
          items.push({
            id: r.id,
            date: r.timestamp,
            type: 'strength',
            title: `Test de Fuerza: ${r.values.exercise}`,
            summary: `Resultado: ${r.values.oneRepMax} kg/valor | Reps: ${r.values.reps || 1}`,
            notes: r.values.notes,
            badgeColor: '#a78bfa',
            rawValues: r.values
          });
        } else if (r.template_id === 'medical-template-id') {
          items.push({
            id: r.id,
            date: r.timestamp,
            type: 'medical',
            title: `Reporte Médico: ${r.values.injuryType}`,
            summary: `Gravedad: ${r.values.severity}/5 | Apto: ${r.values.readyToPlay ? 'Apto' : 'En tratamiento'}`,
            notes: r.values.notes,
            badgeColor: '#f87171',
            rawValues: r.values
          });
        } else if (r.template_id === 'nutrition-template-id') {
          items.push({
            id: r.id,
            date: r.timestamp,
            type: 'nutrition',
            title: 'Registro Nutricional',
            summary: `Calorías: ${r.values.calories} kcal | Agua: ${r.values.waterIntake}L | Cumplimiento: ${r.values.compliance}/5`,
            notes: r.values.notes,
            badgeColor: '#f59e0b',
            rawValues: r.values
          });
        }
      });

      // B. Load from legacy matches tagging events if linked
      const storedVideoEvents = localStorage.getItem('mock_video_events');
      if (storedVideoEvents) {
        const events: any[] = JSON.parse(storedVideoEvents);
        const playerVideoTags = events.filter(e => e.player_id === selectedPlayerId);

        playerVideoTags.forEach(e => {
          items.push({
            id: e.id,
            date: e.created_at || new Date().toISOString(),
            type: 'video_tag',
            title: `Etiqueta de Video: ${e.action_type}`,
            summary: `Minuto ${Math.floor(e.timestamp_seconds / 60)}:${String(e.timestamp_seconds % 60).padStart(2, '0')} | Resultado: ${e.result || 'N/A'}`,
            notes: e.notes || `Clip registrado de ${e.action_type}`,
            badgeColor: '#38bdf8'
          });
        });
      }

      // Sort timeline chronologically (latest first)
      return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
  });

  // Calculate dynamic availability
  const availability = useMemo(() => {
    if (!timelineData) {
      return {
        status: 'available',
        label: 'Disponible',
        color: '#10b981',
        bgColor: 'rgba(16,185,129,0.12)',
        reasons: ['No hay registros previos']
      } as any;
    }

    const medicals = timelineData.filter(i => i.type === 'medical').map(i => ({
      readyToPlay: i.rawValues?.readyToPlay,
      injury: i.title,
      notes: i.notes
    }));

    const wellness = timelineData.filter(i => i.type === 'wellness').map(i => ({
      sleep: i.rawValues?.sleepHours,
      soreness: i.rawValues?.soreness,
      stress: i.rawValues?.stress
    }));

    return calculatePlayerAvailability(wellness, medicals, rtpStatus);
  }, [timelineData, rtpStatus]);

  // Compute stats for KPI cards
  const stats = useMemo(() => {
    if (!timelineData) return { avgSleep: 7, lastCMJ: 0, weeklyRpeLoad: 0 };
    
    const wellness = timelineData.filter(i => i.type === 'wellness');
    const sleepSum = wellness.reduce((sum, w) => sum + (w.rawValues?.sleepHours || 7), 0);
    const avgSleep = wellness.length > 0 ? (sleepSum / wellness.length).toFixed(1) : '7.5';

    const testings = timelineData.filter(i => i.type === 'strength' && i.title.includes('CMJ'));
    const lastCMJ = testings.length > 0 ? testings[0].rawValues?.oneRepMax : 0;

    const rpes = timelineData.filter(i => i.type === 'rpe');
    const weeklyRpeLoad = rpes.reduce((sum, r) => sum + (r.rawValues?.rpe * r.rawValues?.duration || 0), 0);

    return { avgSleep, lastCMJ, weeklyRpeLoad };
  }, [timelineData]);

  // RTP Stage descriptions
  const RTP_STAGES = [
    { stage: 1, name: 'Reposo y Control Médico', items: ['Ausencia de dolor en reposo', 'Aprobación del kinesiólogo'] },
    { stage: 2, name: 'Trabajo Aeróbico Leve sin impacto', items: ['Bici fija 20 minutos sin molestias', 'Trota lineal suave 10 minutos'] },
    { stage: 3, name: 'Destreza y Fuerza sin contacto', items: ['CMJ > 80% de simetría', 'Ejercicios de fuerza lineal con carga'] },
    { stage: 4, name: 'Contacto Progresivo', items: ['Tackle/Choque a escudo 50%', 'Sesión completa de juego reducido'] },
    { stage: 5, name: 'Alta Competitiva', items: ['Aprobación final staff médico'] }
  ];

  const handleToggleChecklist = (stage: string, idx: number, val: boolean) => {
    if (!isMedical && !isAdmin) {
      toast.error('Solo el personal médico puede editar la rehabilitación');
      return;
    }
    const updated = { ...rtpStatus };
    if (!updated.checklist[stage]) updated.checklist[stage] = [];
    updated.checklist[stage][idx] = val;
    setRtpStatus(updated);
    localStorage.setItem(`rtp_status_${selectedPlayerId}`, JSON.stringify(updated));
  };

  const handleNextStage = () => {
    if (rtpStatus.current_stage >= 5) return;
    const updated = { ...rtpStatus, current_stage: rtpStatus.current_stage + 1 };
    setRtpStatus(updated);
    localStorage.setItem(`rtp_status_${selectedPlayerId}`, JSON.stringify(updated));
    toast.success(`Jugador promovido a RTP Etapa ${updated.current_stage}: ${RTP_STAGES[updated.current_stage - 1].name}`);
  };

  const handleDischarge = () => {
    // Medical discharge (Alta deportiva)
    const storedResponses = localStorage.getItem('mock_form_responses');
    const responses: any[] = storedResponses ? JSON.parse(storedResponses) : [];
    responses.unshift({
      id: `local-resp-${Date.now()}`,
      template_id: 'medical-template-id',
      player_id: selectedPlayerId,
      submitted_by: null,
      timestamp: new Date().toISOString(),
      values: { injuryType: 'Alta Deportiva', severity: 1, readyToPlay: true, notes: 'Recuperación completada de RTP.' },
      template_version: 1,
      created_at: new Date().toISOString()
    });
    localStorage.setItem('mock_form_responses', JSON.stringify(responses));
    
    // Also save in legacy key
    const storedMed = localStorage.getItem('mock_medical_submissions');
    const medical = storedMed ? JSON.parse(storedMed) : [];
    medical.unshift({
      id: `local-med-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      athlete: { id: selectedPlayerId, name: activeAthlete?.full_name || '' },
      injury: 'Alta Deportiva',
      status: 'Alta Deportiva',
      expectedReturn: 'Alta'
    });
    localStorage.setItem('mock_medical_submissions', JSON.stringify(medical));

    const updated = { ...rtpStatus, current_stage: 5 };
    setRtpStatus(updated);
    localStorage.setItem(`rtp_status_${selectedPlayerId}`, JSON.stringify(updated));

    queryClient.invalidateQueries({ queryKey: ['player-timeline', selectedPlayerId] });
    toast.success('Alta médica registrada con éxito. Jugador disponible.');
  };

  const filteredTimeline = useMemo(() => {
    if (!timelineData) return [];
    if (activeFilter === 'all') return timelineData;
    return timelineData.filter(i => i.type === activeFilter);
  }, [timelineData, activeFilter]);

  return (
    <div style={{ color: '#fff', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Top Selector Panel */}
      <div className="card" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{
            width: '44px', height: '44px', borderRadius: '12px',
            background: 'linear-gradient(135deg, rgba(99,102,241,0.2), rgba(99,102,241,0.05))',
            border: '1px solid rgba(99,102,241,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <User size={20} color="#818cf8" />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>Ficha de Jugador</h3>
            <p style={{ margin: 0, color: '#64748b', fontSize: '0.8rem' }}>Historial clínico, físico y deportivo consolidado</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <label style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: 600 }}>Seleccionar Atleta:</label>
          <select
            value={selectedPlayerId}
            onChange={e => setSelectedPlayerId(e.target.value)}
            style={{ minWidth: '220px', padding: '0.45rem 1rem' }}
          >
            {athletes.map(a => (
              <option key={a.id} value={a.id}>{a.full_name} ({a.position || a.sport})</option>
            ))}
          </select>
        </div>
      </div>

      {activeAthlete && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '2rem', alignItems: 'flex-start' }} className="responsive-profile-grid">
          
          {/* Main profile section */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            {/* Availability Status Box */}
            <div className="card" style={{ padding: '2rem', display: 'flex', gap: '2rem', alignItems: 'center', backgroundColor: 'rgba(30,41,59,0.3)', border: `1px solid ${availability.color}25` }}>
              <AthleteAvatar name={activeAthlete.full_name} />
              
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>{activeAthlete.full_name}</h2>
                  <span style={{
                    fontSize: '0.75rem', padding: '0.25rem 0.75rem', borderRadius: '20px',
                    fontWeight: 700, color: availability.color, backgroundColor: availability.bgColor,
                    border: `1px solid ${availability.color}40`, textTransform: 'uppercase'
                  }}>
                    {availability.label}
                  </span>
                </div>
                <p style={{ margin: '0.25rem 0 1rem 0', color: '#94a3b8', fontSize: '0.85rem' }}>Posición: {activeAthlete.position} | Deporte: {activeAthlete.sport.toUpperCase()}</p>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {availability.reasons.map((r: string, idx: number) => (
                    <span key={idx} style={{ fontSize: '0.82rem', color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <ShieldAlert size={12} color={availability.color} /> {r}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* KPIs */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem' }}>
              <KPICard label="Promedio Sueño" value={`${stats.avgSleep}h`} trend="Wellness logs" />
              <KPICard label="Último CMJ (Potencia)" value={stats.lastCMJ > 0 ? `${stats.lastCMJ} cm` : 'N/D'} trend="Strength testing" />
              <KPICard label="Carga RPE Semanal" value={`${stats.weeklyRpeLoad}`} trend="RPE x Minutos" trendType="warning" />
            </div>

            {/* RTP Rehabilitation Manager */}
            {(availability.status === 'rtp' || availability.status === 'unavailable') && rtpStatus && (
              <div className="card" style={{ padding: '2rem', border: '1px solid rgba(245,158,11,0.25)', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div>
                  <h3 style={{ margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f59e0b' }}>
                    🏥 Protocolo Return-to-Play (RTP)
                  </h3>
                  <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.82rem' }}>Monitoreo de etapas para el retorno seguro a la competencia</p>
                </div>

                {/* Stages progress bar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', margin: '1rem 0' }}>
                  <div style={{ position: 'absolute', top: '13px', left: '20px', right: '20px', height: '3px', backgroundColor: 'rgba(255,255,255,0.06)', zIndex: 1 }} />
                  <div style={{ position: 'absolute', top: '13px', left: '20px', width: `${((rtpStatus.current_stage - 1) / 4) * 100}%`, height: '3px', backgroundColor: '#f59e0b', zIndex: 1, transition: 'width 0.3s ease' }} />
                  
                  {RTP_STAGES.map((s) => {
                    const isActive = s.stage === rtpStatus.current_stage;
                    const isPassed = s.stage < rtpStatus.current_stage;
                    return (
                      <div key={s.stage} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 2, gap: '0.4rem', cursor: 'pointer' }}>
                        <div style={{
                          width: '30px', height: '30px', borderRadius: '50%',
                          backgroundColor: isPassed ? '#f59e0b' : isActive ? 'rgba(30,41,59,0.9)' : '#1e293b',
                          border: `2px solid ${isPassed || isActive ? '#f59e0b' : 'rgba(255,255,255,0.1)'}`,
                          color: isPassed ? '#1e293b' : isActive ? '#f59e0b' : '#64748b',
                          fontWeight: 700, fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center'
                        }}>
                          {isPassed ? '✓' : s.stage}
                        </div>
                        <span style={{ fontSize: '0.65rem', fontWeight: isActive ? 700 : 500, color: isActive ? '#f59e0b' : '#64748b', maxWidth: '80px', textAlign: 'center' }}>
                          {s.stage === 5 ? 'Alta' : `Etapa ${s.stage}`}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Current Stage Checklist */}
                {rtpStatus.current_stage <= 4 && (
                  <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '1.25rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: '#e2e8f0' }}>
                      Requisitos Etapa {rtpStatus.current_stage}: {RTP_STAGES[rtpStatus.current_stage - 1].name}
                    </h4>
                    
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {RTP_STAGES[rtpStatus.current_stage - 1].items.map((item, idx) => {
                        const stageKey = `stage_${rtpStatus.current_stage}`;
                        const isChecked = rtpStatus.checklist[stageKey]?.[idx] || false;
                        return (
                          <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', fontSize: '0.85rem' }}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={e => handleToggleChecklist(stageKey, idx, e.target.checked)}
                              style={{ width: '16px', height: '16px' }}
                            />
                            <span style={{ color: isChecked ? '#94a3b8' : '#e2e8f0', textDecoration: isChecked ? 'line-through' : 'none' }}>
                              {item}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {(isMedical || isAdmin) && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem' }}>
                        <button
                          onClick={handleNextStage}
                          className="btn-secondary"
                          style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          Siguiente Etapa <ArrowRight size={12} />
                        </button>
                        <button
                          onClick={handleDischarge}
                          className="btn-primary"
                          style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', backgroundColor: '#10b981', borderColor: '#10b981', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                        >
                          <CheckCircle2 size={12} /> Dar de Alta
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Chronological Timeline */}
            <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>Historial Consolidado (Timeline)</h3>
                
                {/* Timeline Filters */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <ListFilter size={14} color="#64748b" />
                  <button onClick={() => setActiveFilter('all')} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px', backgroundColor: activeFilter === 'all' ? '#1e293b' : 'transparent', color: activeFilter === 'all' ? '#60a5fa' : '#94a3b8' }}>Todos</button>
                  <button onClick={() => setActiveFilter('wellness')} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px', backgroundColor: activeFilter === 'wellness' ? '#1e293b' : 'transparent', color: activeFilter === 'wellness' ? '#34d399' : '#94a3b8' }}>Wellness</button>
                  <button onClick={() => setActiveFilter('rpe')} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px', backgroundColor: activeFilter === 'rpe' ? '#1e293b' : 'transparent', color: activeFilter === 'rpe' ? '#ec4899' : '#94a3b8' }}>RPE</button>
                  <button onClick={() => setActiveFilter('medical')} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px', backgroundColor: activeFilter === 'medical' ? '#1e293b' : 'transparent', color: activeFilter === 'medical' ? '#f87171' : '#94a3b8' }}>Médico</button>
                  <button onClick={() => setActiveFilter('strength')} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px', backgroundColor: activeFilter === 'strength' ? '#1e293b' : 'transparent', color: activeFilter === 'strength' ? '#a78bfa' : '#94a3b8' }}>Tests</button>
                  <button onClick={() => setActiveFilter('video_tag')} style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px', backgroundColor: activeFilter === 'video_tag' ? '#1e293b' : 'transparent', color: activeFilter === 'video_tag' ? '#38bdf8' : '#94a3b8' }}>Video</button>
                </div>
              </div>

              {isLoading ? (
                <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>Cargando timeline...</div>
              ) : filteredTimeline.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 1rem', border: '1px dashed rgba(255,255,255,0.06)', borderRadius: '8px', color: '#64748b' }}>
                  No se encontraron registros de eventos para este filtro.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', position: 'relative', paddingLeft: '1rem', borderLeft: '2px solid rgba(255,255,255,0.04)' }}>
                  {filteredTimeline.map((item) => (
                    <div key={item.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '0.4rem', backgroundColor: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '12px' }}>
                      
                      {/* Timeline dot */}
                      <div style={{
                        position: 'absolute', top: '1.25rem', left: '-1.45rem',
                        width: '12px', height: '12px', borderRadius: '50%',
                        backgroundColor: item.badgeColor, border: '3px solid #0f172a', zIndex: 10
                      }} />

                      {/* Header log */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#f1f5f9' }}>{item.title}</span>
                        <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                          <Calendar size={12} /> {new Date(item.date).toLocaleDateString('es-AR')}
                        </span>
                      </div>

                      {/* Summary */}
                      <p style={{ margin: 0, fontSize: '0.85rem', color: '#cbd5e1' }}>{item.summary}</p>
                      
                      {/* Notes */}
                      {item.notes && (
                        <p style={{ margin: '0.25rem 0 0 0', padding: '0.4rem 0.75rem', borderLeft: `2px solid ${item.badgeColor}60`, backgroundColor: 'rgba(0,0,0,0.1)', fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic', borderRadius: '0 4px 4px 0' }}>
                          {item.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Sidebar widget panel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* Quick Profile Summary */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#f1f5f9', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
                Datos Generales
              </h4>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.82rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Posición:</span>
                  <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{activeAthlete.position || 'N/A'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Deporte:</span>
                  <span style={{ color: '#cbd5e1', fontWeight: 600, textTransform: 'capitalize' }}>{activeAthlete.sport}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>ID Atleta:</span>
                  <span style={{ color: '#64748b', fontFamily: 'monospace', fontSize: '0.65rem' }}>{activeAthlete.id.substring(0, 8)}...</span>
                </div>
              </div>
            </div>

            {/* Medical history quick list */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#f1f5f9', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
                Historial de Lesiones
              </h4>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', maxHeight: '200px', overflowY: 'auto' }}>
                {timelineData?.filter(i => i.type === 'medical').map((med) => (
                  <div key={med.id} style={{ display: 'flex', flexDirection: 'column', fontSize: '0.8rem', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.5rem' }}>
                    <span style={{ fontWeight: 600, color: '#f87171' }}>{med.title.replace('Reporte Médico: ', '')}</span>
                    <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{new Date(med.date).toLocaleDateString('es-AR')}</span>
                  </div>
                ))}
                {timelineData?.filter(i => i.type === 'medical').length === 0 && (
                  <span style={{ fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic' }}>Sin reportes de lesiones.</span>
                )}
              </div>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
export default PlayerDashboard;
