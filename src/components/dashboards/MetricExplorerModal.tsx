import React, { useState, useMemo } from 'react';
import {
  Search, Star, Cpu, Activity, Database, Check, RefreshCw, X, Filter,
  Sparkles, Terminal, Info, ChevronDown, ChevronUp
} from 'lucide-react';
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, ProviderType } from '@/services/metricsCatalogService';
import { catapultDiscoveryEngine } from '@/services/catapultDiscoveryEngine';
import type { DiscoveryDiagnostics } from '@/services/catapultDiscoveryEngine';
import { toast } from 'sonner';

interface MetricExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMetric: (metric: MetricDefinition) => void;
}

export function MetricExplorerModal({ isOpen, onClose, onSelectMetric }: MetricExplorerModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<ProviderType | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedUnit, setSelectedUnit] = useState<string>('all');
  const [selectedDevice, setSelectedDevice] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all');

  const [diagnostics, setDiagnostics] = useState<DiscoveryDiagnostics>(() => catapultDiscoveryEngine.getDiagnostics());
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Pagination for UI rendering (starts at page 1, user can load more or scroll without limiting catalog size)
  const [displayLimit, setDisplayLimit] = useState(50);

  const providers = useMemo(() => metricsCatalogService.getProviders(), []);
  const categories = useMemo(() => metricsCatalogService.getCategories(), []);
  const devices = useMemo(() => metricsCatalogService.getDevices(), []);

  // Compute all units in catalog
  const units = useMemo(() => {
    const set = new Set<string>();
    metricsCatalogService.getCatalog().forEach(m => {
      if (m.unit) set.add(m.unit);
    });
    return Array.from(set);
  }, []);

  const catapultCount = useMemo(() => {
    return metricsCatalogService.getCatalog().filter(m => m.provider === 'catapult').length;
  }, [diagnostics]);

  const totalCatalogCount = useMemo(() => {
    return metricsCatalogService.getCatalog().length;
  }, [diagnostics]);

  const allFilteredMetrics = useMemo(() => {
    let list = metricsCatalogService.getCatalog({
      search: searchQuery,
      provider: selectedProvider,
      category: selectedCategory,
      device: selectedDevice,
      onlyFavorites: activeTab === 'favorites',
    });

    if (selectedUnit && selectedUnit !== 'all') {
      list = list.filter(m => m.unit === selectedUnit);
    }

    return list;
  }, [searchQuery, selectedProvider, selectedCategory, selectedDevice, selectedUnit, activeTab, diagnostics]);

  // Displayed slice for performance, with "Cargar más" / auto-scroll
  const displayedMetrics = useMemo(() => {
    return allFilteredMetrics.slice(0, displayLimit);
  }, [allFilteredMetrics, displayLimit]);

  const handleRefreshCatapult = () => {
    setIsRefreshing(true);
    toast.info('Re-ejecutando descubrimiento completo de la API de Catapult Sports...');

    setTimeout(() => {
      const diag = catapultDiscoveryEngine.runDiscovery();
      setDiagnostics(diag);
      setIsRefreshing(false);
      toast.success(`Catapult actualizado: ${diag.metricsRegistered} métricas disponibles en el catálogo.`);
    }, 600);
  };

  const [favTrigger, setFavTrigger] = useState(0);
  const handleToggleFavorite = (e: React.MouseEvent, internalId: string) => {
    e.stopPropagation();
    metricsCatalogService.toggleFavorite(internalId);
    setFavTrigger(prev => prev + 1);
  };

  const getProviderBadge = (provider: ProviderType) => {
    switch (provider) {
      case 'catapult':
        return (
          <span style={{
            fontSize: '11px', fontWeight: 600, color: '#38BDF8',
            backgroundColor: 'rgba(56, 189, 248, 0.1)', padding: '0.2rem 0.5rem',
            borderRadius: '4px', border: '1px solid rgba(56, 189, 248, 0.2)',
            display: 'inline-flex', alignItems: 'center', gap: '0.25rem'
          }}>
            <Cpu size={12} strokeWidth={1.75} /> CATAPULT
          </span>
        );
      case 'vald':
        return (
          <span style={{
            fontSize: '11px', fontWeight: 600, color: '#22C55E',
            backgroundColor: 'rgba(34, 197, 94, 0.1)', padding: '0.2rem 0.5rem',
            borderRadius: '4px', border: '1px solid rgba(34, 197, 94, 0.2)',
            display: 'inline-flex', alignItems: 'center', gap: '0.25rem'
          }}>
            <Activity size={12} strokeWidth={1.75} /> VALD
          </span>
        );
      case 'ams':
      default:
        return (
          <span style={{
            fontSize: '11px', fontWeight: 600, color: '#D97706',
            backgroundColor: 'rgba(217, 119, 6, 0.1)', padding: '0.2rem 0.5rem',
            borderRadius: '4px', border: '1px solid rgba(217, 119, 6, 0.2)',
            display: 'inline-flex', alignItems: 'center', gap: '0.25rem'
          }}>
            <Database size={12} strokeWidth={1.75} /> MANUAL AMS
          </span>
        );
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(9, 13, 22, 0.85)',
      backdropFilter: 'blur(4px)',
      zIndex: 1100,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '960px',
        maxHeight: '90vh',
        backgroundColor: '#151B2D',
        border: '1px solid #2D3852',
        borderRadius: '12px',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
        overflow: 'hidden',
      }}>
        {/* Modal Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #2D3852',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#1C2438',
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <h2 className="text-h2" style={{ margin: 0, fontSize: '18px' }}>
                Explorador de Catálogo de Métricas BI
              </h2>
              {/* Dynamic Count Badge */}
              <span style={{
                fontSize: '12px', fontWeight: 600, color: '#38BDF8',
                backgroundColor: 'rgba(56, 189, 248, 0.1)', padding: '0.2rem 0.65rem',
                borderRadius: '12px', border: '1px solid rgba(56, 189, 248, 0.2)'
              }}>
                Catapult · {catapultCount} métricas disponibles
              </span>
            </div>
            <span className="text-caption" style={{ color: '#A8B3C7', marginTop: '0.2rem', display: 'block' }}>
              Descubrimiento sin límites en tiempo real desde APIs conectadas. Total en catálogo: {totalCatalogCount} métricas.
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {/* Refresh Button */}
            <button
              onClick={handleRefreshCatapult}
              disabled={isRefreshing}
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '0.4rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <RefreshCw size={13} strokeWidth={1.75} className={isRefreshing ? 'animate-spin' : ''} />
              Actualizar métricas de Catapult
            </button>

            <button onClick={onClose} className="btn-ghost" style={{ padding: '0.4rem', color: '#A8B3C7' }}>
              <X size={20} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Development Diagnostics Drawer Toggle */}
        <div style={{ backgroundColor: '#121827', borderBottom: '1px solid #2D3852', padding: '0.5rem 1.5rem' }}>
          <button
            onClick={() => setShowDiagnostics(!showDiagnostics)}
            className="btn-ghost"
            style={{ fontSize: '11px', color: '#A8B3C7', display: 'flex', alignItems: 'center', gap: '0.35rem', padding: 0 }}
          >
            <Terminal size={13} color="#38BDF8" />
            <span>Diagnóstico de Descubrimiento API (Dev Mode)</span>
            {showDiagnostics ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>

          {showDiagnostics && (
            <div style={{
              marginTop: '0.5rem',
              backgroundColor: '#151B2D',
              border: '1px solid #2D3852',
              borderRadius: '6px',
              padding: '0.75rem',
              fontSize: '11px',
              fontFamily: 'monospace',
              color: '#A8B3C7',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.3rem',
            }}>
              <div>• Campos recibidos de Catapult: <strong style={{ color: '#F8FAFC' }}>{diagnostics.fieldsReceived}</strong></div>
              <div>• Campos numéricos detectados: <strong style={{ color: '#22C55E' }}>{diagnostics.numericFieldsDetected}</strong></div>
              <div>• Métricas registradas en catálogo: <strong style={{ color: '#38BDF8' }}>{diagnostics.metricsRegistered}</strong></div>
              <div>• Campos ignorados (no numéricos): <strong style={{ color: '#FBBF24' }}>{diagnostics.metricsIgnored}</strong></div>
              <div>• Páginas API procesadas: <strong style={{ color: '#F8FAFC' }}>{diagnostics.pagesProcessed}</strong></div>
              <div>• Recursos inspeccionados: <span style={{ color: '#A8B3C7' }}>{diagnostics.resourcesInspected.join(', ')}</span></div>
              <div>• Último descubrimiento: <span style={{ color: '#A8B3C7' }}>{new Date(diagnostics.lastDiscoveryDate).toLocaleString('es-AR')}</span></div>

              {diagnostics.ignoredDetails.length > 0 && (
                <div style={{ marginTop: '0.4rem', paddingTop: '0.4rem', borderTop: '1px solid #2D3852' }}>
                  <span style={{ color: '#FBBF24', fontWeight: 600 }}>Detalle de campos omitidos por tipo de datos:</span>
                  {diagnostics.ignoredDetails.map((item, i) => (
                    <div key={i} style={{ color: '#73809B' }}>
                      - <code style={{ color: '#F8FAFC' }}>{item.field}</code>: {item.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Filters & Search Bar */}
        <div style={{
          padding: '1rem 1.5rem',
          borderBottom: '1px solid #2D3852',
          backgroundColor: '#20293D',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}>
          {/* Search Box & Tabs */}
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
              <Search size={16} strokeWidth={1.75} color="#73809B" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
              <input
                type="text"
                placeholder="Buscar métrica entre las 146+ registradas (ej. HSR, Vmax, Player Load, Decelerations)..."
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  setDisplayLimit(50);
                }}
                style={{
                  width: '100%',
                  paddingLeft: '36px',
                  backgroundColor: '#151B2D',
                  border: '1px solid #2D3852',
                  borderRadius: '6px',
                  color: '#F8FAFC',
                  fontSize: '13px',
                  height: '38px',
                }}
              />
            </div>

            <div style={{ display: 'flex', backgroundColor: '#151B2D', borderRadius: '6px', padding: '2px', border: '1px solid #2D3852' }}>
              <button
                onClick={() => setActiveTab('all')}
                style={{
                  padding: '0.4rem 0.85rem',
                  fontSize: '12px',
                  fontWeight: 500,
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: activeTab === 'all' ? '#20293D' : 'transparent',
                  color: activeTab === 'all' ? '#F8FAFC' : '#73809B',
                  cursor: 'pointer',
                }}
              >
                Todas ({allFilteredMetrics.length})
              </button>
              <button
                onClick={() => setActiveTab('favorites')}
                style={{
                  padding: '0.4rem 0.85rem',
                  fontSize: '12px',
                  fontWeight: 500,
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: activeTab === 'favorites' ? '#20293D' : 'transparent',
                  color: activeTab === 'favorites' ? '#F59E0B' : '#73809B',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                }}
              >
                <Star size={13} fill={activeTab === 'favorites' ? '#F59E0B' : 'none'} color="#F59E0B" />
                Favoritas
              </button>
            </div>
          </div>

          {/* Filter Selectors */}
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: '#73809B', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Filter size={12} /> Filtros:
            </span>

            <select
              value={selectedProvider}
              onChange={e => { setSelectedProvider(e.target.value as any); setDisplayLimit(50); }}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todos los Proveedores</option>
              {providers.map(p => (
                <option key={p.id} value={p.id}>{p.name} ({p.count})</option>
              ))}
            </select>

            <select
              value={selectedCategory}
              onChange={e => { setSelectedCategory(e.target.value); setDisplayLimit(50); }}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todas las Categorías</option>
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={selectedUnit}
              onChange={e => { setSelectedUnit(e.target.value); setDisplayLimit(50); }}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todas las Unidades</option>
              {units.map(u => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>

            <select
              value={selectedDevice}
              onChange={e => { setSelectedDevice(e.target.value); setDisplayLimit(50); }}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todos los Dispositivos</option>
              {devices.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Results List (No fixed limit on catalog size) */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {displayedMetrics.length > 0 ? (
            <>
              {displayedMetrics.map(metric => (
                <div
                  key={metric.internalId}
                  onClick={() => onSelectMetric(metric)}
                  style={{
                    backgroundColor: '#1C2438',
                    border: '1px solid #2D3852',
                    borderRadius: '8px',
                    padding: '0.85rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    transition: 'background-color 150ms ease, border-color 150ms ease',
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.backgroundColor = '#27324A';
                    e.currentTarget.style.borderColor = '#38BDF8';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.backgroundColor = '#1C2438';
                    e.currentTarget.style.borderColor = '#2D3852';
                  }}
                >
                  <div style={{ flex: 1, paddingRight: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.3rem' }}>
                      {getProviderBadge(metric.provider)}
                      <span style={{ fontSize: '11px', color: '#A8B3C7', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid #2D3852' }}>
                        {metric.category}
                      </span>
                      {metric.subcategory && (
                        <span style={{ fontSize: '11px', color: '#73809B' }}>
                          • {metric.subcategory}
                        </span>
                      )}
                    </div>

                    <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 600, color: '#F8FAFC' }}>
                      {metric.spanishDisplayName}
                    </h4>

                    <span style={{ fontSize: '12px', color: '#73809B', marginTop: '0.15rem', display: 'block' }}>
                      Clave externa: <code style={{ color: '#A8B3C7' }}>{metric.externalKey}</code> | {metric.description}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <span style={{
                      fontSize: '13px', fontWeight: 600, color: '#38BDF8',
                      backgroundColor: 'rgba(56, 189, 248, 0.08)', padding: '0.3rem 0.6rem', borderRadius: '6px'
                    }}>
                      {metric.unit}
                    </span>

                    <button
                      onClick={e => handleToggleFavorite(e, metric.internalId)}
                      className="btn-ghost"
                      style={{ padding: '0.4rem', color: metric.isFavorite ? '#F59E0B' : '#73809B' }}
                      title="Marcar como favorita"
                    >
                      <Star size={18} fill={metric.isFavorite ? '#F59E0B' : 'none'} />
                    </button>

                    <button
                      onClick={() => onSelectMetric(metric)}
                      className="btn-primary"
                      style={{ fontSize: '12px', padding: '0.4rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      <Check size={14} strokeWidth={2} />
                      Seleccionar
                    </button>
                  </div>
                </div>
              ))}

              {/* Load More Button if remaining */}
              {allFilteredMetrics.length > displayedMetrics.length && (
                <button
                  onClick={() => setDisplayLimit(prev => prev + 50)}
                  className="btn-secondary"
                  style={{ width: '100%', marginTop: '0.5rem', padding: '0.6rem', color: '#38BDF8', borderColor: '#38BDF8' }}
                >
                  Cargar más métricas ({allFilteredMetrics.length - displayedMetrics.length} restantes)
                </button>
              )}
            </>
          ) : (
            <div style={{ padding: '3rem 1rem', textAlign: 'center', color: '#73809B' }}>
              No se encontraron métricas con los filtros seleccionados.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MetricExplorerModal;
