import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_DASHBOARDS } from '@/components/dashboards/mockDashboards';
import type { CustomDashboard } from '@/components/dashboards/customTypes';
import {
  Cpu,
  Activity,
  Gauge,
  ShieldPlus,
  Scale,
  UserCircle,
  Crosshair,
  ScanLine,
  Lock,
  BarChart2,
} from 'lucide-react';

interface DashCard {
  id: string;
  title: string;
  category: string;
  icon: React.ElementType;
  route: string;
  module: string;
  color: string;
}

// 2 Main Primary Cards (GPS & FORCE PLATE) followed by departmental dashboards
const DASH_CARDS: DashCard[] = [
  {
    id: 'gps-dashboard',
    title: 'GPS',
    category: 'RENDIMIENTO CAMPO',
    icon: Cpu,
    route: '/dashboards/gps',
    module: 'physical',
    color: '#38BDF8',
  },
  {
    id: 'force-plate-dashboard',
    title: 'FORCE PLATE',
    category: 'EVALUACIÓN DE FUERZA',
    icon: Activity,
    route: '/dashboards/force-plate',
    module: 'physical',
    color: '#22C55E',
  },
  {
    id: 'wellness',
    title: 'Wellness & Predisposición',
    category: 'WELLNESS & RECUPERACIÓN',
    icon: Gauge,
    route: '/dashboards/wellness',
    module: 'wellness',
    color: '#D97706',
  },
  {
    id: 'medical',
    title: 'Dashboard Médico',
    category: 'DEPARTAMENTO MÉDICO',
    icon: ShieldPlus,
    route: '/dashboards/medical',
    module: 'medical',
    color: '#EF4444',
  },
  {
    id: 'nutrition',
    title: 'Antropometría & Nutrición',
    category: 'COMPOSICIÓN CORPORAL',
    icon: Scale,
    route: '/dashboards/nutrition',
    module: 'nutrition',
    color: '#22C55E',
  },
  {
    id: 'player',
    title: 'Dashboard del Jugador',
    category: 'PERFIL INDIVIDUAL',
    icon: UserCircle,
    route: '/dashboards/player',
    module: 'manager',
    color: '#38BDF8',
  },
  {
    id: 'match-stats',
    title: 'Estadísticas de Partido',
    category: 'ANÁLISIS DE PARTIDO',
    icon: Crosshair,
    route: '/video-tagging',
    module: 'video-tagging',
    color: '#E879F9',
  },
  {
    id: 'video-analysis',
    title: 'Análisis de Video',
    category: 'ANÁLISIS VÍDEO',
    icon: ScanLine,
    route: '/video-tagging',
    module: 'video-tagging',
    color: '#E879F9',
  },
];

export function DashboardsHub() {
  const navigate = useNavigate();
  const { canViewModule } = usePermissions();
  const [customDashboards, setCustomDashboards] = useState<CustomDashboard[]>([]);

  useEffect(() => {
    const loadCustomDbs = async () => {
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_dashboards');
        const list: CustomDashboard[] = stored ? JSON.parse(stored) : DEFAULT_MOCK_DASHBOARDS;
        setCustomDashboards(list.filter(d => d.is_active && d.is_published));
      } else {
        try {
          const { data } = await supabase
            .from('dashboards')
            .select('*')
            .eq('is_active', true)
            .eq('is_published', true);
          if (data) setCustomDashboards(data);
        } catch (e) {
          console.error(e);
        }
      }
    };
    loadCustomDbs();
  }, []);

  const accessible = DASH_CARDS.filter(c => canViewModule(c.module));
  const locked     = DASH_CARDS.filter(c => !canViewModule(c.module));

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Page Title */}
      <div>
        <h1 className="text-h1" style={{ margin: 0 }}>
          Dashboards BI
        </h1>
        <span className="text-secondary" style={{ color: '#A8B3C7', marginTop: '0.25rem', display: 'block' }}>
          Seleccioná un módulo para acceder a su tablero de métricas y configuración.
        </span>
      </div>

      {/* Accessible Technical Panel Cards - 2 Cards Per Line */}
      {accessible.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '1rem',
          marginBottom: locked.length > 0 ? '1.5rem' : 0,
        }} className="responsive-two-column-grid">
          {accessible.map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                onClick={() => navigate(card.route)}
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
                    {card.title}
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
        <div style={{ marginTop: '0.5rem' }}>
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
                      {card.title}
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

      {/* Custom Dashboards Section - 2 Cards Per Line */}
      {customDashboards.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <span className="text-label" style={{ marginBottom: '0.75rem', display: 'block', color: '#D97706' }}>
            Tableros personalizados adicionales
          </span>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '1rem',
          }} className="responsive-two-column-grid">
            {customDashboards.map(db => (
              <button
                key={db.id}
                onClick={() => navigate(`/dashboards/custom/${db.id}`)}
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
                  transition: 'background-color 150ms ease',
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
                    <BarChart2 size={20} strokeWidth={1.75} color="#D97706" />
                    <span className="text-label" style={{ color: '#D97706' }}>
                      CUSTOM
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#F8FAFC', lineHeight: 1.3 }}>
                    {db.name}
                  </h3>
                </div>

                <div style={{ marginTop: '12px' }}>
                  <div style={{ width: '100%', height: '1px', backgroundColor: '#D97706', opacity: 0.5, marginBottom: '8px' }} />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', fontWeight: 500, color: '#A8B3C7' }}>
                      Abrir →
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardsHub;
