import React from 'react';
import { Layers, Copy, CheckCircle2, Plus, Calendar, ArrowRight } from 'lucide-react';
import type { WeeklyTemplate, UserRole } from '../types';
import { MOCK_WEEKLY_TEMPLATES } from '../mockCalendarData';

interface PlantillasViewProps {
  activeRole: UserRole;
  onApplyTemplate: (template: WeeklyTemplate) => void;
}

export function PlantillasView({ activeRole, onApplyTemplate }: PlantillasViewProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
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
            📋 Plantillas de Microciclos & Agendas Recurrentes
          </h2>
          <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
            Cargá estructuras completas de entrenamiento semanal en 1 click o guardá la semana actual como modelo reusable.
          </p>
        </div>

        {activeRole !== 'Player' && (
          <button className="btn-primary" style={{ padding: '0.45rem 1rem', fontSize: '0.8rem', fontWeight: 800, borderRadius: '8px' }}>
            + Guardar Semana Actual como Plantilla
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
        {MOCK_WEEKLY_TEMPLATES.map(tpl => (
          <div
            key={tpl.id}
            className="card hover-card-premium"
            style={{
              padding: '1.35rem',
              backgroundColor: 'rgba(30, 41, 59, 0.4)',
              border: '1px solid rgba(255, 255, 255, 0.06)',
              borderRadius: '14px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '1.25rem'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase' }}>
                  {tpl.sport} • {tpl.eventsCount} Eventos
                </span>
                <Layers size={18} color="#f59e0b" />
              </div>

              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#ffffff' }}>
                {tpl.name}
              </h3>

              <p style={{ margin: 0, fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.4 }}>
                {tpl.description}
              </p>
            </div>

            <button
              onClick={() => onApplyTemplate(tpl)}
              className="btn-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '0.6rem',
                fontSize: '0.8rem',
                fontWeight: 800,
                borderRadius: '8px'
              }}
            >
              Aplicar Plantilla a Esta Semana <ArrowRight size={14} />
            </button>
          </div>
        ))}
      </div>

    </div>
  );
}
export default PlantillasView;
