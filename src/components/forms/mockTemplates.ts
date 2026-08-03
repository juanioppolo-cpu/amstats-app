import type { FormTemplate, FormResponse } from './types';

export const DEFAULT_MOCK_TEMPLATES: FormTemplate[] = [
  {
    id: 'wellness-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Cuestionario Wellness Diario',
    description: 'Control de fatiga, calidad de sueño y dolores musculares.',
    sport: 'rugby',
    fields: [
      { id: 'sleepHours', label: 'Horas de Sueño', type: 'number', required: true },
      { id: 'sleepQuality', label: 'Calidad de Sueño (1-10)', type: 'likert', required: true },
      { id: 'soreness', label: 'Dolor Muscular (1-10)', type: 'likert', required: true },
      { id: 'stress', label: 'Nivel de Estrés (1-10)', type: 'likert', required: true },
      { id: 'notes', label: 'Notas / Comentarios', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'medical', 'player'],
      write_roles: ['owner', 'coach', 'medical', 'player']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'rpe-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Carga de Sesión (RPE)',
    description: 'Registro de esfuerzo percibido y duración del entrenamiento.',
    sport: 'rugby',
    fields: [
      { id: 'sessionType', label: 'Tipo de Sesión', type: 'select', required: true, options: ['Entrenamiento Rugby', 'Entrenamiento Hockey', 'Gimnasio', 'Físico', 'Partido'] },
      { id: 'rpe', label: 'Esfuerzo Percibido (1-10)', type: 'likert', required: true },
      { id: 'duration', label: 'Duración (Minutos)', type: 'number', required: true },
      { id: 'notes', label: 'Notas', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'medical', 'player'],
      write_roles: ['owner', 'coach', 'medical', 'player']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // === FUERZA: matches route /forms/fuerza-template-id ===
  {
    id: 'fuerza-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Testing de Fuerza & Salto',
    description: 'Evaluación periódica de 1RM y altura de salto vertical.',
    sport: 'rugby',
    fields: [
      { id: 'jumpHeight', label: 'Salto Vertical (cm)', type: 'number', required: true },
      { id: 'benchPress1RM', label: '1RM Bench Press (kg)', type: 'number', required: true },
      { id: 'squat1RM', label: '1RM Sentadilla (kg)', type: 'number', required: true },
      { id: 'notes', label: 'Observaciones de fuerza', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'medical', 'player'],
      write_roles: ['owner', 'coach', 'player']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // Keep legacy alias for existing saved responses
  {
    id: 'strength-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Testing de Fuerza & Salto',
    description: 'Evaluación periódica de 1RM y altura de salto vertical.',
    sport: 'rugby',
    fields: [
      { id: 'jumpHeight', label: 'Salto Vertical (cm)', type: 'number', required: true },
      { id: 'benchPress1RM', label: '1RM Bench Press (kg)', type: 'number', required: true },
      { id: 'squat1RM', label: '1RM Sentadilla (kg)', type: 'number', required: true },
      { id: 'notes', label: 'Observaciones de fuerza', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'medical', 'player'],
      write_roles: ['owner', 'coach', 'player']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // === MEDICO: matches route /forms/medico-template-id ===
  {
    id: 'medico-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Parte Médico / Lesión',
    description: 'Registro clínico de lesiones: diagnóstico OSICS, mecanismo, zona anatómica y recurrencia.',
    sport: 'rugby',
    fields: [
      { id: 'injuryDate', label: 'Fecha de Lesión', type: 'date', required: true },
      { id: 'injuryType', label: 'Tipo de Lesión', type: 'select', required: true, options: ['Contusiva', 'Muscular', 'Tendinosa', 'Articular', 'Ligamentaria'] },
      { id: 'mechanism', label: 'Mecanismo', type: 'select', required: true, options: ['Contacto', 'No Contacto'] },
      { id: 'zone', label: 'Zona', type: 'select', required: true, options: ['Anterior', 'Posterior', 'Interno', 'Externo'] },
      { id: 'hemisphere', label: 'Hemisferio', type: 'select', required: true, options: ['Derecho', 'Izquierdo', 'Bilateral'] },
      { id: 'diagnosis', label: 'Diagnóstico (OSICS)', type: 'select', required: true, options: [
        'Desgarro muscular isquiotibial',
        'Desgarro muscular cuádriceps',
        'Desgarro muscular gemelo',
        'Desgarro muscular aductor',
        'Contractura muscular',
        'Distensión muscular',
        'Esguince de tobillo grado I',
        'Esguince de tobillo grado II',
        'Esguince de tobillo grado III',
        'Esguince de rodilla (LCA)',
        'Esguince de rodilla (LCL/LCM)',
        'Lesión meniscal',
        'Tendinopatía rotuliana',
        'Tendinopatía aquileana',
        'Fascitis plantar',
        'Fractura por estrés',
        'Contusión ósea',
        'Luxación / Subluxación',
        'Síndrome de impingement',
        'Hernia discal',
        'Lumbalgia mecánica',
        'Pubalgia',
        'Periostitis tibial',
        'Conmoción cerebral',
        'Laceración / Herida',
        'Otro'
      ]},
      { id: 'recurrence', label: 'Recurrencia', type: 'select', required: true, options: ['Sí', 'No'] },
      { id: 'moment', label: 'Momento', type: 'select', required: true, options: ['Pre-Temporada', 'Competencia', 'Post-Temporada'] },
      { id: 'notes', label: 'Observaciones Clínicas', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'medical'],
      write_roles: ['owner', 'medical']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // Keep legacy alias for existing saved responses
  {
    id: 'medical-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Parte Médico / Lesión',
    description: 'Registro clínico de lesiones: diagnóstico OSICS, mecanismo, zona anatómica y recurrencia.',
    sport: 'rugby',
    fields: [
      { id: 'injuryDate', label: 'Fecha de Lesión', type: 'date', required: true },
      { id: 'injuryType', label: 'Tipo de Lesión', type: 'select', required: true, options: ['Contusiva', 'Muscular', 'Tendinosa', 'Articular', 'Ligamentaria'] },
      { id: 'mechanism', label: 'Mecanismo', type: 'select', required: true, options: ['Contacto', 'No Contacto'] },
      { id: 'zone', label: 'Zona', type: 'select', required: true, options: ['Anterior', 'Posterior', 'Interno', 'Externo'] },
      { id: 'hemisphere', label: 'Hemisferio', type: 'select', required: true, options: ['Derecho', 'Izquierdo', 'Bilateral'] },
      { id: 'diagnosis', label: 'Diagnóstico (OSICS)', type: 'select', required: true, options: [
        'Desgarro muscular isquiotibial', 'Desgarro muscular cuádriceps', 'Contractura muscular',
        'Esguince de tobillo grado I', 'Esguince de rodilla (LCA)', 'Otro'
      ]},
      { id: 'recurrence', label: 'Recurrencia', type: 'select', required: true, options: ['Sí', 'No'] },
      { id: 'moment', label: 'Momento', type: 'select', required: true, options: ['Pre-Temporada', 'Competencia', 'Post-Temporada'] },
      { id: 'notes', label: 'Observaciones Clínicas', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'medical'],
      write_roles: ['owner', 'medical']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // === ANTROPOMETRIA: matches route /forms/antropometria-template-id ===
  {
    id: 'antropometria-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Antropometría (ISAK)',
    description: 'Evaluación antropométrica fraccionada de composición corporal (5 componentes, somatotipo y gasto energético).',
    sport: 'rugby',
    fields: [
      { id: 'weight', label: 'Peso Corporal (kg)', type: 'number', required: true },
      { id: 'height', label: 'Talla (cm)', type: 'number', required: true },
      { id: 'fatPct', label: '% Grasa Corporal', type: 'number', required: true },
      { id: 'musclePct', label: '% Masa Muscular', type: 'number', required: true },
      { id: 'sumOfFolds', label: 'Sumatoria 6 Pliegues (mm)', type: 'number', required: false },
      { id: 'waistCirc', label: 'Perímetro Cintura (cm)', type: 'number', required: false },
      { id: 'notes', label: 'Observaciones Nutrición', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'nutritionist', 'player'],
      write_roles: ['owner', 'nutritionist', 'player']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // Keep legacy alias
  {
    id: 'nutrition-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Antropometría',
    description: 'Evaluación antropométrica fraccionada de composición corporal.',
    sport: 'rugby',
    fields: [
      { id: 'waterIntake', label: 'Consumo de Agua (Litros)', type: 'number', required: true },
      { id: 'proteinGrams', label: 'Proteínas Consumidas (g)', type: 'number', required: true },
      { id: 'mealCompliance', label: 'Cumplimiento de Comidas (Sí/No)', type: 'boolean', required: true },
      { id: 'notes', label: 'Notas de Nutrición', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'nutritionist', 'player'],
      write_roles: ['owner', 'nutritionist', 'player']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // === CAMPO: matches route /forms/campo-template-id ===
  {
    id: 'campo-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Cargas Físicas & GPS',
    description: 'Registro manual de métricas de campo: RPE, distancia, sprints y velocidad máxima.',
    sport: 'rugby',
    fields: [
      { id: 'sessionType', label: 'Tipo de Sesión', type: 'select', required: true, options: ['Entrenamiento', 'Partido', 'Físico', 'Regenerativo'] },
      { id: 'rpe', label: 'RPE (1-10)', type: 'likert', required: true },
      { id: 'duration', label: 'Duración (min)', type: 'number', required: true },
      { id: 'totalDistance', label: 'Distancia Total (m)', type: 'number', required: false },
      { id: 'hsrDistance', label: 'HSR > 19.8 km/h (m)', type: 'number', required: false },
      { id: 'sprintDistance', label: 'Sprint > 25 km/h (m)', type: 'number', required: false },
      { id: 'maxSpeed', label: 'Velocidad Máxima (km/h)', type: 'number', required: false },
      { id: 'notes', label: 'Notas', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'medical', 'player'],
      write_roles: ['owner', 'coach']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  // === ASISTENCIA: matches route /forms/asistencia-template-id ===
  {
    id: 'asistencia-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Asistencia al Entrenamiento',
    description: 'Control de presencia, puntualidad y motivo de ausencia del plantel.',
    sport: 'rugby',
    fields: [
      { id: 'status', label: 'Estado', type: 'select', required: true, options: ['Presente', 'Ausente Justificado', 'Ausente Injustificado', 'Llegada Tarde'] },
      { id: 'sessionType', label: 'Tipo de Sesión', type: 'select', required: true, options: ['Entrenamiento Rugby', 'Entrenamiento Hockey', 'Gimnasio', 'Físico', 'Recuperación'] },
      { id: 'arrivalTime', label: 'Hora de Llegada', type: 'text', required: false },
      { id: 'reason', label: 'Motivo de Ausencia', type: 'text', required: false },
      { id: 'notes', label: 'Notas', type: 'text', required: false }
    ],
    permissions: {
      view_roles: ['owner', 'coach'],
      write_roles: ['owner', 'coach']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: 'secuencias-template-id',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Secuencias de Juego',
    description: 'Formulario e importación de secuencias de mauls, scrums y posesión.',
    sport: 'rugby',
    fields: [
      { id: 'matchName', label: 'Rival / Partido', type: 'text', required: true },
      { id: 'sequenceType', label: 'Tipo de Secuencia', type: 'select', required: true, options: ['Maul', 'Scrum', 'Ruck', 'Lineout', 'Contraataque'] },
      { id: 'duration', label: 'Duración (seg)', type: 'number', required: true }
    ],
    permissions: {
      view_roles: ['owner', 'coach', 'video-tagging'],
      write_roles: ['owner', 'coach', 'video-tagging']
    },
    version: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

export const INITIAL_MOCK_RESPONSES: FormResponse[] = [];

export function seedMockForms() {
  const storedTpl = localStorage.getItem('mock_form_templates');
  
  // Overwrite templates in localStorage to make sure the 2 new ones exist
  localStorage.setItem('mock_form_templates', JSON.stringify(DEFAULT_MOCK_TEMPLATES));

  // Guard to prevent overwriting user-entered responses on refresh
  if (localStorage.getItem('mock_form_responses')) {
    return;
  }

  // Always regenerate rich 10-day dataset on startup to ensure fresh analytical graphs
  const generatedResponses: FormResponse[] = [];
  const playerIds = [
    { id: '55555555-1111-1111-1111-111111111111', name: 'John Doe', sport: 'rugby' },
    { id: '66666666-1111-1111-1111-111111111111', name: 'Jane Smith', sport: 'hockey' },
    { id: '77777777-1111-1111-1111-111111111111', name: 'Santiago Gomez', sport: 'rugby' },
    { id: '88888888-1111-1111-1111-111111111111', name: 'Delfina Ortiz', sport: 'hockey' }
  ];

  const now = new Date();
  for (let i = 10; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const dateString = date.toISOString();

    playerIds.forEach(p => {
      // 1. Wellness logs
      let sleepHours = 7 + Math.random() * 1.8;
      let sleepQuality = Math.floor(6 + Math.random() * 4); // standard 6-9
      let soreness = Math.floor(1 + Math.random() * 3); // standard low soreness 1-3
      let stress = Math.floor(2 + Math.random() * 3);

      if (p.name === 'Santiago Gomez') {
        // Santiago has bad sleep and high soreness due to injury
        sleepHours = 5 + Math.random() * 1.5;
        sleepQuality = Math.floor(3 + Math.random() * 2);
        soreness = Math.floor(6 + Math.random() * 3);
        stress = Math.floor(5 + Math.random() * 4);
      }

      generatedResponses.push({
        id: `resp-well-${p.name}-${i}`,
        template_id: 'wellness-template-id',
        player_id: p.id,
        submitted_by: p.id,
        timestamp: dateString,
        values: {
          sleepHours: parseFloat(sleepHours.toFixed(1)),
          sleepQuality,
          soreness,
          stress,
          notes: soreness > 6 ? 'Mucha fatiga post-partido' : 'Bien'
        },
        template_version: 1,
        created_at: dateString
      });

      // 2. RPE logs (excluding Sundays)
      if (date.getDay() !== 0) {
        let rpe = Math.floor(4 + Math.random() * 4); // 4 to 7 RPE
        let duration = 60 + Math.floor(Math.random() * 5) * 6; // 60-90 mins
        
        if (p.name === 'John Doe') rpe = Math.floor(6 + Math.random() * 3); // John trains harder
        
        // Santiago Gomez got injured 4 days ago, so no training from day 4 onwards
        if (p.name === 'Santiago Gomez' && i <= 4) {
          // Keep it skipped
        } else {
          generatedResponses.push({
            id: `resp-rpe-${p.name}-${i}`,
            template_id: 'rpe-template-id',
            player_id: p.id,
            submitted_by: p.id,
            timestamp: dateString,
            values: {
              sessionType: p.sport === 'rugby' ? 'Entrenamiento Rugby' : 'Entrenamiento Hockey',
              rpe,
              duration,
              notes: rpe > 7 ? 'Carga intensa' : 'Buen ritmo'
            },
            template_version: 1,
            created_at: dateString
          });
        }
      }

      // 3. Nutrition logs
      let water = 2.0 + Math.random() * 1.5;
      let protein = 120 + Math.floor(Math.random() * 60);
      let compliant = Math.random() > 0.2;

      generatedResponses.push({
        id: `resp-nut-${p.name}-${i}`,
        template_id: 'nutrition-template-id',
        player_id: p.id,
        submitted_by: p.id,
        timestamp: dateString,
        values: {
          waterIntake: parseFloat(water.toFixed(1)),
          proteinGrams: protein,
          mealCompliance: compliant,
          notes: compliant ? 'Plan al día' : 'Comida libre realizada'
        },
        template_version: 1,
        created_at: dateString
      });

      // 4. Strength Testing (Seed only on Day 7 to simulate a weekly testing event)
      if (i === 7) {
        let jump = p.sport === 'rugby' ? 38 + Math.floor(Math.random() * 10) : 32 + Math.floor(Math.random() * 8);
        let bench = p.sport === 'rugby' ? 95 + Math.floor(Math.random() * 30) : 55 + Math.floor(Math.random() * 15);
        let squat = p.sport === 'rugby' ? 120 + Math.floor(Math.random() * 40) : 80 + Math.floor(Math.random() * 20);

        generatedResponses.push({
          id: `resp-str-${p.name}-${i}`,
          template_id: 'strength-template-id',
          player_id: p.id,
          submitted_by: p.id,
          timestamp: dateString,
          values: {
            jumpHeight: jump,
            benchPress1RM: bench,
            squat1RM: squat,
            notes: 'Testeo de fuerza mensual realizado con éxito'
          },
          template_version: 1,
          created_at: dateString
        });
      }
    });
  }

  // 5. Medical reports (Only for players with active alerts)
  // Add specific medical record for Santiago Gomez 4 days ago
  const injuryDate = new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000).toISOString();
  generatedResponses.push({
    id: `resp-med-santiago`,
    template_id: 'medical-template-id',
    player_id: '77777777-1111-1111-1111-111111111111',
    submitted_by: '11111111-1111-1111-1111-111111111111',
    timestamp: injuryDate,
    values: {
      injuryDate: injuryDate.split('T')[0],
      injuryType: 'Muscular',
      mechanism: 'No Contacto',
      zone: 'Posterior',
      hemisphere: 'Derecho',
      diagnosis: 'Desgarro muscular isquiotibial',
      recurrence: 'No',
      moment: 'Competencia',
      notes: 'Desgarro grado II en isquiotibial derecho. Tratamiento fisiokinésico indicado.'
    },
    template_version: 1,
    created_at: injuryDate
  });

  localStorage.setItem('mock_form_responses', JSON.stringify(generatedResponses));
}
