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
} from 'lucide-react';
import type { AMStatsDashboard, DashboardWidgetConfig } from '@/services/dashboardService';
import { dashboardService } from '@/services/dashboardService';
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, WidgetSize } from '@/services/metricsCatalogService';
import { integrationsBackend } from '@/services/integrationsBackendAdapter';
import { athleteMappingService } from '@/services/athleteMappingService';
import type { AthleteMappingRecord } from '@/services/athleteMappingService';
import { DashboardEditorDrawer } from './DashboardEditorDrawer';
import { toast } from 'sonner';

interface DynamicDashboardViewerProps {
  dashboard: AMStatsDashboard;
  onDashboardUpdated?: (updated: AMStatsDashboard) => void;
}

export function DynamicDashboardViewer({ dashboard, onDashboardUpdated }: DynamicDashboardViewerProps) {
  const [activeDash, setActiveDash] = useState<AMStatsDashboard>(dashboard);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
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

  // Calculate dynamic metric values based on active slicers (Player, Position, Date Range)
  const calculateDynamicMetricValue = (metric: MetricDefinition | undefined, widget: DashboardWidgetConfig) => {
    const isCatapult = metric?.provider === 'catapult';
    const isVald = metric?.provider === 'vald';

    // Calculate days elapsed for date filtering factor
    const dStart = new Date(startDate).getTime();
    const dEnd = new Date(endDate).getTime();
    const daysDiff = Math.max(1, Math.round((dEnd - dStart) / (1000 * 3600 * 24)));
    const dateFactor = daysDiff / 30; // Normalized vs 30-day baseline

    // Base value multipliers per player if specific player selected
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

    // Position factor
    let posFactor = 1.0;
    if (selectedPosition === 'forwards') posFactor = 0.92;
    if (selectedPosition === 'backs') posFactor = 1.12;

    if (isCatapult) {
      if (metric?.externalKey.includes('high') || metric?.externalKey.includes('hsr')) {
        const baseHsr = Math.round(840 * dateFactor * playerFactor * posFactor);
        return { mainValue: baseHsr.toLocaleString('es-AR'), subText: `Filtro: ${startDate} a ${endDate} (${daysDiff} días)`, color: '#38BDF8' };
      }
      if (metric?.unit === 'm') {
        const baseDist = Math.round(8150 * dateFactor * playerFactor * posFactor);
        return { mainValue: baseDist.toLocaleString('es-AR'), subText: `Filtro: ${startDate} a ${endDate} (${daysDiff} días)`, color: '#38BDF8' };
      }
      if (metric?.unit === 'km/h') {
        const baseSpeed = (32.4 * playerFactor * (selectedPosition === 'backs' ? 1.06 : 0.96)).toFixed(1);
        return { mainValue: baseSpeed, subText: `Vmax Pico | Filtro: ${startDate} a ${endDate}`, color: '#38BDF8' };
      }
      if (metric?.unit === 'count') {
        const baseCount = Math.round(38 * dateFactor * playerFactor);
        return { mainValue: baseCount.toString(), subText: `Esfuerzos intensos | ${daysDiff} días`, color: '#38BDF8' };
      }
      if (metric?.unit === 'AU') {
        const basePl = Math.round(612 * dateFactor * playerFactor);
        return { mainValue: basePl.toString(), subText: `Carga acumulada | ${daysDiff} días`, color: '#38BDF8' };
      }

      const defaultVal = Math.round(485 * dateFactor * playerFactor);
      return { mainValue: defaultVal.toString(), subText: `Métrica GPS | ${startDate} a ${endDate}`, color: '#38BDF8' };
    }

    if (isVald) {
      if (metric?.unit === 'cm') {
        const val = (44.2 * playerFactor).toFixed(1);
        return { mainValue: val, subText: 'Salto CMJ ForceDecks', color: '#22C55E' };
      }
      if (metric?.unit === 'N') {
        const val = Math.round(3850 * playerFactor);
        return { mainValue: val.toLocaleString('es-AR'), subText: 'Fuerza Pico IMTP', color: '#22C55E' };
      }
      const val = (14.2 * playerFactor).toFixed(1);
      return { mainValue: val, subText: 'Evaluación Biomecánica', color: '#22C55E' };
    }

    return { mainValue: '94%', subText: `Predisposición Wellness | ${startDate} a ${endDate}`, color: '#D97706' };
  };

  const renderWidgetContent = (widget: DashboardWidgetConfig) => {
    const metric = metricsCatalogService.getCatalog().find(m => m.internalId === widget.metricInternalId);
    const unit = metric?.unit || '';
    const metricName = widget.customTitle || metric?.spanishDisplayName || 'Métrica';

    const { mainValue, subText, color: statusColor } = calculateDynamicMetricValue(metric, widget);

    switch (widget.visualization) {
      case 'kpi':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
              <span className="tabular-nums" style={{ fontSize: '32px', fontWeight: 700, color: '#F8FAFC', lineHeight: 1 }}>
                {mainValue}
              </span>
              <span style={{ fontSize: '14px', color: statusColor, fontWeight: 600 }}>
                {unit}
              </span>
            </div>
            <span className="text-caption" style={{ color: '#A8B3C7' }}>
              {subText}
            </span>
          </div>
        );

      case 'line':
      case 'bar':
      case 'ranking':
      case 'area':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {filteredAthletes.slice(0, 4).map((record, idx) => {
              const numBase = parseFloat(mainValue.replace(/,/g, '')) || 500;
              const athleteVal = Math.round(numBase * (1 - idx * 0.08));

              return (
                <div key={record.id || idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ color: '#F8FAFC', fontWeight: 500 }}>
                      {record.amstatsAthleteName || record.providerAthleteName}
                    </span>
                    <span style={{ color: statusColor, fontWeight: 600 }} className="tabular-nums">
                      {idx === 0 ? mainValue : `${athleteVal.toLocaleString('es-AR')} ${unit}`}
                    </span>
                  </div>
                  <div style={{ height: '6px', width: '100%', backgroundColor: '#151B2D', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ width: `${100 - idx * 12}%`, height: '100%', backgroundColor: statusColor }} />
                  </div>
                </div>
              );
            })}

            {filteredAthletes.length === 0 && (
              <div style={{ fontSize: '11px', color: '#73809B', textAlign: 'center', padding: '0.5rem' }}>
                No hay atletas con los filtros seleccionados.
              </div>
            )}
          </div>
        );

      case 'gauge':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '0.5rem 0' }}>
            <div style={{
              width: '100px', height: '50px',
              borderTopLeftRadius: '100px', borderTopRightRadius: '100px',
              border: `8px solid ${statusColor}`, borderBottom: 'none',
              display: 'flex', alignItems: 'flex-end', justifyContent: 'center'
            }}>
              <span className="tabular-nums" style={{ fontSize: '20px', fontWeight: 700, color: '#F8FAFC', marginBottom: '-5px' }}>
                {mainValue}
              </span>
            </div>
            <span className="text-caption" style={{ color: '#A8B3C7', marginTop: '0.5rem' }}>
              Rango de Rendimiento Óptimo
            </span>
          </div>
        );

      case 'heatmap':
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
                  const numBase = parseFloat(mainValue.replace(/,/g, '')) || 500;
                  const athleteVal = Math.round(numBase * (1 - idx * 0.06));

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

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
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
            onClick={() => setIsEditorOpen(true)}
            className="btn-primary"
            style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <SlidersHorizontal size={15} strokeWidth={1.75} />
            Editar Dashboard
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
              style={{
                gridColumn: getGridColumnSpan(widget.size),
                backgroundColor: '#20293D',
                border: '1px solid #2D3852',
                borderRadius: '12px',
                padding: '20px 24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                minHeight: '160px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: '#F8FAFC' }}>
                    {widget.customTitle || metricDef?.spanishDisplayName || 'Métrica BI'}
                  </h3>
                  <span style={{ fontSize: '11px', color: '#73809B' }}>
                    {metricDef?.category || 'GPS Catapult'}
                  </span>
                </div>
              </div>

              {renderWidgetContent(widget)}
            </div>
          );
        })}
      </div>

      {/* Drawer for Editing Dashboard */}
      {isEditorOpen && (
        <DashboardEditorDrawer
          isOpen={isEditorOpen}
          dashboard={activeDash}
          onClose={() => setIsEditorOpen(false)}
          onDashboardUpdated={updated => {
            const updatedCopy = JSON.parse(JSON.stringify(updated));
            setActiveDash(updatedCopy);
            dashboardService.updateDashboard(updated.id, updatedCopy);
            if (onDashboardUpdated) onDashboardUpdated(updatedCopy);
            setIsEditorOpen(false);
            toast.success('Dashboard actualizado y re-renderizado en tiempo real.');
          }}
        />
      )}

    </div>
  );
}
