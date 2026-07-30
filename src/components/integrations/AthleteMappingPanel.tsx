import React, { useState, useEffect, useMemo } from 'react';
import {
  Users,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Link,
  Unlink,
  UserPlus,
  ShieldAlert,
  Sparkles,
  Terminal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { athleteMappingService } from '@/services/athleteMappingService';
import type { AthleteMappingRecord, SyncApiDiagnostics } from '@/services/athleteMappingService';
import { toast } from 'sonner';

interface AthleteMappingPanelProps {
  provider: 'catapult' | 'vald' | string;
  amstatsAthletes: any[];
}

export function AthleteMappingPanel({ provider, amstatsAthletes }: AthleteMappingPanelProps) {
  const [mappings, setMappings] = useState<AthleteMappingRecord[]>([]);
  const [diagnostics, setDiagnostics] = useState<SyncApiDiagnostics | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [isSyncing, setIsSyncing] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(true);

  const loadMappingsData = () => {
    const list = athleteMappingService.getMappings(provider);
    const diag = athleteMappingService.getDiagnostics(provider);
    setMappings(list);
    setDiagnostics(diag);
  };

  useEffect(() => {
    loadMappingsData();
  }, [provider]);

  const handleSyncAthletes = async () => {
    setIsSyncing(true);
    setErrorMessage(null);
    toast.info(`Consultando API de ${provider.toUpperCase()} y ejecutando algoritmo de coincidencia...`);

    const res = await athleteMappingService.syncProviderAthletes(provider, amstatsAthletes);
    setIsSyncing(false);
    loadMappingsData();

    if (!res.success) {
      setErrorMessage(res.errorMessage || 'No fue posible obtener los atletas del proveedor.');
      toast.error('Error de sincronización con la API de ' + provider.toUpperCase());
    } else {
      toast.success(
        `Sincronización finalizada: ${res.autoLinkedCount} vinculados automáticamente, ${res.pendingReviewCount} en revisión.`
      );
    }
  };

  const handleApproveLink = (record: AthleteMappingRecord) => {
    if (!record.amstatsAthleteId || !record.amstatsAthleteName) {
      toast.error('No hay una sugerencia de atleta AMStats seleccionada.');
      return;
    }
    athleteMappingService.manualLink(record.id, record.amstatsAthleteId, record.amstatsAthleteName);
    loadMappingsData();
  };

  const handleManualSelect = (record: AthleteMappingRecord, amId: string) => {
    if (!amId) return;
    const found = amstatsAthletes.find(a => a.id === amId);
    if (found) {
      athleteMappingService.manualLink(record.id, found.id, found.full_name);
      loadMappingsData();
    }
  };

  const handleUnlink = (record: AthleteMappingRecord) => {
    athleteMappingService.unlink(record.id);
    loadMappingsData();
  };

  // KPIs Computation
  const kpis = useMemo(() => {
    const total = mappings.length;
    const autoLinked = mappings.filter(m => m.syncStatus === 'auto_linked' || m.syncStatus === 'manual_linked').length;
    const pending = mappings.filter(m => m.syncStatus === 'pending_review').length;
    const unlinked = mappings.filter(m => m.syncStatus === 'unlinked').length;

    return { total, autoLinked, pending, unlinked };
  }, [mappings]);

  const filteredMappings = useMemo(() => {
    return mappings.filter(m => {
      const matchesSearch =
        m.providerAthleteName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (m.amstatsAthleteName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (m.providerAthleteEmail || '').toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = filterStatus === 'all' ? true : m.syncStatus === filterStatus;
      return matchesSearch && matchesStatus;
    });
  }, [mappings, searchTerm, filterStatus]);

  const getConfidenceBadge = (score: number) => {
    if (score >= 85) {
      return (
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#22C55E', backgroundColor: 'rgba(34, 197, 94, 0.12)', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(34, 197, 94, 0.25)' }}>
          💚 {score}% Alta
        </span>
      );
    }
    if (score >= 50) {
      return (
        <span style={{ fontSize: '11px', fontWeight: 700, color: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.12)', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(245, 158, 11, 0.25)' }}>
          💛 {score}% Media
        </span>
      );
    }
    return (
      <span style={{ fontSize: '11px', fontWeight: 700, color: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.12)', padding: '0.2rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(239, 68, 68, 0.25)' }}>
        🔴 {score}% Sin Vincular
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'auto_linked':
        return <span style={{ fontSize: '11px', color: '#22C55E', fontWeight: 600 }}>Vinculado Automático</span>;
      case 'manual_linked':
        return <span style={{ fontSize: '11px', color: '#38BDF8', fontWeight: 600 }}>Vinculado Manual</span>;
      case 'pending_review':
        return <span style={{ fontSize: '11px', color: '#F59E0B', fontWeight: 600 }}>Revisión Pendiente</span>;
      case 'unlinked':
      default:
        return <span style={{ fontSize: '11px', color: '#73809B', fontWeight: 600 }}>Sin Vincular</span>;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', color: '#F8FAFC' }}>
      
      {/* Header Bar & Sync Action */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        backgroundColor: '#1C2438',
        border: '1px solid #2D3852',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
      }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#F8FAFC', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Link size={20} color={provider === 'catapult' ? '#38BDF8' : '#22C55E'} />
            Mapeo de Atletas ({provider.toUpperCase()})
          </h3>
          <span style={{ fontSize: '12px', color: '#A8B3C7', marginTop: '0.2rem', display: 'block' }}>
            Vinculación directa de identidades entre {provider.toUpperCase()} y la base de atletas de AMStats.
          </span>
        </div>

        <button
          onClick={handleSyncAthletes}
          disabled={isSyncing}
          className="btn-primary"
          style={{ fontSize: '13px', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: provider === 'catapult' ? '#38BDF8' : '#22C55E', borderColor: provider === 'catapult' ? '#38BDF8' : '#22C55E' }}
        >
          <Sparkles size={16} className={isSyncing ? 'animate-spin' : ''} />
          {isSyncing ? 'Sincronizando Atletas...' : 'Sincronizar Atletas'}
        </button>
      </div>

      {/* Error Alert Box */}
      {errorMessage && (
        <div style={{
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <AlertTriangle size={20} color="#EF4444" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#EF4444' }}>
                Error de Obtención de Atletas
              </h4>
              <p style={{ margin: '0.25rem 0 0', fontSize: '12px', color: '#F8FAFC' }}>
                {errorMessage}
              </p>
              {diagnostics && (
                <div style={{ fontSize: '11px', color: '#A8B3C7', marginTop: '0.4rem', fontFamily: 'monospace' }}>
                  Endpoint: {diagnostics.endpointUsed} | Status: {diagnostics.httpStatus} | Org ID: {diagnostics.organizationId}
                </div>
              )}
            </div>
          </div>

          <button
            onClick={handleSyncAthletes}
            disabled={isSyncing}
            className="btn-secondary"
            style={{ fontSize: '12px', padding: '0.4rem 0.85rem', borderColor: '#EF4444', color: '#EF4444', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
            Reintentar sincronización
          </button>
        </div>
      )}

      {/* Diagnostics Drawer Banner */}
      {diagnostics && (
        <div style={{ backgroundColor: '#151B2D', border: '1px solid #2D3852', borderRadius: '10px', overflow: 'hidden' }}>
          <button
            onClick={() => setShowDiagnostics(!showDiagnostics)}
            style={{
              width: '100%',
              padding: '0.65rem 1rem',
              backgroundColor: '#1C2438',
              border: 'none',
              color: '#A8B3C7',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Terminal size={14} color="#38BDF8" /> Diagnóstico de API Server ({provider.toUpperCase()})
            </span>
            {showDiagnostics ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>

          {showDiagnostics && (
            <div style={{ padding: '0.85rem 1rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', fontSize: '11px' }}>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>ORGANIZATION ID:</span>
                <span style={{ color: '#F8FAFC', fontWeight: 600, fontFamily: 'monospace' }}>{diagnostics.organizationId}</span>
              </div>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>API BASE URL / REGIÓN:</span>
                <span style={{ color: '#F8FAFC', fontWeight: 600, fontFamily: 'monospace' }}>{diagnostics.apiUrl} ({diagnostics.region})</span>
              </div>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>ENDPOINT UTILIZADO:</span>
                <span style={{ color: '#38BDF8', fontWeight: 600, fontFamily: 'monospace' }}>{diagnostics.endpointUsed}</span>
              </div>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>ESTADO HTTP DE RESPUESTA:</span>
                <span style={{ color: String(diagnostics.httpStatus).includes('200') ? '#22C55E' : '#EF4444', fontWeight: 700 }}>{diagnostics.httpStatus}</span>
              </div>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>ATLETAS DEVUELTOS POR CATAPULT:</span>
                <span style={{ color: '#F8FAFC', fontWeight: 700 }}>{diagnostics.athletesReturned}</span>
              </div>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>REGISTROS MOCK DETECTADOS:</span>
                <span style={{ color: diagnostics.mockRecordsDetected === 0 ? '#22C55E' : '#EF4444', fontWeight: 700 }}>{diagnostics.mockRecordsDetected}</span>
              </div>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>TOKEN DE ACCESO:</span>
                <span style={{ color: '#A8B3C7', fontFamily: 'monospace' }}>{diagnostics.maskedToken}</span>
              </div>
              <div>
                <span style={{ color: '#73809B', display: 'block' }}>ÚLTIMA SINCRONIZACIÓN:</span>
                <span style={{ color: '#A8B3C7' }}>{new Date(diagnostics.lastSyncDate).toLocaleTimeString()}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
        <div style={{ backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '10px', padding: '1rem' }}>
          <span style={{ fontSize: '11px', color: '#73809B', fontWeight: 600, textTransform: 'uppercase' }}>Atletas Proveedor</span>
          <div style={{ fontSize: '24px', fontWeight: 800, marginTop: '0.2rem' }}>{kpis.total}</div>
        </div>

        <div style={{ backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '10px', padding: '1rem' }}>
          <span style={{ fontSize: '11px', color: '#22C55E', fontWeight: 600, textTransform: 'uppercase' }}>Vinculados</span>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#22C55E', marginTop: '0.2rem' }}>{kpis.autoLinked}</div>
        </div>

        <div style={{ backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '10px', padding: '1rem' }}>
          <span style={{ fontSize: '11px', color: '#F59E0B', fontWeight: 600, textTransform: 'uppercase' }}>En Revisión</span>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#F59E0B', marginTop: '0.2rem' }}>{kpis.pending}</div>
        </div>

        <div style={{ backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '10px', padding: '1rem' }}>
          <span style={{ fontSize: '11px', color: '#73809B', fontWeight: 600, textTransform: 'uppercase' }}>Sin Vincular</span>
          <div style={{ fontSize: '24px', fontWeight: 800, color: '#73809B', marginTop: '0.2rem' }}>{kpis.unlinked}</div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        backgroundColor: '#20293D',
        border: '1px solid #2D3852',
        borderRadius: '10px',
        padding: '0.75rem 1rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '220px' }}>
          <Search size={14} color="#73809B" />
          <input
            type="text"
            placeholder="Buscar por nombre de atleta o email..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              backgroundColor: 'transparent',
              border: 'none',
              color: '#F8FAFC',
              fontSize: '12px',
              outline: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '12px', color: '#73809B', fontWeight: 600 }}>Estado:</span>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            style={{ fontSize: '12px', padding: '0.3rem 0.6rem', backgroundColor: '#151B2D', color: '#F8FAFC', border: '1px solid #2D3852', borderRadius: '6px' }}
          >
            <option value="all">Todos los Estados</option>
            <option value="auto_linked">Vinculados Automáticos</option>
            <option value="manual_linked">Vinculados Manuales</option>
            <option value="pending_review">Revisión Pendiente</option>
            <option value="unlinked">Sin Vincular</option>
          </select>
        </div>
      </div>

      {/* Mapping Table */}
      <div style={{ overflowX: 'auto', backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '12px' }}>
        <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #2D3852', backgroundColor: '#151B2D', color: '#73809B', textAlign: 'left' }}>
              <th style={{ padding: '0.75rem 1rem' }}>Atleta {provider.toUpperCase()}</th>
              <th style={{ padding: '0.75rem 1rem' }}>Atleta AMStats Vinculado / Sugerido</th>
              <th style={{ padding: '0.75rem 1rem' }}>Confianza & Criterio</th>
              <th style={{ padding: '0.75rem 1rem' }}>Estado</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredMappings.length > 0 ? (
              filteredMappings.map(record => (
                <tr key={record.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  {/* Provider Athlete */}
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <div style={{ fontWeight: 600, color: '#F8FAFC' }}>{record.providerAthleteName}</div>
                    <div style={{ fontSize: '11px', color: '#73809B', fontFamily: 'monospace' }}>
                      ID: {record.providerAthleteId} {record.providerAthleteEmail ? `| ${record.providerAthleteEmail}` : ''}
                    </div>
                  </td>

                  {/* AMStats Athlete Link or Suggestion */}
                  <td style={{ padding: '0.75rem 1rem' }}>
                    {record.amstatsAthleteName ? (
                      <div style={{ fontWeight: 600, color: '#38BDF8', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <CheckCircle2 size={13} color="#22C55E" />
                        {record.amstatsAthleteName}
                      </div>
                    ) : (
                      <select
                        onChange={e => handleManualSelect(record, e.target.value)}
                        defaultValue=""
                        style={{ fontSize: '11px', padding: '0.3rem 0.5rem', backgroundColor: '#151B2D', color: '#A8B3C7', border: '1px solid #2D3852', borderRadius: '6px', maxWidth: '220px' }}
                      >
                        <option value="" disabled>Seleccionar atleta de AMStats...</option>
                        {amstatsAthletes.map(a => (
                          <option key={a.id} value={a.id}>{a.full_name} ({a.position || a.sport})</option>
                        ))}
                      </select>
                    )}
                  </td>

                  {/* Confidence & Reasoning */}
                  <td style={{ padding: '0.75rem 1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                      {getConfidenceBadge(record.confidenceScore)}
                      <span style={{ fontSize: '10px', color: '#73809B' }}>{record.matchReason}</span>
                    </div>
                  </td>

                  {/* Status */}
                  <td style={{ padding: '0.75rem 1rem' }}>
                    {getStatusBadge(record.syncStatus)}
                  </td>

                  {/* Actions */}
                  <td style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.4rem' }}>
                      {record.syncStatus === 'pending_review' && record.amstatsAthleteId && (
                        <button
                          onClick={() => handleApproveLink(record)}
                          className="btn-primary"
                          style={{ fontSize: '11px', padding: '0.25rem 0.6rem', backgroundColor: '#22C55E', borderColor: '#22C55E' }}
                        >
                          Aprobar
                        </button>
                      )}

                      {(record.syncStatus === 'auto_linked' || record.syncStatus === 'manual_linked') ? (
                        <button
                          onClick={() => handleUnlink(record)}
                          className="btn-ghost"
                          style={{ fontSize: '11px', padding: '0.25rem 0.5rem', color: '#EF4444' }}
                        >
                          <Unlink size={13} /> Desvincular
                        </button>
                      ) : (
                        <select
                          onChange={e => handleManualSelect(record, e.target.value)}
                          defaultValue=""
                          style={{ fontSize: '11px', padding: '0.25rem 0.5rem', backgroundColor: '#151B2D', color: '#38BDF8', border: '1px solid #38BDF8', borderRadius: '4px' }}
                        >
                          <option value="" disabled>Vincular a...</option>
                          {amstatsAthletes.map(a => (
                            <option key={a.id} value={a.id}>{a.full_name}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: '2rem', color: '#73809B' }}>
                  {mappings.length === 0
                    ? `Hacé clic en "Sincronizar Atletas" para consultar la lista de ${provider.toUpperCase()} y ejecutar el mapeo de la API en vivo.`
                    : 'No se encontraron atletas mapeados con los filtros seleccionados.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

    </div>
  );
}
