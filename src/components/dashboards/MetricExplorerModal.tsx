import { useState, useMemo } from 'react';
import { Search, Star, Cpu, Activity, Database, Check, RefreshCw, X, Filter } from 'lucide-react';
import { metricsCatalogService } from '@/services/metricsCatalogService';
import type { MetricDefinition, ProviderType } from '@/services/metricsCatalogService';

interface MetricExplorerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMetric: (metric: MetricDefinition) => void;
}

export function MetricExplorerModal({ isOpen, onClose, onSelectMetric }: MetricExplorerModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<ProviderType | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDevice, setSelectedDevice] = useState<string>('all');
  const [selectedTest, setSelectedTest] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'all' | 'favorites'>('all');

  const providers = useMemo(() => metricsCatalogService.getProviders(), []);
  const categories = useMemo(() => metricsCatalogService.getCategories(), []);
  const devices = useMemo(() => metricsCatalogService.getDevices(), []);
  const tests = useMemo(() => metricsCatalogService.getTests(), []);

  const metrics = useMemo(() => {
    return metricsCatalogService.getCatalog({
      search: searchQuery,
      provider: selectedProvider,
      category: selectedCategory,
      device: selectedDevice,
      testType: selectedTest,
      onlyFavorites: activeTab === 'favorites',
    });
  }, [searchQuery, selectedProvider, selectedCategory, selectedDevice, selectedTest, activeTab]);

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
      backgroundColor: 'rgba(9, 13, 22, 0.8)',
      backdropFilter: 'blur(4px)',
      zIndex: 1100,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '900px',
        maxHeight: '85vh',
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
            <h2 className="text-h2" style={{ margin: 0, fontSize: '18px' }}>
              Explorador de Catálogo de Métricas BI
            </h2>
            <span className="text-caption" style={{ color: '#A8B3C7' }}>
              Catálogo centralizado de métricas descubiertas dinámicamente desde Catapult, VALD y AMS.
            </span>
          </div>

          <button onClick={onClose} className="btn-ghost" style={{ padding: '0.4rem', color: '#A8B3C7' }}>
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>

        {/* Filters & Search Controls Bar */}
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
                placeholder="Buscar métrica (ej. Salto CMJ, Distancia HSR, Vmax, Player Load)..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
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
                Todas las métricas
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

          {/* Filter Dropdowns */}
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: '#73809B', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Filter size={12} /> Filtros:
            </span>

            {/* Provider Filter */}
            <select
              value={selectedProvider}
              onChange={e => setSelectedProvider(e.target.value as any)}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todos los Proveedores</option>
              {providers.map(p => (
                <option key={p.id} value={p.id}>{p.name} ({p.count})</option>
              ))}
            </select>

            {/* Category Filter */}
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todas las Categorías</option>
              {categories.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Device Filter */}
            <select
              value={selectedDevice}
              onChange={e => setSelectedDevice(e.target.value)}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todos los Dispositivos</option>
              {devices.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            {/* Test Filter */}
            <select
              value={selectedTest}
              onChange={e => setSelectedTest(e.target.value)}
              style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
            >
              <option value="all">Todos los Tests / Evaluaciones</option>
              {tests.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Metrics Results List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.5rem' }}>
          {metrics.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {metrics.map(metric => (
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
                      {metric.device && (
                        <span style={{ fontSize: '11px', color: '#A8B3C7', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.15rem 0.4rem', borderRadius: '4px', border: '1px solid #2D3852' }}>
                          {metric.device}
                        </span>
                      )}
                      {metric.testType && (
                        <span style={{ fontSize: '11px', color: '#73809B' }}>
                          • {metric.testType}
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
            </div>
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
