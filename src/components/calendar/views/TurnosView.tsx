import React, { useState } from 'react';
import { 
  Clock, MapPin, User, CheckCircle2, UserCheck, Plus, AlertCircle, Users, Check
} from 'lucide-react';
import type { AppointmentSlot, UserRole } from '../types';
import { INITIAL_MOCK_APPOINTMENTS } from '../mockCalendarData';

interface TurnosViewProps {
  activeRole: UserRole;
}

export function TurnosView({ activeRole }: TurnosViewProps) {
  const [appointments, setAppointments] = useState<AppointmentSlot[]>(INITIAL_MOCK_APPOINTMENTS);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Form states for creating slot
  const [newCat, setNewCat] = useState<'kinesiologia' | 'nutricion' | 'medico' | 'recuperacion'>('kinesiologia');
  const [newProvider, setNewProvider] = useState('Lic. Agustín Carballo');
  const [newTime, setNewTime] = useState('16:00');
  const [newMax, setNewMax] = useState(1);

  const categories = [
    { id: 'all', label: 'Todos los Turnos' },
    { id: 'kinesiologia', label: 'Kinesiología' },
    { id: 'nutricion', label: 'Nutrición' },
    { id: 'recuperacion', label: 'Recuperación & Crio' },
  ];

  const handleReserve = (aptId: string) => {
    setAppointments(prev => prev.map(apt => {
      if (apt.id === aptId) {
        const isAlreadyReserved = apt.reservedParticipants.some(p => p.id === 'user-me');
        if (isAlreadyReserved) {
          // Cancel reservation
          const updatedReserved = apt.reservedParticipants.filter(p => p.id !== 'user-me');
          return {
            ...apt,
            reservedParticipants: updatedReserved,
            status: updatedReserved.length === 0 ? 'Disponible' : 'Disponible'
          };
        } else {
          // Add reservation
          if (apt.reservedParticipants.length >= apt.maxSpots) return apt;
          const updatedReserved = [...apt.reservedParticipants, { id: 'user-me', name: 'Santiago Gómez (Tú)', reservedAt: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) }];
          return {
            ...apt,
            reservedParticipants: updatedReserved,
            status: updatedReserved.length >= apt.maxSpots ? 'Lleno' : 'Reservado'
          };
        }
      }
      return apt;
    }));
  };

  const filteredApts = appointments.filter(apt => {
    if (selectedCategory !== 'all' && apt.category !== selectedCategory) return false;
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* Banner & Category Tabs */}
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
            🩺 Reserva de Turnos e Individuales
          </h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
            Gabinete kinesiológico, consultas nutricionales, evaluaciones médicas y sesiones de crioterapia.
          </p>
        </div>

        {activeRole !== 'Player' && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary"
            style={{ padding: '0.45rem 1rem', fontSize: '0.8rem', fontWeight: 800, borderRadius: '8px' }}
          >
            + Abrir Nuevo Slot de Turnos
          </button>
        )}
      </div>

      {/* Category Pills */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {categories.map(c => (
          <button
            key={c.id}
            onClick={() => setSelectedCategory(c.id)}
            style={{
              padding: '0.4rem 0.85rem',
              fontSize: '0.78rem',
              fontWeight: selectedCategory === c.id ? 800 : 600,
              borderRadius: '8px',
              border: 'none',
              backgroundColor: selectedCategory === c.id ? '#f59e0b' : 'rgba(30,41,59,0.4)',
              color: selectedCategory === c.id ? '#000000' : '#cbd5e1',
              cursor: 'pointer'
            }}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Appointment Slots Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
        {filteredApts.map(apt => {
          const isUserReserved = apt.reservedParticipants.some(p => p.id === 'user-me');
          const isFull = apt.reservedParticipants.length >= apt.maxSpots;

          return (
            <div
              key={apt.id}
              className="card"
              style={{
                padding: '1.25rem',
                backgroundColor: 'rgba(30, 41, 59, 0.4)',
                border: isUserReserved ? '1px solid #10b981' : '1px solid rgba(255, 255, 255, 0.06)',
                borderRadius: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    {apt.categoryLabel}
                  </span>
                  <h3 style={{ margin: '0.2rem 0 0', fontSize: '1.05rem', fontWeight: 800, color: '#ffffff' }}>
                    {apt.providerName}
                  </h3>
                  <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{apt.providerRole}</span>
                </div>

                <span style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '6px',
                  backgroundColor: isUserReserved ? 'rgba(16,185,129,0.15)' : isFull ? 'rgba(239,68,68,0.15)' : 'rgba(59,130,246,0.15)',
                  color: isUserReserved ? '#10b981' : isFull ? '#ef4444' : '#60a5fa'
                }}>
                  {isUserReserved ? 'Tu Reserva' : isFull ? 'Cupo Lleno' : 'Disponible'}
                </span>
              </div>

              {/* Slot Details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', backgroundColor: 'rgba(15,23,42,0.6)', padding: '0.75rem', borderRadius: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                  <span style={{ color: '#94a3b8' }}>Horario:</span>
                  <span style={{ fontWeight: 800, color: '#ffffff' }}>⏱️ {apt.startTime} - {apt.endTime}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                  <span style={{ color: '#94a3b8' }}>Ubicación:</span>
                  <span style={{ fontWeight: 700, color: '#cbd5e1' }}>📍 {apt.location}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                  <span style={{ color: '#94a3b8' }}>Cupos Ocupados:</span>
                  <span style={{ fontWeight: 800, color: isFull ? '#ef4444' : '#10b981' }}>
                    {apt.reservedParticipants.length} / {apt.maxSpots}
                  </span>
                </div>
              </div>

              {/* Reserved Players List */}
              {apt.reservedParticipants.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700 }}>Inscriptos:</span>
                  {apt.reservedParticipants.map((p, idx) => (
                    <div key={idx} style={{ fontSize: '0.72rem', color: '#cbd5e1', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <User size={12} color="#f59e0b" />
                      <span>{p.name}</span>
                      <span style={{ color: '#64748b', fontSize: '0.62rem' }}>({p.reservedAt} hs)</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Reserve Button */}
              <button
                onClick={() => handleReserve(apt.id)}
                className={isUserReserved ? 'btn-secondary' : 'btn-primary'}
                disabled={isFull && !isUserReserved}
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  borderRadius: '8px',
                  backgroundColor: isUserReserved ? 'rgba(239,68,68,0.15)' : undefined,
                  color: isUserReserved ? '#ef4444' : undefined,
                  borderColor: isUserReserved ? 'rgba(239,68,68,0.3)' : undefined
                }}
              >
                {isUserReserved ? 'Cancelar mi Reserva' : isFull ? 'Sin Cupo Disponible' : 'Reservar Mi Turno'}
              </button>
            </div>
          );
        })}
      </div>

    </div>
  );
}
export default TurnosView;
