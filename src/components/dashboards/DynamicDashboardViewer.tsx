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
import { dashboardService } from '@/services/dashboardService';
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, WidgetSize, VisualizationType } from '@/services/metricsCatalogService';
import { integrationsBackend } from '@/services/integrationsBackendAdapter';
import { athleteMappingService } from '@/services/athleteMappingService';
import type { AthleteMappingRecord } from '@/services/athleteMappingService';
import { GPSChartEditorSplitView, GPS_PRESETS, CustomSportsTooltip, formatNumberLocal, getBarFillByThreshold, ChartSkeleton } from './GPSChartEditorSplitView';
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
      return { numericValue: val, mainValue: formatNumberLocal(val), unit: metric?.unit || 'm', subText: `Filtro: ${startDate} a ${endDate} (${daysDiff} días)`, color: '#0EA5E9' };
    }
    if (metricId.includes('velocity') || metricId.includes('speed') || metricId.includes('vmax')) {
      const valNum = Number((32.4 * playerFactor * (selectedPosition === 'backs' ? 1.06 : 0.96)).toFixed(1));
      return { numericValue: valNum, mainValue: formatNumberLocal(valNum, 1), unit: metric?.unit || 'km/h', subText: `Vmax Pico | ${startDate} a ${endDate}`, color: '#10B981' };
    }
    if (metricId.includes('accelerations') || metricId.includes('decelerations')) {
      const val = Math.round(42 * dateFactor * playerFactor);
      return { numericValue: val, mainValue: formatNumberLocal(val), unit: metric?.unit || 'count', subText: `Esfuerzos intensos | ${daysDiff} días`, color: '#0EA5E9' };
    }
    if (metricId.includes('player_load') || metricId.includes('load')) {
      const val = Math.round(640 * dateFactor * playerFactor);
      return { numericValue: val, mainValue: formatNumberLocal(val), unit: metric?.unit || 'AU', subText: `Carga acumulada | ${daysDiff} días`, color: '#10B981' };
    }
    if (metricId.includes('jump_height') || metricId.includes('cmj')) {
      const valNum = Number((44.2 * playerFactor).toFixed(1));
      return { numericValue: valNum, mainValue: formatNumberLocal(valNum, 1), unit: metric?.unit || 'cm', subText: 'Salto CMJ ForceDecks', color: '#F59E0B' };
    }
    if (metricId.includes('force') || metricId.includes('imtp')) {
      const val = Math.round(3850 * playerFactor);
      return { numericValue: val, mainValue: formatNumberLocal(val), unit: metric?.unit || 'N', subText: 'Fuerza Pico IMTP', color: '#A78BFA' };
    }

    const defaultVal = Math.round(485 * dateFactor * playerFactor);
    return { numericValue: defaultVal, mainValue: formatNumberLocal(defaultVal), unit: metric?.unit || 'pts', subText: `Métrica BI | ${startDate} a ${endDate}`, color: '#0EA5E9' };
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

  // Render individual visualization using Recharts Professional Sports Components
  const renderWidgetContent = (widget: DashboardWidgetConfig) => {
    const catalog = metricsCatalogService.getCatalog();
    const metricDef = catalog.find(m => m.internalId === widget.metricInternalId);
    const secMetricDef = widget.secondaryMetricInternalId ? catalog.find(m => m.internalId === widget.secondaryMetricInternalId) : undefined;
    
    const { numericValue, mainValue, unit, subText, color: statusColor } = calculateDynamicMetricValue(metricDef, widget);

    // Build athlete dataset for Recharts
    const rawList = filteredAthletes.length > 0 ? filteredAthletes : [
      { id: '1', amstatsAthleteName: 'Facundo Isa', providerAthleteName: 'Facundo Isa' },
      { id: '2', amstatsAthleteName: 'Mateo Carreras', providerAthleteName: 'Mateo Carreras' },
      { id: '3', amstatsAthleteName: 'Julian Montoya', providerAthleteName: 'Julian Montoya' },
      { id: '4', amstatsAthleteName: 'Nicolás González', providerAthleteName: 'Nicolás González' },
      { id: '5', amstatsAthleteName: 'Lucio Sinto', providerAthleteName: 'Lucio Sinto' },
    ];

    const secNum = secMetricDef ? calculateDynamicMetricValue(secMetricDef, widget).numericValue : 0;
    const secUnit = secMetricDef?.unit || '';

    const chartData = rawList.map((ath, idx) => {
      const name = ath.amstatsAthleteName || ath.providerAthleteName;
      const numRatio = (1 - idx * 0.08);
      const val1 = Math.round(numericValue * numRatio);
      const val2 = secMetricDef ? Number((secNum * (1 - idx * 0.06)).toFixed(1)) : 0;

      return {
        athlete: name,
        shortName: name.split(' ')[0],
        value: val1,
        secondaryValue: val2,
        teamAvg: Math.round(numericValue * 0.9),
      };
    });

    const athleteCount = chartData.length;
    const computedMaxBarSize = athleteCount <= 6 ? 48 : athleteCount <= 15 ? 32 : 20;

    // Auto-switch to horizontal bars for >15 athletes
    const effectiveVisualization: VisualizationType = (athleteCount > 15 && widget.visualization === 'bar') ? 'ranking' : widget.visualization;

    // DUAL-AXIS COMBO CHART (Distance Bars on Left Y-Axis vs Speed Line on Right Y-Axis)
    if (secMetricDef || effectiveVisualization === 'comparison') {
      return (
        <div style={{ width: '100%', height: '220px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 15, right: 30, left: 10, bottom: 20 }} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
              <YAxis yAxisId="left" stroke="#0EA5E9" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v)} ${unit}`} />
              <YAxis yAxisId="right" orientation="right" stroke="#10B981" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v)} ${secUnit}`} />
              <Tooltip content={<CustomSportsTooltip primaryUnit={unit} secondaryUnit={secUnit} />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <ReferenceLine yAxisId="left" y={chartData[0]?.teamAvg} stroke="#F59E0B" strokeDasharray="6 3" strokeWidth={1.5} />
              <Bar yAxisId="left" dataKey="value" name={metricDef?.spanishDisplayName || 'Distancia'} radius={[6, 6, 0, 0]} maxBarSize={computedMaxBarSize} isAnimationActive={true} animationDuration={600} animationEasing="ease-out">
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getBarFillByThreshold(entry.value, entry.teamAvg)} />
                ))}
              </Bar>
              <Line yAxisId="right" type="monotone" dataKey="secondaryValue" name={secMetricDef?.spanishDisplayName || 'Velocidad'} stroke="#10B981" strokeWidth={2} dot={{ r: 3, fill: '#0F172A', stroke: '#10B981', strokeWidth: 1.5 }} activeDot={{ r: 6, fill: '#0F172A', stroke: '#10B981', strokeWidth: 2 }} isAnimationActive={true} animationDuration={800} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      );
    }

    switch (effectiveVisualization) {
      case 'kpi':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
              <span className="tabular-nums" style={{ fontSize: '36px', fontWeight: 800, color: '#0EA5E9', lineHeight: 1 }}>
                {mainValue}
              </span>
              <span style={{ fontSize: '15px', color: '#94A3B8', fontWeight: 600 }}>
                {unit}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '11px', color: '#10B981', backgroundColor: 'rgba(16, 185, 129, 0.15)', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
                ▲ +4.8% vs promedio del equipo
              </span>
              <span className="text-caption" style={{ color: '#94A3B8', fontSize: '11px' }}>
                {subText}
              </span>
            </div>
            {/* Sparkline 7-day trend */}
            <div style={{ width: '100%', height: '32px', marginTop: '0.25rem' }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData.map((d, i) => ({ day: i + 1, v: d.value * (0.92 + Math.random() * 0.16) }))} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                  <Area type="monotone" dataKey="v" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.1} strokeWidth={1.5} dot={false} isAnimationActive={true} animationDuration={800} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        );

      case 'bar':
        return (
          <div style={{ width: '100%', height: '200px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 15, right: 20, left: 10, bottom: 20 }} barCategoryGap="20%">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v)} ${unit}`} />
                <Tooltip content={<CustomSportsTooltip primaryUnit={unit} />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <ReferenceLine y={chartData[0]?.teamAvg} stroke="#F59E0B" strokeDasharray="6 3" strokeWidth={1.5} />
                <Bar dataKey="value" name={metricDef?.spanishDisplayName} radius={[6, 6, 0, 0]} maxBarSize={computedMaxBarSize} isAnimationActive={true} animationDuration={600} animationEasing="ease-out">
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={getBarFillByThreshold(entry.value, entry.teamAvg)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'ranking':
        return (
          <div style={{ width: '100%', height: '220px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 10, right: 30, left: 50, bottom: 10 }} barCategoryGap="20%">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                <XAxis type="number" stroke="#94A3B8" fontSize={11} tickFormatter={v => `${formatNumberLocal(v)} ${unit}`} />
                <YAxis type="category" dataKey="athlete" stroke="#F8FAFC" fontSize={11} tickLine={false} width={130} />
                <Tooltip content={<CustomSportsTooltip primaryUnit={unit} />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Bar dataKey="value" name={metricDef?.spanishDisplayName} radius={[0, 6, 6, 0]} maxBarSize={32} isAnimationActive={true} animationDuration={600}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={getBarFillByThreshold(entry.value, entry.teamAvg)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'line':
        return (
          <div style={{ width: '100%', height: '200px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 15, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v)} ${unit}`} />
                <Tooltip content={<CustomSportsTooltip primaryUnit={unit} />} cursor={{ stroke: 'rgba(255,255,255,0.1)' }} />
                <ReferenceLine y={chartData[0]?.teamAvg} stroke="#F59E0B" strokeDasharray="6 3" strokeWidth={1.5} />
                <Line type="monotone" dataKey="value" name={metricDef?.spanishDisplayName} stroke="#0EA5E9" strokeWidth={2} dot={{ r: 3, fill: '#0F172A', stroke: '#0EA5E9', strokeWidth: 1.5 }} activeDot={{ r: 6, fill: '#0F172A', stroke: '#0EA5E9', strokeWidth: 2 }} isAnimationActive={true} animationDuration={800} animationEasing="ease-out" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        );

      case 'area':
        return (
          <div style={{ width: '100%', height: '200px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 15, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} tickFormatter={v => `${formatNumberLocal(v)} ${unit}`} />
                <Tooltip content={<CustomSportsTooltip primaryUnit={unit} />} cursor={{ stroke: 'rgba(255,255,255,0.1)' }} />
                <ReferenceLine y={chartData[0]?.teamAvg} stroke="#F59E0B" strokeDasharray="6 3" strokeWidth={1.5} />
                <Area type="monotone" dataKey="value" name={metricDef?.spanishDisplayName} stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.15} strokeWidth={2} isAnimationActive={true} animationDuration={800} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        );

      case 'scatter':
        return (
          <div style={{ width: '100%', height: '200px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 15, right: 30, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis type="number" dataKey="value" name={metricDef?.spanishDisplayName} stroke="#0EA5E9" fontSize={11} tickFormatter={v => `${formatNumberLocal(v)} ${unit}`} />
                <YAxis type="number" dataKey="secondaryValue" name={(secMetricDef as any)?.spanishDisplayName} stroke="#10B981" fontSize={11} tickFormatter={v => `${formatNumberLocal(v)} ${secUnit}`} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<CustomSportsTooltip primaryUnit={unit} secondaryUnit={secUnit} />} />
                <Scatter name="Atletas" data={chartData} fill="#0EA5E9" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        );

      case 'radar':
        return (
          <div style={{ width: '100%', height: '200px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={chartData}>
                <PolarGrid stroke="rgba(255,255,255,0.08)" />
                <PolarAngleAxis dataKey="athlete" stroke="#94A3B8" fontSize={11} />
                <PolarRadiusAxis stroke="#475569" fontSize={10} />
                <Radar name={metricDef?.spanishDisplayName} dataKey="value" stroke="#0EA5E9" fill="#0EA5E9" fillOpacity={0.3} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        );

      case 'table':
      default:
        return (
          <div style={{ overflowX: 'auto', maxHeight: '200px' }}>
            <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #334155', color: '#94A3B8', textAlign: 'left' }}>
                  <th style={{ padding: '0.4rem 0.5rem' }}>Atleta</th>
                  <th style={{ padding: '0.4rem 0.5rem', textAlign: 'right' }}>{metricDef?.spanishDisplayName || 'Distancia'} ({unit})</th>
                </tr>
              </thead>
              <tbody>
                {chartData.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '0.4rem 0.5rem', color: '#F8FAFC', fontWeight: 600 }}>
                      {row.athlete}
                    </td>
                    <td style={{ padding: '0.4rem 0.5rem', textAlign: 'right', color: '#0EA5E9', fontWeight: 700 }} className="tabular-nums">
                      {formatNumberLocal(row.value)}
                    </td>
                  </tr>
                ))}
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
              color: '#0EA5E9',
              border: '1px solid #0EA5E9',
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
            <Sparkles size={15} strokeWidth={1.75} color="#0EA5E9" className={isDiscovering ? 'animate-spin' : ''} />
            {isDiscovering ? 'Descubriendo...' : 'Descubrir métricas API'}
          </button>

          <button
            onClick={handleCreateNewWidget}
            className="btn-primary"
            style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#0EA5E9', color: '#0F172A', fontWeight: 700 }}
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
          <Filter size={14} color="#0EA5E9" /> Filtros BI Dashboard:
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
          <Calendar size={14} color="#0EA5E9" />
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
                minHeight: '220px',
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
                    style={{ background: 'none', border: 'none', color: '#0EA5E9', cursor: 'pointer', padding: '0.2rem' }}
                  >
                    <Edit3 size={13} />
                  </button>

                  <button
                    onClick={() => handleDuplicateWidget(widget)}
                    title="Duplicar Gráfico"
                    style={{ background: 'none', border: 'none', color: '#10B981', cursor: 'pointer', padding: '0.2rem' }}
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

              {/* Threshold color legend for bar-type widgets */}
              {(widget.visualization === 'bar' || widget.visualization === 'ranking' || widget.visualization === 'comparison') && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.04)', marginTop: '0.25rem' }}>
                  {[
                    { color: '#0EA5E9', label: 'Óptimo' },
                    { color: '#F59E0B', label: 'Bajo promedio' },
                    { color: '#94A3B8', label: 'Muy bajo' },
                    { color: '#F43F5E', label: 'Sobrecarga' },
                  ].map((item) => (
                    <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '10px', color: '#64748B' }}>
                      <span style={{ width: '8px', height: '8px', borderRadius: '2px', backgroundColor: item.color, display: 'inline-block' }} />
                      {item.label}
                    </div>
                  ))}
                  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '10px', color: '#F59E0B' }}>
                    <span style={{ width: '16px', height: '0', borderTop: '2px dashed #F59E0B', display: 'inline-block' }} />
                    Prom. Equipo
                  </div>
                </div>
              )}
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
