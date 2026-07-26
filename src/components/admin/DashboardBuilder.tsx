import { useState, useEffect, useMemo } from 'react';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_TEMPLATES } from '@/components/forms/mockTemplates';
import { DEFAULT_MOCK_DASHBOARDS, DEFAULT_MOCK_WIDGETS } from '@/components/dashboards/mockDashboards';
import type { FormTemplate } from '@/components/forms/types';
import type { CustomDashboard, DashboardWidget, AdhocMeasure } from '@/components/dashboards/customTypes';
import { DynamicChartRenderer } from '@/components/dashboards/DynamicChartRenderer';
import { toast } from 'sonner';
import {
  ChevronLeft,
  Check,
  Plus,
  Trash2,
  MoveLeft,
  MoveRight,
  MoveUp,
  MoveDown,
  Maximize2,
  Minimize2,
  Layout,
  LayoutGrid,
  Calculator,
  Info
} from 'lucide-react';

interface DashboardBuilderProps {
  initialDashboard?: CustomDashboard | null;
  onBack: () => void;
}

export function DashboardBuilder({ initialDashboard = null, onBack }: DashboardBuilderProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(false);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);

  // Add Widget Form State
  const [wTitle, setWTitle] = useState('');
  const [wType, setWType] = useState<DashboardWidget['type']>('timeseries');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  
  // Power BI style wells states
  const [xAxis, setXAxis] = useState<string>('date');
  const [colorSeries, setColorSeries] = useState<string>('');
  const [slicerDimension, setSlicerDimension] = useState<string>('sport');

  // Adhoc measures states
  const [adhocName, setAdhocName] = useState('');
  const [adhocFormula, setAdhocFormula] = useState('');
  const [adhocMeasuresList, setAdhocMeasuresList] = useState<AdhocMeasure[]>([]);

  // Legacy fallback states
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [dateRange, setDateRange] = useState<DashboardWidget['config']['date_range']>('4weeks');
  const [aggregation, setAggregation] = useState<DashboardWidget['config']['aggregation']>('avg');
  const [xField, setXField] = useState('');
  const [yField, setYField] = useState('');
  
  // Widget size config
  const [wWidth, setWWidth] = useState(6); // 1-12 span
  const [wHeight, setWHeight] = useState(4); // row units

  // Database / LocalStorage datasets
  const [templates, setTemplates] = useState<FormTemplate[]>([]);
  const [athletes, setAthletes] = useState<any[]>([]);
  const [allResponses, setAllResponses] = useState<any[]>([]);

  // Load datasets
  useEffect(() => {
    const loadDatasets = async () => {
      // 1. Templates
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_form_templates');
        setTemplates(stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES);
      } else {
        const { data } = await supabase.from('form_templates').select('*');
        if (data) setTemplates(data);
      }

      // 2. Athletes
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

      // 3. Responses (to populate Preview chart data)
      const storedResponses = localStorage.getItem('mock_form_responses');
      if (storedResponses) {
        setAllResponses(JSON.parse(storedResponses));
      }
    };

    loadDatasets();
  }, []);

  // Initialize editing
  useEffect(() => {
    if (initialDashboard) {
      setName(initialDashboard.name);
      setDescription(initialDashboard.description || '');
      setIsPublished(initialDashboard.is_published);

      // Load widgets
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_dashboard_widgets');
        const list: DashboardWidget[] = stored ? JSON.parse(stored) : DEFAULT_MOCK_WIDGETS;
        setWidgets(list.filter(w => w.dashboard_id === initialDashboard.id));
      } else {
        supabase
          .from('dashboard_widgets')
          .select('*')
          .eq('dashboard_id', initialDashboard.id)
          .then((res: any) => {
            const { data } = res;
            if (data) setWidgets(data);
          });
      }
    } else {
      setName('');
      setDescription('');
      setIsPublished(false);
      setWidgets([]);
    }
  }, [initialDashboard]);

  // Handle template selection change
  const activeTemplate = templates.find(t => t.id === selectedTemplateId);
  const numericOrCalcFields = useMemo(() => {
    if (!activeTemplate) return [];
    return activeTemplate.fields.filter(f => f.type === 'number' || f.type === 'likert' || f.type === 'calculation');
  }, [activeTemplate]);

  // Set default template on load
  useEffect(() => {
    if (templates.length > 0 && !selectedTemplateId) {
      setSelectedTemplateId(templates[0].id);
    }
  }, [templates, selectedTemplateId]);

  // Auto-set x/y fields for scatter plot
  useEffect(() => {
    if (numericOrCalcFields.length >= 2 && wType === 'scatter') {
      setXField(numericOrCalcFields[0].id);
      setYField(numericOrCalcFields[1].id);
    }
  }, [numericOrCalcFields, wType]);

  const toggleFieldSelect = (fid: string) => {
    setSelectedFields(prev => {
      if (prev.includes(fid)) return prev.filter(x => x !== fid);
      return [...prev, fid];
    });
  };

  // Add Adhoc Measure
  const handleAddAdhocMeasure = () => {
    if (!adhocName.trim() || !adhocFormula.trim()) {
      toast.error('Completá nombre y fórmula de la medida');
      return;
    }
    const newMeasure: AdhocMeasure = {
      name: adhocName.trim(),
      formula: adhocFormula.trim()
    };
    setAdhocMeasuresList(prev => [...prev, newMeasure]);
    setAdhocName('');
    setAdhocFormula('');
    toast.success(`Medida "${newMeasure.name}" añadida`);
  };

  const handleRemoveAdhocMeasure = (idx: number) => {
    setAdhocMeasuresList(prev => prev.filter((_, i) => i !== idx));
  };

  // Add Widget
  const handleAddWidget = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wTitle.trim()) {
      toast.error('Escribí un título para el widget');
      return;
    }

    if (wType !== 'table' && wType !== 'slicer' && wType !== 'scatter' && selectedFields.length === 0 && adhocMeasuresList.length === 0) {
      toast.error('Seleccioná al menos un campo o agregá una medida ad-hoc');
      return;
    }

    // Determine target coordinate (next row)
    const nextY = widgets.reduce((max, w) => Math.max(max, w.grid_layout.y + w.grid_layout.h), 0);

    const newWidget: DashboardWidget = {
      id: `widget-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      dashboard_id: initialDashboard?.id || 'temp-db-id',
      title: wTitle.trim(),
      type: wType,
      grid_layout: {
        x: 0,
        y: nextY,
        w: wWidth,
        h: wHeight
      },
      config: {
        template_id: selectedTemplateId,
        xAxis: wType === 'slicer' ? undefined : xAxis,
        yAxis: wType === 'slicer' || wType === 'scatter' ? undefined : [...selectedFields, ...adhocMeasuresList.map(m => m.name)],
        colorSeries: colorSeries || undefined,
        slicerDimension: wType === 'slicer' ? slicerDimension : undefined,
        adhocMeasures: adhocMeasuresList.length > 0 ? adhocMeasuresList : undefined,
        
        // Legacy fallback configs
        fields: selectedFields,
        player_id: selectedPlayerId || undefined,
        date_range: dateRange,
        aggregation: aggregation,
        x_field: wType === 'scatter' ? xField : undefined,
        y_field: wType === 'scatter' ? yField : undefined
      }
    };

    setWidgets(prev => [...prev, newWidget]);
    
    // Reset Form
    setWTitle('');
    setSelectedFields([]);
    setAdhocMeasuresList([]);
    toast.success(`Widget "${wTitle}" añadido al Canvas`);
  };

  const handleDeleteWidget = (id: string) => {
    setWidgets(prev => prev.filter(w => w.id !== id));
  };

  // Manual grid control helpers (W+, W-, H+, H-, X+/-, Y+/-)
  const handleGridAdjust = (id: string, prop: 'x' | 'y' | 'w' | 'h', diff: number) => {
    setWidgets(prev => prev.map(w => {
      if (w.id === id) {
        const nextLayout = { ...w.grid_layout };
        nextLayout[prop] = Math.max(
          prop === 'w' || prop === 'h' ? 1 : 0, 
          nextLayout[prop] + diff
        );
        // Constrain width to 12 columns max
        if (prop === 'w' && nextLayout.w > 12) nextLayout.w = 12;
        if (prop === 'x' && nextLayout.x + nextLayout.w > 12) nextLayout.x = 12 - nextLayout.w;
        
        return {
          ...w,
          grid_layout: nextLayout
        };
      }
      return w;
    }));
  };

  // Publish / Save Dashboard
  const handleSaveDashboard = async () => {
    if (!name.trim()) {
      toast.error('Escribí un nombre para el tablero');
      return;
    }
    if (widgets.length === 0) {
      toast.error('Añadí al menos un widget al tablero');
      return;
    }

    const dbId = initialDashboard?.id || `db-${Date.now()}`;
    const newDbPayload: CustomDashboard = {
      id: dbId,
      organization_id: '11111111-1111-1111-1111-111111111111',
      name: name.trim(),
      description: description.trim() || null,
      is_active: true,
      is_published: isPublished,
      created_at: initialDashboard?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    if (!isSupabaseConfigured) {
      // 1. Save Dashboard
      const storedDbs = localStorage.getItem('mock_dashboards');
      const dbs: CustomDashboard[] = storedDbs ? JSON.parse(storedDbs) : DEFAULT_MOCK_DASHBOARDS;
      const dbIdx = dbs.findIndex(d => d.id === dbId);
      if (dbIdx !== -1) {
        dbs[dbIdx] = newDbPayload;
      } else {
        dbs.push(newDbPayload);
      }
      localStorage.setItem('mock_dashboards', JSON.stringify(dbs));

      // 2. Save Associated Widgets
      const storedWidgets = localStorage.getItem('mock_dashboard_widgets');
      const allWidgets: DashboardWidget[] = storedWidgets ? JSON.parse(storedWidgets) : DEFAULT_MOCK_WIDGETS;
      
      // Filter out old widgets of this dashboard, and insert updated widgets
      const cleanWidgets = allWidgets.filter(w => w.dashboard_id !== dbId);
      const updatedWidgets = widgets.map(w => ({ ...w, dashboard_id: dbId }));

      localStorage.setItem('mock_dashboard_widgets', JSON.stringify([...cleanWidgets, ...updatedWidgets]));
      toast.success('Tablero personalizado guardado correctamente');
      onBack();
    } else {
      // Supabase implementation
      try {
        if (initialDashboard) {
          // Update db row
          await supabase.from('dashboards').update({
            name: newDbPayload.name,
            description: newDbPayload.description,
            is_published: isPublished
          }).eq('id', dbId);

          // Clear old widgets and insert updated
          await supabase.from('dashboard_widgets').delete().eq('dashboard_id', dbId);
        } else {
          // Insert brand new db
          await supabase.from('dashboards').insert({
            id: dbId,
            organization_id: '11111111-1111-1111-1111-111111111111',
            name: newDbPayload.name,
            description: newDbPayload.description,
            is_published: isPublished
          });
        }

        const insertPayloads = widgets.map(w => ({
          dashboard_id: dbId,
          title: w.title,
          type: w.type,
          grid_layout: w.grid_layout,
          config: w.config
        }));
        await supabase.from('dashboard_widgets').insert(insertPayloads);

        toast.success('Tablero personalizado guardado correctamente');
        onBack();
      } catch (err) {
        toast.error('Error al guardar en Supabase');
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Builder Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem' }}>
        <button
          onClick={onBack}
          className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 1.05rem' }}
        >
          <ChevronLeft size={16} /> Volver al Listado
        </button>

        <button
          onClick={handleSaveDashboard}
          className="btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1.5rem', backgroundColor: '#f59e0b', borderColor: '#f59e0b' }}
        >
          <Check size={16} /> Guardar Tablero
        </button>
      </div>

      {/* Grid Canvas Builder */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 2fr', gap: '2rem', alignItems: 'flex-start' }} className="responsive-editor-grid">
        
        {/* Left column: Setup & Catalog widgets */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Dashboard Meta */}
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Layout size={16} color="#f59e0b" /> Configuración de Tablero
            </h4>

            <div className="field">
              <label>Nombre del Tablero</label>
              <input
                type="text"
                placeholder="Ej: Control de Cargas de RPE..."
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>Descripción / Objetivo</label>
              <textarea
                placeholder="Explicá el propósito de este tablero..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={2}
                style={{ width: '100%' }}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={isPublished}
                onChange={e => setIsPublished(e.target.checked)}
              />
              ¿Publicar tablero para el equipo?
            </label>
          </div>

          {/* Add Widget Catalog Tool */}
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Plus size={16} color="#34d399" /> Catálogo: Añadir Gráfico/Widget
            </h4>

            <form onSubmit={handleAddWidget} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="field">
                <label>Título del Widget</label>
                <input
                  type="text"
                  placeholder="Ej: Tendencia de Estrés (John Doe)..."
                  value={wTitle}
                  onChange={e => setWTitle(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="field">
                  <label>Tipo de Gráfico</label>
                  <select value={wType} onChange={e => setWType(e.target.value as any)}>
                    <option value="timeseries">Línea Temporal (Trend)</option>
                    <option value="categorical">Comparativo Barras</option>
                    <option value="radar">Polígono Radar</option>
                    <option value="scatter">Dispersión XY</option>
                    <option value="table">Semáforo de Disponibilidad</option>
                    <option value="slicer">Slicer (Filtro Interactivo)</option>
                  </select>
                </div>

                <div className="field">
                  <label>Fuente de Datos (Template)</label>
                  <select value={selectedTemplateId} onChange={e => setSelectedTemplateId(e.target.value)}>
                    {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
              </div>

              {/* Slicers Dimension selector */}
              {wType === 'slicer' && (
                <div className="field">
                  <label>Dimensión a Filtrar</label>
                  <select value={slicerDimension} onChange={e => setSlicerDimension(e.target.value)}>
                    <option value="sport">Deporte / Disciplina</option>
                    <option value="player_name">Nombre de Jugador</option>
                    <option value="template_name">Tipo de Formulario</option>
                  </select>
                </div>
              )}

              {/* Field Wells (Power BI style) */}
              {wType !== 'table' && wType !== 'slicer' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f59e0b', display: 'block' }}>
                    📊 Mapeo de Ejes (Field Wells)
                  </span>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div className="field">
                      <label>Eje X (Dimensión)</label>
                      <select value={xAxis} onChange={e => setXAxis(e.target.value)}>
                        <option value="date">Fecha</option>
                        <option value="player_name">Jugador</option>
                        <option value="sport">Deporte</option>
                        <option value="month">Mes</option>
                        <option value="week">Semana del Año</option>
                      </select>
                    </div>

                    <div className="field">
                      <label>Segmentar por Color (ColorSeries)</label>
                      <select value={colorSeries} onChange={e => setColorSeries(e.target.value)}>
                        <option value="">(Ninguno)</option>
                        <option value="sport">Deporte</option>
                        <option value="player_name">Jugador</option>
                        <option value="template_name">Cuestionario</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Aggregation & Athlete selectors */}
              {wType !== 'table' && wType !== 'slicer' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="field">
                    <label>Filtro Atleta</label>
                    <select value={selectedPlayerId} onChange={e => setSelectedPlayerId(e.target.value)}>
                      <option value="">Roster Completo / Todo el Plantel</option>
                      {athletes.map(a => <option key={a.id} value={a.id}>{a.full_name}</option>)}
                    </select>
                  </div>

                  <div className="field">
                    <label>Rango Temporal</label>
                    <select value={dateRange} onChange={e => setDateRange(e.target.value as any)}>
                      <option value="7days">Últimos 7 días</option>
                      <option value="4weeks">Últimas 4 semanas</option>
                      <option value="8weeks">Últimas 8 semanas</option>
                      <option value="all">Histórico Completo</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Numeric / Calc fields checklist */}
              {wType !== 'table' && wType !== 'slicer' && wType !== 'scatter' && (
                <div className="field">
                  <label style={{ display: 'block', marginBottom: '0.35rem' }}>Medidas base del Formulario</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', backgroundColor: 'rgba(0,0,0,0.15)', padding: '0.75rem', borderRadius: '6px', maxHeight: '120px', overflowY: 'auto' }}>
                    {numericOrCalcFields.map(f => (
                      <label key={f.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={selectedFields.includes(f.id)}
                          onChange={() => toggleFieldSelect(f.id)}
                        />
                        <span>{f.label} ({f.id})</span>
                      </label>
                    ))}
                    {numericOrCalcFields.length === 0 && <span style={{ fontSize: '0.75rem', color: '#64748b', fontStyle: 'italic' }}>Elegí una plantilla con campos numéricos/cálculos.</span>}
                  </div>
                </div>
              )}

              {/* Adhoc Measures Builder */}
              {wType !== 'table' && wType !== 'slicer' && wType !== 'scatter' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: 'rgba(99,102,241,0.03)', padding: '0.75rem', borderRadius: '6px', border: '1px solid rgba(99,102,241,0.1)' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#818cf8', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                    <Calculator size={12} /> Medidas Analíticas Ad-hoc
                  </span>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <input
                      type="text"
                      placeholder="Nombre medida"
                      value={adhocName}
                      onChange={e => setAdhocName(e.target.value)}
                      style={{ fontSize: '0.75rem', padding: '0.35rem' }}
                    />
                    <input
                      type="text"
                      placeholder="Fórmula: sleepHours * 10"
                      value={adhocFormula}
                      onChange={e => setAdhocFormula(e.target.value)}
                      style={{ fontSize: '0.75rem', padding: '0.35rem' }}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleAddAdhocMeasure}
                    className="btn-secondary"
                    style={{ padding: '0.25rem', fontSize: '0.7rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    + Agregar Medida Ad-hoc
                  </button>

                  {/* Render added adhoc measures list */}
                  {adhocMeasuresList.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.25rem' }}>
                      {adhocMeasuresList.map((m, idx) => (
                        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', backgroundColor: 'rgba(0,0,0,0.15)', padding: '0.25rem 0.5rem', borderRadius: '4px' }}>
                          <span>{m.name} = <code style={{ color: '#a78bfa' }}>{m.formula}</code></span>
                          <button type="button" onClick={() => handleRemoveAdhocMeasure(idx)} style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer', padding: 0 }}><Trash2 size={10} /></button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Scatter XY Selectors */}
              {wType === 'scatter' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div className="field">
                    <label>Eje X (Variable)</label>
                    <select value={xField} onChange={e => setXField(e.target.value)}>
                      {numericOrCalcFields.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label>Eje Y (Variable)</label>
                    <select value={yField} onChange={e => setYField(e.target.value)}>
                      {numericOrCalcFields.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </select>
                  </div>
                </div>
              )}

              {/* Aggregation method */}
              {wType === 'categorical' && (
                <div className="field">
                  <label>Método de Agregación</label>
                  <select value={aggregation} onChange={e => setAggregation(e.target.value as any)}>
                    <option value="avg">Promedio (Average)</option>
                    <option value="sum">Suma total</option>
                    <option value="last">Último valor registrado</option>
                  </select>
                </div>
              )}

              {/* Width & Height grid units */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div className="field">
                  <label>Ancho (Columnas: 1-12)</label>
                  <select value={wWidth} onChange={e => setWWidth(Number(e.target.value))}>
                    <option value={4}>Mini (4 columnas)</option>
                    <option value={6}>Medio (6 columnas)</option>
                    <option value={8}>Largo (8 columnas)</option>
                    <option value={12}>Ancho Completo (12 columnas)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Alto (Renglones)</label>
                  <select value={wHeight} onChange={e => setWHeight(Number(e.target.value))}>
                    <option value={2}>Muy Bajo (2 renglones)</option>
                    <option value={3}>Bajo (3 renglones)</option>
                    <option value={4}>Mediano (4 renglones)</option>
                    <option value={5}>Alto (5 renglones)</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn-secondary" style={{ padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', marginTop: '0.25rem' }}>
                <Plus size={14} /> Añadir Widget al Tablero
              </button>
            </form>
          </div>

        </div>

        {/* Right column: Interactive Grid Canvas Preview & positioning controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div style={{ display: 'flex', justifyItems: 'center', alignItems: 'center', gap: '0.5rem', color: '#f59e0b', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
            <LayoutGrid size={18} />
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Canvas Interactivo de Grilla</h4>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(12, 1fr)',
            gap: '1.25rem',
            background: 'rgba(15,23,42,0.4)',
            border: '2px dashed rgba(255,255,255,0.06)',
            padding: '1.5rem',
            borderRadius: '16px',
            minHeight: '500px'
          }}>
            {widgets.map(w => (
              <div
                key={w.id}
                style={{
                  gridColumn: `span ${w.grid_layout.w}`,
                  minHeight: `${w.grid_layout.h * 90}px`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}
                className="card"
              >
                
                {/* Header card with drag grid arrows positioning controls */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.4rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#cbd5e1' }}>{w.title}</span>
                    {w.type === 'slicer' && <span style={{ fontSize: '0.65rem', padding: '0.05rem 0.25rem', borderRadius: '4px', backgroundColor: 'rgba(245,158,11,0.1)', color: '#f59e0b', fontWeight: 700 }}>Filtro</span>}
                  </div>
                  
                  {/* Grid control bar */}
                  <div style={{ display: 'flex', gap: '0.15rem', alignItems: 'center' }}>
                    <button onClick={() => handleGridAdjust(w.id, 'x', -1)} className="btn-secondary" style={{ padding: '0.15rem 0.3rem' }} title="Mover izquierda"><MoveLeft size={10} /></button>
                    <button onClick={() => handleGridAdjust(w.id, 'x', 1)} className="btn-secondary" style={{ padding: '0.15rem 0.3rem' }} title="Mover derecha"><MoveRight size={10} /></button>
                    <button onClick={() => handleGridAdjust(w.id, 'y', -1)} className="btn-secondary" style={{ padding: '0.15rem 0.3rem' }} title="Mover arriba"><MoveUp size={10} /></button>
                    <button onClick={() => handleGridAdjust(w.id, 'y', 1)} className="btn-secondary" style={{ padding: '0.15rem 0.3rem' }} title="Mover abajo"><MoveDown size={10} /></button>
                    
                    <button onClick={() => handleGridAdjust(w.id, 'w', 2)} className="btn-secondary" style={{ padding: '0.15rem 0.3rem' }} title="Agrandar ancho"><Maximize2 size={10} /></button>
                    <button onClick={() => handleGridAdjust(w.id, 'w', -2)} className="btn-secondary" style={{ padding: '0.15rem 0.3rem' }} title="Achicar ancho"><Minimize2 size={10} /></button>
                    
                    <button
                      onClick={() => handleDeleteWidget(w.id)}
                      className="btn-secondary"
                      style={{ padding: '0.15rem 0.35rem', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.15)', marginLeft: '0.35rem' }}
                      title="Eliminar widget"
                    >
                      <Trash2 size={10} />
                    </button>
                  </div>
                </div>

                {/* Render live Recharts chart preview inside card */}
                <div style={{ flex: 1, minHeight: '180px' }}>
                  <DynamicChartRenderer
                    widget={w}
                    allResponses={allResponses}
                    athletes={athletes}
                    templates={templates}
                  />
                </div>

              </div>
            ))}

            {widgets.length === 0 && (
              <div style={{ gridColumn: 'span 12', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '0.5rem', color: '#64748b', padding: '5rem 0' }}>
                <LayoutGrid size={44} style={{ opacity: 0.2 }} />
                <span style={{ fontSize: '0.85rem', fontStyle: 'italic' }}>El tablero se encuentra vacío. Añadí un widget desde el panel izquierdo.</span>
              </div>
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
export default DashboardBuilder;
