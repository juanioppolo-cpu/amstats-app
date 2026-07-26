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
  TrendingUp,
} from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';

interface DataEntryCardDef {
  id: string;
  name: string;
  category: string;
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
    icon: HeartPulse,
    color: '#D97706',
    route: '/forms/wellness-template-id',
  },
  {
    id: 'secuencias',
    name: 'Secuencias de Juego',
    category: 'ANÁLISIS TÁCTICO',
    icon: FileSpreadsheet,
    color: '#38BDF8',
    route: '/forms/secuencias-template-id',
  },
  {
    id: 'antropometria',
    name: 'Antropometría (ISAK)',
    category: 'COMPOSICIÓN CORPORAL',
    icon: Activity,
    color: '#22C55E',
    route: '/forms/antropometria-template-id',
  },
  {
    id: 'nutricion',
    name: 'Nutrición & Suplementación',
    category: 'NUTRICIÓN DEPORTIVA',
    icon: Apple,
    color: '#22C55E',
    route: '/forms/nutricion-template-id',
  },
  {
    id: 'gimnasio',
    name: 'Fuerza & 1RM Gimnasio',
    category: 'PREPARACIÓN FÍSICA',
    icon: Dumbbell,
    color: '#A78BFA',
    route: '/forms/fuerza-template-id',
  },
  {
    id: 'campo',
    name: 'Cargas Físicas & GPS',
    category: 'RENDIMIENTO CAMPO',
    icon: TrendingUp,
    color: '#F43F5E',
    route: '/forms/campo-template-id',
  },
  {
    id: 'asistencia',
    name: 'Asistencia al Entrenamiento',
    category: 'GESTIÓN DE PLANTEL',
    icon: UserCheck,
    color: '#38BDF8',
    route: '/forms/asistencia-template-id',
  },
  {
    id: 'medico',
    name: 'Parte Médico & Lesiones',
    category: 'DEPARTAMENTO MÉDICO',
    icon: Stethoscope,
    color: '#EF4444',
    route: '/forms/medico-template-id',
  },
  {
    id: 'video-tagging',
    name: 'Etiquetado de Video',
    category: 'ANÁLISIS VÍDEO',
    icon: Video,
    color: '#E879F9',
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '1280px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="text-h1" style={{ margin: 0 }}>
            Centro de carga de datos
          </h1>
        </div>

        {isAdmin && (
          <button
            onClick={() => navigate('/admin')}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <PlusCircle size={15} strokeWidth={1.75} />
            Crear plantilla
          </button>
        )}
      </div>

      {/* Accessible Technical Panel Cards - 2 Cards Per Line */}
      {accessible.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '1rem',
        }} className="responsive-two-column-grid">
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
                style={{
                  backgroundColor: '#20293D',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  borderRadius: '12px',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '130px',
                  transition: 'background-color 150ms ease, border-color 150ms ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#27324A';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#20293D';
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                    <Icon size={20} strokeWidth={1.75} color={card.color} />
                    <span className="text-label" style={{ color: card.color }}>
                      {card.category}
                    </span>
                  </div>

                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#F8FAFC', lineHeight: 1.3 }}>
                    {card.name}
                  </h3>
                </div>

                <div style={{ marginTop: '12px' }}>
                  <div style={{ width: '100%', height: '1px', backgroundColor: card.color, opacity: 0.5, marginBottom: '8px' }} />
                  
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: 500, color: '#A8B3C7' }}>
                      Abrir →
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Locked Technical Panel Cards - 2 Cards Per Line */}
      {locked.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <span className="text-label" style={{ marginBottom: '0.75rem', display: 'block', color: '#73809B' }}>
            Módulos restringidos por rol
          </span>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '1rem',
            opacity: 0.4,
          }} className="responsive-two-column-grid">
            {locked.map(card => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  style={{
                    backgroundColor: '#1C2438',
                    border: '1px solid rgba(255, 255, 255, 0.05)',
                    borderRadius: '12px',
                    padding: '16px 20px',
                    textAlign: 'left',
                    minHeight: '130px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <Icon size={20} strokeWidth={1.75} color="#73809B" />
                      <Lock size={15} strokeWidth={1.75} color="#73809B" />
                    </div>
                    <span className="text-label" style={{ color: '#73809B' }}>
                      {card.category}
                    </span>
                    <h3 style={{ margin: '0.2rem 0 0', fontSize: '16px', fontWeight: 600, color: '#73809B' }}>
                      {card.name}
                    </h3>
                  </div>

                  <div style={{ marginTop: '12px' }}>
                    <div style={{ width: '100%', height: '1px', backgroundColor: '#2D3852', marginBottom: '8px' }} />
                    <span style={{ fontSize: '12px', color: '#73809B', display: 'block', textAlign: 'right' }}>
                      Bloqueado
                    </span>
                  </div>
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
