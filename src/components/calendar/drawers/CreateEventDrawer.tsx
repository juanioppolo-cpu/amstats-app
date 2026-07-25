import React, { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  X, Check, Calendar as CalIcon, Clock, MapPin, User, Users, Shield, 
  Bell, Paperclip, Repeat, AlertCircle, Plus, FileText, CheckCircle2, Trash2, Link, FileUp, Upload
} from 'lucide-react';
import { toast } from 'sonner';
import type { CalendarEvent, EventTypeKey, NotificationConfig, RecurrenceRule, RelatedContent } from '../types';
import { EVENT_TYPES_CONFIG, MOCK_TEAMS, MOCK_GROUPS, MOCK_STAFF } from '../mockCalendarData';

interface CreateEventDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateEvent: (newEvent: Omit<CalendarEvent, 'id'>) => void;
}

export function CreateEventDrawer({
  isOpen,
  onClose,
  onCreateEvent
}: CreateEventDrawerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [type, setType] = useState<EventTypeKey>('campo');
  const [date, setDate] = useState('2026-07-23');
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('11:00');
  const [isAllDay, setIsAllDay] = useState(false);
  const [location, setLocation] = useState('Cancha Principal No. 1');
  const [description, setDescription] = useState('');
  const [responsibleStaffId, setResponsibleStaffId] = useState('st-1');
  const [visibility, setVisibility] = useState<'Public' | 'Team' | 'Group' | 'Private' | 'Confidential'>('Team');

  // Rules
  const [isMandatory, setIsMandatory] = useState(true);
  const [requiresConfirmation, setRequiresConfirmation] = useState(true);
  const [allowComments, setAllowComments] = useState(true);
  const [allowGuests, setAllowGuests] = useState(false);
  const [participantLimit, setParticipantLimit] = useState<number | undefined>(undefined);
  const [waitingListEnabled, setWaitingListEnabled] = useState(false);
  const [isPrivate, setIsPrivate] = useState(false);
  const [isMedicalConfidential, setIsMedicalConfidential] = useState(false);

  // Recurrence
  const [recFrequency, setRecFrequency] = useState<'none' | 'daily' | 'weekly' | 'biweekly' | 'monthly'>('none');

  // Notifications
  const [notifyImmediate, setNotifyImmediate] = useState(true);
  const [notify24h, setNotify24h] = useState(true);
  const [notify2h, setNotify2h] = useState(true);
  const [notify15m, setNotify15m] = useState(false);
  const [notifyTimeChange, setNotifyTimeChange] = useState(true);
  const [notifyLocationChange, setNotifyLocationChange] = useState(true);
  const [notifyCancellation, setNotifyCancellation] = useState(true);

  // Selected Participants Chips
  const [selectedChips, setSelectedChips] = useState<string[]>(['Plantel Superior', 'Staff Técnico']);
  const [newChipInput, setNewChipInput] = useState('');

  // Attachments State
  const [attachments, setAttachments] = useState<RelatedContent[]>([
    { id: 'rc-101', type: 'wellness', title: 'Cuestionario Wellness Pre-Entreno', status: 'Pendiente' }
  ]);
  const [attachmentTitle, setAttachmentTitle] = useState('');
  const [attachmentType, setAttachmentType] = useState<RelatedContent['type']>('file');
  const [attachmentUrl, setAttachmentUrl] = useState('');

  // ALL HOOKS ARE DECLARED ABOVE - SAFE CONDITIONAL RETURN BELOW
  if (!isOpen) return null;

  const handleAddChip = () => {
    if (newChipInput.trim() && !selectedChips.includes(newChipInput.trim())) {
      setSelectedChips([...selectedChips, newChipInput.trim()]);
      setNewChipInput('');
    }
  };

  const handleRemoveChip = (chip: string) => {
    setSelectedChips(selectedChips.filter(c => c !== chip));
  };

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

    setAttachments(prev => [...prev, newAtt]);
    toast.success(`📎 Archivo "${file.name}" cargado desde la computadora`);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAddAttachment = () => {
    if (!attachmentTitle.trim()) {
      toast.error('Por favor, ingresá un nombre o título para el adjunto');
      return;
    }
    const newAtt: RelatedContent = {
      id: `att-${Date.now()}`,
      type: attachmentType,
      title: attachmentTitle.trim(),
      url: attachmentUrl.trim() || undefined,
      status: 'Vinculado'
    };
    setAttachments(prev => [...prev, newAtt]);
    setAttachmentTitle('');
    setAttachmentUrl('');
    toast.success(`Adjunto "${newAtt.title}" agregado al evento`);
  };

  const handleRemoveAttachment = (attId: string) => {
    setAttachments(prev => prev.filter(a => a.id !== attId));
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setLocation('Cancha Principal No. 1');
    setAttachments([
      { id: 'rc-101', type: 'wellness', title: 'Cuestionario Wellness Pre-Entreno', status: 'Pendiente' }
    ]);
    setSelectedChips(['Plantel Superior', 'Staff Técnico']);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Por favor, ingresá un título para el evento');
      return;
    }

    const respStaff = MOCK_STAFF.find(s => s.id === responsibleStaffId);

    const payload: Omit<CalendarEvent, 'id'> = {
      title: title.trim(),
      type,
      date,
      startTime: isAllDay ? '00:00' : startTime,
      endTime: isAllDay ? '23:59' : endTime,
      isAllDay,
      location: location.trim() || 'Sede Central',
      description,
      responsibleStaffId,
      responsibleStaffName: respStaff ? respStaff.name : 'Staff General',
      teamId: 'plantel-superior',
      visibility,
      isMandatory,
      requiresConfirmation,
      allowComments,
      allowGuests,
      waitingListEnabled,
      isPrivate,
      isMedicalConfidential,
      targetGroupNames: selectedChips,
      participants: [
        { id: 'p-1', name: 'Santiago Gómez', role: 'Player', position: 'Pilar Derecho', status: 'Pendiente', lastNotificationStatus: 'Entregado' },
        { id: 'p-2', name: 'Mateo Rossi', role: 'Player', position: 'Medio Scrum', status: 'Pendiente', lastNotificationStatus: 'Entregado' },
        { id: 'p-3', name: 'Juan Cruz Mallía', role: 'Player', position: 'Apertura', status: 'Pendiente', lastNotificationStatus: 'Entregado' }
      ],
      notifications: {
        channels: ['in_app', 'push', 'email'],
        notifyImmediate,
        notify24h,
        notify2h,
        notify15m,
        notifyTimeChange,
        notifyLocationChange,
        notifyCancellation,
        remindUnconfirmedOnly: true
      },
      relatedContent: attachments
    };

    onCreateEvent(payload);
    resetForm();
    onClose();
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
        
        {/* Drawer Header */}
        <div style={{
          padding: '1.25rem 1.5rem',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          backgroundColor: '#0f172a',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <CalIcon size={22} color="#f59e0b" />
            <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 900, color: '#ffffff' }}>
              Crear Nuevo Evento Operativo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: '0.35rem' }}
          >
            <X size={22} />
          </button>
        </div>

        {/* Drawer Form Body */}
        <form onSubmit={handleFormSubmit} style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        
        {/* 1. INFORMACIÓN GENERAL */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            1. Información General
          </span>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '0.35rem' }}>
              Título del Evento *
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Entrenamiento de Campo - Claridad de Scrums"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: 'rgba(30,41,59,0.4)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                color: '#ffffff',
                fontSize: '0.9rem',
                outline: 'none'
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '0.35rem' }}>
                Tipo de Evento *
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as EventTypeKey)}
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(30,41,59,0.4)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  color: '#ffffff',
                  fontSize: '0.85rem'
                }}
              >
                {Object.values(EVENT_TYPES_CONFIG).map(t => (
                  <option key={t.key} value={t.key} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                    {t.icon} {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '0.35rem' }}>
                Fecha *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(30,41,59,0.4)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  padding: '0.6rem 0.85rem',
                  color: '#ffffff',
                  fontSize: '0.85rem'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', alignItems: 'center' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '0.35rem' }}>
                Hora Inicio
              </label>
              <input
                type="time"
                disabled={isAllDay}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(30,41,59,0.4)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  padding: '0.55rem 0.65rem',
                  color: '#ffffff',
                  fontSize: '0.85rem'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.75rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '0.35rem' }}>
                Hora Fin
              </label>
              <input
                type="time"
                disabled={isAllDay}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                style={{
                  width: '100%',
                  backgroundColor: 'rgba(30,41,59,0.4)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  padding: '0.55rem 0.65rem',
                  color: '#ffffff',
                  fontSize: '0.85rem'
                }}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#cbd5e1', marginTop: '1.2rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isAllDay}
                onChange={(e) => setIsAllDay(e.target.checked)}
              />
              Todo el día
            </label>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '0.35rem' }}>
              Lugar / Instalación *
            </label>
            <input
              type="text"
              placeholder="Ej: Cancha 1, Gimnasio, Sala de Video..."
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: 'rgba(30,41,59,0.4)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                color: '#ffffff',
                fontSize: '0.85rem'
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 700, marginBottom: '0.35rem' }}>
              Staff Responsable *
            </label>
            <select
              value={responsibleStaffId}
              onChange={(e) => setResponsibleStaffId(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: 'rgba(30,41,59,0.4)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '0.6rem 0.85rem',
                color: '#ffffff',
                fontSize: '0.85rem'
              }}
            >
              {MOCK_STAFF.map(s => (
                <option key={s.id} value={s.id} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                  {s.name} ({s.title})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 2. PARTICIPANTES & CONVOCATORIA */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            2. Convocados & Grupos Destinatarios
          </span>

          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            {selectedChips.map(chip => (
              <span
                key={chip}
                style={{
                  backgroundColor: 'rgba(245,158,11,0.15)',
                  border: '1px solid rgba(245,158,11,0.3)',
                  color: '#f59e0b',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '0.25rem 0.6rem',
                  borderRadius: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                {chip}
                <X size={12} style={{ cursor: 'pointer' }} onClick={() => handleRemoveChip(chip)} />
              </span>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              placeholder="Agregar grupo o jugador (Ej: Forwards, Backs, Lesionados)..."
              value={newChipInput}
              onChange={(e) => setNewChipInput(e.target.value)}
              style={{
                flex: 1,
                backgroundColor: 'rgba(30,41,59,0.4)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '0.5rem 0.75rem',
                color: '#ffffff',
                fontSize: '0.8rem'
              }}
            />
            <button
              type="button"
              onClick={handleAddChip}
              className="btn-secondary"
              style={{ padding: '0.5rem 0.85rem', fontSize: '0.78rem' }}
            >
              + Agregar
            </button>
          </div>
        </div>

        {/* 3. ADJUNTOS & CONTENIDO RELACIONADO (NUEVA SECCIÓN DE ARCHIVOS) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', backgroundColor: 'rgba(15,23,42,0.6)', padding: '1rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Paperclip size={14} /> 3. Adjuntos & Contenido Vinculado ({attachments.length})
            </span>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.mp4"
              style={{ display: 'none' }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary"
              style={{
                padding: '0.35rem 0.75rem', fontSize: '0.72rem', fontWeight: 800,
                display: 'flex', alignItems: 'center', gap: '0.35rem', borderRadius: '6px'
              }}
            >
              <Upload size={13} /> Subir PDF / Archivo desde tu Computadora
            </button>
          </div>

          {/* List of current attachments */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {attachments.map(att => (
              <div key={att.id} style={{
                backgroundColor: 'rgba(30,41,59,0.6)', border: '1px solid rgba(245,158,11,0.2)',
                padding: '0.55rem 0.75rem', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileText size={14} color="#f59e0b" />
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#ffffff' }}>{att.title}</span>
                  <span style={{ fontSize: '0.65rem', color: '#94a3b8', backgroundColor: 'rgba(255,255,255,0.05)', padding: '0.1rem 0.4rem', borderRadius: '4px', textTransform: 'uppercase' }}>
                    {att.type}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveAttachment(att.id)}
                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.2rem' }}
                  title="Eliminar adjunto"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          {/* Add Attachment Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.25rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="Nombre del archivo, video o documento..."
                value={attachmentTitle}
                onChange={(e) => setAttachmentTitle(e.target.value)}
                style={{
                  backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px', padding: '0.45rem 0.65rem', color: '#ffffff', fontSize: '0.78rem'
                }}
              />
              <select
                value={attachmentType}
                onChange={(e) => setAttachmentType(e.target.value as any)}
                style={{
                  backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px', padding: '0.45rem 0.65rem', color: '#ffffff', fontSize: '0.78rem'
                }}
              >
                <option value="file">📄 Archivo / Documento PDF</option>
                <option value="video">🎥 Enlace de Video / Clip</option>
                <option value="wellness">📋 Cuestionario Wellness / Form</option>
                <option value="strength">🏋️‍♂️ Rutina / Plan de Pesas</option>
                <option value="gps">📡 Cargas GPS Session</option>
                <option value="travel">✈️ Itinerario de Viaje</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="Enlace o URL opcional (http://...)..."
                value={attachmentUrl}
                onChange={(e) => setAttachmentUrl(e.target.value)}
                style={{
                  flex: 1, backgroundColor: 'rgba(30,41,59,0.4)', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '6px', padding: '0.45rem 0.65rem', color: '#ffffff', fontSize: '0.78rem'
                }}
              />
              <button
                type="button"
                onClick={handleAddAttachment}
                className="btn-secondary"
                style={{ padding: '0.45rem 0.85rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem', color: '#f59e0b', borderColor: 'rgba(245,158,11,0.3)' }}
              >
                <Plus size={13} /> Adjuntar
              </button>
            </div>
          </div>
        </div>

        {/* 4. REGLAS Y NOTIFICACIONES */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            4. Reglas de Asistencia & Notificaciones
          </span>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#cbd5e1', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isMandatory}
                onChange={(e) => setIsMandatory(e.target.checked)}
              />
              Asistencia Obligatoria
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#cbd5e1', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={requiresConfirmation}
                onChange={(e) => setRequiresConfirmation(e.target.checked)}
              />
              Exigir Confirmación
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#cbd5e1', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={notifyImmediate}
                onChange={(e) => setNotifyImmediate(e.target.checked)}
              />
              Notificar Inmediato al Publicar
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: '#cbd5e1', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={notify24h}
                onChange={(e) => setNotify24h(e.target.checked)}
              />
              Recordatorio 24 horas antes
            </label>
          </div>
        </div>

        {/* Form Action Footer */}
        <div style={{ marginTop: 'auto', display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
          <button type="button" onClick={onClose} className="btn-secondary" style={{ padding: '0.65rem 1.25rem' }}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" style={{ padding: '0.65rem 1.75rem', fontWeight: 800 }}>
            Publicar Evento Operativo
          </button>
        </div>

      </form>
    </div>
  </div>,
  document.body
  );
}
export default CreateEventDrawer;
