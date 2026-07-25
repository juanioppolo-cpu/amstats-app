import type { CalendarEvent, EventTypeConfig, EventTypeKey, AppointmentSlot, WeeklyTemplate, AutomationLog } from './types';

export const EVENT_TYPES_CONFIG: Record<EventTypeKey, EventTypeConfig> = {
  campo: { key: 'campo', label: 'Entrenamiento de campo', color: '#10b981', badgeBg: 'rgba(16,185,129,0.12)', icon: '🌱' },
  gimnasio: { key: 'gimnasio', label: 'Gimnasio', color: '#8b5cf6', badgeBg: 'rgba(139,92,246,0.12)', icon: '🏋️‍♂️' },
  partido: { key: 'partido', label: 'Partido', color: '#ef4444', badgeBg: 'rgba(239,68,68,0.12)', icon: '🏆' },
  viaje: { key: 'viaje', label: 'Viaje', color: '#3b82f6', badgeBg: 'rgba(59,130,246,0.12)', icon: '✈️' },
  reunion: { key: 'reunion', label: 'Reunión', color: '#f59e0b', badgeBg: 'rgba(245,158,11,0.12)', icon: '📋' },
  video: { key: 'video', label: 'Video', color: '#06b6d4', badgeBg: 'rgba(6,182,212,0.12)', icon: '🎥' },
  kinesiologia: { key: 'kinesiologia', label: 'Kinesiología', color: '#ec4899', badgeBg: 'rgba(236,72,153,0.12)', icon: '🩺' },
  nutricion: { key: 'nutricion', label: 'Nutrición', color: '#84cc16', badgeBg: 'rgba(132,204,22,0.12)', icon: '🥗' },
  evaluacion: { key: 'evaluacion', label: 'Evaluación física', color: '#6366f1', badgeBg: 'rgba(99,102,241,0.12)', icon: '📈' },
  recuperacion: { key: 'recuperacion', label: 'Recuperación', color: '#14b8a6', badgeBg: 'rgba(20,184,166,0.12)', icon: '🧊' },
  institucional: { key: 'institucional', label: 'Actividad institucional', color: '#64748b', badgeBg: 'rgba(100,116,139,0.12)', icon: '🏢' },
  individual: { key: 'individual', label: 'Evento individual', color: '#a855f7', badgeBg: 'rgba(168,85,247,0.12)', icon: '👤' },
};

export const MOCK_TEAMS = [
  { id: 'plantel-superior', name: 'Plantel Superior (Top 12)' },
  { id: 'intermedia', name: 'División Intermedia' },
  { id: 'm19', name: 'Juveniles M19' }
];

export const MOCK_GROUPS = [
  { id: 'todos', name: 'Todos los Grupos' },
  { id: 'forwards', name: 'Forwards (Pack de Cuerpos)' },
  { id: 'backs', name: 'Backs (Línea de Ataque)' },
  { id: 'staff', name: 'Staff Técnico & Médico' },
  { id: 'lesionados', name: 'Grupo de Reacondicionamiento / Lesionados' }
];

export const MOCK_STAFF = [
  { id: 'st-1', name: 'Prof. Mateo Rossi', role: 'Performance Staff', title: 'Head S&C' },
  { id: 'st-2', name: 'Dr. Marcos Benítez', role: 'Medical Staff', title: 'Jefe Médico' },
  { id: 'st-3', name: 'Lic. Agustín Carballo', role: 'Medical Staff', title: 'Kinesiólogo Principal' },
  { id: 'st-4', name: 'Lic. Sofía Bianchi', role: 'Performance Staff', title: 'Nutricionista Deportiva' },
  { id: 'st-5', name: 'Gonzalo Quesada', role: 'Coach', title: 'Entrenador Principal (Head Coach)' },
  { id: 'st-6', name: 'Santiago Phelan', role: 'Coach', title: 'Entrenador de Forwards' }
];

export const INITIAL_MOCK_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-101',
    title: 'Evaluación Wellness Matutino',
    type: 'evaluacion',
    date: '2026-07-23', // Today
    startTime: '07:30',
    endTime: '08:15',
    isAllDay: false,
    location: 'Gimnasio de Alto Rendimiento',
    description: 'Completar check-in de descanso, fatiga muscular, dolor subjetivo y estado de ánimo previo al entrenamiento.',
    responsibleStaffId: 'st-1',
    responsibleStaffName: 'Prof. Mateo Rossi',
    teamId: 'plantel-superior',
    visibility: 'Team',
    isMandatory: true,
    requiresConfirmation: true,
    allowComments: true,
    allowGuests: false,
    waitingListEnabled: false,
    isPrivate: false,
    isMedicalConfidential: false,
    targetGroupNames: ['Plantel Superior'],
    participants: [
      { id: 'p-1', name: 'Santiago Gómez', role: 'Player', position: 'Pilar Derecho', status: 'Confirmado', confirmedAt: '07:32', lastNotificationStatus: 'Leído' },
      { id: 'p-2', name: 'Mateo Rossi', role: 'Player', position: 'Medio Scrum', status: 'Confirmado', confirmedAt: '07:35', lastNotificationStatus: 'Leído' },
      { id: 'p-3', name: 'Juan Cruz Mallía', role: 'Player', position: 'Apertura', status: 'Pending' as any, lastNotificationStatus: 'Entregado' },
      { id: 'p-4', name: 'Agustín Creevy', role: 'Player', position: 'Hooker', status: 'Confirmado', confirmedAt: '07:40', lastNotificationStatus: 'Leído' },
      { id: 'p-5', name: 'Tomas Lavanini', role: 'Player', position: 'Segunda Línea', status: 'No asistiré', absenceReason: 'Sobrecarga isquiotibial derecha (Tratamiento Kinesiológico)', confirmedAt: '07:28', lastNotificationStatus: 'Leído' }
    ],
    relatedContent: [
      { id: 'rc-1', type: 'wellness', title: 'Cuestionario Wellness Pre-Entreno', status: 'Pendiente' }
    ]
  },
  {
    id: 'evt-102',
    title: 'Análisis de Video: Estructura Defensiva Rival (Newman)',
    type: 'video',
    date: '2026-07-23',
    startTime: '08:30',
    endTime: '09:15',
    isAllDay: false,
    location: 'Sala de Video & Confección Táctica',
    description: 'Revisión de patrones de ataque del rival, lanzamientos desde el scrum y salidas de 22m.',
    responsibleStaffId: 'st-5',
    responsibleStaffName: 'Gonzalo Quesada',
    teamId: 'plantel-superior',
    visibility: 'Team',
    isMandatory: true,
    requiresConfirmation: true,
    allowComments: true,
    allowGuests: false,
    waitingListEnabled: false,
    isPrivate: false,
    isMedicalConfidential: false,
    targetGroupNames: ['Plantel Superior', 'Staff'],
    participants: [
      { id: 'p-1', name: 'Santiago Gómez', role: 'Player', position: 'Pilar Derecho', status: 'Confirmado', confirmedAt: '08:00', lastNotificationStatus: 'Leído' },
      { id: 'p-2', name: 'Mateo Rossi', role: 'Player', position: 'Medio Scrum', status: 'Confirmado', confirmedAt: '08:05', lastNotificationStatus: 'Leído' },
      { id: 'p-3', name: 'Juan Cruz Mallía', role: 'Player', position: 'Apertura', status: 'Confirmado', confirmedAt: '08:12', lastNotificationStatus: 'Leído' }
    ],
    relatedContent: [
      { id: 'rc-2', type: 'video', title: 'Clip Video: Secuencias Defensivas Newman.mp4', url: '#' }
    ]
  },
  {
    id: 'evt-103',
    title: 'Entrenamiento de Campo: Unidad de Scrums & Lineouts',
    type: 'campo',
    date: '2026-07-23',
    startTime: '09:30',
    endTime: '11:15',
    isAllDay: false,
    location: 'Cancha Principal No. 1',
    description: 'Bloque de alta intensidad: Claridad de obtención en scrums propios y defensa de maul.',
    responsibleStaffId: 'st-6',
    responsibleStaffName: 'Santiago Phelan',
    teamId: 'plantel-superior',
    visibility: 'Team',
    isMandatory: true,
    requiresConfirmation: true,
    allowComments: true,
    allowGuests: false,
    waitingListEnabled: false,
    isPrivate: false,
    isMedicalConfidential: false,
    targetGroupNames: ['Forwards'],
    participants: [
      { id: 'p-1', name: 'Santiago Gómez', role: 'Player', position: 'Pilar Derecho', status: 'Confirmado', confirmedAt: '08:00', lastNotificationStatus: 'Leído' },
      { id: 'p-4', name: 'Agustín Creevy', role: 'Player', position: 'Hooker', status: 'Confirmado', confirmedAt: '08:01', lastNotificationStatus: 'Leído' }
    ],
    relatedContent: [
      { id: 'rc-3', type: 'gps', title: 'GPS Live Tracking - Target Player Load', status: 'Configurado' }
    ]
  },
  {
    id: 'evt-104',
    title: 'Sesión de Gimnasio: Potencia & Trabajo de Núcleo',
    type: 'gimnasio',
    date: '2026-07-23',
    startTime: '11:30',
    endTime: '12:30',
    isAllDay: false,
    location: 'Gimnasio de Musculación',
    description: 'Rutina B: Sentadilla explosiva, cargadas de potencia y trabajo compensatorio de hombros.',
    responsibleStaffId: 'st-1',
    responsibleStaffName: 'Prof. Mateo Rossi',
    teamId: 'plantel-superior',
    visibility: 'Team',
    isMandatory: true,
    requiresConfirmation: true,
    allowComments: true,
    allowGuests: false,
    waitingListEnabled: false,
    isPrivate: false,
    isMedicalConfidential: false,
    targetGroupNames: ['Plantel Superior'],
    participants: [
      { id: 'p-1', name: 'Santiago Gómez', role: 'Player', position: 'Pilar Derecho', status: 'Confirmado', confirmedAt: '08:15', lastNotificationStatus: 'Leído' },
      { id: 'p-2', name: 'Mateo Rossi', role: 'Player', position: 'Medio Scrum', status: 'Confirmado', confirmedAt: '08:20', lastNotificationStatus: 'Leído' }
    ],
    relatedContent: [
      { id: 'rc-4', type: 'strength', title: 'Plan de Pesas Bloque 4 - Potencia.pdf', status: 'Adjunto' }
    ]
  },
  {
    id: 'evt-105',
    title: 'Almuerzo Nutricional & Recarga Hídrica',
    type: 'nutricion',
    date: '2026-07-23',
    startTime: '12:45',
    endTime: '13:45',
    isAllDay: false,
    location: 'Comedor Deportivo del Club',
    description: 'Menú post-entreno optimizado con carbohidratos complejos y proteína magra.',
    responsibleStaffId: 'st-4',
    responsibleStaffName: 'Lic. Sofía Bianchi',
    teamId: 'plantel-superior',
    visibility: 'Team',
    isMandatory: false,
    requiresConfirmation: false,
    allowComments: false,
    allowGuests: false,
    waitingListEnabled: false,
    isPrivate: false,
    isMedicalConfidential: false,
    targetGroupNames: ['Plantel Superior', 'Staff'],
    participants: []
  },
  {
    id: 'evt-106',
    title: 'Turnos de Kinesiología & Crioterapia',
    type: 'kinesiologia',
    date: '2026-07-23',
    startTime: '14:30',
    endTime: '17:00',
    isAllDay: false,
    location: 'Gabinete Médico / Bañeras Frías',
    description: 'Atención individual para tratamiento kinesiológico, botas de compresión y baños helados.',
    responsibleStaffId: 'st-3',
    responsibleStaffName: 'Lic. Agustín Carballo',
    teamId: 'plantel-superior',
    visibility: 'Private',
    isMandatory: false,
    requiresConfirmation: true,
    allowComments: true,
    allowGuests: false,
    waitingListEnabled: true,
    isPrivate: true,
    isMedicalConfidential: true,
    targetGroupNames: ['Lesionados', 'Plantel Superior'],
    participants: []
  },
  {
    id: 'evt-107',
    title: 'Viaje en Bus: Salida a Rosario vs Duendes RC',
    type: 'viaje',
    date: '2026-07-24', // Tomorrow
    startTime: '15:00',
    endTime: '19:30',
    isAllDay: false,
    location: 'Estacionamiento Principal Sede Central',
    description: 'Traslado del plantel superior en colectivo charter a la ciudad de Rosario. Presentación con vestimenta oficial del club.',
    responsibleStaffId: 'st-5',
    responsibleStaffName: 'Gonzalo Quesada',
    teamId: 'plantel-superior',
    visibility: 'Team',
    isMandatory: true,
    requiresConfirmation: true,
    allowComments: true,
    allowGuests: false,
    waitingListEnabled: false,
    isPrivate: false,
    isMedicalConfidential: false,
    targetGroupNames: ['Plantel Superior', 'Staff'],
    participants: [
      { id: 'p-1', name: 'Santiago Gómez', role: 'Player', position: 'Pilar Derecho', status: 'Confirmado', confirmedAt: '09:00', lastNotificationStatus: 'Leído' },
      { id: 'p-2', name: 'Mateo Rossi', role: 'Player', position: 'Medio Scrum', status: 'Pendiente', lastNotificationStatus: 'Entregado' }
    ],
    relatedContent: [
      { id: 'rc-5', type: 'travel', title: 'Itinerario de Viaje Rosario 2026.pdf', url: '#' }
    ]
  },
  {
    id: 'evt-108',
    title: 'FECHA 12: Jaguares XV vs Club Newman',
    type: 'partido',
    date: '2026-07-25', // Saturday
    startTime: '15:30',
    endTime: '17:30',
    isAllDay: false,
    location: 'Cancha No. 1 - Newman Benavídez',
    description: 'Encuentro oficial por la Fecha 12 del Torneo URBA Top 12. Entrada en calor a las 14:40 hs.',
    responsibleStaffId: 'st-5',
    responsibleStaffName: 'Gonzalo Quesada',
    teamId: 'plantel-superior',
    visibility: 'Public',
    isMandatory: true,
    requiresConfirmation: true,
    allowComments: true,
    allowGuests: true,
    waitingListEnabled: false,
    isPrivate: false,
    isMedicalConfidential: false,
    targetGroupNames: ['Plantel Superior'],
    participants: [
      { id: 'p-1', name: 'Santiago Gómez', role: 'Player', position: 'Pilar Derecho', status: 'Confirmado', confirmedAt: '09:00', lastNotificationStatus: 'Leído' },
      { id: 'p-2', name: 'Mateo Rossi', role: 'Player', position: 'Medio Scrum', status: 'Confirmado', confirmedAt: '09:10', lastNotificationStatus: 'Leído' }
    ]
  }
];

export const INITIAL_MOCK_APPOINTMENTS: AppointmentSlot[] = [
  {
    id: 'apt-1',
    category: 'kinesiologia',
    categoryLabel: 'Kinesiología & Terapia Física',
    providerName: 'Lic. Agustín Carballo',
    providerRole: 'Kinesiólogo Principal',
    date: '2026-07-23',
    startTime: '14:30',
    endTime: '15:00',
    location: 'Gabinete Kinesiología 1',
    maxSpots: 1,
    status: 'Reservado',
    reservedParticipants: [
      { id: 'p-5', name: 'Tomas Lavanini', reservedAt: '08:15' }
    ],
    waitingList: []
  },
  {
    id: 'apt-2',
    category: 'kinesiologia',
    categoryLabel: 'Kinesiología & Terapia Física',
    providerName: 'Lic. Agustín Carballo',
    providerRole: 'Kinesiólogo Principal',
    date: '2026-07-23',
    startTime: '15:00',
    endTime: '15:30',
    location: 'Gabinete Kinesiología 1',
    maxSpots: 1,
    status: 'Disponible',
    reservedParticipants: [],
    waitingList: []
  },
  {
    id: 'apt-3',
    category: 'nutricion',
    categoryLabel: 'Consulta Nutricional Individual',
    providerName: 'Lic. Sofía Bianchi',
    providerRole: 'Nutricionista Deportivo',
    date: '2026-07-23',
    startTime: '14:30',
    endTime: '15:00',
    location: 'Consultorio Nutrición 2',
    maxSpots: 1,
    status: 'Reservado',
    reservedParticipants: [
      { id: 'p-1', name: 'Santiago Gómez', reservedAt: '09:20' }
    ],
    waitingList: []
  },
  {
    id: 'apt-4',
    category: 'recuperacion',
    categoryLabel: 'Crioterapia & Botas de Compresión',
    providerName: 'Prof. Mateo Rossi',
    providerRole: 'Head S&C',
    date: '2026-07-23',
    startTime: '15:30',
    endTime: '16:15',
    location: 'Zona de Recuperación / Crioterapia',
    maxSpots: 6,
    status: 'Disponible',
    reservedParticipants: [
      { id: 'p-2', name: 'Mateo Rossi', reservedAt: '10:00' },
      { id: 'p-4', name: 'Agustín Creevy', reservedAt: '10:15' }
    ],
    waitingList: []
  }
];

export const MOCK_WEEKLY_TEMPLATES: WeeklyTemplate[] = [
  {
    id: 'tpl-match-home',
    name: 'Semana de Partido - Local',
    description: 'Estructura estándar de microciclo competitivo jugando en cancha principal del club.',
    sport: 'Rugby',
    eventsCount: 14,
    events: []
  },
  {
    id: 'tpl-match-away',
    name: 'Semana de Viaje / Visitante',
    description: 'Planificación de microciclo con logística de traslado, hoteles y activación previa.',
    sport: 'Rugby',
    eventsCount: 16,
    events: []
  },
  {
    id: 'tpl-preseason-double',
    name: 'Semana de Pretemporada Doble Turno',
    description: 'Carga física elevada con doble turno de campo, gimnasio e hidratación forzada.',
    sport: 'Rugby',
    eventsCount: 20,
    events: []
  }
];

export const MOCK_AUTOMATION_LOGS: AutomationLog[] = [
  { id: 'auto-1', trigger: 'Publicación de evento', action: 'Notificación Push + In-App enviada a 28 jugadores', timestamp: 'Hoy 07:30', status: 'Ejecutado' },
  { id: 'auto-2', trigger: 'Recordatorio 1h antes', action: 'Alerta enviada a 3 participantes pendientes', timestamp: 'Hoy 08:30', status: 'Ejecutado' },
  { id: 'auto-3', trigger: 'Informe de inasistencia', action: 'Notificación a Gonzalo Quesada (Ausencia de T. Lavanini por Kinesiología)', timestamp: 'Hoy 07:28', status: 'Ejecutado' }
];
