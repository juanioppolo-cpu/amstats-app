import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HeartPulse,
  Activity,
  Apple,
  Dumbbell,
  UserCheck,
  Stethoscope,
  Lock,
  PlusCircle,
  Video,
  FileSpreadsheet,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';

interface DataEntryCardDef {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: React.ElementType;
  color: string;
  route?: string;
  lockedRole?: string;
}

const DATA_ENTRY_CARDS: DataEntryCardDef[] = [
  {
    id: 'wellness',
    name: 'Wellness Diario',
    category: 'WELLNESS & RECUPERACIÓN',
    description: 'Cuestionario ultra-rápido (<25s) de predisposición física, sueño, fatiga y zonas afectadas en rojo.',
    icon: HeartPulse,
    color: '#f59e0b',
    route: '/forms/wellness-template-id',
  },
  {
    id: 'secuencias',
    name: 'Secuencias',
    category: 'ANÁLISIS DE JUEGO',
    description: 'Registro táctico de fases, mauls, scrums e importación de planillas XML/CSV de partidos.',
    icon: FileSpreadsheet,
    color: '#38bdf8',
    route: '/forms/secuencias-template-id',
  },
  {
    id: 'antropometria',
    name: 'Antropometría (ISAK)',
    category: 'COMPOSICIÓN CORPORAL',
    description: 'Cálculo automático de 5 componentes (masa grasa, muscular, ósea) y somatotipo trilineal.',
    icon: Activity,
    color: '#10b981',
    route: '/forms/antropometria-template-id',
  },
  {
    id: 'nutricion',
    name: 'Nutrición & Suplementación',
    category: 'NUTRICIÓN DEPORTIVA',
    description: 'Control de ingesta hídrica, calorías diarias, adherencia y plan suplementario.',
    icon: Apple,
    color: '#34d399',
    route: '/forms/nutricion-template-id',
  },
  {
    id: 'gimnasio',
    name: 'Fuerza & 1RM Gimnasio',
    category: 'PREPARACIÓN FÍSICA',
    description: 'Carga de pesos máximos (1RM), potencia en Watt/kg y seguimiento de gimnasio.',
    icon: Dumbbell,
    color: '#a78bfa',
    route: '/forms/fuerza-template-id',
  },
  {
    id: 'campo',
    name: 'Cargas Físicas & Campo',
    category: 'GPS & RENDIMIENTO',
    description: 'Distancia total, métricas de alta intensidad (HSR), aceleraciones y GPS.',
    icon: TrendingUp,
    color: '#f43f5e',
    route: '/forms/campo-template-id',
  },
  {
    id: 'asistencia',
    name: 'Asistencia al Entrenamiento',
    category: 'GESTIÓN DE PLANTEL',
    description: 'Registro de presentismo, ausencias justificadas y turnos de entrenamiento.',
    icon: UserCheck,
    color: '#60a5fa',
    route: '/forms/asistencia-template-id',
  },
  {
    id: 'medico',
    name: 'Parte Médico & Lesiones',
    category: 'DEPARTAMENTO MÉDICO',
    description: 'Reporte clínico de lesiones OSICS, tratamiento kinesiomédico y días de baja.',
    icon: Stethoscope,
    color: '#ef4444',
    route: '/forms/medico-template-id',
  },
  {
    id: 'video-tagging',
    name: 'Etiquetado de Video',
    category: 'ANÁLISIS TÁCTICO',
    description: 'Etiquetado de eventos en video en vivo o post-partido con métricas avanzadas.',
    icon: Video,
    color: '#e879f9',
    route: '/video-tagging',
  },
];

export function DataEntry() {
  const navigate = useNavigate();
  const { isAdmin, isMedical } = usePermissions();

  const isRoleAllowed = (lockedRole?: string) => {
    if (!lockedRole) return true;
    if (lockedRole === 'physio' && (isMedical || isAdmin)) return true;
    if (lockedRole === 'owner' && isAdmin) return true;
    return false;
  };

  const accessible = DATA_ENTRY_CARDS.filter((card) => isRoleAllowed(card.lockedRole));
  const locked = DATA_ENTRY_CARDS.filter((card) => !isRoleAllowed(card.lockedRole));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem', maxWidth: '1280px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="text-h1" style={{ margin: 0 }}>
            Centro de Carga de Datos
          </h1>
          <p className="text-secondary" style={{ margin: '0.25rem 0 0', color: '#64748b' }}>
            Seleccioná un módulo operativo para ingresar datos psicofísicos, evaluaciones o partidos.
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={() => navigate('/admin')}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <PlusCircle size={15} />
            Crear plantilla
          </button>
        )}
      </div>

      {/* Accessible cards */}
      {accessible.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(285px, 1fr))',
          gap: '1.25rem',
        }}>
          {accessible.map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                onClick={() => {
                  if (card.route) {
                    navigate(card.route);
                  }
                }}
                className="card"
                style={{
                  padding: '1.5rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '170px',
                  transition: 'all 0.15s ease'
                }}
              >
                <div>
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '8px',
                    backgroundColor: `${card.color}15`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '1rem',
                  }}>
                    <Icon size={20} color={card.color} />
                  </div>
                  <span className="text-small-label" style={{ color: card.color }}>
                    {card.category}
                  </span>
                  <h3 className="text-card-title" style={{ margin: '0.25rem 0 0.35rem' }}>
                    {card.name}
                  </h3>
                  <p className="text-secondary" style={{ margin: 0, color: '#94a3b8' }}>
                    {card.description}
                  </p>
                </div>

                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  color: card.color,
                  marginTop: '1rem'
                }} className="text-caption">
                  <span style={{ fontWeight: 500 }}>Ingresar datos</span>
                  <ArrowRight size={13} />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Locked cards section if any */}
      {locked.length > 0 && (
        <div>
          <span className="text-small-label" style={{ marginBottom: '1rem', display: 'block', color: '#64748b' }}>
            Módulos restringidos por tu rol
          </span>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(285px, 1fr))',
            gap: '1.25rem',
            opacity: 0.5,
          }}>
            {locked.map(card => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="card"
                  style={{
                    padding: '1.5rem',
                    textAlign: 'left',
                    minHeight: '170px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: '1rem',
                    }}>
                      <Icon size={20} color="#64748b" />
                    </div>
                    <Lock size={16} color="#64748b" />
                  </div>
                  <span className="text-small-label">
                    {card.category}
                  </span>
                  <h3 className="text-card-title" style={{ margin: '0.25rem 0 0.35rem', color: '#94a3b8' }}>
                    {card.name}
                  </h3>
                  <p className="text-secondary" style={{ margin: 0, color: '#64748b' }}>
                    {card.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default DataEntry;
