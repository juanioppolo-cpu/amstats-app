import type { VideoEvent, Player, TaggingTemplate } from './types';
import { X, Save, Trash2, Tag, Plus, CheckCircle, AlertTriangle } from 'lucide-react';
import { useState, useEffect } from 'react';

interface InspectorEventoProps {
  eventId: string;
  events: VideoEvent[];
  players: Player[];
  selectedDivision: string;
  onClose: () => void;
  onSave: (id: string, data: any) => void;
  onDelete: (id: string) => void;
}

export function InspectorEvento({ eventId, events, players, selectedDivision, onClose, onSave, onDelete }: InspectorEventoProps) {
  const event = events.find(e => e.id === eventId);
  
  const [player_id, setPlayerId] = useState('');
  const [team_id, setTeamId] = useState('');
  const [result, setResult] = useState('');
  const [notes, setNotes] = useState('');
  const [zone, setZone] = useState('');
  const [labels, setLabels] = useState<Array<{label_group: string, label_value: string}>>([]);
  const [newLabelGroup, setNewLabelGroup] = useState('General');
  const [newLabelValue, setNewLabelValue] = useState('');

  useEffect(() => {
    if (event) {
      setPlayerId(event.player_id || '');
      setTeamId(event.team_id || '');
      setResult(event.stat_value || ''); // mapping stat_value to result dropdown temporarily
      setNotes(event.notes || '');
      setZone(event.zone || '');
      setLabels(event.labels || []);
    }
  }, [event]);

  if (!event) return null;

  const handleSave = () => {
    onSave(eventId, {
      player_id: player_id || null,
      team_id: team_id || null,
      stat_value: result, // in the original code, this was mapped this way
      notes,
      zone,
      labels
    });
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '320px', minWidth: '320px', flexShrink: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Inspector de Evento</h3>
        <button onClick={onClose} className="btn-secondary" style={{ padding: '0.25rem', border: 'none', background: 'transparent' }}>
          <X size={18} />
        </button>
      </div>
      
      <div style={{ fontSize: '0.85rem', color: '#60a5fa', fontWeight: 700, textTransform: 'uppercase' }}>
        {event.action_type} <span style={{ color: '#94a3b8', fontWeight: 400, marginLeft: '0.5rem' }}>{Math.floor(event.timestamp_seconds / 60)}:{Math.floor(event.timestamp_seconds % 60).toString().padStart(2, '0')}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div className="field">
          <label style={{ fontSize: '0.75rem' }}>Atleta / Jugador</label>
          <select 
            value={player_id}
            onChange={e => setPlayerId(e.target.value)}
            style={{ backgroundColor: '#0f172a', fontSize: '0.85rem', padding: '0.4rem' }}
          >
            <option value="">-- Sin Atleta --</option>
            {players.map(p => (
              <option key={p.id} value={p.id}>{p.full_name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label style={{ fontSize: '0.75rem' }}>Equipo</label>
          <select 
            value={team_id}
            onChange={e => setTeamId(e.target.value)}
            style={{ backgroundColor: '#0f172a', fontSize: '0.85rem', padding: '0.4rem' }}
          >
            <option value={selectedDivision}>Nosotros</option>
            <option value="opponent">Rival</option>
          </select>
        </div>

        <div className="field">
          <label style={{ fontSize: '0.75rem' }}>Resultado</label>
          <select 
            value={result}
            onChange={e => setResult(e.target.value)}
            style={{ backgroundColor: '#0f172a', fontSize: '0.85rem', padding: '0.4rem' }}
          >
            <option value="positive">Ganado (Positivo)</option>
            <option value="neutral">Neutral</option>
            <option value="negative">Perdido (Negativo)</option>
          </select>
        </div>

        <div className="field">
          <label style={{ fontSize: '0.75rem' }}>Notas del Analista</label>
          <textarea 
            value={notes}
            onChange={e => setNotes(e.target.value)}
            rows={2}
            style={{ backgroundColor: '#0f172a', resize: 'none', fontSize: '0.85rem', padding: '0.5rem' }}
            placeholder="Observaciones de la jugada..."
          />
        </div>

        {/* Labels section */}
        <div>
          <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
            <Tag size={12} /> Etiquetas Activas
          </label>
          {labels.length === 0 ? (
            <div style={{ fontSize: '0.8rem', color: '#475569', fontStyle: 'italic', padding: '0.5rem', background: 'rgba(255,255,255,0.02)', borderRadius: '6px' }}>Ninguna etiqueta aplicada.</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {labels.map((lbl, idx) => (
                <div key={idx} style={{ 
                  backgroundColor: 'rgba(96,165,250,0.15)', border: '1px solid #3b82f6', 
                  borderRadius: '6px', padding: '0.2rem 0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem',
                  fontSize: '0.75rem', color: '#60a5fa'
                }}>
                  <span style={{ opacity: 0.7 }}>{lbl.label_group}:</span>
                  <span style={{ fontWeight: 600 }}>{lbl.label_value}</span>
                  <button 
                    onClick={() => setLabels(labels.filter((_, i) => i !== idx))}
                    style={{ background: 'transparent', border: 'none', color: '#ef4444', padding: 0, cursor: 'pointer', display: 'flex', marginLeft: '0.2rem' }}
                  ><X size={12} /></button>
                </div>
              ))}
            </div>
          )}
          
          <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.5rem' }}>
            <input 
              type="text" 
              placeholder="Grupo (ej: Táctica)" 
              value={newLabelGroup}
              onChange={e => setNewLabelGroup(e.target.value)}
              style={{ flex: 1, backgroundColor: '#0f172a', fontSize: '0.75rem', padding: '0.4rem' }}
            />
            <input 
              type="text" 
              placeholder="Valor" 
              value={newLabelValue}
              onChange={e => setNewLabelValue(e.target.value)}
              style={{ flex: 1, backgroundColor: '#0f172a', fontSize: '0.75rem', padding: '0.4rem' }}
            />
            <button 
              onClick={() => {
                if (newLabelGroup && newLabelValue) {
                  setLabels([...labels, { label_group: newLabelGroup, label_value: newLabelValue }]);
                  setNewLabelValue('');
                }
              }}
              className="btn-primary" 
              style={{ padding: '0 0.5rem' }}
            ><Plus size={14} /></button>
          </div>
        </div>
      </div>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
        <button onClick={() => onDelete(eventId)} className="btn-secondary" style={{ color: '#ef4444', borderColor: '#ef444430', background: 'rgba(239,68,68,0.1)' }}>
          <Trash2 size={16} /> Eliminar
        </button>
        <button onClick={handleSave} className="btn-primary">
          <Save size={16} /> Guardar
        </button>
      </div>
    </div>
  );
}

export default InspectorEvento;
