import React from 'react';
import { Calendar, Clock, MapPin, CheckCircle2, AlertCircle, ChevronRight, FileText } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { INITIAL_MOCK_EVENTS, EVENT_TYPES_CONFIG } from '../mockCalendarData';

export function HomeAgendaWidget() {
  const navigate = useNavigate();
  const todayStr = '2026-07-23';
  const todayEvents = INITIAL_MOCK_EVENTS.filter(e => e.date === todayStr);
  const nextEvent = todayEvents[0];

  return (
    <div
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          📅 Mi Agenda Operativa Hoy
        </span>

        <button
          onClick={() => navigate('/calendar')}
          style={{ background: 'none', border: 'none', color: '#60a5fa', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
        >
          Ver Calendario Completo <ChevronRight size={14} />
        </button>
      </div>

      {/* Next Event Spotlight */}
      {nextEvent && (
        <div style={{
          backgroundColor: 'rgba(15, 23, 42, 0.7)',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          borderRadius: '10px',
          padding: '0.85rem 1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.85rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{
              width: '38px', height: '38px', borderRadius: '8px',
              backgroundColor: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.3)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem'
            }}>
              🌱
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase' }}>
                Próxima Actividad • {nextEvent.startTime} hs
              </span>
              <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#ffffff' }}>
                {nextEvent.title}
              </span>
              <span style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                📍 {nextEvent.location}
              </span>
            </div>
          </div>

          <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#10b981', backgroundColor: 'rgba(16,185,129,0.12)', padding: '0.2rem 0.55rem', borderRadius: '4px' }}>
            Confirmado
          </span>
        </div>
      )}

      {/* Today Timeline Summary */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {todayEvents.slice(1, 4).map(evt => {
          const cfg = EVENT_TYPES_CONFIG[evt.type] || EVENT_TYPES_CONFIG.campo;
          return (
            <div key={evt.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', padding: '0.35rem 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontWeight: 800, color: '#cbd5e1', fontFamily: 'monospace' }}>{evt.startTime}</span>
                <span style={{ color: '#ffffff', fontWeight: 600 }}>{evt.title}</span>
              </div>
              <span style={{ fontSize: '0.65rem', color: cfg.color, fontWeight: 700 }}>{cfg.label}</span>
            </div>
          );
        })}
      </div>

    </div>
  );
}
export default HomeAgendaWidget;
