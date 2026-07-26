import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { usePermissions } from '@/hooks/usePermissions';
import { authStore } from '@/legacy/store/authStore';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_TEMPLATES } from '@/components/forms/mockTemplates';
import type { FormTemplate } from '@/components/forms/types';
import {
  ListChecks,
  FileScan,
  Scale,
  TrendingUp,
  ScanLine,
  Lock,
  ChevronRight,
  Gauge,
  PlusCircle,
  FileSpreadsheet
} from 'lucide-react';

interface DataCard {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  route?: string;
  isLocked: boolean;
  color: string;
  gradient: string;
}

export function DataEntry() {
  const navigate = useNavigate();
  const { canViewModule } = usePermissions();
  const { user } = authStore();
  const userRole = user?.role || 'coach';

  const [templates, setTemplates] = useState<FormTemplate[]>([]);
  const [loading, setLoading] = useState(true);

  // Load dynamic templates
  useEffect(() => {
    const loadTemplates = async () => {
      setLoading(true);
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_form_templates');
        const list = stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES;
        setTemplates(list);
      } else {
        try {
          const { data } = await supabase
            .from('form_templates')
            .select('*')
            .eq('is_active', true);
          if (data) {
            setTemplates(data);
          }
        } catch (e) {
          console.error('Error fetching templates:', e);
        }
      }
      setLoading(false);
    };

    loadTemplates();
  }, []);

  // Helper to map template fields to visual style
  const getTemplateStyle = (id: string) => {
    switch (id) {
      case 'wellness-template-id':
        return { icon: Gauge, color: '#10b981', gradient: 'rgba(16,185,129,0.08)' };
      case 'rpe-template-id':
        return { icon: Gauge, color: '#ec4899', gradient: 'rgba(236,72,153,0.08)' };
      case 'strength-template-id':
        return { icon: TrendingUp, color: '#a78bfa', gradient: 'rgba(167,139,250,0.08)' };
      case 'medical-template-id':
        return { icon: FileScan, color: '#f87171', gradient: 'rgba(248,113,113,0.08)' };
      case 'nutrition-template-id':
        return { icon: Scale, color: '#f59e0b', gradient: 'rgba(245,158,11,0.08)' };
      case 'secuencias-template-id':
        return { icon: FileSpreadsheet, color: '#f59e0b', gradient: 'rgba(245,158,11,0.08)' };
      default:
        return { icon: ListChecks, color: '#3b82f6', gradient: 'rgba(59,130,246,0.08)' };
    }
  };

  // Compile all accessible and locked cards
  const allCards: DataCard[] = [];

  // 1. Game Sequences Card (Name: "Secuencias")
  allCards.push({
    id: 'secuencias-template-id',
    title: 'Secuencias',
    description: 'Carga manual e importación de secuencias de mauls, scrums y posesión por tiempo.',
    icon: FileSpreadsheet,
    route: '/forms/secuencias-template-id',
    isLocked: !canViewModule('video-tagging'),
    color: '#f59e0b',
    gradient: 'rgba(245,158,11,0.08)',
  });

  // 2. Attendance
  allCards.push({
    id: 'attendance',
    title: 'Asistencia',
    description: 'Registrá la asistencia diaria del plantel, ausencias y llegadas tarde.',
    icon: ListChecks,
    route: '/forms/attendance',
    isLocked: !canViewModule('manager'),
    color: '#3b82f6',
    gradient: 'rgba(59,130,246,0.08)',
  });

  // 3. Video Tagging
  allCards.push({
    id: 'video-tagging',
    title: 'Video Tagging',
    description: 'Etiquetado de jugadas en video, análisis de partido y estadísticas.',
    icon: ScanLine,
    route: '/video-tagging',
    isLocked: !canViewModule('video-tagging'),
    color: '#38bdf8',
    gradient: 'rgba(56,189,248,0.08)',
  });

  // 4. Add dynamic templates
  templates.forEach(tpl => {
    if (tpl.id === 'secuencias-template-id') return; // Avoid duplicate card
    const isOwner = userRole === 'owner';
    const isAllowed = isOwner || tpl.permissions?.view_roles?.includes(userRole);
    const style = getTemplateStyle(tpl.id);

    allCards.push({
      id: tpl.id,
      title: tpl.name,
      description: tpl.description || 'Carga dinámica de eventos.',
      icon: style.icon,
      route: `/forms/${tpl.id}`,
      isLocked: !isAllowed,
      color: style.color,
      gradient: style.gradient
    });
  });

  const accessible = allCards.filter(c => !c.isLocked);
  const locked = allCards.filter(c => c.isLocked);

  if (loading) {
    return (
      <div style={{ color: '#fff', padding: '3rem', textAlign: 'center' }}>
        Cargando formularios y plantillas del club...
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '3rem' }}>

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{
            margin: '0 0 0.5rem',
            fontSize: '2.25rem',
            fontWeight: 900,
            background: 'linear-gradient(to right, #f1f5f9, #94a3b8)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            Carga de Datos
          </h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: '1rem' }}>
            Centro unificado para la carga de datos y formularios del club.
          </p>
        </div>
        
        {/* Create template shortcut for admin staff */}
        {userRole === 'owner' && (
          <button
            onClick={() => navigate('/admin')}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.5rem' }}
          >
            <PlusCircle size={16} />
            Crear Plantilla
          </button>
        )}
      </div>

      {/* Accessible cards */}
      {accessible.length > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(285px, 1fr))',
          gap: '1.5rem',
          marginBottom: locked.length > 0 ? '3.5rem' : 0,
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
                style={{
                  background: 'rgba(30, 41, 59, 0.45)',
                  backdropFilter: 'blur(16px)',
                  WebkitBackdropFilter: 'blur(16px)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                  borderRadius: '12px',
                  padding: '1.75rem 1.5rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '180px',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = card.color;
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <div>
                  <div style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '10px',
                    background: card.gradient,
                    border: `1px solid ${card.color}30`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: card.color,
                    marginBottom: '1.25rem',
                  }}>
                    <Icon size={22} />
                  </div>
                  <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', fontWeight: 700, color: '#f8fafc' }}>
                    {card.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.5 }}>
                    {card.description}
                  </p>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: card.color, fontSize: '0.8rem', fontWeight: 700, marginTop: '1.5rem' }}>
                  <span>Completar</span>
                  <ChevronRight size={14} />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Locked cards */}
      {locked.length > 0 && (
        <div>
          <h2 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.05em', marginBottom: '1rem' }}>
            Formularios Restringidos (Requiere Permisos)
          </h2>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(285px, 1fr))',
            gap: '1.5rem',
          }}>
            {locked.map(card => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  style={{
                    background: 'rgba(15, 23, 42, 0.2)',
                    border: '1px dashed rgba(255, 255, 255, 0.08)',
                    borderRadius: '12px',
                    padding: '1.75rem 1.5rem',
                    opacity: 0.6,
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minHeight: '180px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '10px',
                        background: 'rgba(255, 255, 255, 0.03)',
                        border: '1px solid rgba(255, 255, 255, 0.05)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#64748b',
                      }}>
                        <Icon size={22} />
                      </div>
                      <Lock size={16} color="#64748b" />
                    </div>
                    <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', fontWeight: 700, color: '#94a3b8' }}>
                      {card.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5 }}>
                      {card.description}
                    </p>
                  </div>

                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic', marginTop: '1.5rem' }}>
                    Acceso exclusivo para rol correspondiente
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
