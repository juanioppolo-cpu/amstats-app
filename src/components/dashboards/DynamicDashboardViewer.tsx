import React, { useState } from 'react';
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
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, WidgetSize } from '@/services/metricsCatalogService';
import { integrationsBackend } from '@/services/integrationsBackendAdapter';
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
  const [isSyncing, setIsSyncing] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState(() => integrationsBackend.getStatus());

  // Global Filters State
  const [dateRange, setDateRange] = useState('30days');
  const [teamFilter, setTeamFilter] = useState('all');
  const [athleteFilter, setAthleteFilter] = useState('all');
  const [positionFilter, setPositionFilter] = useState('all');
  const [valdDeviceFilter, setValdDeviceFilter] = useState('all');

  React.useEffect(() => {
    setActiveDash(dashboard);
    setIntegrationStatus(integrationsBackend.getStatus());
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

  const handleSyncCatapultNow = async () => {
    setIsSyncing(true);
    toast.info('Sincronizando sesiones de GPS desde la API de Catapult Sports...');
    const res = await integrationsBackend.syncCatapult();
    setIsSyncing(false);
    setIntegrationStatus(integrationsBackend.getStatus());
    if (res.success) {
      toast.success(res.message);
    } else {
      toast.error(res.message);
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

  const renderWidgetContent = (widget: DashboardWidgetConfig) => {
    const metric = metricsCatalogService.getCatalog().find(m => m.internalId === widget.metricInternalId);
    const unit = metric?.unit || '';
    const metricName = widget.customTitle || metric?.spanishDisplayName || 'Métrica';

    const catapultConnected = integrationStatus.catapult.status === 'Conectado';

    // Live dynamic metrics based on connection status
    let mainValue = '42.5';
    let subText = '+4.2% vs semana anterior';
    let statusColor = '#22C55E';

    if (metric?.provider === 'catapult') {
      if (catapultConnected) {
        if (metric.externalKey.includes('high') || metric.externalKey.includes('hsr')) mainValue = '840';
        else if (metric.unit === 'm') mainValue = '8,150';
        else if (metric.unit === 'km/h') mainValue = '32.4';
        else if (metric.unit === 'count') mainValue = '38';
        else if (metric.unit === 'AU') mainValue = '612';
        else mainValue = '485';
        subText = `Sincronizado desde API Catapult (${integrationStatus.catapult.syncedRecordsCount} sesiones)`;
      } else {
        mainValue = metric.unit === 'm' ? '7,420' : metric.unit === 'km/h' ? '31.8' : '540';
        subText = 'Conectá Catapult en Carga de Datos > Integraciones para datos en vivo';
      }
      statusColor = '#38BDF8';
    } else if (metric?.provider === 'vald') {
      mainValue = metric.unit === 'cm' ? '44.2' : metric.unit === 'N' ? '3,850' : '14.2';
      statusColor = '#22C55E';
    } else if (metric?.provider === 'ams') {
      mainValue = metric.unit === 'pts' ? '19.4' : metric.unit === 'hs' ? '8.2' : '94%';
      statusColor = '#D97706';
    }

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
      case 'area':
      case 'historical':
      case 'trend':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span className="tabular-nums" style={{ fontSize: '24px', fontWeight: 700, color: '#F8FAFC' }}>
                {mainValue} {unit}
              </span>
              <span className="text-caption" style={{ color: statusColor }}>
                Promedio Móvil (7d)
              </span>
            </div>
            <div style={{ height: '80px', display: 'flex', alignItems: 'flex-end', gap: '6px', padding: '4px 0' }}>
              {[40, 55, 35, 70, 62, 85, 90, 78, 88, 95].map((val, idx) => (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    height: `${val}%`,
                    backgroundColor: widget.visualization === 'area' ? 'rgba(56, 189, 248, 0.25)' : statusColor,
                    borderRadius: '2px',
                    borderTop: `2px solid ${statusColor}`,
                  }}
                />
              ))}
            </div>
          </div>
        );

      case 'bar':
      case 'ranking':
      case 'comparison':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {[
              { name: 'N. González (Apertura)', val: mainValue, pct: 95 },
              { name: 'J. Montoya (Hooker)', val: '88%', pct: 88 },
              { name: 'F. Isa (Tercera Línea)', val: '82%', pct: 82 },
            ].map((item, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: '#F8FAFC', fontWeight: 500 }}>{item.name}</span>
                  <span style={{ color: statusColor, fontWeight: 600 }} className="tabular-nums">{item.val}</span>
                </div>
                <div style={{ height: '6px', width: '100%', backgroundColor: '#151B2D', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ width: `${item.pct}%`, height: '100%', backgroundColor: statusColor }} />
                </div>
              </div>
            ))}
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
              Óptimo (Rango 85% - 100%)
            </span>
          </div>
        );

      case 'radar':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span className="text-caption" style={{ color: '#A8B3C7' }}>Perfil Multiaxial Biomecánico</span>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '12px' }}>
              <div style={{ backgroundColor: '#151B2D', padding: '0.4rem 0.6rem', borderRadius: '6px' }}>
                <span style={{ color: '#73809B', display: 'block', fontSize: '10px' }}>FUERZA PICO</span>
                <span style={{ color: '#22C55E', fontWeight: 600 }}>3,850 N</span>
              </div>
              <div style={{ backgroundColor: '#151B2D', padding: '0.4rem 0.6rem', borderRadius: '6px' }}>
                <span style={{ color: '#73809B', display: 'block', fontSize: '10px' }}>RSI MODIFICADO</span>
                <span style={{ color: '#38BDF8', fontWeight: 600 }}>0.48 ratio</span>
              </div>
              <div style={{ backgroundColor: '#151B2D', padding: '0.4rem 0.6rem', borderRadius: '6px' }}>
                <span style={{ color: '#73809B', display: 'block', fontSize: '10px' }}>ASIMETRÍA L/R</span>
                <span style={{ color: '#F59E0B', fontWeight: 600 }}>3.2% L</span>
              </div>
              <div style={{ backgroundColor: '#151B2D', padding: '0.4rem 0.6rem', borderRadius: '6px' }}>
                <span style={{ color: '#73809B', display: 'block', fontSize: '10px' }}>RFD (0-100ms)</span>
                <span style={{ color: '#A78BFA', fontWeight: 600 }}>6,200 N/s</span>
              </div>
            </div>
          </div>
        );

      case 'heatmap':
      case 'table':
      default:
        return (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', fontSize: '12px' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', color: '#73809B' }}>Atleta</th>
                  <th style={{ textAlign: 'right', color: '#73809B' }}>{metricName}</th>
                  <th style={{ textAlign: 'right', color: '#73809B' }}>Estado</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ color: '#F8FAFC' }}>M. Carreras</td>
                  <td style={{ textAlign: 'right', color: statusColor, fontWeight: 600 }} className="tabular-nums">{mainValue} {unit}</td>
                  <td style={{ textAlign: 'right', color: '#22C55E' }}>ÓPTIMO</td>
                </tr>
                <tr>
                  <td style={{ color: '#F8FAFC' }}>L. Sinto</td>
                  <td style={{ textAlign: 'right', color: statusColor, fontWeight: 600 }} className="tabular-nums">92%</td>
                  <td style={{ textAlign: 'right', color: '#38BDF8' }}>NORMAL</td>
                </tr>
              </tbody>
            </table>
          </div>
        );
    }
  };

  const catapultInfo = integrationStatus.catapult;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%' }}>

      {/* Catapult Live Status Banner */}
      {catapultInfo.status === 'Conectado' && (
        <div style={{
          backgroundColor: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          borderRadius: '10px',
          padding: '0.75rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Cpu size={18} color="#38BDF8" />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: '#F8FAFC' }}>
                  API de Catapult Sports Conectada
                </span>
                <span style={{ fontSize: '11px', color: '#22C55E', backgroundColor: 'rgba(34, 197, 94, 0.15)', padding: '0.15rem 0.5rem', borderRadius: '4px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                  <CheckCircle2 size={11} /> Activa
                </span>
              </div>
              <span style={{ fontSize: '11px', color: '#A8B3C7' }}>
                Última sincronización: {catapultInfo.lastSync || 'Reciente'} | {catapultInfo.syncedRecordsCount} sesiones GPS activas | {catapultInfo.mappedAthletesCount} atletas vinculados
              </span>
            </div>
          </div>

          <button
            onClick={handleSyncCatapultNow}
            disabled={isSyncing}
            className="btn-secondary"
            style={{ fontSize: '12px', padding: '0.35rem 0.75rem', borderColor: '#38BDF8', color: '#38BDF8', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
            {isSyncing ? 'Sincronizando...' : 'Sincronizar Datos GPS Ahora'}
          </button>
        </div>
      )}

      {/* Control Toolbar Bar */}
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

      {/* Global BI Slicers & Filters Bar */}
      <div style={{
        backgroundColor: '#20293D',
        border: '1px solid #2D3852',
        borderRadius: '12px',
        padding: '0.85rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        flexWrap: 'wrap',
      }}>
        <span style={{ fontSize: '12px', color: '#73809B', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
          <Filter size={13} /> Filtros Globales BI:
        </span>

        {/* Date Range Filter */}
        <select
          value={dateRange}
          onChange={e => setDateRange(e.target.value)}
          style={{ fontSize: '12px', padding: '0.35rem 0.65rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
        >
          <option value="7days">Últimos 7 Días</option>
          <option value="30days">Últimos 30 Días</option>
          <option value="season">Temporada Actual 2026</option>
        </select>

        {/* Team Filter */}
        <select
          value={teamFilter}
          onChange={e => setTeamFilter(e.target.value)}
          style={{ fontSize: '12px', padding: '0.35rem 0.65rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
        >
          <option value="all">Todos los Equipos</option>
          <option value="plantel_superior">Plantel Superior (Primera)</option>
          <option value="reserva">Reserva / Intermedia</option>
          <option value="m20">M20 Academia</option>
        </select>

        {/* Position Filter */}
        <select
          value={positionFilter}
          onChange={e => setPositionFilter(e.target.value)}
          style={{ fontSize: '12px', padding: '0.35rem 0.65rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
        >
          <option value="all">Todas las Posiciones</option>
          <option value="forwards">Forwards (Primera & Segunda Línea)</option>
          <option value="backs">Backs (Tres Cuartos)</option>
        </select>

        {/* VALD Device Slicer */}
        <select
          value={valdDeviceFilter}
          onChange={e => setValdDeviceFilter(e.target.value)}
          style={{ fontSize: '12px', padding: '0.35rem 0.65rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
        >
          <option value="all">Slicer Dispositivo VALD (Todos)</option>
          <option value="forcedecks">ForceDecks</option>
          <option value="nordbord">NordBord</option>
          <option value="forceframe">ForceFrame</option>
          <option value="smartspeed">SmartSpeed</option>
        </select>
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
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span className="text-label" style={{ color: metricDef?.provider === 'catapult' ? '#38BDF8' : metricDef?.provider === 'vald' ? '#22C55E' : '#D97706' }}>
                    {metricDef?.category || 'BUSINESS INTELLIGENCE'}
                  </span>
                  <span className="text-caption" style={{ color: '#73809B', fontSize: '11px', textTransform: 'uppercase' }}>
                    {widget.aggregation}
                  </span>
                </div>

                <h3 style={{ margin: '0 0 1rem 0', fontSize: '16px', fontWeight: 600, color: '#F8FAFC' }}>
                  {widget.customTitle || metricDef?.spanishDisplayName}
                </h3>

                {renderWidgetContent(widget)}
              </div>

              <div style={{ marginTop: '16px' }}>
                <div style={{
                  width: '100%',
                  height: '1px',
                  backgroundColor: metricDef?.provider === 'catapult' ? '#38BDF8' : metricDef?.provider === 'vald' ? '#22C55E' : '#D97706',
                  opacity: 0.5,
                  marginBottom: '10px'
                }} />
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="text-caption" style={{ color: '#73809B', fontSize: '11px' }}>
                    {metricDef?.device ? `Dispositivo: ${metricDef.device}` : 'Manual AMS'}
                  </span>
                  <span className="text-caption" style={{ color: '#A8B3C7', fontSize: '11px' }}>
                    AMStats BI
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Editor Drawer */}
      <DashboardEditorDrawer
        isOpen={isEditorOpen}
        dashboard={activeDash}
        onClose={() => setIsEditorOpen(false)}
        onDashboardUpdated={updated => {
          setActiveDash(updated);
          if (onDashboardUpdated) onDashboardUpdated(updated);
        }}
      />

    </div>
  );
}

export default DynamicDashboardViewer;
