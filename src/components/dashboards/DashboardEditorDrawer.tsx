import React, { useState } from 'react';
import { X, Plus, Trash2, Sliders, LayoutGrid, CheckCircle2, MoveUp, MoveDown, Layers, BarChart2 } from 'lucide-react';
import { dashboardService } from '@/services/dashboardService';
import type { AMStatsDashboard, DashboardWidgetConfig } from '@/services/dashboardService';
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, VisualizationType, WidgetSize, AggregationType } from '@/services/metricsCatalogService';
import { MetricExplorerModal } from './MetricExplorerModal';
import { toast } from 'sonner';

interface DashboardEditorDrawerProps {
  isOpen: boolean;
  dashboard: AMStatsDashboard | null;
  onClose: () => void;
  onDashboardUpdated: (updated: AMStatsDashboard) => void;
}

export function DashboardEditorDrawer({ isOpen, dashboard, onClose, onDashboardUpdated }: DashboardEditorDrawerProps) {
  const [activeDashboard, setActiveDashboard] = useState<AMStatsDashboard | null>(dashboard);
  const [isExplorerOpen, setIsExplorerOpen] = useState(false);
  const [editingWidgetId, setEditingWidgetId] = useState<string | null>(null);

  React.useEffect(() => {
    setActiveDashboard(dashboard);
  }, [dashboard]);

  if (!isOpen || !activeDashboard) return null;

  const catalog = metricsCatalogService.getCatalog();

  const handleAddWidgetFromMetric = (metric: MetricDefinition) => {
    setIsExplorerOpen(false);

    const newWidget: DashboardWidgetConfig = {
      id: `w_${Date.now()}`,
      metricInternalId: metric.internalId,
      customTitle: metric.spanishDisplayName,
      visualization: metric.visualizationTypes[0] || 'kpi',
      size: 'medium',
      aggregation: metric.aggregationTypes[0] || 'avg',
    };

    const updatedWidgets = [...activeDashboard.widgets, newWidget];
    const updatedDash = { ...activeDashboard, widgets: updatedWidgets };
    setActiveDashboard(updatedDash);
    toast.success(`Widget "${metric.spanishDisplayName}" agregado.`);
  };

  const handleRemoveWidget = (widgetId: string) => {
    const updatedWidgets = activeDashboard.widgets.filter(w => w.id !== widgetId);
    setActiveDashboard({ ...activeDashboard, widgets: updatedWidgets });
  };

  const handleMoveWidget = (index: number, direction: 'up' | 'down') => {
    const widgets = [...activeDashboard.widgets];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= widgets.length) return;

    const temp = widgets[index];
    widgets[index] = widgets[targetIndex];
    widgets[targetIndex] = temp;

    setActiveDashboard({ ...activeDashboard, widgets });
  };

  const handleUpdateWidgetProp = (widgetId: string, prop: keyof DashboardWidgetConfig, value: any) => {
    const updatedWidgets = activeDashboard.widgets.map(w => {
      if (w.id === widgetId) {
        return { ...w, [prop]: value };
      }
      return w;
    });
    setActiveDashboard({ ...activeDashboard, widgets: updatedWidgets });
  };

  const handleSaveDashboard = () => {
    const updated = dashboardService.updateDashboard(activeDashboard.id, {
      name: activeDashboard.name,
      description: activeDashboard.description,
      widgets: activeDashboard.widgets,
    });

    if (updated) {
      toast.success('Dashboard guardado exitosamente.');
      onDashboardUpdated(updated);
      onClose();
    }
  };

  const visualizationOptions: { value: VisualizationType; label: string }[] = [
    { value: 'kpi', label: 'Tarjeta KPI' },
    { value: 'line', label: 'Gráfico de Líneas' },
    { value: 'bar', label: 'Gráfico de Barras' },
    { value: 'area', label: 'Gráfico de Área' },
    { value: 'scatter', label: 'Gráfico de Dispersión (Scatter)' },
    { value: 'radar', label: 'Gráfico de Araña / Radar' },
    { value: 'gauge', label: 'Medidor Gauge' },
    { value: 'table', label: 'Tabla de Datos' },
    { value: 'heatmap', label: 'Mapa de Calor (Heatmap)' },
    { value: 'trend', label: 'Indicador de Tendencia' },
    { value: 'ranking', label: 'Ranking de Atletas' },
    { value: 'comparison', label: 'Comparativa de Grupos' },
    { value: 'historical', label: 'Tendencia Histórica' },
    { value: 'distribution', label: 'Distribución Normal' },
  ];

  const widgetSizes: { value: WidgetSize; label: string }[] = [
    { value: 'small', label: 'Pequeño (1 Columna)' },
    { value: 'medium', label: 'Mediano (2 Columnas)' },
    { value: 'large', label: 'Grande (3 Columnas)' },
    { value: 'xlarge', label: 'Extra Grande (4 Columnas)' },
    { value: 'full', label: 'Ancho Completo (Fila Entera)' },
  ];

  const aggregations: { value: AggregationType; label: string }[] = [
    { value: 'latest', label: 'Último Valor Registrado' },
    { value: 'avg', label: 'Promedio' },
    { value: 'max', label: 'Valor Máximo' },
    { value: 'min', label: 'Valor Mínimo' },
    { value: 'median', label: 'Mediana' },
    { value: 'sum', label: 'Suma Acumulada' },
    { value: 'stddev', label: 'Desviación Estándar' },
    { value: 'best', label: 'Mejor Registro Personal' },
    { value: 'worst', label: 'Peor Registro Personal' },
    { value: 'pct_change', label: 'Cambio Porcentual (%)' },
    { value: 'rolling_avg', label: 'Promedio Móvil' },
    { value: 'team_avg', label: 'Promedio del Equipo' },
    { value: 'position_avg', label: 'Promedio por Posición' },
  ];

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(9, 13, 22, 0.75)',
      backdropFilter: 'blur(4px)',
      zIndex: 1000,
      display: 'flex',
      justifyContent: 'flex-end',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '580px',
        height: '100%',
        backgroundColor: '#151B2D',
        borderLeft: '1px solid #2D3852',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '-8px 0 32px rgba(0,0,0,0.5)',
      }}>
        {/* Drawer Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #2D3852',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#1C2438',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Sliders size={22} strokeWidth={1.75} color="#D97706" />
            <div>
              <h2 className="text-h2" style={{ margin: 0, fontSize: '18px' }}>
                Editar Dashboard BI
              </h2>
              <span className="text-caption" style={{ color: '#A8B3C7' }}>
                Personalizá widgets, métricas descubiertas y visualizaciones sin código
              </span>
            </div>
          </div>

          <button onClick={onClose} className="btn-ghost" style={{ padding: '0.4rem', color: '#A8B3C7' }}>
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>

        {/* Drawer Content */}
        <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Dashboard Meta */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div className="field">
              <label>Nombre del Dashboard</label>
              <input
                type="text"
                value={activeDashboard.name}
                onChange={e => setActiveDashboard({ ...activeDashboard, name: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Descripción</label>
              <input
                type="text"
                value={activeDashboard.description || ''}
                onChange={e => setActiveDashboard({ ...activeDashboard, description: e.target.value })}
              />
            </div>
          </div>

          <div style={{ width: '100%', height: '1px', backgroundColor: '#2D3852' }} />

          {/* Add Widget Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="text-card-title" style={{ margin: 0 }}>
              Widgets Configurados ({activeDashboard.widgets.length})
            </h3>

            <button
              onClick={() => setIsExplorerOpen(true)}
              className="btn-primary"
              style={{ fontSize: '12px', padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Plus size={15} strokeWidth={2} />
              Agregar Métrica al Dashboard
            </button>
          </div>

          {/* Widgets Config List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {activeDashboard.widgets.map((widget, idx) => {
              const metricDef = catalog.find(m => m.internalId === widget.metricInternalId);

              return (
                <div
                  key={widget.id}
                  style={{
                    backgroundColor: '#1C2438',
                    border: '1px solid #2D3852',
                    borderRadius: '10px',
                    padding: '1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#73809B', backgroundColor: '#151B2D', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
                        #{idx + 1}
                      </span>
                      <strong style={{ color: '#F8FAFC', fontSize: '14px' }}>
                        {widget.customTitle || metricDef?.spanishDisplayName || 'Widget Métrica'}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <button
                        onClick={() => handleMoveWidget(idx, 'up')}
                        disabled={idx === 0}
                        className="btn-ghost"
                        style={{ padding: '0.2rem', color: idx === 0 ? '#475569' : '#A8B3C7' }}
                        title="Mover arriba"
                      >
                        <MoveUp size={14} />
                      </button>
                      <button
                        onClick={() => handleMoveWidget(idx, 'down')}
                        disabled={idx === activeDashboard.widgets.length - 1}
                        className="btn-ghost"
                        style={{ padding: '0.2rem', color: idx === activeDashboard.widgets.length - 1 ? '#475569' : '#A8B3C7' }}
                        title="Mover abajo"
                      >
                        <MoveDown size={14} />
                      </button>
                      <button
                        onClick={() => handleRemoveWidget(widget.id)}
                        className="btn-ghost"
                        style={{ padding: '0.2rem', color: '#EF4444' }}
                        title="Eliminar widget"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Widget Options */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                    {/* Primary Metric Panel */}
                    <div style={{ gridColumn: 'span 2', backgroundColor: 'rgba(56, 189, 248, 0.06)', border: '1px solid rgba(56, 189, 248, 0.2)', borderRadius: '8px', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <span style={{ fontSize: '11px', color: '#38BDF8', fontWeight: 700 }}>🔹 Métrica Principal (Métrica 1)</span>
                      
                      <div className="field">
                        <label style={{ fontSize: '10px' }}>Seleccionar Métrica</label>
                        <select
                          style={{ fontSize: '12px', padding: '0.35rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC' }}
                          value={widget.metricInternalId}
                          onChange={e => {
                            const newMetricId = e.target.value;
                            const newDef = catalog.find(m => m.internalId === newMetricId);
                            const updatedWidgets = activeDashboard.widgets.map(w => {
                              if (w.id === widget.id) {
                                return {
                                  ...w,
                                  metricInternalId: newMetricId,
                                  customTitle: newDef?.spanishDisplayName || w.customTitle,
                                };
                              }
                              return w;
                            });
                            setActiveDashboard({ ...activeDashboard, widgets: updatedWidgets });
                          }}
                        >
                          {catalog.map(m => (
                            <option key={m.internalId} value={m.internalId}>
                              {m.spanishDisplayName} [{m.provider.toUpperCase()}] ({m.unit})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                        <div className="field">
                          <label style={{ fontSize: '10px' }}>Tipo de Gráfico (Métrica 1)</label>
                          <select
                            style={{ fontSize: '11px', padding: '0.35rem 0.5rem' }}
                            value={widget.visualization}
                            onChange={e => handleUpdateWidgetProp(widget.id, 'visualization', e.target.value as any)}
                          >
                            {visualizationOptions.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>

                        <div className="field">
                          <label style={{ fontSize: '10px' }}>Agregación Estadística</label>
                          <select
                            style={{ fontSize: '11px', padding: '0.35rem 0.5rem' }}
                            value={widget.aggregation}
                            onChange={e => handleUpdateWidgetProp(widget.id, 'aggregation', e.target.value as any)}
                          >
                            {aggregations.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Secondary Metric Panel (Combo / Dual Axis) */}
                    <div style={{ gridColumn: 'span 2', backgroundColor: 'rgba(34, 197, 94, 0.06)', border: '1px solid rgba(34, 197, 94, 0.2)', borderRadius: '8px', padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <span style={{ fontSize: '11px', color: '#22C55E', fontWeight: 700 }}>🔸 Métrica Secundaria (Opcional - Gráfico Híbrido Combo)</span>

                      <div className="field">
                        <label style={{ fontSize: '10px' }}>Seleccionar Métrica Secundaria</label>
                        <select
                          style={{ fontSize: '12px', padding: '0.35rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC' }}
                          value={widget.secondaryMetricInternalId || ''}
                          onChange={e => handleUpdateWidgetProp(widget.id, 'secondaryMetricInternalId', e.target.value || undefined)}
                        >
                          <option value="">Ninguna (Métrica Única)</option>
                          {catalog.map(m => (
                            <option key={m.internalId} value={m.internalId}>
                              + {m.spanishDisplayName} [{m.provider.toUpperCase()}] ({m.unit})
                            </option>
                          ))}
                        </select>
                      </div>

                      {widget.secondaryMetricInternalId && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                          <div className="field">
                            <label style={{ fontSize: '10px' }}>Tipo de Gráfico (Métrica 2)</label>
                            <select
                              style={{ fontSize: '11px', padding: '0.35rem 0.5rem' }}
                              value={widget.secondaryVisualization || 'line'}
                              onChange={e => handleUpdateWidgetProp(widget.id, 'secondaryVisualization', e.target.value as any)}
                            >
                              {visualizationOptions.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </select>
                          </div>

                          <div className="field">
                            <label style={{ fontSize: '10px' }}>Agregación Estadística (Métrica 2)</label>
                            <select
                              style={{ fontSize: '11px', padding: '0.35rem 0.5rem' }}
                              value={widget.secondaryAggregation || 'max'}
                              onChange={e => handleUpdateWidgetProp(widget.id, 'secondaryAggregation', e.target.value as any)}
                            >
                              {aggregations.map(opt => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="field">
                      <label style={{ fontSize: '11px' }}>Título Personalizado del Widget</label>
                      <input
                        type="text"
                        style={{ fontSize: '12px', padding: '0.4rem 0.6rem' }}
                        value={widget.customTitle || ''}
                        onChange={e => handleUpdateWidgetProp(widget.id, 'customTitle', e.target.value)}
                      />
                    </div>

                    <div className="field">
                      <label style={{ fontSize: '11px' }}>Tamaño en Grilla</label>
                      <select
                        style={{ fontSize: '12px', padding: '0.4rem 0.6rem' }}
                        value={widget.size}
                        onChange={e => handleUpdateWidgetProp(widget.id, 'size', e.target.value as any)}
                      >
                        {widgetSizes.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

        </div>

        {/* Footer Actions */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderTop: '1px solid #2D3852',
          backgroundColor: '#1C2438',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.75rem',
        }}>
          <button onClick={onClose} className="btn-secondary">
            Cancelar
          </button>

          <button
            onClick={handleSaveDashboard}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <CheckCircle2 size={16} strokeWidth={1.75} />
            Guardar Cambios del Dashboard
          </button>
        </div>
      </div>

      {/* Metric Explorer Modal */}
      <MetricExplorerModal
        isOpen={isExplorerOpen}
        onClose={() => setIsExplorerOpen(false)}
        onSelectMetric={handleAddWidgetFromMetric}
      />
    </div>
  );
}

export default DashboardEditorDrawer;
