import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { usePermissions } from '@/hooks/usePermissions';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_DASHBOARDS } from '@/components/dashboards/mockDashboards';
import type { CustomDashboard } from '@/components/dashboards/customTypes';
import {
  LayoutGrid,
  UserCircle,
  Gauge,
  ShieldPlus,
  Scale,
  TrendingUp,
  Crosshair,
  ScanLine,
  ChevronRight,
  Lock,
  BarChart2,
} from 'lucide-react';

interface DashCard {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  route: string;
  module: string;
  color: string;
  gradient: string;
  badge?: string; // optional tag like "Próximamente"
}

const DASH_CARDS: DashCard[] = [
  {
    id: 'team-overview',
    title: 'Resumen del Equipo',
    description: 'Vista general del estado del plantel: wellness, lesiones, asistencia y cargas.',
    icon: LayoutGrid,
    route: '/dashboards/manager',
    module: 'manager',
    color: '#3b82f6',
    gradient: 'rgba(59,130,246,0.08)',
  },
  {
    id: 'player',
    title: 'Dashboard del Jugador',
    description: 'Perfil individual: carga, wellness, historial médico y rendimiento físico.',
    icon: UserCircle,
    route: '/dashboards/player',
    module: 'manager',
    color: '#818cf8',
    gradient: 'rgba(129,140,248,0.08)',
  },
  {
    id: 'wellness',
    title: 'Wellness Dashboard',
    description: 'Seguimiento de sueño, fatiga, humor, dolor muscular y tendencias del plantel.',
    icon: Gauge,
    route: '/dashboards/wellness',
    module: 'wellness',
    color: '#10b981',
    gradient: 'rgba(16,185,129,0.08)',
  },
  {
    id: 'medical',
    title: 'Dashboard Médico',
    description: 'Lesiones activas, disponibilidad, seguimiento de rehabilitación y reportes.',
    icon: ShieldPlus,
    route: '/dashboards/medical',
    module: 'medical',
    color: '#f87171',
    gradient: 'rgba(248,113,113,0.08)',
  },
  {
    id: 'nutrition',
    title: 'Antropometría & Nutrición',
    description: 'Composición corporal por 5 componentes, somatotipo, gasto energético (GET) e hidratación.',
    icon: Scale,
    route: '/dashboards/nutrition',
    module: 'nutrition',
    color: '#f59e0b',
    gradient: 'rgba(245,158,11,0.08)',
  },
  {
    id: 'physical',
    title: 'Fuerza & Testing',
    description: 'Evolución de 1RM, tests de campo, velocidad, potencia y carga de entrenamiento.',
    icon: TrendingUp,
    route: '/dashboards/physical',
    module: 'physical',
    color: '#a78bfa',
    gradient: 'rgba(167,139,250,0.08)',
  },
  {
    id: 'match-stats',
    title: 'Estadísticas de Partido',
    description: 'KPIs de partido, frecuencia de acciones, efectividad y comparación de rivales.',
    icon: Crosshair,
    route: '/video-tagging',
    module: 'video-tagging',
    color: '#38bdf8',
    gradient: 'rgba(56,189,248,0.08)',
  },
  {
    id: 'video-analysis',
    title: 'Análisis de Video',
    description: 'Motor de etiquetado, línea del tiempo de jugadas, mapas de calor y clips.',
    icon: ScanLine,
    route: '/video-tagging',
    module: 'video-tagging',
    color: '#fb7185',
    gradient: 'rgba(251,113,133,0.08)',
  },
  {
    id: 'game-sequences',
    title: 'Secuencias de Juego',
    description: 'Fases del partido, tiempos de posesión y volumen de juego (BIP) contra oponentes.',
    icon: Gauge,
    route: '/dashboards/secuencias',
    module: 'video-tagging',
    color: '#f59e0b',
    gradient: 'rgba(245,158,11,0.08)',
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
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

      {/* Header */}
      <div style={{ marginBottom: '2.5rem' }}>
        <h1 style={{
          margin: '0 0 0.5rem',
          fontSize: '2rem',
          fontWeight: 800,
          background: 'linear-gradient(to right, #f1f5f9, #94a3b8)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        }}>
          Dashboards
        </h1>
        <p style={{ margin: 0, color: '#64748b', fontSize: '1rem' }}>
          Seleccioná el dashboard que querés visualizar.
        </p>
      </div>

      {/* Accessible cards */}
      {accessible.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '1.5rem',
          marginBottom: locked.length > 0 ? '3rem' : 0,
        }}>
          {accessible.map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                onClick={() => navigate(card.route)}
                style={{
                  background: 'rgba(30, 41, 59, 0.45)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  borderRadius: '12px',
                  padding: '1.75rem 1.5rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                  position: 'relative',
                  overflow: 'hidden',
                  minHeight: '170px',
                }}
                onMouseEnter={e => {
                  const el = e.currentTarget;
                  el.style.transform = 'translateY(-2px)';
                  el.style.boxShadow = `0 8px 24px -4px rgba(0,0,0,0.35)`;
                  el.style.borderColor = card.color;
                  el.style.backgroundColor = 'rgba(30, 41, 59, 0.6)';
                }}
                onMouseLeave={e => {
                  const el = e.currentTarget;
                  el.style.transform = 'translateY(0)';
                  el.style.boxShadow = '0 4px 20px rgba(0,0,0,0.15)';
                  el.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                  el.style.backgroundColor = 'rgba(30, 41, 59, 0.45)';
                }}
              >
                {/* Badge (e.g. "Próximamente") */}
                {card.badge && (
                  <div style={{
                    position: 'absolute',
                    top: '1rem', right: '1rem',
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '4px',
                    padding: '0.15rem 0.5rem',
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    color: '#f59e0b',
                    letterSpacing: '0.5px',
                    textTransform: 'uppercase',
                  }}>
                    {card.badge}
                  </div>
                )}

                {/* Icon */}
                <div style={{
                  width: '40px', height: '40px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <Icon size={18} color={card.color} strokeWidth={2} />
                </div>

                {/* Text */}
                <div style={{ flex: 1, paddingBottom: '0.5rem' }}>
                  <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#f8fafc', marginBottom: '0.35rem' }}>
                    {card.title}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.5 }}>
                    {card.description}
                  </div>
                </div>

                {/* Arrow indicator */}
                <div style={{ position: 'absolute', bottom: '1.25rem', right: '1.25rem', color: '#64748b', opacity: 0.5 }}>
                  <ChevronRight size={16} />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Locked cards */}
      {locked.length > 0 && (
        <>
          <div style={{ marginBottom: '1rem' }}>
            <h3 style={{
              margin: 0, fontSize: '0.75rem', textTransform: 'uppercase',
              letterSpacing: '1px', color: '#475569',
              display: 'flex', alignItems: 'center', gap: '0.5rem',
              fontWeight: 800
            }}>
              <Lock size={12} />
              Sin acceso con tu rol actual
            </h3>
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '1.5rem',
          }}>
            {locked.map(card => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  style={{
                    background: 'rgba(15,23,42,0.15)',
                    border: '1px solid rgba(255,255,255,0.03)',
                    borderRadius: '12px',
                    padding: '1.75rem 1.5rem',
                    display: 'flex', flexDirection: 'column', gap: '1rem',
                    opacity: 0.4, filter: 'grayscale(100%)',
                    minHeight: '170px', position: 'relative', cursor: 'not-allowed',
                  }}
                >
                  <div style={{
                    width: '40px', height: '40px', borderRadius: '8px',
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid rgba(255,255,255,0.04)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icon size={18} color="#475569" strokeWidth={2} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#475569', marginBottom: '0.35rem' }}>
                      {card.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.5 }}>
                      {card.description}
                    </div>
                  </div>
                  <div style={{ position: 'absolute', top: '1.25rem', right: '1.25rem' }}>
                    <Lock size={14} color="#475569" />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Custom Dashboards Section */}
      {customDashboards.length > 0 && (
        <div style={{ marginTop: '3.5rem' }}>
          <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
            <h3 style={{
              margin: 0, fontSize: '0.82rem', textTransform: 'uppercase',
              letterSpacing: '1px', color: '#f59e0b',
              display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800
            }}>
              📊 Tableros Personalizados (Dashboard Builder)
            </h3>
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '1.5rem',
          }}>
            {customDashboards.map(db => (
              <div
                key={db.id}
                onClick={() => navigate(`/dashboards/custom/${db.id}`)}
                style={{
                  background: 'rgba(30, 41, 59, 0.45)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  borderRadius: '12px',
                  padding: '1.75rem 1.5rem',
                  display: 'flex', flexDirection: 'column', gap: '1rem',
                  cursor: 'pointer', transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  minHeight: '170px',
                  boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
                  position: 'relative'
                }}
                onMouseEnter={e => {
                  const el = e.currentTarget;
                  el.style.transform = 'translateY(-2px)';
                  el.style.boxShadow = `0 8px 24px -4px rgba(0,0,0,0.35)`;
                  el.style.borderColor = '#f59e0b';
                  el.style.backgroundColor = 'rgba(30, 41, 59, 0.6)';
                }}
                onMouseLeave={e => {
                  const el = e.currentTarget;
                  el.style.transform = 'translateY(0)';
                  el.style.boxShadow = '0 4px 20px rgba(0,0,0,0.15)';
                  el.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                  el.style.backgroundColor = 'rgba(30, 41, 59, 0.45)';
                }}
              >
                <div style={{
                  width: '40px', height: '40px', borderRadius: '8px',
                  background: 'rgba(245,158,11,0.05)',
                  border: '1px solid rgba(245,158,11,0.12)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#f59e0b'
                }}>
                  <BarChart2 size={18} strokeWidth={2} />
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: '0.98rem', color: '#f8fafc', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    {db.name}
                    <ChevronRight size={16} color="#64748b" />
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.5 }}>
                    {db.description || 'Monitoreo de métricas personalizadas.'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardsHub;
