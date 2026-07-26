import { Calendar, Clock, MapPin, ChevronRight, CheckCircle2 } from 'lucide-react';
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
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem'
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Calendar size={18} strokeWidth={1.75} color="#f59e0b" />
          <h2 className="text-h2" style={{ margin: 0, fontSize: '20px' }}>
            Agenda operativa hoy
          </h2>
        </div>

        <button
          onClick={() => navigate('/calendar')}
          className="btn-ghost text-secondary"
          style={{ padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
        >
          <span>Ver calendario completo</span>
          <ChevronRight size={16} strokeWidth={1.75} />
        </button>
      </div>

      {/* Next Event Spotlight */}
      {nextEvent && (
        <div style={{
          backgroundColor: '#0f172a',
          border: '1px solid rgba(245, 158, 11, 0.25)',
          borderRadius: '8px',
          padding: '1rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="text-small-label" style={{ color: '#f59e0b', fontWeight: 500 }}>
                Próxima actividad
              </span>
              <span className="text-caption" style={{ color: '#64748b' }}>•</span>
              <span className="text-caption tabular-nums" style={{ color: '#cbd5e1', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <Clock size={14} strokeWidth={1.75} color="#64748b" /> {nextEvent.startTime} hs
              </span>
            </div>

            <h3 className="text-card-title" style={{ margin: 0 }}>
              {nextEvent.title}
            </h3>

            <div className="text-caption" style={{ color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <MapPin size={14} strokeWidth={1.75} color="#64748b" />
              <span>{nextEvent.location}</span>
            </div>
          </div>

          <span className="text-caption" style={{
            color: '#34d399', backgroundColor: 'rgba(16, 185, 129, 0.1)',
            padding: '0.25rem 0.65rem', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '0.3rem'
          }}>
            <CheckCircle2 size={13} strokeWidth={1.75} /> Confirmado
          </span>
        </div>
      )}

      {/* Remaining Timeline Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', marginTop: '0.25rem' }}>
        <span className="text-small-label" style={{ color: '#64748b' }}>
          Otras actividades del día
        </span>

        {todayEvents.slice(1, 4).map(evt => {
          const cfg = EVENT_TYPES_CONFIG[evt.type] || EVENT_TYPES_CONFIG.campo;
          return (
            <div
              key={evt.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '0.6rem 0.85rem',
                backgroundColor: 'rgba(255, 255, 255, 0.02)',
                borderRadius: '6px',
                border: '1px solid rgba(255, 255, 255, 0.04)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                <span className="text-secondary tabular-nums" style={{ color: '#94a3b8', width: '50px' }}>
                  {evt.startTime}
                </span>
                <span className="text-body" style={{ color: '#ffffff', fontWeight: 400 }}>
                  {evt.title}
                </span>
              </div>
              <span className="text-caption" style={{ color: cfg.color, fontWeight: 500 }}>
                {cfg.label}
              </span>
            </div>
          );
        })}
      </div>

    </div>
  );
}

export default HomeAgendaWidget;
