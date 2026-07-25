import React, { useState } from 'react';
import { 
  Calendar as CalIcon, Clock, MapPin, User, CheckCircle2, AlertCircle, 
  Filter, Search, Shield, ChevronRight, FileText
} from 'lucide-react';
import type { CalendarEvent, AttendanceStatus, UserRole } from '../types';
import { EVENT_TYPES_CONFIG } from '../mockCalendarData';

interface AgendaViewProps {
  events: CalendarEvent[];
  activeRole: UserRole;
  onSelectEvent: (event: CalendarEvent) => void;
}

export function AgendaView({
  events,
  activeRole,
  onSelectEvent
}: AgendaViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMandatoryOnly, setFilterMandatoryOnly] = useState(false);
  const [filterPendingOnly, setFilterPendingOnly] = useState(false);

  // Filter events chronologically
  const filteredEvents = events.filter(evt => {
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchTitle = evt.title.toLowerCase().includes(q);
      const matchLoc = evt.location.toLowerCase().includes(q);
      const matchStaff = evt.responsibleStaffName.toLowerCase().includes(q);
      if (!matchTitle && !matchLoc && !matchStaff) return false;
    }
    if (filterMandatoryOnly && !evt.isMandatory) return false;
    if (filterPendingOnly) {
      const hasPending = evt.participants.some(p => p.status === 'Pendiente' || p.status === 'No visualizado');
      if (!hasPending) return false;
    }
    return true;
  }).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));

  // Group by Date
  const groupedByDate = filteredEvents.reduce<Record<string, CalendarEvent[]>>((acc, evt) => {
    if (!acc[evt.date]) acc[evt.date] = [];
    acc[evt.date].push(evt);
    return acc;
  }, {});

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* Agenda Filter Bar */}
      <div style={{
        backgroundColor: 'rgba(30, 41, 59, 0.45)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        borderRadius: '12px',
        padding: '0.85rem 1.25rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        {/* Search input */}
        <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
          <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            placeholder="Buscar por título, lugar o responsable..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              backgroundColor: 'rgba(15, 23, 42, 0.6)',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '8px',
              padding: '0.45rem 0.75rem 0.45rem 2.2rem',
              fontSize: '0.8rem',
              outline: 'none'
            }}
          />
        </div>

        {/* Checkbox Quick Filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#cbd5e1', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={filterMandatoryOnly}
              onChange={(e) => setFilterMandatoryOnly(e.target.checked)}
            />
            Solo Obligatorios
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#f59e0b', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={filterPendingOnly}
              onChange={(e) => setFilterPendingOnly(e.target.checked)}
            />
            Con Confirmaciones Pendientes
          </label>
        </div>
      </div>

      {/* Chronological Events List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {Object.entries(groupedByDate).map(([dateStr, dateEvts]) => (
          <div key={dateStr} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            
            {/* Date Separator Heading */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{
                fontSize: '0.85rem',
                fontWeight: 900,
                color: '#f59e0b',
                backgroundColor: 'rgba(245,158,11,0.1)',
                border: '1px solid rgba(245,158,11,0.2)',
                padding: '0.25rem 0.75rem',
                borderRadius: '6px',
                textTransform: 'uppercase',
                letterSpacing: '0.5px'
              }}>
                📅 {new Date(dateStr + 'T00:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
              <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(255,255,255,0.06)' }} />
            </div>

            {/* Day Events Cards */}
            {dateEvts.map(evt => {
              const cfg = EVENT_TYPES_CONFIG[evt.type] || EVENT_TYPES_CONFIG.campo;
              const confirmedCount = evt.participants.filter(p => p.status === 'Confirmado').length;
              const totalInvited = evt.participants.length || 1;

              return (
                <div
                  key={evt.id}
                  onClick={() => onSelectEvent(evt)}
                  className="card hover-card-premium"
                  style={{
                    padding: '1.1rem 1.35rem',
                    backgroundColor: 'rgba(30, 41, 59, 0.4)',
                    border: '1px solid rgba(255, 255, 255, 0.06)',
                    borderRadius: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '1.25rem',
                    cursor: 'pointer',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      backgroundColor: cfg.badgeBg,
                      border: `1px solid ${cfg.color}35`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.2rem',
                      flexShrink: 0
                    }}>
                      {cfg.icon}
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#ffffff' }}>
                          {evt.startTime} - {evt.endTime}
                        </span>
                        <span style={{ fontSize: '0.68rem', fontWeight: 800, color: cfg.color, backgroundColor: cfg.badgeBg, padding: '0.1rem 0.45rem', borderRadius: '4px' }}>
                          {cfg.label}
                        </span>
                        {evt.isMandatory && (
                          <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#ef4444' }}>• Obligatorio</span>
                        )}
                      </div>

                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#ffffff' }}>
                        {evt.title}
                      </h3>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                        <span>📍 {evt.location}</span>
                        <span>👤 Resp: {evt.responsibleStaffName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Attendance KPI & Chevron */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                      <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#10b981' }}>
                        {confirmedCount} / {totalInvited} Confirmados
                      </span>
                      <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>
                        {evt.requiresConfirmation ? 'Confirmación Requerida' : 'Informativo'}
                      </span>
                    </div>

                    <ChevronRight size={18} color="#64748b" />
                  </div>
                </div>
              );
            })}

          </div>
        ))}

        {Object.keys(groupedByDate).length === 0 && (
          <div className="card" style={{ padding: '3rem', textAlign: 'center' }}>
            <p style={{ color: '#94a3b8' }}>No se encontraron eventos con los filtros seleccionados.</p>
          </div>
        )}
      </div>

    </div>
  );
}
export default AgendaView;
