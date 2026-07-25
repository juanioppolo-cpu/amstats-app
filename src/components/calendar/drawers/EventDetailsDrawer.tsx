import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, CheckCircle2, XCircle, AlertCircle, EyeOff, HelpCircle, MapPin, 
  User, Bell, FileText, Send, MessageSquare, History, Shield, Trash2, Copy, Plus, Paperclip, ExternalLink, Upload
} from 'lucide-react';
import { toast } from 'sonner';
import type { CalendarEvent, AttendanceStatus, UserRole, RelatedContent } from '../types';
import { EVENT_TYPES_CONFIG } from '../mockCalendarData';

interface EventDetailsDrawerProps {
  event: CalendarEvent | null;
  isOpen: boolean;
  onClose: () => void;
  activeRole: UserRole;
  onUpdateAttendance: (eventId: string, newStatus: AttendanceStatus, reason?: string) => void;
  onSendReminder: (eventId: string) => void;
  onDuplicateEvent: (event: CalendarEvent) => void;
  onCancelEvent: (eventId: string) => void;
  onAddAttachmentToEvent?: (eventId: string, attachment: RelatedContent) => void;
  onRemoveAttachmentFromEvent?: (eventId: string, attachmentId: string) => void;
}

export function EventDetailsDrawer({
  event,
  isOpen,
  onClose,
  activeRole,
  onUpdateAttendance,
  onSendReminder,
  onDuplicateEvent,
  onCancelEvent,
  onAddAttachmentToEvent,
  onRemoveAttachmentFromEvent
}: EventDetailsDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<'info' | 'attendance' | 'history'>('info');
  const [commentText, setCommentText] = useState('');

  // New Attachment Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [attTitle, setAttTitle] = useState('');
  const [attType, setAttType] = useState<RelatedContent['type']>('file');
  const [attUrl, setAttUrl] = useState('');

  if (!isOpen || !event) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);

    const newAtt: RelatedContent = {
      id: `att-file-${Date.now()}`,
      type: file.type.includes('pdf') ? 'file' : file.type.includes('video') ? 'video' : 'file',
      title: `${file.name} (${sizeMb} MB)`,
      url: objectUrl,
      status: 'Archivo Local PDF'
    };

    if (onAddAttachmentToEvent) {
      onAddAttachmentToEvent(event.id, newAtt);
    } else {
      if (!event.relatedContent) event.relatedContent = [];
      event.relatedContent.push(newAtt);
    }

    toast.success(`📎 Archivo PDF "${file.name}" adjuntado exitosamente desde la computadora`);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const cfg = EVENT_TYPES_CONFIG[event.type] || EVENT_TYPES_CONFIG.campo;

  // Attendance Dashboard Counts
  const totalInvited = event.participants.length || 1;
  const confirmedList = event.participants.filter(p => p.status === 'Confirmado');
  const notAttendingList = event.participants.filter(p => p.status === 'No asistiré');
  const maybeList = event.participants.filter(p => p.status === 'Tal vez');
  const pendingList = event.participants.filter(p => p.status === 'Pendiente' || p.status === 'No visualizado');

  const handleCreateAttachment = () => {
    if (!attTitle.trim()) {
      toast.error('Por favor, ingresá un nombre para el adjunto');
      return;
    }

    const newAtt: RelatedContent = {
      id: `att-${Date.now()}`,
      type: attType,
      title: attTitle.trim(),
      url: attUrl.trim() || undefined,
      status: 'Vinculado'
    };

    if (onAddAttachmentToEvent) {
      onAddAttachmentToEvent(event.id, newAtt);
    } else {
      if (!event.relatedContent) event.relatedContent = [];
      event.relatedContent.push(newAtt);
    }

    setAttTitle('');
    setAttUrl('');
    setShowAddForm(false);
    toast.success(`Adjunto "${newAtt.title}" agregado al evento`);
  };

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(6px)',
        zIndex: 9999999,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '1rem'
      }}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '680px',
          maxHeight: '88vh',
          backgroundColor: '#1e293b',
          color: '#ffffff',
          boxShadow: '0 25px 60px rgba(0, 0, 0, 0.85)',
          border: '1px solid rgba(245, 158, 11, 0.4)',
          borderRadius: '16px',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
      
      {/* Drawer Header with Event Type Banner */}
      <div style={{
        padding: '1.25rem 1.5rem',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        backgroundColor: 'rgba(30, 41, 59, 0.6)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: '1rem'
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem' }}>
          <div style={{
            width: '44px', height: '44px', borderRadius: '10px',
            backgroundColor: cfg.badgeBg, border: `1px solid ${cfg.color}35`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', flexShrink: 0
          }}>
            {cfg.icon}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: cfg.color, backgroundColor: cfg.badgeBg, padding: '0.1rem 0.45rem', borderRadius: '4px', textTransform: 'uppercase' }}>
                {cfg.label}
              </span>
              {event.isMandatory && (
                <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#ef4444' }}>• Obligatorio</span>
              )}
            </div>

            <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#ffffff' }}>
              {event.title}
            </h2>

            <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
              📅 {event.date} • ⏱️ {event.startTime} hs a {event.endTime} hs
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button
            onClick={() => onDuplicateEvent(event)}
            className="btn-secondary"
            style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem' }}
            title="Duplicar Evento"
          >
            <Copy size={13} />
          </button>
          {activeRole !== 'Player' && (
            <button
              onClick={() => onCancelEvent(event.id)}
              className="btn-secondary"
              style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', color: '#ef4444' }}
              title="Cancelar Evento"
            >
              <Trash2 size={13} />
            </button>
          )}
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.25rem' }}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Drawer Tabs Bar */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        backgroundColor: 'rgba(15, 23, 42, 0.8)',
        padding: '0 1.5rem'
      }}>
        <button
          onClick={() => setActiveTab('info')}
          style={{
            padding: '0.75rem 1rem', fontSize: '0.82rem', fontWeight: activeTab === 'info' ? 800 : 600,
            color: activeTab === 'info' ? '#f59e0b' : '#94a3b8',
            borderBottom: activeTab === 'info' ? '2px solid #f59e0b' : '2px solid transparent',
            background: 'none', borderTop: 'none', borderLeft: 'none', borderRight: 'none', cursor: 'pointer'
          }}
        >
          Información & Contenido
        </button>

        <button
          onClick={() => setActiveTab('attendance')}
          style={{
            padding: '0.75rem 1rem', fontSize: '0.82rem', fontWeight: activeTab === 'attendance' ? 800 : 600,
            color: activeTab === 'attendance' ? '#f59e0b' : '#94a3b8',
            borderBottom: activeTab === 'attendance' ? '2px solid #f59e0b' : '2px solid transparent',
            background: 'none', borderTop: 'none', borderLeft: 'none', borderRight: 'none', cursor: 'pointer'
          }}
        >
          Asistencia & Convocados ({confirmedList.length}/{totalInvited})
        </button>

        <button
          onClick={() => setActiveTab('history')}
          style={{
            padding: '0.75rem 1rem', fontSize: '0.82rem', fontWeight: activeTab === 'history' ? 800 : 600,
            color: activeTab === 'history' ? '#f59e0b' : '#94a3b8',
            borderBottom: activeTab === 'history' ? '2px solid #f59e0b' : '2px solid transparent',
            background: 'none', borderTop: 'none', borderLeft: 'none', borderRight: 'none', cursor: 'pointer'
          }}
        >
          Comentarios & Historial
        </button>
      </div>

      {/* Drawer Tab Content */}
      <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        
        {/* TAB 1: INFORMACIÓN & CONTENIDO */}
        {activeTab === 'info' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* Quick Metrics Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ backgroundColor: 'rgba(30,41,59,0.4)', padding: '0.85rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <span style={{ fontSize: '0.68rem', color: '#94a3b8', textTransform: 'uppercase' }}>Ubicación</span>
                <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#ffffff', display: 'block', marginTop: '0.2rem' }}>
                  📍 {event.location}
                </span>
              </div>

              <div style={{ backgroundColor: 'rgba(30,41,59,0.4)', padding: '0.85rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <span style={{ fontSize: '0.68rem', color: '#94a3b8', textTransform: 'uppercase' }}>Staff Responsable</span>
                <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#ffffff', display: 'block', marginTop: '0.2rem' }}>
                  👤 {event.responsibleStaffName}
                </span>
              </div>
            </div>

            {/* Description */}
            {event.description && (
              <div style={{ backgroundColor: 'rgba(30,41,59,0.4)', padding: '1rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase' }}>Descripción & Indicaciones</span>
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                  {event.description}
                </p>
              </div>
            )}

            {/* Related Content & Attachments Section */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', backgroundColor: 'rgba(15,23,42,0.6)', padding: '1rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Paperclip size={14} /> Contenido & Adjuntos Vinculados ({event.relatedContent?.length || 0})
                </span>

                {activeRole !== 'Player' && (
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.mp4"
                      style={{ display: 'none' }}
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="btn-primary"
                      style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <Upload size={13} /> Subir PDF desde tu Computadora
                    </button>
                    <button
                      onClick={() => setShowAddForm(!showAddForm)}
                      className="btn-secondary"
                      style={{ padding: '0.3rem 0.65rem', fontSize: '0.72rem', color: '#f59e0b', borderColor: 'rgba(245,158,11,0.3)' }}
                    >
                      + Enlace Manual
                    </button>
                  </div>
                )}
              </div>

              {/* Form to attach new content on existing event */}
              {showAddForm && (
                <div style={{
                  backgroundColor: 'rgba(30,41,59,0.6)', border: '1px solid rgba(245,158,11,0.3)',
                  padding: '0.85rem', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '0.65rem'
                }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#ffffff' }}>Agregar Adjunto a este Evento</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.5rem' }}>
                    <input
                      type="text"
                      placeholder="Nombre del archivo o cuestionario..."
                      value={attTitle}
                      onChange={(e) => setAttTitle(e.target.value)}
                      style={{ backgroundColor: 'rgba(15,23,42,0.6)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', padding: '0.4rem 0.6rem', color: '#ffffff', fontSize: '0.78rem' }}
                    />
                    <select
                      value={attType}
                      onChange={(e) => setAttType(e.target.value as any)}
                      style={{ backgroundColor: 'rgba(15,23,42,0.6)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', padding: '0.4rem 0.6rem', color: '#ffffff', fontSize: '0.78rem' }}
                    >
                      <option value="file">📄 Archivo / Documento PDF</option>
                      <option value="video">🎥 Enlace de Video / Clip</option>
                      <option value="wellness">📋 Cuestionario Wellness / Form</option>
                      <option value="strength">🏋️‍♂️ Rutina / Plan de Pesas</option>
                      <option value="gps">📡 Cargas GPS Session</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="text"
                      placeholder="URL o enlace (opcional)..."
                      value={attUrl}
                      onChange={(e) => setAttUrl(e.target.value)}
                      style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', padding: '0.4rem 0.6rem', color: '#ffffff', fontSize: '0.78rem' }}
                    />
                    <button onClick={handleCreateAttachment} className="btn-primary" style={{ padding: '0.4rem 0.85rem', fontSize: '0.75rem', fontWeight: 800 }}>
                      Guardar Adjunto
                    </button>
                  </div>
                </div>
              )}

              {/* List of attachments */}
              {event.relatedContent && event.relatedContent.length > 0 ? (
                event.relatedContent.map(rc => (
                  <div key={rc.id} style={{
                    backgroundColor: 'rgba(15,23,42,0.6)', border: '1px solid rgba(245,158,11,0.2)',
                    padding: '0.75rem 1rem', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <FileText size={16} color="#f59e0b" />
                      <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#ffffff' }}>{rc.title}</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#10b981', backgroundColor: 'rgba(16,185,129,0.12)', padding: '0.15rem 0.5rem', borderRadius: '4px' }}>
                        {rc.status || 'Vinculado'}
                      </span>
                      {onRemoveAttachmentFromEvent && (
                        <button
                          onClick={() => onRemoveAttachmentFromEvent(event.id, rc.id)}
                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.15rem' }}
                          title="Eliminar adjunto"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <span style={{ fontSize: '0.78rem', color: '#64748b', fontStyle: 'italic' }}>
                  Sin archivos ni cuestionarios adjuntos. Podés hacer click en "+ Adjuntar Nuevo Archivo".
                </span>
              )}
            </div>

          </div>
        )}

        {/* TAB 2: ATTENDANCE DASHBOARD */}
        {activeTab === 'attendance' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {/* KPI Summary Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
              <div style={{ backgroundColor: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)', padding: '0.75rem', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#10b981' }}>{confirmedList.length}</span>
                <span style={{ fontSize: '0.65rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Confirmados</span>
              </div>

              <div style={{ backgroundColor: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', padding: '0.75rem', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#ef4444' }}>{notAttendingList.length}</span>
                <span style={{ fontSize: '0.65rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>No Asistirán</span>
              </div>

              <div style={{ backgroundColor: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.2)', padding: '0.75rem', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#f59e0b' }}>{maybeList.length}</span>
                <span style={{ fontSize: '0.65rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Tal Vez</span>
              </div>

              <div style={{ backgroundColor: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.2)', padding: '0.75rem', borderRadius: '8px', textAlign: 'center' }}>
                <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#60a5fa' }}>{pendingList.length}</span>
                <span style={{ fontSize: '0.65rem', color: '#94a3b8', display: 'block', textTransform: 'uppercase' }}>Pendientes</span>
              </div>
            </div>

            {/* Reminder Button */}
            {pendingList.length > 0 && (
              <button
                onClick={() => onSendReminder(event.id)}
                className="btn-primary"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                  padding: '0.6rem', fontSize: '0.8rem', fontWeight: 800, borderRadius: '8px'
                }}
              >
                <Bell size={14} /> Enviar Recordatorio Prioritario a Pendientes ({pendingList.length})
              </button>
            )}

            {/* Participants Table */}
            <div style={{ backgroundColor: 'rgba(15,23,42,0.6)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ backgroundColor: 'rgba(30,41,59,0.8)', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                    <th style={{ padding: '0.65rem 0.85rem', color: '#94a3b8' }}>Jugador / Staff</th>
                    <th style={{ padding: '0.65rem 0.85rem', color: '#94a3b8' }}>Posición</th>
                    <th style={{ padding: '0.65rem 0.85rem', color: '#94a3b8' }}>Estado</th>
                    <th style={{ padding: '0.65rem 0.85rem', color: '#94a3b8' }}>Hora Confirmación</th>
                  </tr>
                </thead>
                <tbody>
                  {event.participants.map(p => (
                    <tr key={p.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '0.65rem 0.85rem', fontWeight: 700, color: '#ffffff' }}>{p.name}</td>
                      <td style={{ padding: '0.65rem 0.85rem', color: '#cbd5e1' }}>{p.position || p.role}</td>
                      <td style={{ padding: '0.65rem 0.85rem' }}>
                        <span style={{
                          fontWeight: 800, fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '4px',
                          backgroundColor: p.status === 'Confirmado' ? 'rgba(16,185,129,0.15)' : p.status === 'No asistiré' ? 'rgba(239,68,68,0.15)' : 'rgba(96,165,250,0.15)',
                          color: p.status === 'Confirmado' ? '#10b981' : p.status === 'No asistiré' ? '#ef4444' : '#60a5fa'
                        }}>
                          {p.status}
                        </span>
                        {p.absenceReason && (
                          <span style={{ display: 'block', fontSize: '0.62rem', color: '#ef4444', fontStyle: 'italic', marginTop: '0.1rem' }}>
                            Motivo: {p.absenceReason}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '0.65rem 0.85rem', color: '#94a3b8' }}>{p.confirmedAt || '--:--'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>
        )}

        {/* TAB 3: COMENTARIOS & HISTORIAL */}
        {activeTab === 'history' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase' }}>
              💬 Comentarios del Staff & Plantel
            </span>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="Escribir un comentario o indicación táctica..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                style={{ flex: 1, backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', padding: '0.6rem 0.85rem', color: '#ffffff', fontSize: '0.8rem' }}
              />
              <button className="btn-primary" style={{ padding: '0.6rem 1rem' }} onClick={() => setCommentText('')}>
                <Send size={14} />
              </button>
            </div>
          </div>
        )}

      </div>

    </div>
  </div>,
  document.body
  );
}
export default EventDetailsDrawer;
