import React from 'react';
import { 
  Clock, MapPin, User, CheckCircle2, XCircle, AlertCircle, EyeOff, HelpCircle, 
  FileText, Bell, Shield, ChevronRight, Check
} from 'lucide-react';
import type { CalendarEvent, AttendanceStatus, UserRole } from '../types';
import { EVENT_TYPES_CONFIG } from '../mockCalendarData';

interface MyDayViewProps {
  events: CalendarEvent[];
  currentDateStr: string;
  activeRole: UserRole;
  onUpdateAttendance: (eventId: string, newStatus: AttendanceStatus, reason?: string) => void;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function MyDayView({
  events,
  currentDateStr,
  activeRole,
  onUpdateAttendance,
  onSelectEvent
}: MyDayViewProps) {
  
  // Filter events for today & active role scope
  const todayEvents = events.filter(e => e.date === currentDateStr);

  const getAttendanceBadge = (status: AttendanceStatus) => {
    switch (status) {
      case 'Confirmado':
        return { label: 'Confirmado', icon: CheckCircle2, color: '#10b981', bg: 'rgba(16,185,129,0.12)', border: 'rgba(16,185,129,0.3)' };
      case 'No asistiré':
        return { label: 'No asistiré', icon: XCircle, color: '#ef4444', bg: 'rgba(239,68,68,0.12)', border: 'rgba(239,68,68,0.3)' };
      case 'Tal vez':
        return { label: 'Tal vez', icon: HelpCircle, color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', border: 'rgba(245,158,11,0.3)' };
      case 'Pendiente':
        return { label: 'Pendiente', icon: AlertCircle, color: '#60a5fa', bg: 'rgba(96,165,250,0.12)', border: 'rgba(96,165,250,0.3)' };
      case 'No visualizado':
      default:
        return { label: 'No visualizado', icon: EyeOff, color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', border: 'rgba(148,163,184,0.3)' };
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* View Header Banner */}
      <div style={{
        backgroundColor: 'rgba(30, 41, 59, 0.45)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
            ☀️ Mi Día — Agenda Operativa Personalizada
          </h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
            Vista de convocatorias activas para hoy ({currentDateStr}). Respondé tu asistencia y completá los formularios vinculados.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontSize: '1.3rem', fontWeight: 900, color: '#f59e0b', lineHeight: 1 }}>{todayEvents.length}</span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', textTransform: 'uppercase' }}>Actividades Hoy</span>
          </div>
        </div>
      </div>

      {/* Events List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {todayEvents.map((evt) => {
          const cfg = EVENT_TYPES_CONFIG[evt.type] || EVENT_TYPES_CONFIG.campo;
          
          // Get user's personal attendance status in this event
          const userParticipant = evt.participants.find(p => p.name === 'Santiago Gómez') || evt.participants[0];
          const currentStatus: AttendanceStatus = userParticipant ? userParticipant.status : 'Pendiente';
          const badge = getAttendanceBadge(currentStatus);
          const BadgeIcon = badge.icon;

          return (
            <div
              key={evt.id}
              onClick={() => onSelectEvent(evt)}
              className="card hover-card-premium"
              style={{
                padding: '1.25rem 1.5rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: 'rgba(30, 41, 59, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '14px',
                gap: '1.25rem',
                cursor: 'pointer',
                flexWrap: 'wrap'
              }}
            >
              {/* Left Column: Time & Event Type Badge */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', minWidth: '240px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: '85px' }}>
                  <span style={{ fontSize: '1.05rem', fontWeight: 900, color: '#ffffff', lineHeight: 1.1 }}>
                    {evt.startTime}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>
                    a {evt.endTime}
                  </span>
                </div>

                <div style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: cfg.badgeBg,
                  border: `1px solid ${cfg.color}35`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.3rem',
                  flexShrink: 0
                }}>
                  {cfg.icon}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: cfg.color,
                      backgroundColor: cfg.badgeBg,
                      padding: '0.1rem 0.5rem',
                      borderRadius: '4px',
                      textTransform: 'uppercase'
                    }}>
                      {cfg.label}
                    </span>
                    {evt.isMandatory ? (
                      <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#ef4444', backgroundColor: 'rgba(239,68,68,0.12)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                        Obligatorio
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', backgroundColor: 'rgba(255,255,255,0.05)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                        Opcional
                      </span>
                    )}
                  </div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#ffffff' }}>
                    {evt.title}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <MapPin size={12} /> {evt.location}
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      <User size={12} /> {evt.responsibleStaffName}
                    </span>
                  </div>
                </div>
              </div>

              {/* Middle Column: Related Tasks & Notifications */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                {evt.relatedContent && evt.relatedContent.length > 0 && (
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.2)',
                    padding: '0.35rem 0.75rem',
                    borderRadius: '8px'
                  }} title="Formulario o Tarea vinculada requerida">
                    <FileText size={14} color="#f59e0b" />
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#f59e0b' }}>
                      {evt.relatedContent[0].title}
                    </span>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#94a3b8', fontSize: '0.72rem' }}>
                  <Bell size={13} />
                  <span>Notificado</span>
                </div>
              </div>

              {/* Right Column: Attendance Status Pills & Quick Confirmation Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }} onClick={(e) => e.stopPropagation()}>
                {/* Active Status Badge */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: badge.bg,
                  border: `1px solid ${badge.border}`,
                  color: badge.color,
                  padding: '0.35rem 0.75rem',
                  borderRadius: '8px',
                  fontWeight: 800,
                  fontSize: '0.78rem'
                }}>
                  <BadgeIcon size={14} />
                  {badge.label}
                </div>

                {/* Quick Confirmation Action Selector */}
                <div style={{ display: 'flex', gap: '0.25rem', backgroundColor: 'rgba(15,23,42,0.6)', padding: '0.2rem', borderRadius: '6px' }}>
                  {(['Confirmado', 'No asistiré', 'Tal vez'] as AttendanceStatus[]).map((st) => (
                    <button
                      key={st}
                      onClick={() => onUpdateAttendance(evt.id, st)}
                      style={{
                        padding: '0.25rem 0.5rem',
                        fontSize: '0.68rem',
                        fontWeight: currentStatus === st ? 800 : 500,
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: currentStatus === st ? (st === 'Confirmado' ? '#10b981' : st === 'No asistiré' ? '#ef4444' : '#f59e0b') : 'transparent',
                        color: currentStatus === st ? '#ffffff' : '#94a3b8',
                        cursor: 'pointer'
                      }}
                      title={`Marcar como ${st}`}
                    >
                      {st === 'Confirmado' ? '✓ Sí' : st === 'No asistiré' ? '✗ No' : '?' }
                    </button>
                  ))}
                </div>

                <ChevronRight size={18} color="#64748b" />
              </div>
            </div>
          );
        })}

        {todayEvents.length === 0 && (
          <div className="card" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
            <Clock size={40} style={{ opacity: 0.3, margin: '0 auto 1rem' }} />
            <h3>No hay actividades programadas para hoy</h3>
            <p style={{ color: '#94a3b8', fontSize: '0.85rem' }}>
              Utilizá el botón "+ Crear evento" o selecciona otra fecha en la barra superior.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
export default MyDayView;
