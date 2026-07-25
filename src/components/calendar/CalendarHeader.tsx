import React from 'react';
import { 
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Filter, 
  Users, UserCheck, Shield, ChevronDown, Check, Eye
} from 'lucide-react';
import type { EventTypeKey, UserRole } from './types';
import { EVENT_TYPES_CONFIG, MOCK_TEAMS, MOCK_GROUPS } from './mockCalendarData';

interface CalendarHeaderProps {
  activeView: string;
  setActiveView: (view: any) => void;
  currentDateStr: string;
  formattedDateHeading: string;
  onToday: () => void;
  onPrevDate: () => void;
  onNextDate: () => void;
  selectedTeam: string;
  setSelectedTeam: (t: string) => void;
  selectedGroup: string;
  setSelectedGroup: (g: string) => void;
  selectedEventType: string;
  setSelectedEventType: (t: string) => void;
  activeRole: UserRole;
  setActiveRole: (r: UserRole) => void;
  onOpenCreateDrawer: () => void;
}

export function CalendarHeader({
  activeView,
  setActiveView,
  currentDateStr,
  formattedDateHeading,
  onToday,
  onPrevDate,
  onNextDate,
  selectedTeam,
  setSelectedTeam,
  selectedGroup,
  setSelectedGroup,
  selectedEventType,
  setSelectedEventType,
  activeRole,
  setActiveRole,
  onOpenCreateDrawer
}: CalendarHeaderProps) {

  const viewsList = [
    { id: 'midia', label: 'Mi día' },
    { id: 'semana', label: 'Semana' },
    { id: 'mes', label: 'Mes' },
    { id: 'agenda', label: 'Agenda' },
    { id: 'equipo', label: 'Equipo' },
    { id: 'turnos', label: 'Turnos' },
    { id: 'plantillas', label: 'Plantillas' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* 1. TOP TITLE BAR & ACTION CONTROLS */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        {/* Left Title & Date Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{
              margin: 0,
              fontSize: '1.6rem',
              fontWeight: 900,
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              letterSpacing: '-0.5px'
            }}>
              <CalendarIcon size={26} color="#f59e0b" />
              Calendario
            </h1>
            <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 500 }}>
              Agenda operativa central del club & gestión de convocatorias
            </span>
          </div>

          {/* Date Navigator */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            backgroundColor: 'rgba(30, 41, 59, 0.45)',
            border: '1px solid rgba(255, 255, 255, 0.08)',
            borderRadius: '10px',
            padding: '0.35rem 0.65rem'
          }}>
            <button
              onClick={onToday}
              className="btn-secondary"
              style={{
                padding: '0.35rem 0.85rem',
                fontSize: '0.78rem',
                fontWeight: 700,
                borderRadius: '6px',
                border: '1px solid rgba(255,255,255,0.08)'
              }}
            >
              Hoy
            </button>
            <button
              onClick={onPrevDate}
              className="btn-secondary"
              style={{ padding: '0.35rem 0.55rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.08)' }}
              title="Anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#f1f5f9', padding: '0 0.5rem', minWidth: '160px', textAlign: 'center' }}>
              {formattedDateHeading}
            </span>
            <button
              onClick={onNextDate}
              className="btn-secondary"
              style={{ padding: '0.35rem 0.55rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.08)' }}
              title="Siguiente"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Right Actions: Role Selector & Create Event Button */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          
          {/* Role Perspective Selector Pill */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            borderRadius: '10px',
            padding: '0.35rem 0.75rem'
          }} title="Ver la aplicación desde la perspectiva de un rol específico">
            <Eye size={14} color="#f59e0b" />
            <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>Vista Rol:</span>
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as UserRole)}
              style={{
                backgroundColor: 'transparent',
                color: '#f59e0b',
                border: 'none',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="Administrator">Administrador (Acceso Total)</option>
              <option value="Coach">Entrenador (Coach)</option>
              <option value="Performance Staff">Preparador Físico (S&C)</option>
              <option value="Medical Staff">Médico / Kinesiólogo</option>
              <option value="Player">Jugador / Atleta</option>
            </select>
          </div>

          {/* Primary Create Button (Visible to Admin, Coach, Performance, Medical) */}
          {activeRole !== 'Player' && (
            <button
              onClick={onOpenCreateDrawer}
              className="btn-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.6rem 1.35rem',
                fontSize: '0.85rem',
                fontWeight: 800,
                borderRadius: '10px',
                boxShadow: '0 4px 14px rgba(245, 158, 11, 0.3)'
              }}
            >
              <Plus size={18} strokeWidth={3} />
              Crear evento
            </button>
          )}
        </div>
      </div>

      {/* 2. SUB-NAVIGATION VIEWS & FILTERS ROW */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        backgroundColor: 'rgba(30, 41, 59, 0.4)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        borderRadius: '12px',
        padding: '0.6rem 0.85rem'
      }}>
        {/* Navigation View Tabs */}
        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
          {viewsList.map(view => {
            const isActive = activeView === view.id;
            return (
              <button
                key={view.id}
                onClick={() => setActiveView(view.id)}
                style={{
                  padding: '0.45rem 0.95rem',
                  fontSize: '0.8rem',
                  fontWeight: isActive ? 800 : 600,
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: isActive ? '#f59e0b' : 'transparent',
                  color: isActive ? '#000000' : '#cbd5e1',
                  boxShadow: isActive ? '0 2px 8px rgba(245,158,11,0.25)' : 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {view.label}
              </button>
            );
          })}
        </div>

        {/* Filters Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Team Filter */}
          <select
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.6)',
              color: '#e2e8f0',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '8px',
              padding: '0.4rem 0.65rem',
              fontSize: '0.78rem',
              fontWeight: 600
            }}
          >
            {MOCK_TEAMS.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>

          {/* Group Filter */}
          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.6)',
              color: '#e2e8f0',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '8px',
              padding: '0.4rem 0.65rem',
              fontSize: '0.78rem',
              fontWeight: 600
            }}
          >
            {MOCK_GROUPS.map(g => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>

          {/* Event Type Filter */}
          <select
            value={selectedEventType}
            onChange={(e) => setSelectedEventType(e.target.value)}
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.6)',
              color: '#e2e8f0',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '8px',
              padding: '0.4rem 0.65rem',
              fontSize: '0.78rem',
              fontWeight: 600
            }}
          >
            <option value="all">Todos los Tipos de Eventos</option>
            {Object.values(EVENT_TYPES_CONFIG).map(t => (
              <option key={t.key} value={t.key}>{t.icon} {t.label}</option>
            ))}
          </select>
        </div>
      </div>

    </div>
  );
}
export default CalendarHeader;
