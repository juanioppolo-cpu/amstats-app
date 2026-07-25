export type AvailabilityStatus = 'available' | 'controlled' | 'rtp' | 'unavailable';

export interface PlayerAvailability {
  status: AvailabilityStatus;
  label: string;
  color: string;
  bgColor: string;
  reasons: string[];
}

export function calculatePlayerAvailability(
  wellnessSubmissions: any[],
  medicalSubmissions: any[],
  rtpStatus: any
): PlayerAvailability {
  const reasons: string[] = [];

  // 1. Check Medical Status first (Absolute Override)
  const lastMedical = medicalSubmissions[0];
  if (lastMedical) {
    const isReady = lastMedical.readyToPlay !== undefined 
      ? lastMedical.readyToPlay 
      : (lastMedical.status === 'Alta Deportiva' || lastMedical.status === 'Apto');

    if (!isReady) {
      // Check if they are active in RTP rehab stage
      if (rtpStatus && rtpStatus.current_stage < 5) {
        return {
          status: 'rtp',
          label: 'En RTP (Rehabilitación)',
          color: '#f59e0b',
          bgColor: 'rgba(245,158,11,0.12)',
          reasons: [`Lesión Médica Activa - Etapa RTP ${rtpStatus.current_stage}/5`, lastMedical.notes || lastMedical.injury]
        };
      }

      return {
        status: 'unavailable',
        label: 'No Disponible',
        color: '#ef4444',
        bgColor: 'rgba(239,68,68,0.12)',
        reasons: ['Lesión Médica Activa', lastMedical.notes || lastMedical.injury]
      };
    }
  }

  // 2. Check subjective Wellness (Soreness / Sleep / Stress)
  // Look at the last 3 wellness entries
  const lastWellness = wellnessSubmissions.slice(0, 3);
  if (lastWellness.length > 0) {
    let highSorenessDays = 0;
    let lowSleepDays = 0;
    let highStressDays = 0;

    lastWellness.forEach(w => {
      if (w.soreness > 5) highSorenessDays++;
      if (w.sleep < 6) lowSleepDays++;
      if (w.stress > 6) highStressDays++;
    });

    if (highSorenessDays >= 2) reasons.push('Dolor Muscular alto (2+ días consecutivos)');
    if (lowSleepDays >= 2) reasons.push('Horas de Sueño bajas (2+ días consecutivos)');
    if (highStressDays >= 2) reasons.push('Estrés alto (2+ días consecutivos)');

    if (reasons.length > 0) {
      return {
        status: 'controlled',
        label: 'Carga Controlada',
        color: '#ec4899',
        bgColor: 'rgba(236,72,153,0.12)',
        reasons
      };
    }
  }

  // 3. Otherwise, Player is Available
  return {
    status: 'available',
    label: 'Disponible',
    color: '#10b981',
    bgColor: 'rgba(16,185,129,0.12)',
    reasons: ['Parámetros de bienestar y médicos correctos']
  };
}
