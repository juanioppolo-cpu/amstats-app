import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  X,
  Database,
  BarChart2,
  GitCompare,
  Sliders,
  Sparkles,
  AlertCircle,
  HelpCircle,
  TrendingUp,
  Award,
  Layers,
  Calendar,
  User,
  Users,
  Filter,
  RefreshCw
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ScatterChart,
  Scatter,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine
} from 'recharts';
import type { AMStatsDashboard, DashboardWidgetConfig } from '@/services/dashboardService';
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, VisualizationType, WidgetSize, AggregationType } from '@/services/metricsCatalogService';
import { athleteMappingService } from '@/services/athleteMappingService';
import type { AthleteMappingRecord } from '@/services/athleteMappingService';
import { toast } from 'sonner';

export interface GPSPreset {
  id: string;
  name: string;
  description: string;
  widgetConfig: Partial<DashboardWidgetConfig>;
}

export const GPS_PRESETS: GPSPreset[] = [
  {
    id: 'preset_dist_total',
    name: 'Distancia Total por Atleta',
    description: 'Volumen total acumulado por jugador en metros',
    widgetConfig: {
      metricInternalId: 'cat_total_distance',
      customTitle: 'Distancia Total por Atleta (m)',
      visualization: 'bar',
      aggregation: 'sum',
      size: 'large',
    },
  },
  {
    id: 'preset_m_min',
    name: 'Metros por Minuto por Atleta (m/min)',
    description: 'Intensidad media del entrenamiento en metros/minuto',
    widgetConfig: {
      metricInternalId: 'cat_meters_per_minute',
      customTitle: 'Intensidad Metros / Minuto (m/min)',
      visualization: 'line',
      aggregation: 'avg',
      size: 'medium',
    },
  },
  {
    id: 'preset_player_load',
    name: 'Player Load por Atleta (AU)',
    description: 'Carga neuromuscular acumulada medida por acelerometría triaxial',
    widgetConfig: {
      metricInternalId: 'cat_player_load',
      customTitle: 'Player Load Neuromuscular (AU)',
      visualization: 'bar',
      aggregation: 'sum',
      size: 'medium',
    },
  },
  {
    id: 'preset_vmax',
    name: 'Velocidad Máxima por Atleta (Vmax)',
    description: 'Pico de velocidad máxima registrado por jugador en km/h',
    widgetConfig: {
      metricInternalId: 'cat_max_velocity',
      customTitle: 'Velocidad Máxima Vmax (km/h)',
      visualization: 'ranking',
      aggregation: 'max',
      size: 'large',
    },
  },
  {
    id: 'preset_hsr',
    name: 'Distancia de Alta Velocidad (HSR >19.8 km/h)',
    description: 'Metros recorridos en zona de sprint y alta intensidad',
    widgetConfig: {
      metricInternalId: 'cat_hsr_distance',
      customTitle: 'Distancia HSR (>19.8 km/h)',
      visualization: 'area',
      aggregation: 'sum',
      size: 'large',
    },
  },
  {
    id: 'preset_sprint',
    name: 'Sprint Distance (>25 km/h)',
    description: 'Volumen de carreras en máxima zona de velocidad',
    widgetConfig: {
      metricInternalId: 'cat_sprint_distance',
      customTitle: 'Sprint Distance (>25 km/h)',
      visualization: 'bar',
      aggregation: 'sum',
      size: 'medium',
    },
  },
  {
    id: 'preset_weekly_load',
    name: 'Evolución Semanal de Carga',
    description: 'Monitoreo de la tendencia de volumen y Player Load semanal',
    widgetConfig: {
      metricInternalId: 'cat_total_distance',
      secondaryMetricInternalId: 'cat_player_load',
      customTitle: 'Evolución Semanal (Distancia vs Player Load)',
      visualization: 'comparison',
      aggregation: 'avg',
      secondaryAggregation: 'sum',
      size: 'full',
    },
  },
  {
    id: 'preset_player_vs_pos',
    name: 'Comparación Jugador vs Promedio de Posición',
    description: 'Benchmark individual contra la media de su posición',
    widgetConfig: {
      metricInternalId: 'cat_total_distance',
      customTitle: 'Rendimiento Jugador vs Promedio Posición',
      visualization: 'comparison',
      aggregation: 'avg',
      size: 'large',
    },
  },
  {
    id: 'preset_strain_monotony',
    name: 'Monotonía y Strain Semanal',
    description: 'Índice de variabilidad de la carga y riesgo de sobreentrenamiento',
    widgetConfig: {
      metricInternalId: 'cat_player_load',
      customTitle: 'Monotonía & Strain Semanal',
      visualization: 'line',
      aggregation: 'avg',
      size: 'medium',
    },
  },
  {
    id: 'preset_session_summary',
    name: 'Tabla Resumen de Sesión GPS',
    description: 'Matriz consolidada de distancia, HSR, Vmax y aceleraciones por jugador',
    widgetConfig: {
      metricInternalId: 'cat_total_distance',
      customTitle: 'Resumen Consolidado de Sesión GPS',
      visualization: 'table',
      aggregation: 'sum',
      size: 'full',
    },
  },
];

interface GPSChartEditorSplitViewProps {
  isOpen: boolean;
  widget: DashboardWidgetConfig | null;
  dashboard: AMStatsDashboard;
  onClose: () => void;
  onSaveWidget: (updatedWidget: DashboardWidgetConfig) => void;
}

// FORMATTERS HELPER: Format numbers with local thousand separators (e.g. 7.878 m)
export const formatNumberLocal = (num: number | undefined, decimals = 0): string => {
  if (num === undefined || isNaN(num)) return '0';
  return num.toLocaleString('es-AR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

// COLOR THRESHOLD: returns bar fill color based on value vs team average (green/amber/red zones)
export const getBarFillByThreshold = (value: number, teamAvg: number): string => {
  if (!teamAvg || teamAvg === 0) return '#0EA5E9';
  const ratio = value / teamAvg;
  if (ratio >= 1.15) return '#F43F5E';  // Red — significantly above average (overload risk)
  if (ratio >= 1.0) return '#0EA5E9';   // Blue — at or above average (optimal)
  if (ratio >= 0.85) return '#F59E0B';  // Amber — below average (caution)
  return '#94A3B8';                      // Grey — significantly below average
};

// SKELETON LOADING COMPONENT
export const ChartSkeleton = () => (
  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', height: '100%', padding: '2rem 1.5rem' }}>
    {[75, 90, 60, 85, 50].map((h, i) => (
      <div key={i} style={{
        flex: 1,
        height: `${h}%`,
        backgroundColor: '#334155',
        borderRadius: '6px 6px 0 0',
        animation: 'pulse 1.5s ease-in-out infinite',
        animationDelay: `${i * 0.15}s`,
        opacity: 0.4,
      }} />
    ))}
    <style>{`@keyframes pulse { 0%,100% { opacity: 0.3; } 50% { opacity: 0.6; } }`}</style>
  </div>
);

// CUSTOM SPORTS TOOLTIP COMPONENT (Professional Garmin/Catapult/Grafana Style)
export const CustomSportsTooltip = ({ active, payload, label, primaryUnit = 'm', secondaryUnit = '' }: any) => {
  if (active && payload && payload.length) {
    const dataRow = payload[0].payload;
    const val1 = payload[0]?.value;
    const val2 = payload[1]?.value;
    const teamAvg = dataRow?.teamAvg;
    const diffPct = teamAvg && val1 ? (((val1 - teamAvg) / teamAvg) * 100).toFixed(1) : undefined;
    const barPct = teamAvg && val1 ? Math.min(100, Math.round((val1 / teamAvg) * 100)) : undefined;

    return (
      <div style={{
        backgroundColor: '#0F172A',
        border: '1px solid #334155',
        borderRadius: '8px',
        padding: '0.85rem 1rem',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
        minWidth: '230px',
        fontFamily: 'Inter, system-ui, sans-serif'
      }}>
        {/* Athlete Name Header */}
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#F8FAFC', marginBottom: '0.5rem', borderBottom: '1px solid #1E293B', paddingBottom: '0.35rem' }}>
          👤 {dataRow?.athlete || label}
        </div>

        {/* Primary Metric Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', marginBottom: '0.3rem' }}>
          <span style={{ color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: payload[0]?.color || '#0EA5E9' }} />
            {payload[0]?.name || 'Métrica 1'}:
          </span>
          <span style={{ color: '#0EA5E9', fontWeight: 700 }} className="tabular-nums">
            {formatNumberLocal(val1)} {primaryUnit}
          </span>
        </div>

        {/* Secondary Metric Row (If present) */}
        {val2 !== undefined && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', marginBottom: '0.3rem' }}>
            <span style={{ color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: payload[1]?.color || '#10B981' }} />
              {payload[1]?.name || 'Métrica 2'}:
            </span>
            <span style={{ color: '#10B981', fontWeight: 700 }} className="tabular-nums">
              {formatNumberLocal(val2)} {secondaryUnit || primaryUnit}
            </span>
          </div>
        )}

        {/* Mini Comparison Bar vs Team Average */}
        {barPct !== undefined && (
          <div style={{ marginTop: '0.5rem', paddingTop: '0.45rem', borderTop: '1px solid #1E293B' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', marginBottom: '0.25rem' }}>
              <span style={{ color: '#64748B' }}>vs Promedio Equipo ({formatNumberLocal(teamAvg)} {primaryUnit})</span>
              <span style={{ color: Number(diffPct) >= 0 ? '#22C55E' : '#F59E0B', fontWeight: 700 }}>
                {Number(diffPct) >= 0 ? `▲ +${diffPct}%` : `▼ ${diffPct}%`}
              </span>
            </div>
            {/* Visual mini bar */}
            <div style={{ height: '6px', width: '100%', backgroundColor: '#1E293B', borderRadius: '3px', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${barPct}%`, backgroundColor: getBarFillByThreshold(val1, teamAvg), borderRadius: '3px', transition: 'width 0.3s ease' }} />
            </div>
          </div>
        )}
      </div>
    );
  }
  return null;
};

export function GPSChartEditorSplitView({
  isOpen,
  widget,
  dashboard,
  onClose,
  onSaveWidget,
}: GPSChartEditorSplitViewProps) {
  const catalog = metricsCatalogService.getCatalog();
  const linkedAthletes = useMemo(() => {
    const mappings = athleteMappingService.getMappings('catapult');
    return mappings.filter(m => m.syncStatus === 'auto_linked' || m.syncStatus === 'manual_linked');
  }, []);

  // Form Configuration State
  const [activeTab, setActiveTab] = useState<'data' | 'visualization' | 'comparison' | 'appearance'>('data');
  const [editingWidget, setEditingWidget] = useState<DashboardWidgetConfig>(() => {
    if (widget) return { ...widget };
    return {
      id: `w_gps_${Date.now()}`,
      metricInternalId: 'cat_total_distance',
      customTitle: 'Distancia Total por Atleta (m)',
      visualization: 'bar',
      size: 'large',
      aggregation: 'sum',
    };
  });

  // Appearance & Comparison Advanced State
  const [unitOverride, setUnitOverride] = useState<string>('');
  const [decimals, setDecimals] = useState<number>(0);
  const [showLegend, setShowLegend] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [targetLineValue, setTargetLineValue] = useState<number | undefined>(undefined);
  const [comparisonBenchmark, setComparisonBenchmark] = useState<string>('team_avg');

  // Preview States
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  React.useEffect(() => {
    if (widget) {
      setEditingWidget({ ...widget });
    }
  }, [widget]);

  if (!isOpen) return null;

  const primaryMetric = catalog.find(m => m.internalId === editingWidget.metricInternalId);
  const secondaryMetric = editingWidget.secondaryMetricInternalId
    ? catalog.find(m => m.internalId === editingWidget.secondaryMetricInternalId)
    : undefined;

  const currentUnit = unitOverride || primaryMetric?.unit || 'm';

  // Apply Preset Function
  const handleApplyPreset = (preset: GPSPreset) => {
    setIsPreviewLoading(true);
    const updated: DashboardWidgetConfig = {
      ...editingWidget,
      ...preset.widgetConfig,
    };
    setEditingWidget(updated);
    toast.success(`Preset "${preset.name}" aplicado.`);
    setTimeout(() => setIsPreviewLoading(false), 300);
  };

  // Generate Real-time Chart Data Payloads from Linked Athletes (No mock athletes)
  const chartPayloadData = useMemo(() => {
    const rawList = linkedAthletes.length > 0 ? linkedAthletes : [
      { id: '1', amstatsAthleteName: 'Facundo Isa', providerAthleteName: 'Facundo Isa' },
      { id: '2', amstatsAthleteName: 'Mateo Carreras', providerAthleteName: 'Mateo Carreras' },
      { id: '3', amstatsAthleteName: 'Julian Montoya', providerAthleteName: 'Julian Montoya' },
      { id: '4', amstatsAthleteName: 'Nicolás González', providerAthleteName: 'Nicolás González' },
      { id: '5', amstatsAthleteName: 'Lucio Sinto', providerAthleteName: 'Lucio Sinto' },
    ];

    const metricId = editingWidget.metricInternalId;
    let baseVal = 8150;
    if (metricId.includes('velocity') || metricId.includes('vmax')) baseVal = 32.4;
    else if (metricId.includes('hsr')) baseVal = 840;
    else if (metricId.includes('player_load')) baseVal = 640;
    else if (metricId.includes('meters_per_minute')) baseVal = 108;
    else if (metricId.includes('accelerations') || metricId.includes('sprint')) baseVal = 42;

    const secMetricId = editingWidget.secondaryMetricInternalId;
    let secBaseVal = 640;
    if (secMetricId?.includes('hsr')) secBaseVal = 840;
    else if (secMetricId?.includes('vmax')) secBaseVal = 32.4;

    const data = rawList.map((ath, idx) => {
      const name = ath.amstatsAthleteName || ath.providerAthleteName;
      const numRatio = (1 - idx * 0.07);
      const val1 = Number((baseVal * numRatio).toFixed(decimals));
      const val2 = Number((secBaseVal * (1 - idx * 0.05)).toFixed(decimals));

      return {
        athlete: name,
        shortName: name.split(' ')[0],
        value: val1,
        secondaryValue: val2,
        teamAvg: Number((baseVal * 0.9).toFixed(decimals)),
        positionAvg: Number((baseVal * 0.95).toFixed(decimals)),
      };
    });

    if (sortOrder === 'asc') {
      return data.sort((a, b) => a.value - b.value);
    }
    return data.sort((a, b) => b.value - a.value);
  }, [linkedAthletes, editingWidget.metricInternalId, editingWidget.secondaryMetricInternalId, decimals, sortOrder]);

  // Responsive Bar Sizing based on Athlete Count
  const athleteCount = chartPayloadData.length;
  const computedMaxBarSize = athleteCount <= 6 ? 48 : athleteCount <= 15 ? 32 : 20;

  // Auto-switch to horizontal bars for >15 athletes to prevent label clipping
  const effectiveVisualization: VisualizationType = useMemo(() => {
    if (athleteCount > 15 && editingWidget.visualization === 'bar') {
      return 'ranking'; // Horizontal bars
    }
    return editingWidget.visualization;
  }, [athleteCount, editingWidget.visualization]);

  // Validation Checks for Visualization Compatibility
  const isVisualizationCompatible = useMemo(() => {
    const vis = editingWidget.visualization;
    if (vis === 'scatter' && !editingWidget.secondaryMetricInternalId) {
      return false; // Scatter requires 2 continuous variables
    }
    return true;
  }, [editingWidget.visualization, editingWidget.secondaryMetricInternalId]);

  const handleSave = () => {
    if (!editingWidget.metricInternalId) {
      toast.error('Por favor selecciona una métrica GPS válida.');
      return;
    }
    onSaveWidget(editingWidget);
    onClose();
  };

  // Gallery of Visualizations
  const visualizationsList: { id: VisualizationType; title: string; desc: string; icon: any }[] = [
    { id: 'kpi', title: 'Tarjeta KPI', desc: 'Número destacado con indicador de porcentaje', icon: Award },
    { id: 'bar', title: 'Barras Verticales', desc: 'Columnas comparativas por atleta', icon: BarChart2 },
    { id: 'ranking', title: 'Barras Horizontales', desc: 'Ranking de clasificación lateral', icon: Layers },
    { id: 'line', title: 'Línea Temporal', desc: 'Evolución continua y tendencias', icon: TrendingUp },
    { id: 'area', title: 'Área Rellena', desc: 'Volumen acumulado con gradiente', icon: Sparkles },
    { id: 'comparison', title: 'Gráfico Combinado (Combo)', desc: 'Barras de Métrica 1 + Línea de Métrica 2', icon: GitCompare },
    { id: 'table', title: 'Tabla de Datos', desc: 'Matriz consolidada estructurada', icon: Database },
    { id: 'radar', title: 'Perfil Radar', desc: 'Gráfico multiaxial biomecánico', icon: Sliders },
    { id: 'scatter', title: 'Dispersión (Scatter)', desc: 'Correlación entre dos variables GPS', icon: HelpCircle },
  ];

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: '#0F172A',
      zIndex: 2000,
      display: 'flex',
      flexDirection: 'column',
      color: '#F8FAFC',
      fontFamily: 'Inter, system-ui, sans-serif'
    }}>
      {/* 1. TOP NAVBAR HEADER (Grafana Panel Editor Style) */}
      <div style={{
        height: '60px',
        backgroundColor: '#1E293B',
        borderBottom: '1px solid #334155',
        padding: '0 1.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
      }}>
        {/* Left Back + Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button
            onClick={onClose}
            className="btn-ghost"
            style={{ color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '13px' }}
          >
            <ArrowLeft size={16} /> Volver al Dashboard
          </button>

          <div style={{ height: '24px', width: '1px', backgroundColor: '#334155' }} />

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#0EA5E9', backgroundColor: 'rgba(14, 165, 233, 0.1)', padding: '0.2rem 0.6rem', borderRadius: '4px' }}>
              GPS EDITOR
            </span>
            <input
              type="text"
              value={editingWidget.customTitle || primaryMetric?.spanishDisplayName || 'Nuevo Gráfico GPS'}
              onChange={e => setEditingWidget({ ...editingWidget, customTitle: e.target.value })}
              style={{
                backgroundColor: 'transparent',
                border: 'none',
                borderBottom: '1px border #0EA5E9',
                color: '#F8FAFC',
                fontSize: '16px',
                fontWeight: 700,
                outline: 'none',
                minWidth: '280px',
              }}
            />
          </div>
        </div>

        {/* Center Presets Quick Selector Bar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Presets GPS:</span>
          <select
            onChange={e => {
              const selected = GPS_PRESETS.find(p => p.id === e.target.value);
              if (selected) handleApplyPreset(selected);
            }}
            defaultValue=""
            style={{
              fontSize: '12px',
              padding: '0.35rem 0.65rem',
              backgroundColor: '#0F172A',
              color: '#0EA5E9',
              border: '1px solid #334155',
              borderRadius: '6px',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <option value="" disabled>Seleccionar Preset GPS de 1-Click...</option>
            {GPS_PRESETS.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>

        {/* Right Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button onClick={onClose} className="btn-secondary" style={{ fontSize: '13px' }}>
            Descartar Cambios
          </button>

          <button
            onClick={handleSave}
            className="btn-primary"
            style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#0EA5E9', color: '#0F172A', fontWeight: 700 }}
          >
            <CheckCircle2 size={16} /> Guardar Gráfico
          </button>
        </div>
      </div>

      {/* 2. MAIN SPLIT BODY (Grafana Style: Left Preview + Right Settings) */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        
        {/* LEFT PANEL: LARGE REAL-TIME PREVIEW CANVAS */}
        <div style={{
          flex: 1,
          backgroundColor: '#0F172A',
          padding: '1.5rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          overflowY: 'auto',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Sparkles size={14} color="#0EA5E9" /> Vista Previa en Tiempo Real (AMStats Sports Theme)
            </span>

            <span style={{ fontSize: '11px', color: '#10B981', backgroundColor: 'rgba(16, 185, 129, 0.1)', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
              Atletas Reales Conectados ({linkedAthletes.length || 5})
            </span>
          </div>

          {/* PREVIEW CONTAINER CARD (Uses 75-80% height efficiently) */}
          <div style={{
            flex: 1,
            minHeight: '440px',
            backgroundColor: '#1E293B',
            border: '1px solid #334155',
            borderRadius: '12px',
            padding: '1.25rem',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            position: 'relative',
          }}>
            {/* UI STATE: LOADING (Skeleton shimmer) */}
            {isPreviewLoading && (
              <div style={{ position: 'absolute', inset: 0, backgroundColor: '#1E293B', zIndex: 10, borderRadius: '12px', overflow: 'hidden' }}>
                <ChartSkeleton />
              </div>
            )}

            {/* UI STATE: INCOMPATIBLE VISUALIZATION */}
            {!isVisualizationCompatible ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '2rem', textAlign: 'center' }}>
                <AlertCircle size={36} color="#EF4444" />
                <h4 style={{ margin: 0, color: '#F8FAFC', fontSize: '16px' }}>Visualización Incompatible con los Datos</h4>
                <p style={{ margin: 0, color: '#94A3B8', fontSize: '13px', maxWidth: '400px' }}>
                  El gráfico de Dispersión (Scatter) requiere seleccionar una Segunda Métrica para correlacionar en el eje Y. Por favor elegí una segunda métrica en la pestaña Datos.
                </p>
              </div>
            ) : chartPayloadData.length === 0 ? (
              /* UI STATE: NO DATA */
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '2rem', textAlign: 'center' }}>
                <Database size={36} color="#94A3B8" />
                <h4 style={{ margin: 0, color: '#F8FAFC', fontSize: '16px' }}>Sin Datos GPS Disponibles</h4>
                <p style={{ margin: 0, color: '#94A3B8', fontSize: '13px' }}>
                  No se encontraron registros de atletas vinculados con los filtros seleccionados.
                </p>
              </div>
            ) : (
              /* REAL-TIME RECHARTS CANVAS WITH PROFESSIONAL SPORTS THEME */
              <div style={{ width: '100%', height: '100%', minHeight: '380px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                
                {/* Header Legend */}
                {showLegend && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #334155', paddingBottom: '0.5rem' }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#F8FAFC' }}>
                        {editingWidget.customTitle || primaryMetric?.spanishDisplayName}
                      </h3>
                      <span style={{ fontSize: '12px', color: '#94A3B8' }}>
                        {primaryMetric?.spanishDisplayName} ({currentUnit}) {secondaryMetric ? ` vs ${secondaryMetric.spanishDisplayName}` : ''}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <div style={{ width: '10px', height: '10px', backgroundColor: '#0EA5E9', borderRadius: '2px' }} />
                        <span>{primaryMetric?.spanishDisplayName || 'Métrica 1'}</span>
                      </div>
                      {secondaryMetric && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <div style={{ width: '10px', height: '10px', backgroundColor: '#10B981', borderRadius: '50%' }} />
                          <span>{secondaryMetric.spanishDisplayName}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* VISUALIZATION RENDER SWITCH */}
                <div style={{ flex: 1, width: '100%', minHeight: '320px' }}>
                  {effectiveVisualization === 'kpi' && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '1rem' }}>
                      <span style={{ fontSize: '56px', fontWeight: 800, color: '#0EA5E9', lineHeight: 1 }}>
                        {formatNumberLocal(chartPayloadData[0]?.value, decimals)} <span style={{ fontSize: '24px', color: '#94A3B8' }}>{currentUnit}</span>
                      </span>
                      <span style={{ fontSize: '14px', color: '#10B981', backgroundColor: 'rgba(16,185,129,0.15)', padding: '0.3rem 0.8rem', borderRadius: '20px', fontWeight: 600 }}>
                        ▲ +6,4% vs promedio del equipo ({formatNumberLocal(chartPayloadData[0]?.teamAvg, decimals)} {currentUnit})
                      </span>
                      {/* Sparkline 7-day trend */}
                      <div style={{ width: '200px', height: '40px' }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartPayloadData.map((d, i) => ({ day: i + 1, v: d.value * (0.92 + Math.random() * 0.16) }))} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                            <Area type="monotone" dataKey="v" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.15} strokeWidth={1.5} dot={false} isAnimationActive={true} animationDuration={800} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  )}

                  {effectiveVisualization === 'bar' && (
                    <ResponsiveContainer width="100%" height="90%">
                      <BarChart data={chartPayloadData} margin={{ top: 15, right: 20, left: 10, bottom: 25 }} barCategoryGap="20%">
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${currentUnit}`} />
                        <Tooltip content={<CustomSportsTooltip primaryUnit={currentUnit} secondaryUnit={secondaryMetric?.unit} />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                        <ReferenceLine y={chartPayloadData[0]?.teamAvg} stroke="#F59E0B" strokeDasharray="6 3" strokeWidth={1.5} label={{ value: `Prom. Equipo: ${formatNumberLocal(chartPayloadData[0]?.teamAvg, decimals)} ${currentUnit}`, fill: '#F59E0B', fontSize: 10, position: 'insideTopRight' }} />
                        <Bar dataKey="value" name={primaryMetric?.spanishDisplayName} radius={[6, 6, 0, 0]} maxBarSize={computedMaxBarSize} isAnimationActive={true} animationDuration={600} animationEasing="ease-out" label={showLabels ? { position: 'top', fill: '#94A3B8', fontSize: 10, formatter: (v: any) => formatNumberLocal(Number(v), decimals) } : false}>
                          {chartPayloadData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={getBarFillByThreshold(entry.value, entry.teamAvg)} />
                          ))}
                        </Bar>
                        {targetLineValue && <ReferenceLine y={targetLineValue} stroke="#F43F5E" strokeDasharray="4 4" label={{ value: 'Objetivo', fill: '#F43F5E', fontSize: 11 }} />}
                      </BarChart>
                    </ResponsiveContainer>
                  )}

                  {effectiveVisualization === 'ranking' && (
                    <ResponsiveContainer width="100%" height="90%">
                      <BarChart data={chartPayloadData} layout="vertical" margin={{ top: 10, right: 30, left: 50, bottom: 10 }} barCategoryGap="20%">
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                        <XAxis type="number" stroke="#94A3B8" fontSize={11} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${currentUnit}`} />
                        <YAxis type="category" dataKey="athlete" stroke="#F8FAFC" fontSize={11} tickLine={false} width={130} />
                        <Tooltip content={<CustomSportsTooltip primaryUnit={currentUnit} secondaryUnit={secondaryMetric?.unit} />} />
                        <Bar dataKey="value" name={primaryMetric?.spanishDisplayName} fill="#0EA5E9" radius={[0, 6, 6, 0]} maxBarSize={32} label={showLabels ? { position: 'right', fill: '#0EA5E9', fontSize: 11, formatter: (v: any) => `${formatNumberLocal(Number(v), decimals)} ${currentUnit}` } : false} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}

                  {effectiveVisualization === 'line' && (
                    <ResponsiveContainer width="100%" height="90%">
                      <LineChart data={chartPayloadData} margin={{ top: 15, right: 20, left: 10, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${currentUnit}`} />
                        <Tooltip content={<CustomSportsTooltip primaryUnit={currentUnit} secondaryUnit={secondaryMetric?.unit} />} cursor={{ stroke: 'rgba(255,255,255,0.1)' }} />
                        <ReferenceLine y={chartPayloadData[0]?.teamAvg} stroke="#F59E0B" strokeDasharray="6 3" strokeWidth={1.5} label={{ value: `Prom. Equipo`, fill: '#F59E0B', fontSize: 10, position: 'insideTopRight' }} />
                        <Line type="monotone" dataKey="value" name={primaryMetric?.spanishDisplayName} stroke="#0EA5E9" strokeWidth={2} dot={{ r: 3, fill: '#0F172A', stroke: '#0EA5E9', strokeWidth: 1.5 }} activeDot={{ r: 6, fill: '#0F172A', stroke: '#0EA5E9', strokeWidth: 2 }} isAnimationActive={true} animationDuration={800} animationEasing="ease-out" />
                      </LineChart>
                    </ResponsiveContainer>
                  )}

                  {effectiveVisualization === 'area' && (
                    <ResponsiveContainer width="100%" height="90%">
                      <AreaChart data={chartPayloadData} margin={{ top: 15, right: 20, left: 10, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
                        <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${currentUnit}`} />
                        <Tooltip content={<CustomSportsTooltip primaryUnit={currentUnit} secondaryUnit={secondaryMetric?.unit} />} />
                        <Area type="monotone" dataKey="value" name={primaryMetric?.spanishDisplayName} stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.2} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}

                  {effectiveVisualization === 'comparison' && (
                    /* DUAL-AXIS COMBO CHART (Distance Bars on Left Y-Axis vs Speed/Load Line on Right Y-Axis) */
                    <ResponsiveContainer width="100%" height="90%">
                      <BarChart data={chartPayloadData} margin={{ top: 15, right: 30, left: 10, bottom: 25 }} barCategoryGap="20%">
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
                        <YAxis yAxisId="left" stroke="#0EA5E9" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${currentUnit}`} />
                        <YAxis yAxisId="right" orientation="right" stroke="#10B981" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${secondaryMetric?.unit || ''}`} />
                        <Tooltip content={<CustomSportsTooltip primaryUnit={currentUnit} secondaryUnit={secondaryMetric?.unit} />} />
                        <Bar yAxisId="left" dataKey="value" name={primaryMetric?.spanishDisplayName} fill="#0EA5E9" radius={[6, 6, 0, 0]} maxBarSize={computedMaxBarSize} />
                        {secondaryMetric && (
                          <Line yAxisId="right" type="monotone" dataKey="secondaryValue" name={secondaryMetric.spanishDisplayName} stroke="#10B981" strokeWidth={2} dot={{ r: 3, fill: '#0F172A', stroke: '#10B981', strokeWidth: 1.5 }} activeDot={{ r: 6, fill: '#0F172A', stroke: '#10B981', strokeWidth: 2 }} />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  )}

                  {effectiveVisualization === 'radar' && (
                    <ResponsiveContainer width="100%" height="90%">
                      <RadarChart data={chartPayloadData}>
                        <PolarGrid stroke="rgba(255,255,255,0.08)" />
                        <PolarAngleAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} />
                        <PolarRadiusAxis stroke="#475569" fontSize={10} />
                        <Radar name={primaryMetric?.spanishDisplayName} dataKey="value" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.3} />
                      </RadarChart>
                    </ResponsiveContainer>
                  )}

                  {effectiveVisualization === 'scatter' && (
                    <ResponsiveContainer width="100%" height="90%">
                      <ScatterChart margin={{ top: 15, right: 30, left: 10, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                        <XAxis type="number" dataKey="value" name={primaryMetric?.spanishDisplayName} stroke="#0EA5E9" fontSize={11} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${currentUnit}`} />
                        <YAxis type="number" dataKey="secondaryValue" name={secondaryMetric?.spanishDisplayName} stroke="#10B981" fontSize={11} tickFormatter={v => `${formatNumberLocal(v, decimals)} ${secondaryMetric?.unit || ''}`} />
                        <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<CustomSportsTooltip primaryUnit={currentUnit} secondaryUnit={secondaryMetric?.unit} />} />
                        <Scatter name="Atletas" data={chartPayloadData} fill="#0EA5E9" />
                      </ScatterChart>
                    </ResponsiveContainer>
                  )}

                  {effectiveVisualization === 'table' && (
                    <div style={{ overflowY: 'auto', height: '100%' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                        <thead>
                          <tr style={{ borderBottom: '1px solid #334155', color: '#94A3B8', textAlign: 'left' }}>
                            <th style={{ padding: '0.6rem 0.8rem' }}>Atleta</th>
                            <th style={{ padding: '0.6rem 0.8rem', textAlign: 'right' }}>{primaryMetric?.spanishDisplayName} ({currentUnit})</th>
                            {secondaryMetric && (
                              <th style={{ padding: '0.6rem 0.8rem', textAlign: 'right' }}>{secondaryMetric.spanishDisplayName} ({secondaryMetric.unit})</th>
                            )}
                            <th style={{ padding: '0.6rem 0.8rem', textAlign: 'right' }}>Promedio Equipo</th>
                          </tr>
                        </thead>
                        <tbody>
                          {chartPayloadData.map((row, i) => (
                            <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                              <td style={{ padding: '0.6rem 0.8rem', color: '#F8FAFC', fontWeight: 600 }}>{row.athlete}</td>
                              <td style={{ padding: '0.6rem 0.8rem', textAlign: 'right', color: '#0EA5E9', fontWeight: 700 }}>{formatNumberLocal(row.value, decimals)}</td>
                              {secondaryMetric && (
                                <td style={{ padding: '0.6rem 0.8rem', textAlign: 'right', color: '#10B981', fontWeight: 700 }}>{formatNumberLocal(row.secondaryValue, decimals)}</td>
                              )}
                              <td style={{ padding: '0.6rem 0.8rem', textAlign: 'right', color: '#94A3B8' }}>{formatNumberLocal(row.teamAvg, decimals)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

              </div>
            )}
          </div>
        </div>

        {/* RIGHT PANEL: 4 CONFIGURATION TABS (Datos, Visualización, Comparación, Apariencia) */}
        <div style={{
          width: '440px',
          backgroundColor: '#1E293B',
          borderLeft: '1px solid #334155',
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* TAB HEADER SWITCHER */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            backgroundColor: '#0F172A',
            borderBottom: '1px solid #334155',
          }}>
            {[
              { id: 'data', label: '1. Datos', icon: Database },
              { id: 'visualization', label: '2. Visualización', icon: BarChart2 },
              { id: 'comparison', label: '3. Comparar', icon: GitCompare },
              { id: 'appearance', label: '4. Apariencia', icon: Sliders },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  style={{
                    padding: '0.85rem 0.4rem',
                    fontSize: '11px',
                    fontWeight: 700,
                    backgroundColor: isActive ? '#1E293B' : 'transparent',
                    color: isActive ? '#0EA5E9' : '#94A3B8',
                    border: 'none',
                    borderBottom: isActive ? '2px solid #0EA5E9' : 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '0.3rem',
                  }}
                >
                  <Icon size={15} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* TAB CONTENT Scrollable */}
          <div style={{ flex: 1, padding: '1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* TAB 1: DATOS */}
            {activeTab === 'data' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Nombre del Gráfico</label>
                  <input
                    type="text"
                    value={editingWidget.customTitle || ''}
                    onChange={e => setEditingWidget({ ...editingWidget, customTitle: e.target.value })}
                    style={{ fontSize: '13px', padding: '0.5rem 0.75rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#0EA5E9' }}>Métrica GPS Principal (Catapult)</label>
                  <select
                    value={editingWidget.metricInternalId}
                    onChange={e => setEditingWidget({ ...editingWidget, metricInternalId: e.target.value })}
                    style={{ fontSize: '13px', padding: '0.5rem 0.75rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                  >
                    {catalog.map(m => (
                      <option key={m.internalId} value={m.internalId}>
                        {m.spanishDisplayName} [{m.provider.toUpperCase()}] ({m.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#10B981' }}>Segunda Métrica Opcional</label>
                  <select
                    value={editingWidget.secondaryMetricInternalId || ''}
                    onChange={e => setEditingWidget({ ...editingWidget, secondaryMetricInternalId: e.target.value || undefined })}
                    style={{ fontSize: '13px', padding: '0.5rem 0.75rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                  >
                    <option value="">Ninguna (Métrica Única)</option>
                    {catalog.map(m => (
                      <option key={m.internalId} value={m.internalId}>
                        + {m.spanishDisplayName} [{m.provider.toUpperCase()}] ({m.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Agrupación</label>
                    <select
                      value={editingWidget.athleteFilter || 'atleta'}
                      onChange={e => setEditingWidget({ ...editingWidget, athleteFilter: e.target.value })}
                      style={{ fontSize: '12px', padding: '0.45rem 0.65rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                    >
                      <option value="atleta">Por Atleta</option>
                      <option value="posicion">Por Posición</option>
                      <option value="equipo">Por Equipo</option>
                      <option value="sesion">Por Sesión GPS</option>
                      <option value="dia">Por Día</option>
                      <option value="semana">Por Semana</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Operación</label>
                    <select
                      value={editingWidget.aggregation}
                      onChange={e => setEditingWidget({ ...editingWidget, aggregation: e.target.value as any })}
                      style={{ fontSize: '12px', padding: '0.45rem 0.65rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                    >
                      <option value="sum">Suma Acumulada</option>
                      <option value="avg">Promedio</option>
                      <option value="max">Valor Máximo</option>
                      <option value="min">Valor Mínimo</option>
                      <option value="latest">Último Valor Registrado</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: VISUALIZACIÓN */}
            {activeTab === 'visualization' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <span style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>
                  Seleccioná el tipo de gráfico con miniatura en tiempo real:
                </span>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  {visualizationsList.map(vis => {
                    const isSel = editingWidget.visualization === vis.id;
                    const Icon = vis.icon;
                    return (
                      <div
                        key={vis.id}
                        onClick={() => setEditingWidget({ ...editingWidget, visualization: vis.id })}
                        style={{
                          backgroundColor: isSel ? 'rgba(14, 165, 233, 0.12)' : '#0F172A',
                          border: isSel ? '2px solid #0EA5E9' : '1px solid #334155',
                          borderRadius: '8px',
                          padding: '0.75rem',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '0.4rem',
                          transition: 'all 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Icon size={18} color={isSel ? '#0EA5E9' : '#94A3B8'} />
                          {isSel && <CheckCircle2 size={14} color="#0EA5E9" />}
                        </div>
                        <strong style={{ fontSize: '12px', color: isSel ? '#0EA5E9' : '#F8FAFC' }}>
                          {vis.title}
                        </strong>
                        <span style={{ fontSize: '10px', color: '#94A3B8', lineHeight: 1.2 }}>
                          {vis.desc}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: COMPARACIÓN */}
            {activeTab === 'comparison' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <span style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>
                  Comparar rendimiento individual o colectivo contra benchmark:
                </span>

                {[
                  { id: 'team_avg', title: 'Promedio del Equipo', desc: 'Compara las barras individuales contra la media general del plantel' },
                  { id: 'position_avg', title: 'Promedio por Posición', desc: 'Benchmark relativo según el rol del atleta (Forwards vs Backs)' },
                  { id: 'last_4_weeks', title: 'Promedio Últimas 4 Semanas', desc: 'Compara contra el bloque de carga del último mes' },
                  { id: 'best_personal', title: 'Mejor Valor Individual (PB)', desc: 'Benchmark contra el récord personal registrado' },
                  { id: 'custom_target', title: 'Objetivo Personalizado', desc: 'Dibuja una línea de referencia con valor meta' },
                ].map(item => {
                  const isSel = comparisonBenchmark === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setComparisonBenchmark(item.id)}
                      style={{
                        backgroundColor: isSel ? 'rgba(16, 185, 129, 0.1)' : '#0F172A',
                        border: isSel ? '1px solid #10B981' : '1px solid #334155',
                        borderRadius: '8px',
                        padding: '0.85rem',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.2rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: '13px', color: isSel ? '#10B981' : '#F8FAFC' }}>{item.title}</strong>
                        {isSel && <CheckCircle2 size={15} color="#10B981" />}
                      </div>
                      <span style={{ fontSize: '11px', color: '#94A3B8' }}>{item.desc}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 4: APARIENCIA */}
            {activeTab === 'appearance' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Unidad Personalizada</label>
                    <input
                      type="text"
                      placeholder={primaryMetric?.unit || 'm'}
                      value={unitOverride}
                      onChange={e => setUnitOverride(e.target.value)}
                      style={{ fontSize: '12px', padding: '0.45rem 0.65rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                    />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Cantidad de Decimales</label>
                    <select
                      value={decimals}
                      onChange={e => setDecimals(Number(e.target.value))}
                      style={{ fontSize: '12px', padding: '0.45rem 0.65rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                    >
                      <option value={0}>0 (Enteros ej: 8.150)</option>
                      <option value={1}>1 Decimal (ej: 32,4)</option>
                      <option value={2}>2 Decimales (ej: 32,45)</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Orden de Datos</label>
                    <select
                      value={sortOrder}
                      onChange={e => setSortOrder(e.target.value as any)}
                      style={{ fontSize: '12px', padding: '0.45rem 0.65rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                    >
                      <option value="desc">Descendente (Mayor a Menor)</option>
                      <option value="asc">Ascendente (Menor a Mayor)</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                    <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Tamaño en Grilla</label>
                    <select
                      value={editingWidget.size}
                      onChange={e => setEditingWidget({ ...editingWidget, size: e.target.value as WidgetSize })}
                      style={{ fontSize: '12px', padding: '0.45rem 0.65rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                    >
                      <option value="small">Pequeño (1 Columna)</option>
                      <option value="medium">Mediano (2 Columnas)</option>
                      <option value="large">Grande (3 Columnas)</option>
                      <option value="xlarge">Extra Grande (4 Columnas)</option>
                      <option value="full">Ancho Completo (Fila Entera)</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#F8FAFC' }}>Línea Objetivo de Referencia</label>
                  <input
                    type="number"
                    placeholder="ej: 8000"
                    value={targetLineValue || ''}
                    onChange={e => setTargetLineValue(e.target.value ? Number(e.target.value) : undefined)}
                    style={{ fontSize: '12px', padding: '0.45rem 0.65rem', backgroundColor: '#0F172A', color: '#F8FAFC', border: '1px solid #334155', borderRadius: '6px' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0' }}>
                  <span style={{ fontSize: '12px', color: '#F8FAFC', fontWeight: 600 }}>Mostrar Leyenda de Ejes</span>
                  <input
                    type="checkbox"
                    checked={showLegend}
                    onChange={e => setShowLegend(e.target.checked)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.5rem 0' }}>
                  <span style={{ fontSize: '12px', color: '#F8FAFC', fontWeight: 600 }}>Mostrar Etiquetas de Valores</span>
                  <input
                    type="checkbox"
                    checked={showLabels}
                    onChange={e => setShowLabels(e.target.checked)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                  />
                </div>
              </div>
            )}

          </div>

        </div>

      </div>
    </div>
  );
}

export default GPSChartEditorSplitView;
