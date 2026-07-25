import React from 'react';
import { Users, UserCheck, Shield, ChevronRight } from 'lucide-react';
import type { CalendarEvent, UserRole } from '../types';
import { EVENT_TYPES_CONFIG, MOCK_GROUPS } from '../mockCalendarData';

interface TeamViewProps {
  events: CalendarEvent[];
  currentDateStr: string;
  activeRole: UserRole;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function TeamView({ events, currentDateStr, activeRole, onSelectEvent }: TeamViewProps) {
  const todayEvents = events.filter(e => e.date === currentDateStr);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      <div style={{
        backgroundColor: 'rgba(30, 41, 59, 0.45)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem'
      }}>
        <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800, color: '#ffffff' }}>
          👥 Agenda de Equipo por Grupos & Posiciones
        </h2>
        <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
          Vista operacional diferenciada para Forwards, Backs, Reacondicionamiento Físico y Staff.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
        {MOCK_GROUPS.filter(g => g.id !== 'todos').map(grp => {
          const groupEvts = todayEvents.filter(e => e.targetGroupNames?.some(gn => gn.toLowerCase().includes(grp.id) || grp.id === 'todos'));

          return (
            <div
              key={grp.id}
              className="card"
              style={{
                padding: '1.25rem',
                backgroundColor: 'rgba(30, 41, 59, 0.4)',
                border: '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.65rem' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#ffffff' }}>
                  {grp.name}
                </span>
                <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.1)', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                  {groupEvts.length} Actividades
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                {groupEvts.map(evt => {
                  const cfg = EVENT_TYPES_CONFIG[evt.type] || EVENT_TYPES_CONFIG.campo;
                  return (
                    <div
                      key={evt.id}
                      onClick={() => onSelectEvent(evt)}
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.6)',
                        borderLeft: `4px solid ${cfg.color}`,
                        borderRadius: '8px',
                        padding: '0.6rem 0.75rem',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.2rem'
                      }}
                      className="hover-card-premium"
                    >
                      <span style={{ fontSize: '0.65rem', fontWeight: 800, color: cfg.color }}>
                        {cfg.icon} {evt.startTime} - {evt.endTime}
                      </span>
                      <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffffff' }}>
                        {evt.title}
                      </span>
                      <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                        📍 {evt.location}
                      </span>
                    </div>
                  );
                })}

                {groupEvts.length === 0 && (
                  <span style={{ fontSize: '0.72rem', color: '#64748b', fontStyle: 'italic' }}>
                    Sin actividades específicas programadas hoy.
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}
export default TeamView;
