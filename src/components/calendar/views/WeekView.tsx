import React, { useState } from 'react';
import { 
  Clock, MapPin, Users, Copy, Trash2, Edit3, Layers, Plus, ChevronRight 
} from 'lucide-react';
import type { CalendarEvent, UserRole } from '../types';
import { EVENT_TYPES_CONFIG } from '../mockCalendarData';

interface WeekViewProps {
  events: CalendarEvent[];
  currentDateStr: string;
  activeRole: UserRole;
  onSelectEvent: (event: CalendarEvent) => void;
  onDuplicateEvent: (event: CalendarEvent) => void;
  onCancelEvent: (eventId: string) => void;
}

const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 07:00 to 21:00

export function WeekView({
  events,
  currentDateStr,
  activeRole,
  onSelectEvent,
  onDuplicateEvent,
  onCancelEvent
}: WeekViewProps) {
  const [draggedEvtId, setDraggedEvtId] = useState<string | null>(null);

  // Helper to generate 7 days of current week based on currentDateStr
  const weekDays = React.useMemo(() => {
    const curr = new Date(currentDateStr);
    const day = curr.getDay(); // 0=Sun, 1=Mon, etc.
    const diffToMon = curr.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
    const monday = new Date(curr.setDate(diffToMon));

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('es-AR', { weekday: 'short' });
      const dayNum = d.getDate();
      return { iso, dayName, dayNum, fullDate: d };
    });
  }, [currentDateStr]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      
      {/* Week Header Notice & Drag Instruction */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: 'rgba(30, 41, 59, 0.45)', border: '1px solid rgba(255, 255, 255, 0.06)',
        borderRadius: '10px', padding: '0.75rem 1.25rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.78rem', color: '#94a3b8' }}>
          <Clock size={14} color="#f59e0b" />
          <span>Arrastrá y soltá cualquier evento para reprogramar su horario o usá el menú contextual para duplicar / cancelar.</span>
        </div>
        <span style={{ fontSize: '0.72rem', color: '#f59e0b', fontWeight: 700 }}>
          Semana del {weekDays[0]?.dayNum} al {weekDays[6]?.dayNum}
        </span>
      </div>

      {/* Modern Time Columns Grid */}
      <div style={{
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '14px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        
        {/* Days Header Row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '70px repeat(7, 1fr)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          backgroundColor: 'rgba(30, 41, 59, 0.6)'
        }}>
          <div style={{ padding: '0.75rem 0.5rem', textAlign: 'center', fontSize: '0.7rem', color: '#64748b', fontWeight: 800 }}>
            HORA
          </div>
          {weekDays.map(day => {
            const isToday = day.iso === currentDateStr;
            return (
              <div
                key={day.iso}
                style={{
                  padding: '0.75rem 0.5rem',
                  textAlign: 'center',
                  borderLeft: '1px solid rgba(255, 255, 255, 0.04)',
                  backgroundColor: isToday ? 'rgba(245, 158, 11, 0.08)' : 'transparent'
                }}
              >
                <span style={{ fontSize: '0.7rem', color: isToday ? '#f59e0b' : '#94a3b8', textTransform: 'uppercase', fontWeight: 800, display: 'block' }}>
                  {day.dayName}
                </span>
                <span style={{ fontSize: '1.1rem', fontWeight: 900, color: isToday ? '#f59e0b' : '#ffffff' }}>
                  {day.dayNum}
                </span>
              </div>
            );
          })}
        </div>

        {/* Time Grid Rows */}
        <div style={{ maxHeight: '600px', overflowY: 'auto' }}>
          {HOURS.map(hour => {
            const hourStr = `${hour.toString().padStart(2, '0')}:00`;
            return (
              <div
                key={hour}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '70px repeat(7, 1fr)',
                  minHeight: '64px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.03)'
                }}
              >
                {/* Hour Label */}
                <div style={{
                  padding: '0.4rem 0.5rem',
                  fontSize: '0.72rem',
                  color: '#64748b',
                  fontWeight: 700,
                  textAlign: 'right',
                  paddingRight: '0.75rem',
                  borderRight: '1px solid rgba(255, 255, 255, 0.04)'
                }}>
                  {hourStr}
                </div>

                {/* Days Cells */}
                {weekDays.map(day => {
                  // Find events matching day and hour
                  const dayEvents = events.filter(e => {
                    if (e.date !== day.iso) return false;
                    const eventHour = parseInt(e.startTime.split(':')[0], 10);
                    return eventHour === hour;
                  });

                  return (
                    <div
                      key={day.iso}
                      style={{
                        position: 'relative',
                        padding: '0.2rem',
                        borderLeft: '1px solid rgba(255, 255, 255, 0.03)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.25rem'
                      }}
                    >
                      {dayEvents.map(evt => {
                        const cfg = EVENT_TYPES_CONFIG[evt.type] || EVENT_TYPES_CONFIG.campo;
                        return (
                          <div
                            key={evt.id}
                            onClick={() => onSelectEvent(evt)}
                            draggable
                            onDragStart={() => setDraggedEvtId(evt.id)}
                            onDragEnd={() => setDraggedEvtId(null)}
                            style={{
                              backgroundColor: cfg.badgeBg,
                              borderLeft: `4px solid ${cfg.color}`,
                              border: `1px solid ${cfg.color}35`,
                              borderRadius: '6px',
                              padding: '0.35rem 0.5rem',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.15rem',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
                              transition: 'transform 0.15s ease'
                            }}
                            className="hover-card-premium"
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.62rem', fontWeight: 800, color: cfg.color }}>
                                {cfg.icon} {evt.startTime} - {evt.endTime}
                              </span>
                              <div style={{ display: 'flex', gap: '0.2rem' }} onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={() => onDuplicateEvent(evt)}
                                  style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.1rem' }}
                                  title="Duplicar Evento"
                                >
                                  <Copy size={11} />
                                </button>
                                <button
                                  onClick={() => onCancelEvent(evt.id)}
                                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.1rem' }}
                                  title="Cancelar Evento"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>

                            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#ffffff', lineHeight: 1.1 }}>
                              {evt.title}
                            </span>
                            <span style={{ fontSize: '0.65rem', color: '#94a3b8', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              📍 {evt.location}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>

      </div>

    </div>
  );
}
export default WeekView;
