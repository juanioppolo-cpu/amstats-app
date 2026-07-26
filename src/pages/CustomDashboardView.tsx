import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_DASHBOARDS, DEFAULT_MOCK_WIDGETS } from '@/components/dashboards/mockDashboards';
import { DEFAULT_MOCK_TEMPLATES } from '@/components/forms/mockTemplates';
import type { CustomDashboard, DashboardWidget } from '@/components/dashboards/customTypes';
import { DynamicChartRenderer } from '@/components/dashboards/DynamicChartRenderer';
import { ChevronLeft, ListFilter, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';

export function CustomDashboardView() {
  const { dashboardId } = useParams<{ dashboardId: string }>();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState<CustomDashboard | null>(null);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [athletes, setAthletes] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [allResponses, setAllResponses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Cross-filtering filters state (Power BI style)
  const [crossFilters, setCrossFilters] = useState<Record<string, any>>({});

  const loadDashboardData = async () => {
    setLoading(true);
    
    // 1. Load Athletes
    if (!isSupabaseConfigured) {
      setAthletes([
        { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby' },
        { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey' },
        { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby' },
        { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey' }
      ]);
    } else {
      const { data } = await supabase.from('players').select('id, full_name, sport');
      if (data) setAthletes(data);
    }

    // 2. Load Templates
    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_form_templates');
      setTemplates(stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES);
    } else {
      const { data } = await supabase.from('form_templates').select('*');
      if (data) setTemplates(data);
    }

    // 3. Load Responses
    const storedResponses = localStorage.getItem('mock_form_responses');
    if (storedResponses) {
      setAllResponses(JSON.parse(storedResponses));
    }

    // 4. Load Dashboard & Widgets
    if (!isSupabaseConfigured) {
      const storedDbs = localStorage.getItem('mock_dashboards');
      const dbs: CustomDashboard[] = storedDbs ? JSON.parse(storedDbs) : DEFAULT_MOCK_DASHBOARDS;
      const found = dbs.find(d => d.id === dashboardId);
      
      if (found) {
        setDashboard(found);
        const storedWidgets = localStorage.getItem('mock_dashboard_widgets');
        const allW: DashboardWidget[] = storedWidgets ? JSON.parse(storedWidgets) : DEFAULT_MOCK_WIDGETS;
        setWidgets(allW.filter(w => w.dashboard_id === found.id));
      } else {
        toast.error('Tablero no encontrado');
        navigate('/dashboards');
      }
    } else {
      try {
        const { data: db } = await supabase.from('dashboards').select('*').eq('id', dashboardId).single();
        if (db) {
          setDashboard(db);
          const { data: wdgts } = await supabase.from('dashboard_widgets').select('*').eq('dashboard_id', db.id);
          if (wdgts) setWidgets(wdgts);
        } else {
          toast.error('Tablero no encontrado en Supabase');
          navigate('/dashboards');
        }
      } catch (err) {
        toast.error('Error al recuperar tablero');
        navigate('/dashboards');
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    loadDashboardData();
  }, [dashboardId]);

  // Handle active filters update
  const handleFilterChange = (dimension: string, value: any) => {
    setCrossFilters(prev => {
      const updated = { ...prev };
      if (value === '' || value === undefined || value === null) {
        delete updated[dimension];
      } else {
        updated[dimension] = value;
      }
      return updated;
    });
    toast.info(`Filtro cruzado aplicado: ${dimension} = ${value || 'Todos'}`);
  };

  const clearAllFilters = () => {
    setCrossFilters({});
    toast.success('Todos los filtros cruzados limpios');
  };

  // Active filters list
  const activeFiltersKeys = Object.keys(crossFilters).filter(k => crossFilters[k]);

  if (loading) return <div style={{ color: '#fff', padding: '2rem', textAlign: 'center' }}>Cargando tablero analítico...</div>;
  if (!dashboard) return null;

  return (
    <div style={{ color: '#fff', display: 'flex', flexDirection: 'column', gap: '2rem', paddingBottom: '3rem' }}>
      
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button
            onClick={() => navigate('/dashboards')}
            className="btn-secondary"
            style={{ padding: '0.45rem 0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <ChevronLeft size={16} />
          </button>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800 }}>{dashboard.name}</h2>
            <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.85rem' }}>{dashboard.description}</p>
          </div>
        </div>

        <button
          onClick={loadDashboardData}
          className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', padding: '0.5rem 1rem' }}
          title="Refrescar Datos"
        >
          <RefreshCw size={14} /> Refrescar
        </button>
      </div>

      {/* Global Filters Control Panel */}
      <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap', backgroundColor: 'rgba(30,41,59,0.2)', border: '1px solid rgba(245,158,11,0.15)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f59e0b', fontSize: '0.9rem', fontWeight: 800 }}>
          <ListFilter size={16} />
          <span>Filtros Cruzados Activos:</span>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', flex: 1 }}>
          {activeFiltersKeys.map(key => (
            <div
              key={key}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.35rem',
                fontSize: '0.75rem', padding: '0.25rem 0.6rem', borderRadius: '8px',
                backgroundColor: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)',
                color: '#f59e0b', fontWeight: 700
              }}
            >
              <span style={{ textTransform: 'capitalize' }}>{key.replace(/_/g, ' ')}:</span>
              <span style={{ color: '#fff' }}>{String(crossFilters[key])}</span>
              <button
                onClick={() => handleFilterChange(key, '')}
                style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}
              >
                <X size={12} />
              </button>
            </div>
          ))}

          {activeFiltersKeys.length === 0 && (
            <span style={{ fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic' }}>
              Ninguno. Hacé click en una barra, línea de gráfico o usá un control Slicer para filtrar el reporte.
            </span>
          )}
        </div>

        {activeFiltersKeys.length > 0 && (
          <button
            onClick={clearAllFilters}
            className="btn-secondary"
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem' }}
          >
            Limpiar Todos
          </button>
        )}
      </div>

      {/* Grid Canvas rendering */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(12, 1fr)',
        gap: '1.5rem'
      }}>
        {widgets.map(w => {
          const isSlicer = w.type === 'slicer';
          return (
            <div
              key={w.id}
              style={{
                gridColumn: `span ${w.grid_layout.w}`,
                minHeight: isSlicer ? 'auto' : `${w.grid_layout.h * 90}px`,
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}
              className="card"
            >
              <div style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, color: '#f1f5f9' }}>{w.title}</h4>
                {isSlicer && <span style={{ fontSize: '0.65rem', padding: '0.05rem 0.25rem', borderRadius: '4px', backgroundColor: 'rgba(245,158,11,0.1)', color: '#f59e0b', fontWeight: 700 }}>Slicer</span>}
              </div>

              <div style={{ flex: 1, minHeight: isSlicer ? 'auto' : '200px' }}>
                <DynamicChartRenderer
                  widget={w}
                  allResponses={allResponses}
                  athletes={athletes}
                  templates={templates}
                  activeFilters={crossFilters}
                  onFilterChange={handleFilterChange}
                />
              </div>
            </div>
          );
        })}

        {widgets.length === 0 && (
          <div style={{ gridColumn: 'span 12', textAlign: 'center', padding: '5rem 0', color: '#64748b' }}>
            Este tablero no tiene ningún widget configurado.
          </div>
        )}
      </div>

    </div>
  );
}
export default CustomDashboardView;
