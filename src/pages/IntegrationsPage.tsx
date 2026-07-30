import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, Activity, RefreshCw, ChevronRight, Settings, Clock, CheckCircle2, AlertTriangle, ShieldX } from 'lucide-react';
import { integrationsService } from '@/services/integrationsService';
import type { ConnectionStatus, SyncLogEntry } from '@/services/integrationsBackendAdapter';
import { IntegrationDrawer } from '@/components/integrations/IntegrationDrawer';
import { CatapultDebugConsoleModal } from '@/components/integrations/CatapultDebugConsoleModal';
import { Terminal } from 'lucide-react';

export function IntegrationsPage() {
  const navigate = useNavigate();

  const [statusState, setStatusState] = useState<any>(null);
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);
  const [activeDrawerProvider, setActiveDrawerProvider] = useState<'catapult' | 'vald' | null>(null);
  const [isDebugConsoleOpen, setIsDebugConsoleOpen] = useState(false);

  useEffect(() => {
    fetchIntegrationsData();
  }, []);

  const fetchIntegrationsData = async () => {
    const st = await integrationsService.getStatus();
    const lg = await integrationsService.getLogs();
    setStatusState(st);
    setLogs(lg);
  };

  const getStatusBadge = (status: ConnectionStatus) => {
    switch (status) {
      case 'Conectado':
        return (
          <span style={{
            fontSize: '12px', fontWeight: 500, color: '#22C55E',
            backgroundColor: 'rgba(34, 197, 94, 0.1)', padding: '0.2rem 0.6rem',
            borderRadius: '4px', border: '1px solid rgba(34, 197, 94, 0.2)',
            display: 'inline-flex', alignItems: 'center', gap: '0.3rem'
          }}>
            <CheckCircle2 size={13} strokeWidth={1.75} /> Conectado
          </span>
        );
      case 'Verificando':
        return (
          <span style={{
            fontSize: '12px', fontWeight: 500, color: '#38BDF8',
            backgroundColor: 'rgba(56, 189, 248, 0.1)', padding: '0.2rem 0.6rem',
            borderRadius: '4px', border: '1px solid rgba(56, 189, 248, 0.2)',
            display: 'inline-flex', alignItems: 'center', gap: '0.3rem'
          }}>
            <RefreshCw size={13} strokeWidth={1.75} className="animate-spin" /> Verificando
          </span>
        );
      case 'Error de autenticación':
      case 'Token vencido':
      case 'Error de sincronización':
        return (
          <span style={{
            fontSize: '12px', fontWeight: 500, color: '#EF4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)', padding: '0.2rem 0.6rem',
            borderRadius: '4px', border: '1px solid rgba(239, 68, 68, 0.2)',
            display: 'inline-flex', alignItems: 'center', gap: '0.3rem'
          }}>
            <AlertTriangle size={13} strokeWidth={1.75} /> {status}
          </span>
        );
      case 'Desconectado':
      default:
        return (
          <span style={{
            fontSize: '12px', fontWeight: 500, color: '#73809B',
            backgroundColor: 'rgba(255, 255, 255, 0.04)', padding: '0.2rem 0.6rem',
            borderRadius: '4px', border: '1px solid #2D3852',
            display: 'inline-flex', alignItems: 'center', gap: '0.3rem'
          }}>
            <ShieldX size={13} strokeWidth={1.75} /> Desconectado
          </span>
        );
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '1280px', margin: '0 auto' }}>
      
      {/* Breadcrumb Navigation: Carga de datos → Integraciones → Catapult / VALD */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '13px' }}>
        <button
          onClick={() => navigate('/data-entry')}
          className="btn-ghost"
          style={{ padding: 0, color: '#A8B3C7' }}
        >
          Carga de datos
        </button>
        <ChevronRight size={14} strokeWidth={1.75} color="#73809B" />
        <span style={{ color: '#F8FAFC', fontWeight: 500 }}>Integraciones</span>
        <ChevronRight size={14} strokeWidth={1.75} color="#73809B" />
        <span style={{ color: '#73809B' }}>Catapult / VALD</span>
      </div>

      {/* Header */}
      <div>
        <h1 className="text-h1" style={{ margin: 0 }}>
          Integraciones
        </h1>
        <span className="text-secondary" style={{ color: '#A8B3C7', marginTop: '0.25rem', display: 'block' }}>
          Conexiones directas de sincronización con proveedores externos de GPS y Fuerza.
        </span>
      </div>

      {/* 2 Integration Cards ONLY: Catapult & VALD */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '1.25rem',
      }} className="responsive-two-column-grid">

        {/* 1. CATAPULT SPORTS */}
        <div style={{
          backgroundColor: '#20293D',
          border: '1px solid #2D3852',
          borderRadius: '12px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '200px',
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <Cpu size={24} strokeWidth={1.75} color="#38BDF8" />
              <span className="text-label" style={{ color: '#38BDF8' }}>
                INTEGRACIONES
              </span>
            </div>

            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#F8FAFC', lineHeight: 1.3 }}>
              Catapult Sports
            </h3>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="text-caption" style={{ color: '#73809B' }}>Estado:</span>
                {getStatusBadge(statusState?.catapult.status || 'Desconectado')}
              </div>

              <div className="text-caption" style={{ color: '#A8B3C7', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={13} strokeWidth={1.75} color="#73809B" />
                <span>
                  Última sincronización:{' '}
                  <strong style={{ color: '#F8FAFC' }}>
                    {statusState?.catapult.lastSync || 'Nunca'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '20px' }}>
            <div style={{ width: '100%', height: '1px', backgroundColor: '#38BDF8', opacity: 0.5, marginBottom: '14px' }} />
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="text-caption" style={{ color: '#73809B' }}>
                {statusState?.catapult.syncedRecordsCount || 0} registros sincronizados
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  onClick={() => setIsDebugConsoleOpen(true)}
                  className="btn-ghost"
                  style={{ fontSize: '12px', padding: '0.4rem 0.65rem', display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#38BDF8', border: '1px dashed #38BDF8' }}
                >
                  <Terminal size={14} /> Consola Debug (Dev)
                </button>
                <button
                  onClick={() => setActiveDrawerProvider('catapult')}
                  className="btn-secondary"
                  style={{ fontSize: '13px', padding: '0.4rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#38BDF8', borderColor: '#38BDF8' }}
                >
                  Mapeo de Atletas
                </button>
                <button
                  onClick={() => setActiveDrawerProvider('catapult')}
                  className="btn-secondary"
                  style={{ fontSize: '13px', padding: '0.4rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Settings size={14} strokeWidth={1.75} />
                  Configurar
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 2. VALD PERFORMANCE */}
        <div style={{
          backgroundColor: '#20293D',
          border: '1px solid #2D3852',
          borderRadius: '12px',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '200px',
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <Activity size={24} strokeWidth={1.75} color="#22C55E" />
              <span className="text-label" style={{ color: '#22C55E' }}>
                INTEGRACIONES
              </span>
            </div>

            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600, color: '#F8FAFC', lineHeight: 1.3 }}>
              VALD Performance
            </h3>

            <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="text-caption" style={{ color: '#73809B' }}>Estado:</span>
                {getStatusBadge(statusState?.vald.status || 'Desconectado')}
              </div>

              <div className="text-caption" style={{ color: '#A8B3C7', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Clock size={13} strokeWidth={1.75} color="#73809B" />
                <span>
                  Última sincronización:{' '}
                  <strong style={{ color: '#F8FAFC' }}>
                    {statusState?.vald.lastSync || 'Nunca'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '20px' }}>
            <div style={{ width: '100%', height: '1px', backgroundColor: '#22C55E', opacity: 0.5, marginBottom: '14px' }} />
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="text-caption" style={{ color: '#73809B' }}>
                {statusState?.vald.syncedRecordsCount || 0} registros sincronizados
              </span>
              <button
                onClick={() => setActiveDrawerProvider('vald')}
                className="btn-secondary"
                style={{ fontSize: '13px', padding: '0.4rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Settings size={14} strokeWidth={1.75} />
                Configurar
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* SYNCHRONIZATION AUDIT LOGS TABLE */}
      <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 className="text-card-title" style={{ margin: 0 }}>
              Registro de sincronización & auditoría
            </h3>
            <span className="text-caption" style={{ color: '#73809B' }}>
              Historial de peticiones API, pruebas de conexión y sincronizaciones
            </span>
          </div>

          <button
            onClick={fetchIntegrationsData}
            className="btn-ghost"
            style={{ fontSize: '12px', display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#A8B3C7' }}
          >
            <RefreshCw size={13} strokeWidth={1.75} />
            Actualizar registros
          </button>
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Proveedor</th>
                <th>Fecha y Hora</th>
                <th>Acción</th>
                <th>Mensaje de Consola</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {logs.length > 0 ? (
                logs.slice(0, 8).map(log => (
                  <tr key={log.id}>
                    <td style={{ fontWeight: 500, color: log.provider === 'catapult' ? '#38BDF8' : '#22C55E' }}>
                      {log.provider === 'catapult' ? 'Catapult Sports' : 'VALD Performance'}
                    </td>
                    <td className="text-caption tabular-nums" style={{ color: '#A8B3C7' }}>
                      {new Date(log.timestamp).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td style={{ textTransform: 'uppercase', fontSize: '11px', fontWeight: 500, color: '#F8FAFC' }}>
                      {log.type}
                    </td>
                    <td style={{ color: '#e2e8f0', fontSize: '13px' }}>
                      {log.message}
                    </td>
                    <td>
                      <span style={{
                        fontSize: '11px', fontWeight: 500,
                        color: log.status === 'success' ? '#22C55E' : log.status === 'error' ? '#EF4444' : '#FBBF24'
                      }}>
                        {log.status.toUpperCase()}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: '#73809B', padding: '1.5rem' }}>
                    Sin eventos de sincronización registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right-Side Configuration Drawer */}
      <IntegrationDrawer
        isOpen={!!activeDrawerProvider}
        provider={activeDrawerProvider}
        onClose={() => setActiveDrawerProvider(null)}
        onStateChange={fetchIntegrationsData}
      />

      {/* Dev Mode Debug Console Modal */}
      <CatapultDebugConsoleModal
        isOpen={isDebugConsoleOpen}
        onClose={() => setIsDebugConsoleOpen(false)}
      />

    </div>
  );
}

export default IntegrationsPage;
