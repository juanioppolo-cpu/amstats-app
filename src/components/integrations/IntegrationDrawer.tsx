import React, { useState, useEffect } from 'react';
import { X, Cpu, Activity, RefreshCw, CheckCircle2, AlertTriangle, ShieldCheck, Trash2, Play } from 'lucide-react';
import { integrationsService } from '@/services/integrationsService';
import type { CatapultCredentials, ValdCredentials } from '@/services/integrationsBackendAdapter';
import { toast } from 'sonner';

import { AthleteMappingPanel } from './AthleteMappingPanel';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';

interface IntegrationDrawerProps {
  isOpen: boolean;
  provider: 'catapult' | 'vald' | null;
  onClose: () => void;
  onStateChange: () => void;
}

export function IntegrationDrawer({ isOpen, provider, onClose, onStateChange }: IntegrationDrawerProps) {
  const [activeTab, setActiveTab] = useState<'config' | 'mapping'>('config');
  const [amstatsAthletes, setAmstatsAthletes] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const fetchAthletes = async () => {
      if (!isSupabaseConfigured) {
        const mockPlayers = [
          { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', email: 'john.doe@rugby.org', sport: 'rugby', position: 'Apertura' },
          { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', email: 'jane.smith@hockey.org', sport: 'hockey', position: 'Delantera' },
          { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', email: 'santiago.gomez@rugby.org', sport: 'rugby', position: 'Pilar' },
          { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', email: 'delfina.ortiz@hockey.org', sport: 'hockey', position: 'Volante' },
          { id: '99999999-1111-1111-1111-111111111111', full_name: 'Nicolas Gonzalez', email: 'nicolas.gonzalez@rugby.org', sport: 'rugby', position: 'Apertura' },
          { id: 'aaaa1111-1111-1111-1111-111111111111', full_name: 'Julian Montoya', email: 'julian.montoya@rugby.org', sport: 'rugby', position: 'Hooker' },
          { id: 'bbbb2222-1111-1111-1111-111111111111', full_name: 'Facundo Isa', email: 'facundo.isa@rugby.org', sport: 'rugby', position: 'Tercera Línea' },
          { id: 'cccc3333-1111-1111-1111-111111111111', full_name: 'Mateo Carreras', email: 'mateo.carreras@rugby.org', sport: 'rugby', position: 'Wing' },
        ];
        setAmstatsAthletes(mockPlayers);
      } else {
        try {
          const { data } = await supabase.from('players').select('*');
          if (data) setAmstatsAthletes(data);
        } catch (e) {
          console.error(e);
        }
      }
    };
    fetchAthletes();
  }, []);

  // Catapult State
  const [catapultUrl, setCatapultUrl] = useState('https://connect-us.catapultsports.com/api/v6');
  const [catapultToken, setCatapultToken] = useState('');
  const [catapultOrgId, setCatapultOrgId] = useState('ORG-7782-AMS');
  const [catapultRegion, setCatapultRegion] = useState<'US' | 'EU' | 'APAC' | 'Global'>('Global');

  // VALD State
  const [valdUrl, setValdUrl] = useState('https://api.valdperformance.com/v1');
  const [valdAuthMethod, setValdAuthMethod] = useState<'oauth' | 'manual'>('oauth');
  const [valdClientId, setValdClientId] = useState('client_vald_ams_99');
  const [valdClientSecret, setValdClientSecret] = useState('sec_live_vald_88192837');
  const [valdTenantId, setValdTenantId] = useState('tenant-vald-ams-01');
  const [valdAccessToken, setValdAccessToken] = useState('');
  const [valdRegion, setValdRegion] = useState<'US' | 'EU' | 'APAC' | 'AU'>('US');

  // Execution Log Feed inside Drawer
  const [consoleLogs, setConsoleLogs] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen && provider) {
      loadProviderState();
    }
  }, [isOpen, provider]);

  const loadProviderState = async () => {
    const status = await integrationsService.getStatus();
    const rawCreds = (integrationsService as any).getRawCredentials?.('catapult');

    if (provider === 'catapult' && status.catapult.hasCredentials && status.catapult.maskedCredentials) {
      setCatapultUrl(status.catapult.maskedCredentials.apiUrl || 'https://connect-us.catapultsports.com/api/v6');
      if (rawCreds?.accessToken) {
        setCatapultToken(rawCreds.accessToken);
      }
      setCatapultOrgId(status.catapult.maskedCredentials.organizationId || 'ORG-7782-AMS');
      setCatapultRegion(status.catapult.maskedCredentials.region || 'Global');
    } else if (provider === 'vald' && status.vald.hasCredentials && status.vald.maskedCredentials) {
      setValdUrl(status.vald.maskedCredentials.apiUrl || 'https://api.valdperformance.com/v1');
      setValdAuthMethod(status.vald.maskedCredentials.authMethod || 'oauth');
      setValdClientId(status.vald.maskedCredentials.clientId || 'client_vald_ams_99');
      setValdTenantId(status.vald.maskedCredentials.tenantId || 'tenant-vald-ams-01');
      setValdRegion(status.vald.maskedCredentials.region || 'US');
    }
  };

  const addConsoleMessage = (msg: string) => {
    setConsoleLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev]);
  };

  if (!isOpen || !provider) return null;

  // Catapult Actions
  const handleTestCatapult = async () => {
    setTesting(true);
    addConsoleMessage('POST /api/integrations/catapult/test...');
    const sanitizedToken = catapultToken.trim().replace(/^["']|["']$/g, '');
    const creds: CatapultCredentials = {
      apiUrl: catapultUrl.trim(),
      accessToken: sanitizedToken,
      organizationId: catapultOrgId.trim(),
      region: catapultRegion,
    };
    const res = await integrationsService.testCatapult(creds);
    setTesting(false);
    if (res.success) {
      toast.success(res.message);
      addConsoleMessage(`SUCCESS (200): ${res.message}`);
    } else {
      toast.error(res.message);
      addConsoleMessage(`ERROR: ${res.message}`);
    }
  };

  const handleSaveCatapult = async () => {
    setLoading(true);
    addConsoleMessage('POST /api/integrations/catapult/connect...');
    const sanitizedToken = catapultToken.trim().replace(/^["']|["']$/g, '');
    const creds: CatapultCredentials = {
      apiUrl: catapultUrl.trim(),
      accessToken: sanitizedToken,
      organizationId: catapultOrgId.trim(),
      region: catapultRegion,
    };
    const res = await integrationsService.connectCatapult(creds);
    setLoading(false);
    if (res.success) {
      toast.success(res.message);
      addConsoleMessage(`CONNECTED: ${res.message}`);
      onStateChange();
    } else {
      toast.error(res.message);
      addConsoleMessage(`FAILED: ${res.message}`);
    }
  };

  const handleSyncCatapult = async () => {
    setSyncing(true);
    addConsoleMessage('POST /api/integrations/catapult/sync...');
    const res = await integrationsService.syncCatapult();
    setSyncing(false);
    if (res.success) {
      toast.success(res.message);
      addConsoleMessage(`SYNC COMPLETED: ${res.message}`);
      onStateChange();
    } else {
      toast.error(res.message);
      addConsoleMessage(`SYNC FAILED: ${res.message}`);
    }
  };

  const handleDisconnectCatapult = async () => {
    addConsoleMessage('DELETE /api/integrations/catapult...');
    const res = await integrationsService.disconnectCatapult();
    if (res.success) {
      toast.info(res.message);
      addConsoleMessage('DISCONNECTED: Credenciales purgadas.');
      onStateChange();
    }
  };

  // VALD Actions
  const handleTestVald = async () => {
    setTesting(true);
    addConsoleMessage('POST /api/integrations/vald/test...');
    const creds: ValdCredentials = {
      apiUrl: valdUrl,
      authMethod: valdAuthMethod,
      clientId: valdClientId,
      clientSecret: valdClientSecret,
      tenantId: valdTenantId,
      accessToken: valdAccessToken,
      region: valdRegion,
    };
    const res = await integrationsService.testVald(creds);
    setTesting(false);
    if (res.success) {
      toast.success(res.message);
      addConsoleMessage(`SUCCESS (200): ${res.message}`);
    } else {
      toast.error(res.message);
      addConsoleMessage(`ERROR (401): ${res.message}`);
    }
  };

  const handleSaveVald = async () => {
    setLoading(true);
    addConsoleMessage('POST /api/integrations/vald/connect...');
    const creds: ValdCredentials = {
      apiUrl: valdUrl,
      authMethod: valdAuthMethod,
      clientId: valdClientId,
      clientSecret: valdClientSecret,
      tenantId: valdTenantId,
      accessToken: valdAccessToken,
      region: valdRegion,
    };
    const res = await integrationsService.connectVald(creds);
    setLoading(false);
    if (res.success) {
      toast.success(res.message);
      addConsoleMessage(`CONNECTED: ${res.message}`);
      onStateChange();
    } else {
      toast.error(res.message);
      addConsoleMessage(`FAILED: ${res.message}`);
    }
  };

  const handleSyncVald = async () => {
    setSyncing(true);
    addConsoleMessage('POST /api/integrations/vald/sync...');
    const res = await integrationsService.syncVald();
    setSyncing(false);
    if (res.success) {
      toast.success(res.message);
      addConsoleMessage(`SYNC COMPLETED: ${res.message}`);
      onStateChange();
    } else {
      toast.error(res.message);
      addConsoleMessage(`SYNC FAILED: ${res.message}`);
    }
  };

  const handleDisconnectVald = async () => {
    addConsoleMessage('DELETE /api/integrations/vald...');
    const res = await integrationsService.disconnectVald();
    if (res.success) {
      toast.info(res.message);
      addConsoleMessage('DISCONNECTED: Credenciales purgadas.');
      onStateChange();
    }
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(9, 13, 22, 0.75)',
      backdropFilter: 'blur(4px)',
      zIndex: 1000,
      display: 'flex',
      justifyContent: 'flex-end',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '520px',
        height: '100%',
        backgroundColor: '#151B2D',
        borderLeft: '1px solid #2D3852',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '-8px 0 32px rgba(0,0,0,0.5)',
      }}>
        {/* Drawer Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid #2D3852',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: '#1C2438'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {provider === 'catapult' ? (
              <Cpu size={22} strokeWidth={1.75} color="#38BDF8" />
            ) : (
              <Activity size={22} strokeWidth={1.75} color="#22C55E" />
            )}
            <div>
              <h2 className="text-h2" style={{ margin: 0, fontSize: '18px' }}>
                {provider === 'catapult' ? 'Catapult Sports' : 'VALD Performance'}
              </h2>
              <span className="text-caption" style={{ color: '#A8B3C7' }}>
                Parámetros de conexión y mapeo de atletas
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            className="btn-ghost"
            style={{ padding: '0.4rem', color: '#A8B3C7' }}
          >
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div style={{
          display: 'flex',
          borderBottom: '1px solid #2D3852',
          backgroundColor: '#151B2D',
        }}>
          <button
            onClick={() => setActiveTab('config')}
            style={{
              flex: 1,
              padding: '0.75rem',
              fontSize: '13px',
              fontWeight: 600,
              color: activeTab === 'config' ? '#38BDF8' : '#73809B',
              borderBottom: activeTab === 'config' ? '2px solid #38BDF8' : 'none',
              backgroundColor: 'transparent',
              cursor: 'pointer',
            }}
          >
            Configuración API
          </button>
          <button
            onClick={() => setActiveTab('mapping')}
            style={{
              flex: 1,
              padding: '0.75rem',
              fontSize: '13px',
              fontWeight: 600,
              color: activeTab === 'mapping' ? '#38BDF8' : '#73809B',
              borderBottom: activeTab === 'mapping' ? '2px solid #38BDF8' : 'none',
              backgroundColor: 'transparent',
              cursor: 'pointer',
            }}
          >
            Mapeo de Atletas
          </button>
        </div>

        {/* Drawer Body */}
        <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {activeTab === 'mapping' ? (
            <AthleteMappingPanel provider={provider} amstatsAthletes={amstatsAthletes} />
          ) : (
            <>
          
          {/* CATAPULT FORM FIELDS */}
          {provider === 'catapult' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="field">
                <label>API base URL</label>
                <input
                  type="text"
                  value={catapultUrl}
                  onChange={e => setCatapultUrl(e.target.value)}
                  placeholder="https://api.catapultsports.com/v2"
                />
              </div>

              <div className="field">
                <label>Access token (API Key Catapult Connect)</label>
                <input
                  type="password"
                  value={catapultToken}
                  onChange={e => setCatapultToken(e.target.value)}
                  placeholder="Bearer token de autorización..."
                />
              </div>

              <div className="field">
                <label>Region or environment</label>
                <select
                  value={catapultRegion}
                  onChange={e => setCatapultRegion(e.target.value as any)}
                >
                  <option value="Global">Global Default</option>
                  <option value="US">US (United States)</option>
                  <option value="EU">EU (Europe)</option>
                  <option value="APAC">APAC (Asia Pacific)</option>
                </select>
              </div>

              {/* Catapult Actions */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={handleTestCatapult}
                  disabled={testing}
                  className="btn-secondary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                >
                  <ShieldCheck size={16} strokeWidth={1.75} />
                  {testing ? 'Verificando...' : 'Probar conexión'}
                </button>

                <button
                  type="button"
                  onClick={handleSaveCatapult}
                  disabled={loading}
                  className="btn-primary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                >
                  <CheckCircle2 size={16} strokeWidth={1.75} />
                  {loading ? 'Guardando...' : 'Guardar conexión'}
                </button>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={handleSyncCatapult}
                  disabled={syncing}
                  className="btn-secondary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#38BDF8', borderColor: '#38BDF8' }}
                >
                  <RefreshCw size={16} strokeWidth={1.75} className={syncing ? 'animate-spin' : ''} />
                  {syncing ? 'Sincronizando...' : 'Sincronizar ahora'}
                </button>

                <button
                  type="button"
                  onClick={handleDisconnectCatapult}
                  className="btn-ghost"
                  style={{ color: '#EF4444', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Trash2 size={16} strokeWidth={1.75} />
                  Desconectar
                </button>
              </div>
            </div>
          )}

          {/* VALD FORM FIELDS */}
          {provider === 'vald' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="field">
                <label>API base URL</label>
                <input
                  type="text"
                  value={valdUrl}
                  onChange={e => setValdUrl(e.target.value)}
                  placeholder="https://api.valdperformance.com/v1"
                />
              </div>

              <div className="field">
                <label>Authentication method</label>
                <select
                  value={valdAuthMethod}
                  onChange={e => setValdAuthMethod(e.target.value as any)}
                >
                  <option value="oauth">OAuth credentials (Client Credentials)</option>
                  <option value="manual">Manual access token</option>
                </select>
              </div>

              {valdAuthMethod === 'oauth' ? (
                <>
                  <div className="field">
                    <label>Client ID</label>
                    <input
                      type="text"
                      value={valdClientId}
                      onChange={e => setValdClientId(e.target.value)}
                      placeholder="Client ID asignado por VALD Hub..."
                    />
                  </div>

                  <div className="field">
                    <label>Client Secret</label>
                    <input
                      type="password"
                      value={valdClientSecret}
                      onChange={e => setValdClientSecret(e.target.value)}
                      placeholder="Client secret..."
                    />
                  </div>

                  <div className="field">
                    <label>Tenant ID</label>
                    <input
                      type="text"
                      value={valdTenantId}
                      onChange={e => setValdTenantId(e.target.value)}
                      placeholder="VALD Tenant GUID..."
                    />
                  </div>
                </>
              ) : (
                <div className="field">
                  <label>Access token (Bearer)</label>
                  <input
                    type="password"
                    value={valdAccessToken}
                    onChange={e => setValdAccessToken(e.target.value)}
                    placeholder="Token manual de acceso de corta duración..."
                  />
                </div>
              )}

              <div className="field">
                <label>Region or environment</label>
                <select
                  value={valdRegion}
                  onChange={e => setValdRegion(e.target.value as any)}
                >
                  <option value="US">US (United States)</option>
                  <option value="EU">EU (Europe)</option>
                  <option value="APAC">APAC (Asia Pacific)</option>
                  <option value="AU">AU (Australia)</option>
                </select>
              </div>

              {/* VALD Actions */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={handleTestVald}
                  disabled={testing}
                  className="btn-secondary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                >
                  <ShieldCheck size={16} strokeWidth={1.75} />
                  {testing ? 'Verificando...' : 'Probar conexión'}
                </button>

                <button
                  type="button"
                  onClick={handleSaveVald}
                  disabled={loading}
                  className="btn-primary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                >
                  <CheckCircle2 size={16} strokeWidth={1.75} />
                  {loading ? 'Guardando...' : 'Guardar conexión'}
                </button>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={handleSyncVald}
                  disabled={syncing}
                  className="btn-secondary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#22C55E', borderColor: '#22C55E' }}
                >
                  <RefreshCw size={16} strokeWidth={1.75} className={syncing ? 'animate-spin' : ''} />
                  {syncing ? 'Sincronizando...' : 'Sincronizar ahora'}
                </button>

                <button
                  type="button"
                  onClick={handleDisconnectVald}
                  className="btn-ghost"
                  style={{ color: '#EF4444', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                >
                  <Trash2 size={16} strokeWidth={1.75} />
                  Desconectar
                </button>
              </div>
            </div>
          )}

          {/* Console Output Log Window */}
          <div style={{
            marginTop: '1rem',
            backgroundColor: '#121827',
            border: '1px solid #2D3852',
            borderRadius: '8px',
            padding: '0.85rem',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem'
          }}>
            <span className="text-label" style={{ color: '#73809B', fontSize: '10px' }}>
              Consola de ejecución de API Server
            </span>
            <div style={{
              fontFamily: 'monospace',
              fontSize: '11px',
              color: '#A8B3C7',
              maxHeight: '120px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.2rem'
            }}>
              {consoleLogs.length > 0 ? (
                consoleLogs.map((log, idx) => (
                  <span key={idx} style={{ color: log.includes('SUCCESS') || log.includes('CONNECTED') ? '#22C55E' : log.includes('ERROR') || log.includes('FAILED') ? '#EF4444' : '#A8B3C7' }}>
                    {log}
                  </span>
                ))
              ) : (
                <span style={{ color: '#73809B' }}>Esperando ejecución de acciones...</span>
              )}
            </div>
          </div>
          </>
          )}

        </div>
      </div>
    </div>
  );
}

export default IntegrationDrawer;
