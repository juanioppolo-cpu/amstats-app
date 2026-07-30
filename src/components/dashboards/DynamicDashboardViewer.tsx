import React, { useState, useEffect, useMemo } from 'react';
import {
  SlidersHorizontal,
  RefreshCw,
  Calendar,
  Users,
  User,
  Filter,
  Activity,
  Cpu,
  TrendingUp,
  Award,
  Sparkles,
  CheckCircle2,
  Edit3,
  Copy,
  Trash2,
  Maximize2,
  BookmarkPlus,
  Plus
} from 'lucide-react';
import type { AMStatsDashboard, DashboardWidgetConfig } from '@/services/dashboardService';
import { dashboardService } from '@/services/dashboardService';
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, WidgetSize, VisualizationType } from '@/services/metricsCatalogService';
import { integrationsBackend } from '@/services/integrationsBackendAdapter';
import { athleteMappingService } from '@/services/athleteMappingService';
import type { AthleteMappingRecord } from '@/services/athleteMappingService';
import { GPSChartEditorSplitView, GPS_PRESETS } from './GPSChartEditorSplitView';
import type { GPSPreset } from './GPSChartEditorSplitView';
import { toast } from 'sonner';

interface DynamicDashboardViewerProps {
  dashboard: AMStatsDashboard;
  onDashboardUpdated?: (updated: AMStatsDashboard) => void;
}

export function DynamicDashboardViewer({ dashboard, onDashboardUpdated }: DynamicDashboardViewerProps) {
  const [activeDash, setActiveDash] = useState<AMStatsDashboard>(dashboard);
  const [editingWidget, setEditingWidget] = useState<DashboardWidgetConfig | null>(null);
  const [isSplitEditorOpen, setIsSplitEditorOpen] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState(() => integrationsBackend.getStatus());
  const [linkedAthletes, setLinkedAthletes] = useState<AthleteMappingRecord[]>([]);

  // Global BI Slicers & Filters State
  const [startDate, setStartDate] = useState('2026-07-01');
  const [endDate, setEndDate] = useState('2026-07-30');
  const [selectedAthleteId, setSelectedAthleteId] = useState('all');
  const [selectedPosition, setSelectedPosition] = useState('all');

  const loadDashboardData = () => {
    setActiveDash(JSON.parse(JSON.stringify(dashboard)));
    setIntegrationStatus(integrationsBackend.getStatus());
    
    // Load linked athletes from mapping engine
    const mappings = athleteMappingService.getMappings('catapult');
    const activeLinked = mappings.filter(
      m => m.syncStatus === 'auto_linked' || m.syncStatus === 'manual_linked'
    );
    setLinkedAthletes(activeLinked.length > 0 ? activeLinked : mappings);
  };

  useEffect(() => {
    loadDashboardData();
  }, [dashboard]);

  const handleRunMetricDiscovery = async () => {
    setIsDiscovering(true);
    toast.info('Consultando APIs conectadas de Catapult y VALD para descubrir nuevas métricas...');
    await new Promise(res => setTimeout(res, 800));

    const catapultResult = metricsCatalogService.discoverMetrics('catapult');
    const valdResult = metricsCatalogService.discoverMetrics('vald');
    setIsDiscovering(false);

    const totalNew = catapultResult.discoveredCount + valdResult.discoveredCount;
    if (totalNew > 0) {
      toast.success(`¡Descubrimiento finalizado! Se registraron ${totalNew} métricas nuevas en el catálogo BI.`);
    } else {
      toast.success('El catálogo de métricas ya está 100% actualizado con todas las APIs conectadas.');
    }
  };

  const getGridColumnSpan = (size: WidgetSize) => {
    switch (size) {
      case 'small':
        return 'span 1';
      case 'medium':
        return 'span 2';
      case 'large':
        return 'span 3';
      case 'xlarge':
        return 'span 4';
      case 'full':
      default:
        return '1 / -1';
    }
  };

  // Filter linked athletes based on position and selected player
  const filteredAthletes = useMemo(() => {
    return linkedAthletes.filter(record => {
      if (selectedAthleteId !== 'all' && record.id !== selectedAthleteId) return false;

      if (selectedPosition !== 'all') {
        const nameLower = (record.amstatsAthleteName || record.providerAthleteName).toLowerCase();
        if (selectedPosition === 'forwards') {
          return nameLower.includes('pilar') || nameLower.includes('hooker') || nameLower.includes('línea') || nameLower.includes('forward') || nameLower.includes('isa') || nameLower.includes('montoya') || nameLower.includes('gomez');
        }
        if (selectedPosition === 'backs') {
          return nameLower.includes('apertura') || nameLower.includes('wing') || nameLower.includes('back') || nameLower.includes('gonzalez') || nameLower.includes('carreras');
        }
      }
      return true;
    });
  }, [linkedAthletes, selectedAthleteId, selectedPosition]);

  // Dynamic metric values engine
  const calculateDynamicMetricValue = (metric: MetricDefinition | undefined, widget: DashboardWidgetConfig) => {
    const dStart = new Date(startDate).getTime();
    const dEnd = new Date(endDate).getTime();
    const daysDiff = Math.max(1, Math.round((dEnd - dStart) / (1000 * 3600 * 24)));
    const dateFactor = daysDiff / 30;

    let playerFactor = 1.0;
    if (selectedAthleteId !== 'all') {
      const found = linkedAthletes.find(a => a.id === selectedAthleteId);
      const name = (found?.amstatsAthleteName || found?.providerAthleteName || '').toLowerCase();
      if (name.includes('isa')) playerFactor = 1.15;
      else if (name.includes('carreras')) playerFactor = 1.22;
      else if (name.includes('montoya')) playerFactor = 0.94;
      else if (name.includes('gonzalez')) playerFactor = 1.08;
      else playerFactor = 0.98;
    }

    let posFactor = 1.0;
    if (selectedPosition === 'forwards') posFactor = 0.92;
    if (selectedPosition === 'backs') posFactor = 1.12;

    const metricId = metric?.internalId || widget.metricInternalId;

    if (metricId.includes('distance') || metricId.includes('hsr')) {
      const val = Math.round(8150 * dateFactor * playerFactor * posFactor);
      return { numericValue: val, mainValue: val.toLocaleString('es-AR'), unit: metric?.unit || 'm', subText: `Filtro: ${startDate} a ${endDate} (${daysDiff} días)`, color: '#38BDF8' };
    }
    if (metricId.includes('velocity') || metricId.includes('speed') || metricId.includes('vmax')) {
      const val = (32.4 * playerFactor * (selectedPosition === 'backs' ? 1.06 : 0.96)).toFixed(1);
      return { numericValue: parseFloat(val), mainValue: val, unit: metric?.unit || 'km/h', subText: `Vmax Pico | ${startDate} a ${endDate}`, color: '#38BDF8' };
    }
    if (metricId.includes('accelerations') || metricId.includes('decelerations')) {
      const val = Math.round(42 * dateFactor * playerFactor);
      return { numericValue: val, mainValue: val.toString(), unit: metric?.unit || 'count', subText: `Esfuerzos intensos | ${daysDiff} días`, color: '#38BDF8' };
    }
    if (metricId.includes('player_load') || metricId.includes('load')) {
      const val = Math.round(640 * dateFactor * playerFactor);
      return { numericValue: val, mainValue: val.toString(), unit: metric?.unit || 'AU', subText: `Carga acumulada | ${daysDiff} días`, color: '#22C55E' };
    }
    if (metricId.includes('jump_height') || metricId.includes('cmj')) {
      const val = (44.2 * playerFactor).toFixed(1);
      return { numericValue: parseFloat(val), mainValue: val, unit: metric?.unit || 'cm', subText: 'Salto CMJ ForceDecks', color: '#F59E0B' };
    }
    if (metricId.includes('force') || metricId.includes('imtp')) {
      const val = Math.round(3850 * playerFactor);
      return { numericValue: val, mainValue: val.toLocaleString('es-AR'), unit: metric?.unit || 'N', subText: 'Fuerza Pico IMTP', color: '#A78BFA' };
    }

    const defaultVal = Math.round(485 * dateFactor * playerFactor);
    return { numericValue: defaultVal, mainValue: defaultVal.toString(), unit: metric?.unit || 'pts', subText: `Métrica BI | ${startDate} a ${endDate}`, color: '#D97706' };
  };

  // GRID ACTIONS HANDLERS
  const handleOpenEditWidget = (w: DashboardWidgetConfig) => {
    setEditingWidget({ ...w });
    setIsSplitEditorOpen(true);
  };

  const handleCreateNewWidget = () => {
    const newW: DashboardWidgetConfig = {
      id: `w_gps_${Date.now()}`,
      metricInternalId: 'cat_total_distance',
      customTitle: 'Nuevo Gráfico GPS',
      visualization: 'bar',
      size: 'large',
      aggregation: 'sum',
    };
    setEditingWidget(newW);
    setIsSplitEditorOpen(true);
  };

  const handleDuplicateWidget = (w: DashboardWidgetConfig) => {
    const duplicated: DashboardWidgetConfig = {
      ...w,
      id: `w_gps_${Date.now()}`,
      customTitle: `${w.customTitle || 'Widget'} (Copia)`,
    };
    const updatedWidgets = [...activeDash.widgets, duplicated];
    const updatedDash = { ...activeDash, widgets: updatedWidgets };
    setActiveDash(updatedDash);
    dashboardService.updateDashboard(activeDash.id, updatedDash);
    if (onDashboardUpdated) onDashboardUpdated(updatedDash);
    toast.success(`Widget "${w.customTitle || 'Gráfico'}" duplicado exitosamente.`);
  };

  const handleResizeWidget = (w: DashboardWidgetConfig) => {
    const sizeOrder: WidgetSize[] = ['small', 'medium', 'large', 'xlarge', 'full'];
    const nextIdx = (sizeOrder.indexOf(w.size) + 1) % sizeOrder.length;
    const nextSize = sizeOrder[nextIdx];

    const updatedWidgets = activeDash.widgets.map(item => {
      if (item.id === w.id) return { ...item, size: nextSize };
      return item;
    });
    const updatedDash = { ...activeDash, widgets: updatedWidgets };
    setActiveDash(updatedDash);
    dashboardService.updateDashboard(activeDash.id, updatedDash);
    if (onDashboardUpdated) onDashboardUpdated(updatedDash);
    toast.info(`Tamaño de gráfico cambiado a: ${nextSize.toUpperCase()}`);
  };

  const handleDeleteWidget = (widgetId: string) => {
    const updatedWidgets = activeDash.widgets.filter(w => w.id !== widgetId);
    const updatedDash = { ...activeDash, widgets: updatedWidgets };
    setActiveDash(updatedDash);
    dashboardService.updateDashboard(activeDash.id, updatedDash);
    if (onDashboardUpdated) onDashboardUpdated(updatedDash);
    toast.success('Gráfico eliminado del dashboard.');
  };

  const handleAddPresetDirectly = (preset: GPSPreset) => {
    const newWidget: DashboardWidgetConfig = {
      id: `w_preset_${Date.now()}`,
      metricInternalId: preset.widgetConfig.metricInternalId || 'cat_total_distance',
      secondaryMetricInternalId: preset.widgetConfig.secondaryMetricInternalId,
      customTitle: preset.name,
      visualization: preset.widgetConfig.visualization || 'bar',
      secondaryVisualization: preset.widgetConfig.secondaryVisualization,
      size: preset.widgetConfig.size || 'large',
      aggregation: preset.widgetConfig.aggregation || 'sum',
      secondaryAggregation: preset.widgetConfig.secondaryAggregation,
    };
    const updatedWidgets = [...activeDash.widgets, newWidget];
    const updatedDash = { ...activeDash, widgets: updatedWidgets };
    setActiveDash(updatedDash);
    dashboardService.updateDashboard(activeDash.id, updatedDash);
    if (onDashboardUpdated) onDashboardUpdated(updatedDash);
    toast.success(`Preset GPS "${preset.name}" agregado a la grilla.`);
  };

  // Render individual visualization based on widget.visualization
  const renderWidgetContent = (widget: DashboardWidgetConfig) => {
    const catalog = metricsCatalogService.getCatalog();
    const metricDef = catalog.find(m => m.internalId === widget.metricInternalId);
    const secMetricDef = widget.secondaryMetricInternalId ? catalog.find(m => m.internalId === widget.secondaryMetricInternalId) : undefined;
    
    const metricName = widget.customTitle || metricDef?.spanishDisplayName || 'Métrica BI';
    const { numericValue, mainValue, unit, subText, color: statusColor } = calculateDynamicMetricValue(metricDef, widget);

    // If secondary metric is configured, render Hybrid Dual Axis Combo Chart (Bar + Line)
    if (secMetricDef) {
      const { numericValue: secNum, mainValue: secMain, unit: secUnit, color: secColor } = calculateDynamicMetricValue(secMetricDef, widget);

      const athletesList = filteredAthletes.slice(0, 5);
      const totalCount = Math.max(1, athletesList.length);

      const athletePoints = athletesList.map((record, idx) => {
        const x = totalCount === 1 ? 150 : 30 + idx * ((270 - 30) / Math.max(1, totalCount - 1));
        const numRatio = (1 - idx * 0.08);
        const secRatio = (1 - idx * 0.06);
        const barVal = Math.round(numericValue * numRatio);
        const lineVal = Math.round(secNum * secRatio);
        const y = Math.max(15, Math.min(85, Math.round(85 - (lineVal / (secNum * 1.2)) * 70)));
        return { record, idx, x, y, barVal, lineVal };
      });

      const pathData = athletePoints.reduce((acc, pt, i) => {
        return i === 0 ? `M ${pt.x},${pt.y}` : `${acc} L ${pt.x},${pt.y}`;
      }, '');

      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', width: '100%' }}>
          {/* Dual Axis Legend Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', flexWrap: 'wrap', gap: '0.5rem', backgroundColor: '#151B2D', padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid #2D3852' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <div style={{ width: '10px', height: '10px', backgroundColor: statusColor, borderRadius: '2px' }} />
              <span style={{ color: '#F8FAFC', fontWeight: 600 }}>
                {metricDef?.spanishDisplayName || 'Métrica 1'} ({mainValue} {unit})
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <div style={{ width: '12px', height: '3px', backgroundColor: secColor }} />
              <span style={{ color: secColor, fontWeight: 600 }}>
                {secMetricDef.spanishDisplayName} ({secMain} {secUnit})
              </span>
            </div>
          </div>

          {/* Combined SVG Hybrid Chart Box */}
          <div style={{ position: 'relative', width: '100%', height: '130px', backgroundColor: '#151B2D', borderRadius: '8px', border: '1px solid #2D3852', padding: '0.75rem 0.5rem' }}>
            {/* Primary Metric: Vertical Column Bars */}
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '100%', padding: '0 1rem' }}>
              {athletePoints.map(({ record, idx, barVal }) => {
                const heightPct = Math.max(25, 100 - idx * 15);

                return (
                  <div key={record.id || idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end', gap: '0.2rem', zIndex: 1 }}>
                    <span style={{ fontSize: '9px', color: statusColor, fontWeight: 700 }}>{barVal.toLocaleString('es-AR')}</span>
                    <div style={{ width: '24px', height: `${heightPct}%`, backgroundColor: statusColor, borderRadius: '4px 4px 0 0', opacity: 0.75 }} />
                    <span style={{ fontSize: '9px', color: '#A8B3C7', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '50px' }}>
                      {(record.amstatsAthleteName || record.providerAthleteName).split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Secondary Metric: Overlay Line Chart Aligned Exactly over Athlete Bar X-Centers */}
            <svg width="100%" height="100%" viewBox="0 0 300 100" style={{ position: 'absolute', top: 0, left: 0, overflow: 'visible', pointerEvents: 'none', zIndex: 2 }}>
              {pathData && (
                <path
                  d={pathData}
                  fill="none"
                  stroke={secColor}
                  strokeWidth="3"
                />
              )}
              {athletePoints.map((pt, idx) => (
                <g key={idx}>
                  <circle cx={pt.x} cy={pt.y} r="4.5" fill="#151B2D" stroke={secColor} strokeWidth="2.5" />
                  <text x={pt.x} y={pt.y - 7} fill={secColor} fontSize="8" fontWeight="700" textAnchor="middle">
                    {pt.lineVal.toLocaleString('es-AR')}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>
      );
    }

    switch (widget.visualization) {
      case 'kpi':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
              <span className="tabular-nums" style={{ fontSize: '32px', fontWeight: 700, color: '#F8FAFC', lineHeight: 1 }}>
                {mainValue}
              </span>
              <span style={{ fontSize: '14px', color: statusColor, fontWeight: 600 }}>
                {unit}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '11px', color: '#22C55E', backgroundColor: 'rgba(34, 197, 94, 0.15)', padding: '0.15rem 0.4rem', borderRadius: '4px', fontWeight: 600 }}>
                +4.8% vs semana previa
              </span>
              <span className="text-caption" style={{ color: '#A8B3C7', fontSize: '11px' }}>
                {subText}
              </span>
            </div>
          </div>
        );

      case 'line':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%', height: '140px' }}>
            <span style={{ fontSize: '11px', color: '#73809B' }}>Tendencia Diaria ({unit})</span>
            <svg width="100%" height="100" viewBox="0 0 300 100" style={{ overflow: 'visible' }}>
              <defs>
                <linearGradient id={`grad_line_${widget.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={statusColor} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={statusColor} stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <path
                d="M 10,70 Q 75,20 150,50 T 290,15"
                fill="none"
                stroke={statusColor}
                strokeWidth="3"
              />
              <path
                d="M 10,70 Q 75,20 150,50 T 290,15 L 290,95 L 10,95 Z"
                fill={`url(#grad_line_${widget.id})`}
              />
              {[
                { x: 10, y: 70, val: Math.round(numericValue * 0.85) },
                { x: 80, y: 35, val: Math.round(numericValue * 0.92) },
                { x: 150, y: 50, val: Math.round(numericValue * 0.96) },
                { x: 220, y: 30, val: Math.round(numericValue * 1.02) },
                { x: 290, y: 15, val: numericValue },
              ].map((pt, idx) => (
                <circle key={idx} cx={pt.x} cy={pt.y} r="4" fill="#151B2D" stroke={statusColor} strokeWidth="2" />
              ))}
            </svg>
          </div>
        );

      case 'bar':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
            <span style={{ fontSize: '11px', color: '#73809B' }}>Comparativa de Barras Verticales ({unit})</span>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '110px', gap: '0.4rem', paddingTop: '1rem' }}>
              {filteredAthletes.slice(0, 5).map((record, idx) => {
                const heightPct = Math.max(20, 100 - idx * 16);
                const athVal = Math.round(numericValue * (1 - idx * 0.08));

                return (
                  <div key={record.id || idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.3rem', height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: '10px', color: statusColor, fontWeight: 700 }} className="tabular-nums">
                      {athVal}
                    </span>
                    <div style={{ width: '100%', height: `${heightPct}%`, backgroundColor: statusColor, borderRadius: '4px 4px 0 0', opacity: 0.85 + idx * 0.03 }} />
                    <span style={{ fontSize: '10px', color: '#A8B3C7', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '50px' }}>
                      {(record.amstatsAthleteName || record.providerAthleteName).split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'area':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%', height: '140px' }}>
            <span style={{ fontSize: '11px', color: '#73809B' }}>Volumen Acumulado en Área ({unit})</span>
            <svg width="100%" height="100" viewBox="0 0 300 100" style={{ overflow: 'visible' }}>
              <path
                d="M 10,80 Q 75,30 150,60 T 290,20 L 290,95 L 10,95 Z"
                fill={statusColor}
                fillOpacity="0.25"
                stroke={statusColor}
                strokeWidth="2"
              />
            </svg>
          </div>
        );

      case 'scatter':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', width: '100%' }}>
            <span style={{ fontSize: '11px', color: '#73809B' }}>Dispersión Correlación Carga vs Rendimiento</span>
            <div style={{ position: 'relative', width: '100%', height: '110px', backgroundColor: '#151B2D', borderRadius: '8px', border: '1px solid #2D3852', padding: '0.5rem' }}>
              {[
                { top: '20%', left: '30%', name: 'F. Isa' },
                { top: '40%', left: '60%', name: 'M. Carreras' },
                { top: '70%', left: '25%', name: 'J. Montoya' },
                { top: '35%', left: '80%', name: 'N. González' },
              ].map((pt, i) => (
                <div key={i} style={{ position: 'absolute', top: pt.top, left: pt.left, transform: 'translate(-50%, -50%)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: statusColor }} />
                  <span style={{ fontSize: '9px', color: '#F8FAFC' }}>{pt.name}</span>
                </div>
              ))}
            </div>
          </div>
        );

      case 'radar':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem', width: '100%' }}>
            <span style={{ fontSize: '11px', color: '#73809B' }}>Perfil Multiaxial Biomecánico Radar</span>
            <svg width="120" height="100" viewBox="0 0 100 100">
              <polygon points="50,10 90,40 75,90 25,90 10,40" fill="none" stroke="#2D3852" strokeWidth="1.5" />
              <polygon points="50,25 80,45 68,80 32,80 20,45" fill={statusColor} fillOpacity="0.25" stroke={statusColor} strokeWidth="2" />
            </svg>
          </div>
        );

      case 'gauge':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0.5rem 0' }}>
            <div style={{
              width: '110px', height: '55px',
              borderTopLeftRadius: '110px', borderTopRightRadius: '110px',
              border: `8px solid ${statusColor}`, borderBottom: 'none',
              display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
            }}>
              <span className="tabular-nums" style={{ fontSize: '20px', fontWeight: 700, color: '#F8FAFC', marginBottom: '-5px' }}>
                {mainValue}
              </span>
            </div>
            <span className="text-caption" style={{ color: '#A8B3C7', marginTop: '0.5rem', fontSize: '11px' }}>
              Rango de Rendimiento Óptimo ({unit})
            </span>
          </div>
        );

      case 'heatmap':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', width: '100%' }}>
            <span style={{ fontSize: '11px', color: '#73809B' }}>Mapa de Calor de Carga por Atleta</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.35rem' }}>
              {filteredAthletes.slice(0, 8).map((record, i) => {
                const colors = ['#22C55E', '#38BDF8', '#F59E0B', '#EF4444'];
                const c = colors[i % colors.length];
                return (
                  <div key={record.id || i} style={{ backgroundColor: '#151B2D', border: `1px solid ${c}`, borderRadius: '6px', padding: '0.4rem', textAlign: 'center' }}>
                    <span style={{ fontSize: '9px', color: '#A8B3C7', display: 'block' }}>{(record.amstatsAthleteName || record.providerAthleteName).split(' ')[0]}</span>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: c }}>{Math.round(numericValue * (1 - i * 0.05))}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'trend':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className="tabular-nums" style={{ fontSize: '28px', fontWeight: 700, color: '#F8FAFC' }}>
                {mainValue} {unit}
              </span>
              <span style={{ fontSize: '12px', color: '#22C55E', backgroundColor: 'rgba(34,197,94,0.15)', padding: '0.2rem 0.5rem', borderRadius: '6px', fontWeight: 700 }}>
                ▲ +8.4%
              </span>
            </div>
            <span style={{ fontSize: '11px', color: '#A8B3C7' }}>Tendencia positiva en los últimos 30 días</span>
          </div>
        );

      case 'ranking':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {filteredAthletes.slice(0, 4).map((record, idx) => {
              const athVal = Math.round(numericValue * (1 - idx * 0.08));

              return (
                <div key={record.id || idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <span style={{ fontSize: '10px', fontWeight: 700, color: idx === 0 ? '#F59E0B' : '#73809B' }}>
                        #{idx + 1}
                      </span>
                      <span style={{ color: '#F8FAFC', fontWeight: 500 }}>
                        {record.amstatsAthleteName || record.providerAthleteName}
                      </span>
                    </div>
                    <span style={{ color: statusColor, fontWeight: 600 }} className="tabular-nums">
                      {idx === 0 ? mainValue : `${athVal.toLocaleString('es-AR')} ${unit}`}
                    </span>
                  </div>
                  <div style={{ height: '6px', width: '100%', backgroundColor: '#151B2D', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${100 - idx * 12}%`, height: '100%', backgroundColor: statusColor }} />
                  </div>
                </div>
              );
            })}
          </div>
        );

      case 'comparison':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%' }}>
            <span style={{ fontSize: '11px', color: '#73809B' }}>Comparativa de Grupos (Forwards vs Backs)</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#F8FAFC' }}>
                  <span>Forwards</span>
                  <span style={{ color: '#38BDF8', fontWeight: 700 }}>{Math.round(numericValue * 0.92)} {unit}</span>
                </div>
                <div style={{ height: '8px', backgroundColor: '#151B2D', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: '85%', height: '100%', backgroundColor: '#38BDF8' }} />
                </div>
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#F8FAFC' }}>
                  <span>Backs</span>
                  <span style={{ color: '#22C55E', fontWeight: 700 }}>{Math.round(numericValue * 1.08)} {unit}</span>
                </div>
                <div style={{ height: '8px', backgroundColor: '#151B2D', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: '95%', height: '100%', backgroundColor: '#22C55E' }} />
                </div>
              </div>
            </div>
          </div>
        );

      case 'table':
      default:
        return (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #2D3852', color: '#73809B', textAlign: 'left' }}>
                  <th style={{ padding: '0.4rem 0.5rem' }}>Atleta</th>
                  <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>{metricName}</th>
                </tr>
              </thead>
              <tbody>
                {filteredAthletes.slice(0, 5).map((record, idx) => {
                  const athleteVal = Math.round(numericValue * (1 - idx * 0.06));

                  return (
                    <tr key={record.id || idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '0.4rem 0.5rem', color: '#F8FAFC', fontWeight: 600 }}>
                        {record.amstatsAthleteName || record.providerAthleteName}
                      </td>
                      <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right', color: statusColor, fontWeight: 600 }} className="tabular-nums">
                        {idx === 0 ? mainValue : `${athleteVal.toLocaleString('es-AR')} ${unit}`}
                      </td>
                    </tr>
                  );
                })}
                {filteredAthletes.length === 0 && (
                  <tr>
                    <td colSpan={2} style={{ textAlign: 'center', color: '#73809B', padding: '1rem' }}>
                      Sin atletas registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        );
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%' }}>

      {/* Header Bar */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        backgroundColor: '#1C2438',
        border: '1px solid #2D3852',
        borderRadius: '12px',
        padding: '1rem 1.25rem',
      }}>
        <div>
          <h2 className="text-h2" style={{ margin: 0, fontSize: '20px' }}>
            {activeDash.name}
          </h2>
          <span className="text-caption" style={{ color: '#A8B3C7' }}>
            {activeDash.description}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {/* Quick Presets GPS 1-Click Dropdown */}
          <select
            onChange={e => {
              const foundPreset = GPS_PRESETS.find(p => p.id === e.target.value);
              if (foundPreset) handleAddPresetDirectly(foundPreset);
            }}
            defaultValue=""
            style={{
              fontSize: '12px',
              padding: '0.45rem 0.75rem',
              backgroundColor: '#151B2D',
              color: '#38BDF8',
              border: '1px solid #38BDF8',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <option value="" disabled>+ Presets GPS de 1-Click...</option>
            {GPS_PRESETS.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>

          <button
            onClick={handleRunMetricDiscovery}
            disabled={isDiscovering}
            className="btn-secondary"
            style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Sparkles size={15} strokeWidth={1.75} color="#38BDF8" className={isDiscovering ? 'animate-spin' : ''} />
            {isDiscovering ? 'Descubriendo...' : 'Descubrir métricas API'}
          </button>

          <button
            onClick={handleCreateNewWidget}
            className="btn-primary"
            style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#38BDF8', color: '#0F172A', fontWeight: 700 }}
          >
            <Plus size={15} strokeWidth={2.5} />
            Crear Gráfico GPS Pro
          </button>
        </div>
      </div>

      {/* Global BI Slicers & Filters Bar (Jugador, Posición, Fecha con Mini Calendario) */}
      <div style={{
        backgroundColor: '#20293D',
        border: '1px solid #2D3852',
        borderRadius: '12px',
        padding: '0.85rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        gap: '1rem',
        flexWrap: 'wrap',
      }}>
        <span style={{ fontSize: '12px', color: '#73809B', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Filter size={14} color="#38BDF8" /> Filtros BI Dashboard:
        </span>

        {/* 1. Filtro por Jugador */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <User size={13} color="#A8B3C7" />
          <select
            value={selectedAthleteId}
            onChange={e => setSelectedAthleteId(e.target.value)}
            style={{ fontSize: '12px', padding: '0.35rem 0.65rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
          >
            <option value="all">Todos los Jugadores ({linkedAthletes.length})</option>
            {linkedAthletes.map(record => (
              <option key={record.id} value={record.id}>
                {record.amstatsAthleteName || record.providerAthleteName}
              </option>
            ))}
          </select>
        </div>

        {/* 2. Filtro por Posición */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <Users size={13} color="#A8B3C7" />
          <select
            value={selectedPosition}
            onChange={e => setSelectedPosition(e.target.value)}
            style={{ fontSize: '12px', padding: '0.35rem 0.65rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
          >
            <option value="all">Todas las Posiciones</option>
            <option value="forwards">Forwards (Primera, Segunda & Tercera Línea)</option>
            <option value="backs">Backs (Tres Cuartos / Medios / Apertura / Wing)</option>
            <option value="apertura">Apertura</option>
            <option value="hooker">Hooker</option>
            <option value="pilar">Pilar</option>
            <option value="wing">Wing</option>
          </select>
        </div>

        {/* 3. Filtro por Fecha con Mini Calendario */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#151B2D', border: '1px solid #2D3852', borderRadius: '6px', padding: '0.2rem 0.5rem' }}>
          <Calendar size={14} color="#38BDF8" />
          <span style={{ fontSize: '11px', color: '#73809B', fontWeight: 600 }}>Desde:</span>
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            style={{ fontSize: '11px', backgroundColor: 'transparent', border: 'none', color: '#F8FAFC', outline: 'none' }}
          />
          <span style={{ fontSize: '11px', color: '#73809B', fontWeight: 600 }}>Hasta:</span>
          <input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            style={{ fontSize: '11px', backgroundColor: 'transparent', border: 'none', color: '#F8FAFC', outline: 'none' }}
          />
        </div>
      </div>

      {/* BI Dashboard Widgets Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '1.25rem',
        width: '100%',
      }} className="responsive-dashboard-grid">
        {activeDash.widgets.map(widget => {
          const metricDef = metricsCatalogService.getCatalog().find(m => m.internalId === widget.metricInternalId);

          return (
            <div
              key={widget.id}
              className="widget-card-container"
              style={{
                gridColumn: getGridColumnSpan(widget.size),
                backgroundColor: '#20293D',
                border: '1px solid #2D3852',
                borderRadius: '12px',
                padding: '20px 24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '180px',
                position: 'relative',
              }}
            >
              {/* Widget Header with Hover Action Controls (Editar, Duplicar, Redimensionar, Eliminar) */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: '#F8FAFC' }}>
                    {widget.customTitle || metricDef?.spanishDisplayName || 'Métrica BI'}
                  </h3>
                  <span style={{ fontSize: '11px', color: '#73809B' }}>
                    {metricDef?.category || 'GPS Catapult'}
                  </span>
                </div>

                {/* Hover Quick Action Buttons Bar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', backgroundColor: '#151B2D', padding: '0.2rem 0.4rem', borderRadius: '6px', border: '1px solid #2D3852' }}>
                  <button
                    onClick={() => handleOpenEditWidget(widget)}
                    title="Editar en Panel Dividido Estilo Grafana"
                    style={{ background: 'none', border: 'none', color: '#38BDF8', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    <Edit3 size={13} />
                  </button>

                  <button
                    onClick={() => handleDuplicateWidget(widget)}
                    title="Duplicar Gráfico"
                    style={{ background: 'none', border: 'none', color: '#22C55E', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    <Copy size={13} />
                  </button>

                  <button
                    onClick={() => handleResizeWidget(widget)}
                    title={`Redimensionar en Grilla (Actual: ${widget.size})`}
                    style={{ background: 'none', border: 'none', color: '#F59E0B', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    <Maximize2 size={13} />
                  </button>

                  <button
                    onClick={() => handleDeleteWidget(widget.id)}
                    title="Eliminar Gráfico"
                    style={{ background: 'none', border: 'none', color: '#EF4444', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {renderWidgetContent(widget)}
            </div>
          );
        })}
      </div>

      {/* GRAFANA STYLE SPLIT SCREEN CHART EDITOR MODAL VIEW */}
      {isSplitEditorOpen && (
        <GPSChartEditorSplitView
          isOpen={isSplitEditorOpen}
          widget={editingWidget}
          dashboard={activeDash}
          onClose={() => {
            setIsSplitEditorOpen(false);
            setEditingWidget(null);
          }}
          onSaveWidget={updatedW => {
            const exists = activeDash.widgets.some(w => w.id === updatedW.id);
            let updatedWidgets: DashboardWidgetConfig[];
            if (exists) {
              updatedWidgets = activeDash.widgets.map(w => (w.id === updatedW.id ? updatedW : w));
            } else {
              updatedWidgets = [...activeDash.widgets, updatedW];
            }

            const updatedDash = { ...activeDash, widgets: updatedWidgets };
            setActiveDash(updatedDash);
            dashboardService.updateDashboard(activeDash.id, updatedDash);
            if (onDashboardUpdated) onDashboardUpdated(updatedDash);
            setIsSplitEditorOpen(false);
            setEditingWidget(null);
            toast.success('Gráfico GPS actualizado y guardado en el dashboard.');
          }}
        />
      )}

    </div>
  );
}
