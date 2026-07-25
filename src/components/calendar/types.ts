export type EventTypeKey = 
  | 'campo'
  | 'gimnasio'
  | 'partido'
  | 'viaje'
  | 'reunion'
  | 'video'
  | 'kinesiologia'
  | 'nutricion'
  | 'evaluacion'
  | 'recuperacion'
  | 'institucional'
  | 'individual';

export interface EventTypeConfig {
  key: EventTypeKey;
  label: string;
  color: string;
  badgeBg: string;
  icon: string;
}

export type AttendanceStatus = 'Confirmado' | 'No asistiré' | 'Tal vez' | 'Pendiente' | 'No visualizado';

export type UserRole = 'Administrator' | 'Coach' | 'Performance Staff' | 'Medical Staff' | 'Player';

export interface Participant {
  id: string;
  name: string;
  role: UserRole;
  position?: string;
  avatarUrl?: string;
  status: AttendanceStatus;
  confirmedAt?: string;
  absenceReason?: string;
  lastNotificationStatus?: 'Entregado' | 'Leído' | 'Fallido' | 'Pendiente';
}

export interface RelatedContent {
  id: string;
  type: 'file' | 'video' | 'form' | 'wellness' | 'training' | 'strength' | 'assessment' | 'medical' | 'gps' | 'travel' | 'task';
  title: string;
  url?: string;
  status?: string;
}

export interface RecurrenceRule {
  frequency: 'none' | 'daily' | 'weekly' | 'specific_days' | 'biweekly' | 'monthly' | 'custom';
  daysOfWeek?: number[]; // 0=Sun, 1=Mon, etc.
  interval?: number;
  endDate?: string;
  occurrencesCount?: number;
}

export interface NotificationConfig {
  channels: ('in_app' | 'push' | 'email')[];
  notifyImmediate: boolean;
  notify24h: boolean;
  notify2h: boolean;
  notify15m: boolean;
  notifyTimeChange: boolean;
  notifyLocationChange: boolean;
  notifyCancellation: boolean;
  remindUnconfirmedOnly: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  type: EventTypeKey;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isAllDay: boolean;
  location: string;
  description: string;
  responsibleStaffId: string;
  responsibleStaffName: string;
  teamId: string;
  visibility: 'Public' | 'Team' | 'Group' | 'Private' | 'Confidential';
  
  // Rules
  isMandatory: boolean;
  requiresConfirmation: boolean;
  allowComments: boolean;
  allowGuests: boolean;
  participantLimit?: number;
  waitingListEnabled: boolean;
  isPrivate: boolean;
  isMedicalConfidential: boolean;

  // Participants
  participants: Participant[];
  targetGroupNames?: string[];

  // Recurrence
  recurrence?: RecurrenceRule;
  seriesId?: string;

  // Notifications
  notifications?: NotificationConfig;

  // Related
  relatedContent?: RelatedContent[];

  // Comments & History
  comments?: Array<{
    id: string;
    authorName: string;
    text: string;
    timestamp: string;
  }>;
  changeHistory?: Array<{
    id: string;
    authorName: string;
    action: string;
    timestamp: string;
  }>;
}

export interface AppointmentSlot {
  id: string;
  category: 'kinesiologia' | 'nutricion' | 'medico' | 'recuperacion' | 'evaluacion' | 'video';
  categoryLabel: string;
  providerName: string;
  providerRole: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  maxSpots: number;
  status: 'Disponible' | 'Reservado' | 'Lleno' | 'Cancelado';
  reservedParticipants: Array<{
    id: string;
    name: string;
    reservedAt: string;
  }>;
  waitingList: Array<{
    id: string;
    name: string;
    addedAt: string;
  }>;
}

export interface WeeklyTemplate {
  id: string;
  name: string;
  description: string;
  sport: string;
  eventsCount: number;
  events: Array<Omit<CalendarEvent, 'id' | 'date'>>;
}

export interface AutomationLog {
  id: string;
  trigger: string;
  action: string;
  timestamp: string;
  status: 'Ejecutado' | 'Pendiente';
}
