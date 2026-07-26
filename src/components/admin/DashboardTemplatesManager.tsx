import { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_DASHBOARDS, DEFAULT_MOCK_WIDGETS } from '@/components/dashboards/mockDashboards';
import type { CustomDashboard, DashboardWidget } from '@/components/dashboards/customTypes';
import { DashboardBuilder } from './DashboardBuilder';
import { toast } from 'sonner';
import { BarChart3, Plus, Copy, Trash2, Archive, Check } from 'lucide-react';

export function DashboardTemplatesManager() {
  const [dashboards, setDashboards] = useState<CustomDashboard[]>([]);
  const [editingDashboard, setEditingDashboard] = useState<CustomDashboard | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [widgetCounts, setWidgetCounts] = useState<Record<string, number>>({});

  const loadDashboards = async () => {
    let dbsList: CustomDashboard[] = [];
    const counts: Record<string, number> = {};

    if (!isSupabaseConfigured) {
      const storedDbs = localStorage.getItem('mock_dashboards');
      dbsList = storedDbs ? JSON.parse(storedDbs) : DEFAULT_MOCK_DASHBOARDS;

      const storedWidgets = localStorage.getItem('mock_dashboard_widgets');
      const widgets: DashboardWidget[] = storedWidgets ? JSON.parse(storedWidgets) : DEFAULT_MOCK_WIDGETS;

      widgets.forEach(w => {
        counts[w.dashboard_id] = (counts[w.dashboard_id] || 0) + 1;
      });
    } else {
      try {
        const { data: dbs } = await supabase.from('dashboards').select('*');
        dbsList = dbs || [];

        const { data: wdgts } = await supabase.from('dashboard_widgets').select('dashboard_id');
        wdgts?.forEach((w: any) => {
          counts[w.dashboard_id] = (counts[w.dashboard_id] || 0) + 1;
        });
      } catch (e) {
        console.error('Error loading dashboards:', e);
      }
    }

    setDashboards(dbsList);
    setWidgetCounts(counts);
  };

  useEffect(() => {
    loadDashboards();
  }, [editingDashboard, isCreatingNew]);

  // Deep clone duplicate
  const handleDuplicate = async (db: CustomDashboard) => {
    const newDbId = `db-${Date.now()}`;
    const duplicatedDb: CustomDashboard = {
      ...db,
      id: newDbId,
      name: `Copia de ${db.name}`,
      is_published: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    if (!isSupabaseConfigured) {
      // 1. Duplicate dashboard row
      const storedDbs = localStorage.getItem('mock_dashboards');
      const dbs: CustomDashboard[] = storedDbs ? JSON.parse(storedDbs) : DEFAULT_MOCK_DASHBOARDS;
      dbs.push(duplicatedDb);
      localStorage.setItem('mock_dashboards', JSON.stringify(dbs));

      // 2. Duplicate associated widgets
      const storedWidgets = localStorage.getItem('mock_dashboard_widgets');
      const widgets: DashboardWidget[] = storedWidgets ? JSON.parse(storedWidgets) : DEFAULT_MOCK_WIDGETS;
      
      const newWidgets = widgets
        .filter(w => w.dashboard_id === db.id)
        .map(w => ({
          ...w,
          id: `widget-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          dashboard_id: newDbId
        }));
      
      localStorage.setItem('mock_dashboard_widgets', JSON.stringify([...widgets, ...newWidgets]));
      toast.success(`Tablero "${db.name}" duplicado correctamente`);
      loadDashboards();
    } else {
      // Supabase implementation
      try {
        const { data: newDb, error } = await supabase.from('dashboards').insert({
          organization_id: db.organization_id,
          name: duplicatedDb.name,
          description: db.description,
          is_active: true,
          is_published: false
        }).select().single();

        if (error) throw error;

        // Fetch old widgets and duplicate
        const { data: oldWidgets } = await supabase.from('dashboard_widgets').select('*').eq('dashboard_id', db.id);
        if (oldWidgets && oldWidgets.length > 0) {
          const insertPayloads = oldWidgets.map((w: any) => ({
            dashboard_id: newDb.id,
            title: w.title,
            type: w.type,
            grid_layout: w.grid_layout,
            config: w.config
          }));
          await supabase.from('dashboard_widgets').insert(insertPayloads);
        }

        toast.success(`Tablero "${db.name}" duplicado correctamente`);
        loadDashboards();
      } catch (e) {
        toast.error('Error al duplicar en Supabase');
      }
    }
  };

  const handleToggleActive = async (db: CustomDashboard) => {
    const nextStatus = !db.is_active;

    if (!isSupabaseConfigured) {
      const storedDbs = localStorage.getItem('mock_dashboards');
      const list: CustomDashboard[] = storedDbs ? JSON.parse(storedDbs) : DEFAULT_MOCK_DASHBOARDS;
      const idx = list.findIndex(d => d.id === db.id);
      if (idx !== -1) {
        list[idx].is_active = nextStatus;
        localStorage.setItem('mock_dashboards', JSON.stringify(list));
        toast.success(nextStatus ? `Tablero "${db.name}" activado` : `Tablero "${db.name}" archivado`);
        loadDashboards();
      }
    } else {
      try {
        await supabase.from('dashboards').update({ is_active: nextStatus }).eq('id', db.id);
        toast.success(nextStatus ? `Tablero "${db.name}" activado` : `Tablero "${db.name}" archivado`);
        loadDashboards();
      } catch (err) {
        toast.error('Error al actualizar en Supabase');
      }
    }
  };

  if (isCreatingNew) {
    return <DashboardBuilder onBack={() => setIsCreatingNew(false)} />;
  }

  if (editingDashboard) {
    return <DashboardBuilder initialDashboard={editingDashboard} onBack={() => setEditingDashboard(null)} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Templates Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>📊 Constructor de Dashboards Personalizados</h3>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.8rem' }}>Diseñá y distribuí tableros de análisis visuales arrastrando widgets y gráficos Recharts</p>
        </div>
        <button
          onClick={() => setIsCreatingNew(true)}
          className="btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1.25rem' }}
        >
          <Plus size={16} /> Crear Nuevo Tablero
        </button>
      </div>

      {/* Grid Layout of Dashboards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {dashboards.map(db => {
          const count = widgetCounts[db.id] || 0;
          return (
            <div
              key={db.id}
              className="card"
              style={{
                padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem',
                backgroundColor: db.is_active ? 'rgba(30,41,59,0.3)' : 'rgba(15,23,42,0.2)',
                border: db.is_active ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(255,255,255,0.02)',
                opacity: db.is_active ? 1 : 0.65
              }}
            >
              
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <div style={{
                    width: '38px', height: '38px', borderRadius: '10px',
                    background: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: db.is_active ? '#f59e0b' : '#64748b'
                  }}>
                    <BarChart3 size={18} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>{db.name}</h4>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Estado: {db.is_published ? 'Publicado' : 'Borrador'}</span>
                  </div>
                </div>

                <span style={{
                  fontSize: '0.65rem', padding: '0.15rem 0.5rem', borderRadius: '8px',
                  fontWeight: 700, color: db.is_active ? '#f59e0b' : '#94a3b8',
                  backgroundColor: db.is_active ? 'rgba(245,158,11,0.08)' : 'rgba(255,255,255,0.05)',
                  border: db.is_active ? '1px solid rgba(245,158,11,0.15)' : '1px solid rgba(255,255,255,0.1)'
                }}>
                  {db.is_active ? 'Activo' : 'Archivado'}
                </span>
              </div>

              {/* Description */}
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.5, flex: 1 }}>
                {db.description || 'Sin descripción disponible.'}
              </p>

              {/* Stats & Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.75rem', marginTop: '0.25rem' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                  📐 {count} widgets configurados
                </span>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={() => handleDuplicate(db)}
                    className="btn-secondary"
                    style={{ padding: '0.35rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Duplicar Tablero"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    onClick={() => handleToggleActive(db)}
                    className="btn-secondary"
                    style={{ padding: '0.35rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: db.is_active ? '#fca5a5' : '#34d399' }}
                    title={db.is_active ? 'Archivar Tablero' : 'Activar Tablero'}
                  >
                    {db.is_active ? <Archive size={13} /> : <Check size={13} />}
                  </button>
                  <button
                    onClick={() => setEditingDashboard(db)}
                    className="btn-secondary"
                    style={{ padding: '0.35rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', fontWeight: 600 }}
                  >
                    Editar
                  </button>
                </div>
              </div>

            </div>
          );
        })}
      </div>
      
    </div>
  );
}
export default DashboardTemplatesManager;
