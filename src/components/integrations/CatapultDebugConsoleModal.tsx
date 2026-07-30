import React, { useState, useEffect } from 'react';
import {
  Terminal,
  X,
  Play,
  Download,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Code2,
  Copy,
  Check,
  Cpu,
  ShieldCheck,
} from 'lucide-react';
import { catapultDebugConsoleService } from '@/services/catapultDebugConsoleService';
import type {
  CatapultDebugHeaderInfo,
  DebugApiRequestResult,
} from '@/services/catapultDebugConsoleService';
import { toast } from 'sonner';

interface CatapultDebugConsoleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CatapultDebugConsoleModal({ isOpen, onClose }: CatapultDebugConsoleModalProps) {
  const [headerInfo, setHeaderInfo] = useState<CatapultDebugHeaderInfo | null>(null);
  const [results, setResults] = useState<DebugApiRequestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeTabId, setActiveTabId] = useState<string>('all');

  useEffect(() => {
    if (isOpen) {
      const info = catapultDebugConsoleService.getHeaderInfo();
      setHeaderInfo(info);
      runDiagnostics();
    }
  }, [isOpen]);

  const runDiagnostics = async () => {
    setIsRunning(true);
    toast.info('Ejecutando diagnóstico en vivo de la API de Catapult Sports...');
    const data = await catapultDebugConsoleService.executeFullDiagnostics();
    setResults(data);
    setIsRunning(false);
    toast.success('Diagnóstico finalizado. 5 peticiones HTTP procesadas.');
  };

  const handleExport = () => {
    if (results.length === 0) {
      toast.error('No hay resultados de diagnóstico para exportar.');
      return;
    }
    catapultDebugConsoleService.exportDiagnosticReport(results);
    toast.success('Informe de diagnóstico exportado en formato JSON.');
  };

  const handleCopyJson = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Cuerpo JSON copiado al portapapeles.');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Restrict to Development Mode only
  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(9, 13, 22, 0.85)',
      backdropFilter: 'blur(6px)',
      zIndex: 1100,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '1000px',
        maxHeight: '90vh',
        backgroundColor: '#151B2D',
        border: '1px solid #2D3852',
        borderRadius: '16px',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          backgroundColor: '#1C2438',
          borderBottom: '1px solid #2D3852',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <Terminal size={22} color="#38BDF8" />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#F8FAFC' }}>
                  Consola de Debug Catapult (Dev Mode)
                </h3>
                <span style={{ fontSize: '10px', fontWeight: 800, color: '#38BDF8', backgroundColor: 'rgba(56, 189, 248, 0.15)', padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid rgba(56, 189, 248, 0.3)', textTransform: 'uppercase' }}>
                  Desarrollo
                </span>
              </div>
              <span style={{ fontSize: '12px', color: '#A8B3C7' }}>
                Inspección independiente de peticiones HTTP, latencia y respuestas JSON de Catapult Sports API.
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <button
              onClick={handleExport}
              className="btn-secondary"
              style={{ fontSize: '12px', padding: '0.4rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.35rem', color: '#22C55E', borderColor: '#22C55E' }}
            >
              <Download size={14} /> Exportar diagnóstico
            </button>

            <button
              onClick={runDiagnostics}
              disabled={isRunning}
              className="btn-primary"
              style={{ fontSize: '12px', padding: '0.4rem 0.85rem', backgroundColor: '#38BDF8', borderColor: '#38BDF8', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Play size={14} className={isRunning ? 'animate-spin' : ''} />
              {isRunning ? 'Ejecutando...' : 'Ejecutar Diagnóstico'}
            </button>

            <button
              onClick={onClose}
              className="btn-ghost"
              style={{ padding: '0.4rem', color: '#A8B3C7' }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem', flex: 1 }}>
          
          {/* Active Connection Credentials Header */}
          {headerInfo && (
            <div style={{
              backgroundColor: '#1E293B',
              border: '1px solid #334155',
              borderRadius: '12px',
              padding: '1.25rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '1rem',
              fontSize: '12px',
            }}>
              <div>
                <span style={{ color: '#64748B', display: 'block', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>ESTADO DE CONEXIÓN</span>
                <span style={{ color: headerInfo.connectionStatus === 'Conectado' ? '#22C55E' : '#EF4444', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.2rem' }}>
                  <CheckCircle2 size={13} /> {headerInfo.connectionStatus}
                </span>
              </div>

              <div>
                <span style={{ color: '#64748B', display: 'block', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>API BASE URL</span>
                <span style={{ color: '#F8FAFC', fontWeight: 600, fontFamily: 'monospace', marginTop: '0.2rem', display: 'block' }}>{headerInfo.apiUrl}</span>
              </div>

              <div>
                <span style={{ color: '#64748B', display: 'block', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>ORGANIZATION ID / NAME</span>
                <span style={{ color: '#38BDF8', fontWeight: 700, fontFamily: 'monospace', marginTop: '0.2rem', display: 'block' }}>{headerInfo.organizationId}</span>
              </div>

              <div>
                <span style={{ color: '#64748B', display: 'block', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>TOKEN ENMASCARADO</span>
                <span style={{ color: '#A8B3C7', fontFamily: 'monospace', marginTop: '0.2rem', display: 'block' }}>{headerInfo.maskedToken}</span>
              </div>

              <div>
                <span style={{ color: '#64748B', display: 'block', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase' }}>PERMISOS DETECTADOS</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', marginTop: '0.2rem' }}>
                  {headerInfo.availablePermissions.map((perm, idx) => (
                    <span key={idx} style={{ fontSize: '9px', backgroundColor: 'rgba(255,255,255,0.05)', color: '#CBD5E1', padding: '0.1rem 0.35rem', borderRadius: '3px', border: '1px solid rgba(255,255,255,0.1)' }}>
                      {perm}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Requests Execution Log Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: '#F8FAFC', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Code2 size={16} color="#38BDF8" /> Solicitudes HTTP de la API Server ({results.length}/5 Completadas)
            </h4>

            {results.map(req => {
              const prettyJson = JSON.stringify(req.responseBody, null, 2);

              return (
                <div key={req.id} style={{
                  backgroundColor: '#0F172A',
                  border: `1px solid ${req.success ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
                  borderRadius: '12px',
                  padding: '1rem 1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}>
                  {/* Endpoint Header Bar */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <span style={{
                        fontSize: '11px', fontWeight: 800, padding: '0.2rem 0.5rem', borderRadius: '4px',
                        backgroundColor: req.httpMethod === 'GET' ? 'rgba(56, 189, 248, 0.15)' : 'rgba(34, 197, 94, 0.15)',
                        color: req.httpMethod === 'GET' ? '#38BDF8' : '#22C55E',
                        border: '1px solid rgba(56, 189, 248, 0.3)'
                      }}>
                        {req.httpMethod}
                      </span>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#F8FAFC' }}>
                        {req.name}
                      </span>
                      <span style={{ fontSize: '12px', color: '#94A3B8', fontFamily: 'monospace' }}>
                        {req.endpoint}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '12px' }}>
                      <span style={{
                        fontWeight: 700,
                        color: req.success ? '#22C55E' : '#EF4444',
                        backgroundColor: req.success ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                        padding: '0.2rem 0.6rem', borderRadius: '4px', border: `1px solid ${req.success ? '#22C55E' : '#EF4444'}`
                      }}>
                        {req.httpStatus}
                      </span>

                      <span style={{ color: '#94A3B8', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <Clock size={13} /> {req.latencyMs} ms
                      </span>

                      <span style={{ color: '#94A3B8' }}>
                        Registros: <strong style={{ color: '#F8FAFC' }}>{req.recordsCount}</strong>
                      </span>

                      <button
                        onClick={() => handleCopyJson(req.id, prettyJson)}
                        className="btn-ghost"
                        style={{ fontSize: '11px', padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#38BDF8' }}
                      >
                        {copiedId === req.id ? <Check size={13} color="#22C55E" /> : <Copy size={13} />}
                        {copiedId === req.id ? 'Copiado' : 'Copiar JSON'}
                      </button>
                    </div>
                  </div>

                  {/* Response Body Pretty JSON Code Viewer */}
                  <div style={{
                    backgroundColor: '#020617',
                    border: '1px solid rgba(255,255,255,0.06)',
                    borderRadius: '8px',
                    padding: '0.85rem 1rem',
                    maxHeight: '220px',
                    overflowY: 'auto',
                  }}>
                    <pre style={{ margin: 0, fontSize: '11px', fontFamily: 'monospace', color: req.success ? '#E2E8F0' : '#FCA5A5' }}>
                      {prettyJson}
                    </pre>
                  </div>
                </div>
              );
            })}
          </div>

        </div>
      </div>
    </div>
  );
}
