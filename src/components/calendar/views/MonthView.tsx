import React from 'react';
import { AlertTriangle, Users, Calendar as CalIcon } from 'lucide-react';
import type { CalendarEvent, UserRole } from '../types';
import { EVENT_TYPES_CONFIG } from '../mockCalendarData';

interface MonthViewProps {
  events: CalendarEvent[];
  currentDateStr: string;
  activeRole: UserRole;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function MonthView({
  events,
  currentDateStr,
  activeRole,
  onSelectEvent
}: MonthViewProps) {

  // Generate 35 calendar cells for month grid (5 weeks)
  const calendarCells = React.useMemo(() => {
    const curr = new Date(currentDateStr);
    const year = curr.getFullYear();
    const month = curr.getMonth();

    const firstDay = new Date(year, month, 1);
    const startingDayOfWeek = (firstDay.getDay() + 6) % 7; // Monday=0

    const cells = [];
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - startingDayOfWeek);

    for (let i = 0; i < 35; i++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().split('T')[0];
      const isCurrentMonth = d.getMonth() === month;
      const isToday = iso === currentDateStr;
      cells.push({ iso, dayNum: d.getDate(), isCurrentMonth, isToday, fullDate: d });
    }

    return cells;
  }, [currentDateStr]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      
      {/* Month Grid Container */}
      <div style={{
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '14px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column'
      }}>
        
        {/* Days of Week Header */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          backgroundColor: 'rgba(30, 41, 59, 0.6)'
        }}>
          {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(day => (
            <div key={day} style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase' }}>
              {day}
            </div>
          ))}
        </div>

        {/* Month Grid Cells (7x5) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridAutoRows: 'minmax(115px, 1fr)' }}>
          {calendarCells.map(cell => {
            const dayEvents = events.filter(e => e.date === cell.iso);
            const visibleEvents = dayEvents.slice(0, 2);
            const extraCount = dayEvents.length - 2;

            return (
              <div
                key={cell.iso}
                style={{
                  padding: '0.5rem',
                  borderRight: '1px solid rgba(255, 255, 255, 0.03)',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
                  backgroundColor: cell.isToday
                    ? 'rgba(245, 158, 11, 0.05)'
                    : cell.isCurrentMonth
                    ? 'transparent'
                    : 'rgba(0, 0, 0, 0.25)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.35rem'
                }}
              >
                {/* Cell Day Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{
                    fontSize: '0.85rem',
                    fontWeight: cell.isToday ? 900 : 700,
                    color: cell.isToday ? '#f59e0b' : cell.isCurrentMonth ? '#cbd5e1' : '#64748b'
                  }}>
                    {cell.dayNum}
                  </span>
                  {dayEvents.length > 0 && (
                    <span style={{ fontSize: '0.62rem', color: '#94a3b8', fontWeight: 600 }}>
                      {dayEvents.length} ev.
                    </span>
                  )}
                </div>

                {/* Visible Events Badges */}
                {visibleEvents.map(evt => {
                  const cfg = EVENT_TYPES_CONFIG[evt.type] || EVENT_TYPES_CONFIG.campo;
                  const unconfirmedCount = evt.participants.filter(p => p.status === 'Pendiente' || p.status === 'No visualizado').length;

                  return (
                    <div
                      key={evt.id}
                      onClick={() => onSelectEvent(evt)}
                      style={{
                        backgroundColor: cfg.badgeBg,
                        borderLeft: `3px solid ${cfg.color}`,
                        borderRadius: '5px',
                        padding: '0.25rem 0.4rem',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.1rem'
                      }}
                      className="hover-card-premium"
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.65rem', fontWeight: 800, color: cfg.color }}>
                          {cfg.icon} {evt.startTime}
                        </span>
                        {unconfirmedCount > 0 && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.1rem', color: '#f59e0b' }} title={`${unconfirmedCount} pendientes`}>
                            <AlertTriangle size={10} />
                          </span>
                        )}
                      </div>

                      <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#ffffff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {evt.title}
                      </span>
                    </div>
                  );
                })}

                {/* Extra events count indicator */}
                {extraCount > 0 && (
                  <span style={{ fontSize: '0.65rem', color: '#f59e0b', fontWeight: 700, fontStyle: 'italic', paddingLeft: '0.25rem' }}>
                    + {extraCount} más...
                  </span>
                )}
              </div>
            );
          })}
        </div>

      </div>

    </div>
  );
}
export default MonthView;
