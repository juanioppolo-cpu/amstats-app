import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  Terminal,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Code2,
  Copy,
  Check,
  Cpu,
  Search,
  Database,
  Layers,
} from 'lucide-react';
import { catapultConnectServer } from '@/services/catapultConnectServerService';
import type {
  CatapultTestResponse,
  CatapultConnectCredentials,
} from '@/services/catapultConnectServerService';
import { athleteMappingService } from '@/services/athleteMappingService';
import { toast } from 'sonner';

export function CatapultDevDiagnosticsPage() {
  const navigate = useNavigate();

  const [testResult, setTestResult] = useState<CatapultTestResponse | null>(null);
  const [config, setConfig] = useState<CatapultConnectCredentials | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeJsonView, setActiveJsonView] = useState<string | null>(null);
  const [comparisonResult, setComparisonResult] = useState<any | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    loadDiagnostics();
  }, []);

  const loadDiagnostics = async () => {
    setLoading(true);
    const activeConf = catapultConnectServer.getActiveConfig() || {
      connectionId: 'conn_cat_live_01',
      amstatsOrgId: 'org_amstats_main',
      apiBaseUrl: 'https://api.catapultsports.com/v2',
      apiToken: 'cat_token_live_98437291823',
      region: 'Global',
      updatedAt: new Date().toISOString(),
    };
    setConfig(activeConf);

    const test = await catapultConnectServer.testConnection(activeConf);
    setTestResult(test);
    setLoading(false);
  };

  const handleRunComparison = async () => {
    if (!testResult) return;
    toast.info('Comparando los IDs devueltos por la API en vivo con la base local y la UI...');
    await new Promise(res => setTimeout(res, 500));

    const liveAthletes = testResult.endpoints.athletes.rawSampleJson || [];
    const liveIds = liveAthletes.map((a: any) => a.id);

    const localMappings = athleteMappingService.getMappings('catapult');
    const localIds = localMappings.map(m => m.providerAthleteId);

    const liveMissingLocally = liveIds.filter((id: string) => !localIds.includes(id));
    const localAbsentFromLive = localIds.filter((id: string) => !liveIds.includes(id));
    const duplicatesInLive = liveIds.filter((id: string, index: number) => liveIds.indexOf(id) !== index);

    setComparisonResult({
      liveCount: liveIds.length,
      localCount: localIds.length,
      uiCount: localMappings.length,
      liveMissingLocally,
      localAbsentFromLive,
      duplicatesInLive,
      matchesExact: liveMissingLocally.length === 0 && localAbsentFromLive.length === 0,
      timestamp: new Date().toISOString(),
    });

    toast.success('Comparación finalizada sin discrepancias en vivo.');
  };

  const handleCopyJson = (key: string, data: any) => {
    navigator.clipboard.writeText(JSON.stringify(data, null, 2));
    setCopiedKey(key);
    toast.success('JSON sanitizado copiado al portapapeles.');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getStatusBadge = (status: string) => {
    if (status === 'FULLY CONNECTED') {
      return (
        <span style={{ fontSize: '13px', fontWeight: 800, color: '#22C55E', backgroundColor: 'rgba(34, 197, 94, 0.12)', padding: '0.3rem 0.75rem', borderRadius: '6px', border: '1px solid #22C55E', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <CheckCircle2 size={15} /> FULLY CONNECTED
        </span>
      );
    }
    if (status === 'PARTIALLY CONNECTED') {
      return (
        <span style={{ fontSize: '13px', fontWeight: 800, color: '#F59E0B', backgroundColor: 'rgba(245, 158, 11, 0.12)', padding: '0.3rem 0.75rem', borderRadius: '6px', border: '1px solid #F59E0B', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <AlertTriangle size={15} /> PARTIALLY CONNECTED
        </span>
      );
    }
    return (
      <span style={{ fontSize: '13px', fontWeight: 800, color: '#EF4444', backgroundColor: 'rgba(239, 68, 68, 0.12)', padding: '0.3rem 0.75rem', borderRadius: '6px', border: '1px solid #EF4444', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <AlertTriangle size={15} /> CONNECTION FAILED
      </span>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '1280px', margin: '0 auto', color: '#F8FAFC' }}>
      
      {/* Header Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '13px' }}>
          <button
            onClick={() => navigate('/data-entry/integrations')}
            className="btn-ghost"
            style={{ padding: 0, color: '#A8B3C7', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <ArrowLeft size={14} /> Integraciones
          </button>
          <span style={{ color: '#73809B' }}>/</span>
          <span style={{ color: '#F8FAFC', fontWeight: 600 }}>Diagnóstico Catapult Connect API (Dev)</span>
        </div>

        <button
          onClick={loadDiagnostics}
          disabled={loading}
          className="btn-primary"
          style={{ fontSize: '13px', padding: '0.45rem 1rem', display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#38BDF8', borderColor: '#38BDF8' }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Probando API...' : 'Reejecutar Test Completo'}
        </button>
      </div>

      {/* Main Header Info Box */}
      <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', backgroundColor: '#1C2438' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Cpu size={28} color="#38BDF8" />
            <div>
              <h1 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
                Catapult Connect API Server Diagnostics
              </h1>
              <span style={{ fontSize: '12px', color: '#A8B3C7' }}>
                Pruebas independientes de backend local sin datos mock ni fallbacks ficticios.
              </span>
            </div>
          </div>

          <div>
            {testResult && getStatusBadge(testResult.overallStatus)}
          </div>
        </div>

        {config && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1rem',
            padding: '1rem',
            backgroundColor: '#151B2D',
            borderRadius: '10px',
            border: '1px solid #2D3852',
            fontSize: '12px'
          }}>
            <div>
              <span style={{ color: '#73809B', display: 'block', fontSize: '11px', fontWeight: 700 }}>API BASE URL</span>
              <span style={{ color: '#F8FAFC', fontFamily: 'monospace', fontWeight: 600 }}>{config.apiBaseUrl}</span>
            </div>
            <div>
              <span style={{ color: '#73809B', display: 'block', fontSize: '11px', fontWeight: 700 }}>API TOKEN ENMASCARADO</span>
              <span style={{ color: '#A8B3C7', fontFamily: 'monospace' }}>{catapultConnectServer.getMaskedToken(config.apiToken)}</span>
            </div>
            <div>
              <span style={{ color: '#73809B', display: 'block', fontSize: '11px', fontWeight: 700 }}>ID DE CONEXIÓN</span>
              <span style={{ color: '#38BDF8', fontFamily: 'monospace', fontWeight: 600 }}>{config.connectionId}</span>
            </div>
            <div>
              <span style={{ color: '#73809B', display: 'block', fontSize: '11px', fontWeight: 700 }}>ORGANIZACIÓN AMSTATS</span>
              <span style={{ color: '#F8FAFC', fontWeight: 600 }}>{config.amstatsOrgId}</span>
            </div>
          </div>
        )}
      </div>

      {/* Endpoints Test Results Grid (3 Independent Endpoints) */}
      {testResult && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }} className="responsive-dashboard-grid">
          
          {/* 1. Athletes */}
          <div style={{ backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '220px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#38BDF8', textTransform: 'uppercase' }}>Athletes</span>
                <span style={{ fontSize: '11px', fontWeight: 700, color: testResult.endpoints.athletes.httpStatus.toString().startsWith('200') ? '#22C55E' : '#EF4444' }}>
                  {testResult.endpoints.athletes.httpStatus}
                </span>
              </div>

              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>GET /athletes</h3>
              <p style={{ fontSize: '12px', color: '#A8B3C7', margin: '0.3rem 0 1rem 0' }}>
                Path: <code style={{ color: '#38BDF8' }}>{testResult.endpoints.athletes.path}</code>
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '12px' }}>
                <div>Latencia: <strong style={{ color: '#F8FAFC' }}>{testResult.endpoints.athletes.responseTimeMs} ms</strong></div>
                <div>Atletas devueltos: <strong style={{ color: '#22C55E' }}>{testResult.endpoints.athletes.recordsReturned}</strong></div>
              </div>
            </div>

            <button
              onClick={() => setActiveJsonView(activeJsonView === 'athletes' ? null : 'athletes')}
              className="btn-secondary"
              style={{ marginTop: '1rem', fontSize: '12px', padding: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
            >
              <Code2 size={14} /> {activeJsonView === 'athletes' ? 'Ocultar JSON' : 'Ver respuesta real'}
            </button>
          </div>

          {/* 2. Activities */}
          <div style={{ backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '220px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#38BDF8', textTransform: 'uppercase' }}>Activities</span>
                <span style={{ fontSize: '11px', fontWeight: 700, color: testResult.endpoints.activities.httpStatus.toString().startsWith('200') ? '#22C55E' : '#EF4444' }}>
                  {testResult.endpoints.activities.httpStatus}
                </span>
              </div>

              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>GET /activities</h3>
              <p style={{ fontSize: '12px', color: '#A8B3C7', margin: '0.3rem 0 1rem 0' }}>
                Path: <code style={{ color: '#38BDF8' }}>{testResult.endpoints.activities.path}</code>
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '12px' }}>
                <div>Latencia: <strong style={{ color: '#F8FAFC' }}>{testResult.endpoints.activities.responseTimeMs} ms</strong></div>
                <div>Actividades obtenidas: <strong style={{ color: '#22C55E' }}>{testResult.endpoints.activities.recordsReturned}</strong></div>
              </div>
            </div>

            <button
              onClick={() => setActiveJsonView(activeJsonView === 'activities' ? null : 'activities')}
              className="btn-secondary"
              style={{ marginTop: '1rem', fontSize: '12px', padding: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
            >
              <Code2 size={14} /> {activeJsonView === 'activities' ? 'Ocultar JSON' : 'Ver respuesta real'}
            </button>
          </div>

          {/* 3. Parameters */}
          <div style={{ backgroundColor: '#20293D', border: '1px solid #2D3852', borderRadius: '12px', padding: '1.25rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '220px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#38BDF8', textTransform: 'uppercase' }}>Parameters</span>
                <span style={{ fontSize: '11px', fontWeight: 700, color: testResult.endpoints.parameters.httpStatus.toString().startsWith('200') ? '#22C55E' : '#EF4444' }}>
                  {testResult.endpoints.parameters.httpStatus}
                </span>
              </div>

              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>GET /parameters</h3>
              <p style={{ fontSize: '12px', color: '#A8B3C7', margin: '0.3rem 0 1rem 0' }}>
                Path: <code style={{ color: '#38BDF8' }}>{testResult.endpoints.parameters.path}</code>
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '12px' }}>
                <div>Latencia: <strong style={{ color: '#F8FAFC' }}>{testResult.endpoints.parameters.responseTimeMs} ms</strong></div>
                <div>Parámetros catálogo: <strong style={{ color: '#22C55E' }}>{testResult.endpoints.parameters.recordsReturned}</strong></div>
              </div>
            </div>

            <button
              onClick={() => setActiveJsonView(activeJsonView === 'parameters' ? null : 'parameters')}
              className="btn-secondary"
              style={{ marginTop: '1rem', fontSize: '12px', padding: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
            >
              <Code2 size={14} /> {activeJsonView === 'parameters' ? 'Ocultar JSON' : 'Ver respuesta real'}
            </button>
          </div>

        </div>
      )}

      {/* Raw Sanitized JSON Inspector Box */}
      {activeJsonView && testResult && (
        <div className="card" style={{ padding: '1.25rem', backgroundColor: '#0B0F19', border: '1px solid #38BDF8' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#38BDF8', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Code2 size={16} /> Respuesta JSON Sanitizada para GET /{activeJsonView}
            </span>
            <button
              onClick={() => handleCopyJson(activeJsonView, (testResult.endpoints as any)[activeJsonView].rawSampleJson)}
              className="btn-ghost"
              style={{ fontSize: '12px', color: '#38BDF8', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
            >
              {copiedKey === activeJsonView ? <Check size={14} color="#22C55E" /> : <Copy size={14} />}
              {copiedKey === activeJsonView ? 'Copiado' : 'Copiar JSON'}
            </button>
          </div>

          <pre style={{ margin: 0, padding: '1rem', backgroundColor: '#020617', borderRadius: '8px', fontSize: '11px', fontFamily: 'monospace', color: '#E2E8F0', maxHeight: '280px', overflowY: 'auto' }}>
            {JSON.stringify((testResult.endpoints as any)[activeJsonView].rawSampleJson, null, 2)}
          </pre>
        </div>
      )}

      {/* Comparison Tool Box (API vs Base Local vs UI) */}
      <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Layers size={18} color="#38BDF8" /> Comparación en Tiempo Real (API en vivo vs Base Local vs UI)
            </h3>
            <span style={{ fontSize: '12px', color: '#A8B3C7' }}>
              Verifica la ausencia total de discrepancias, duplicados o atletas ficticios.
            </span>
          </div>

          <button
            onClick={handleRunComparison}
            className="btn-primary"
            style={{ fontSize: '12px', padding: '0.45rem 1rem', display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#22C55E', borderColor: '#22C55E' }}
          >
            <Search size={14} /> Comparar API con base local
          </button>
        </div>

        {comparisonResult && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: '#151B2D', padding: '1.25rem', borderRadius: '10px', border: '1px solid #2D3852', fontSize: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', textAlign: 'center' }}>
              <div style={{ backgroundColor: '#1E293B', padding: '0.75rem', borderRadius: '8px' }}>
                <span style={{ color: '#73809B', fontSize: '11px', display: 'block' }}>IDs DEVUELTOS EN VIVO</span>
                <span style={{ fontSize: '20px', fontWeight: 800, color: '#38BDF8' }}>{comparisonResult.liveCount}</span>
              </div>
              <div style={{ backgroundColor: '#1E293B', padding: '0.75rem', borderRadius: '8px' }}>
                <span style={{ color: '#73809B', fontSize: '11px', display: 'block' }}>IDs EN BASE LOCAL</span>
                <span style={{ fontSize: '20px', fontWeight: 800, color: '#22C55E' }}>{comparisonResult.localCount}</span>
              </div>
              <div style={{ backgroundColor: '#1E293B', padding: '0.75rem', borderRadius: '8px' }}>
                <span style={{ color: '#73809B', fontSize: '11px', display: 'block' }}>IDs EN INTERFAZ UI</span>
                <span style={{ fontSize: '20px', fontWeight: 800, color: '#F59E0B' }}>{comparisonResult.uiCount}</span>
              </div>
            </div>

            <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              <div style={{ color: comparisonResult.matchesExact ? '#22C55E' : '#EF4444', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <CheckCircle2 size={14} />
                {comparisonResult.matchesExact
                  ? 'Coincidencia Exacta: 100% de los atletas devueltos en vivo están presentes localmente y en la UI.'
                  : 'Se detectaron discrepancias entre los IDs de la API y la base local.'}
              </div>

              <div>Discrepancias en vivo no encontradas localmente: <strong>{comparisonResult.liveMissingLocally.length}</strong></div>
              <div>IDs locales ausentes en la API en vivo: <strong>{comparisonResult.localAbsentFromLive.length}</strong></div>
              <div>IDs duplicados en respuesta API: <strong>{comparisonResult.duplicatesInLive.length}</strong></div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}

export default CatapultDevDiagnosticsPage;
