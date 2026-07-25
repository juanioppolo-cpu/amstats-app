import { useState } from 'react';
import { Download, Edit3, Trash2 } from 'lucide-react';
import type { VideoEvent, TagButton, TagButtonGroup, Player } from './types';

interface LineaDeTiempoProps {
  events: VideoEvent[];
  filteredEvents: VideoEvent[];
  buttons: TagButton[];
  buttonGroups: TagButtonGroup[];
  players: Player[];
  effectiveDuration: number;
  activeSport: 'rugby' | 'hockey';
  selectedDivision: string;
  currentTime: number;
  selectedEventId: string | null;
  setSelectedEventId: (id: string | null) => void;
  onSeek: (time: number) => void;
  onDeleteEvent: (id: string) => void;
  onExportCSV: () => void;
  videoStartOffset?: number;

  // Filter states and setters passed from parent
  searchNotes: string;
  setSearchNotes: (v: string) => void;
  filterPlayerId: string;
  setFilterPlayerId: (v: string) => void;
  filterActionType: string;
  setFilterActionType: (v: string) => void;
  filterTeamType: string;
  setFilterTeamType: (v: string) => void;
  filterPeriod: string;
  setFilterPeriod: (v: string) => void;
  swimlanes: Array<{
    lane_name: string;
    order: number;
    marker_style: string;
    color: string;
    button_id?: string;
  }>;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export function LineaDeTiempo({
  events,
  filteredEvents,
  buttons,
  buttonGroups,
  players,
  effectiveDuration,
  activeSport,
  selectedDivision,
  currentTime,
  selectedEventId,
  setSelectedEventId,
  onSeek,
  onDeleteEvent,
  onExportCSV,
  videoStartOffset = 0,

  searchNotes,
  setSearchNotes,
  filterPlayerId,
  setFilterPlayerId,
  filterActionType,
  setFilterActionType,
  filterTeamType,
  setFilterTeamType,
  filterPeriod,
  setFilterPeriod,
  swimlanes
}: LineaDeTiempoProps) {
  const [hoveredEvent, setHoveredEvent] = useState<VideoEvent | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Custom relative formatter for matching clocks
  const formatRelativeTime = (s: number) => {
    const relativeSecs = s - videoStartOffset;
    const isNegative = relativeSecs < 0;
    const absoluteSecs = Math.abs(relativeSecs);
    const m = Math.floor(absoluteSecs / 60);
    const sec = Math.floor(absoluteSecs % 60);
    return `${isNegative ? '-' : ''}${m}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', flex: 1, minWidth: 0 }}>
      {/* 1. Visual swimlanes card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
          <h3 style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            Línea del Tiempo de Jugadas
          </h3>
          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>
            Duración Total: {formatTime(effectiveDuration)}
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', background: 'rgba(15,23,42,0.2)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.03)' }}>
          {swimlanes.map(lane => {
            const laneEvents = filteredEvents.filter(e => {
              const btn = buttons.find(b => b.id === e.button_id);
              const resolvedLane = btn ? (btn.timeline_lane_name || btn.name) : e.action_type;
              return resolvedLane.toLowerCase() === lane.lane_name.toLowerCase();
            });
            
            return (
              <div key={lane.lane_name} style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ width: '120px', textTransform: 'uppercase', fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8', letterSpacing: '0.5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={lane.lane_name}>
                  {lane.lane_name}
                </div>

                {/* Track lane */}
                <div style={{ flex: 1, height: '24px', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '4px', position: 'relative', border: '1px solid rgba(255,255,255,0.03)' }}>
                  {/* Current playhead indicator */}
                  {effectiveDuration > 0 && (
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: `${(currentTime / effectiveDuration) * 100}%`,
                      width: '1px',
                      backgroundColor: '#ef4444',
                      zIndex: 10,
                      boxShadow: '0 0 4px #ef4444'
                    }} />
                  )}

                  {/* Render events in lane */}
                  {laneEvents.map(ev => {
                    const startPct = (ev.clip_start_seconds / effectiveDuration) * 100;
                    const durationPct = ((ev.clip_end_seconds - ev.clip_start_seconds) / effectiveDuration) * 100;
                    
                    const isHovered = hoveredEvent?.id === ev.id;
                    const isSelected = selectedEventId === ev.id;
                    const scaleStr = isHovered || isSelected ? 'scale(1.3)' : 'scale(1)';

                    let markerStyle: React.CSSProperties = {
                      position: 'absolute',
                      left: `${startPct}%`,
                      cursor: 'pointer',
                      transition: 'transform 0.15s',
                      zIndex: isHovered ? 20 : isSelected ? 15 : 5
                    };

                    if (lane.marker_style === 'circle') {
                      markerStyle = {
                        ...markerStyle,
                        top: '50%',
                        transform: `translate(-50%, -50%) ${scaleStr}`,
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: lane.color,
                        boxShadow: `0 0 6px ${lane.color}cc`
                      };
                    } else if (lane.marker_style === 'square') {
                      markerStyle = {
                        ...markerStyle,
                        top: '50%',
                        transform: `translate(-50%, -50%) ${scaleStr}`,
                        width: '8px',
                        height: '8px',
                        backgroundColor: lane.color,
                        boxShadow: `0 0 6px ${lane.color}cc`
                      };
                    } else if (lane.marker_style === 'dashed') {
                      markerStyle = {
                        ...markerStyle,
                        top: '2px',
                        bottom: '2px',
                        width: '2px',
                        borderLeft: `2px dashed ${lane.color}`,
                        transform: scaleStr
                      };
                    } else { // 'standard' (vertical bar)
                      markerStyle = {
                        ...markerStyle,
                        top: '4px',
                        bottom: '4px',
                        width: '4px',
                        backgroundColor: lane.color,
                        borderRadius: '2px',
                        boxShadow: `0 0 4px ${lane.color}aa`,
                        transform: isHovered ? 'scaleY(1.25)' : 'scaleY(1)'
                      };
                    }

                    return (
                      <div
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSeek(ev.timestamp_seconds);
                        }}
                        onMouseEnter={(e) => {
                          setHoveredEvent(ev);
                          setTooltipPos({ x: e.clientX, y: e.clientY - 95 });
                        }}
                        onMouseMove={(e) => {
                          setTooltipPos({ x: e.clientX, y: e.clientY - 95 });
                        }}
                        onMouseLeave={() => {
                          setHoveredEvent(null);
                        }}
                        style={markerStyle}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}

          {swimlanes.length === 0 && (
            <div style={{ textAlign: 'center', color: '#64748b', fontSize: '0.85rem', padding: '1rem' }}>
              Aún no hay acciones registradas. Empezá a etiquetar eventos para verlos en la línea de tiempo.
            </div>
          )}
        </div>

        {/* Timeline axis marks */}
        <div style={{ display: 'flex', marginLeft: '136px', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace', padding: '0 0.5rem' }}>
          <span>{formatRelativeTime(0)}</span>
          <span>{formatRelativeTime(Math.floor(effectiveDuration * 0.25))}</span>
          <span>{formatRelativeTime(Math.floor(effectiveDuration * 0.5))}</span>
          <span>{formatRelativeTime(Math.floor(effectiveDuration * 0.75))}</span>
          <span>{formatRelativeTime(effectiveDuration)}</span>
        </div>
      </div>

      {/* 2. Filters & Event List Table Card */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '350px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h3 style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            Registro de Eventos ({filteredEvents.length})
          </h3>
          <button 
            onClick={onExportCSV} 
            className="btn-secondary" 
            style={{ padding: '0.35rem 0.75rem', display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.8rem' }}
          >
            <Download size={14} /> Exportar CSV
          </button>
        </div>

        {/* Filters block */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem' }}>
          <div className="field">
            <input 
              type="text" 
              placeholder="Buscar notas/acciones..." 
              value={searchNotes} 
              onChange={e => setSearchNotes(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem' }}
            />
          </div>
          
          <div className="field">
            <select 
              value={filterPlayerId} 
              onChange={e => setFilterPlayerId(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem' }}
            >
              <option value="all">Todos los Atletas</option>
              {players.map(p => (
                <option key={p.id} value={p.id}>{p.full_name}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <select 
              value={filterActionType} 
              onChange={e => setFilterActionType(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem' }}
            >
              <option value="all">Todas las Categorías</option>
              {Array.from(new Set(events.map(e => e.action_type))).map(act => (
                <option key={act} value={act}>{act.toUpperCase()}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <select 
              value={filterTeamType} 
              onChange={e => setFilterTeamType(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem' }}
            >
              <option value="all">Todos los Equipos</option>
              <option value="us">Nuestro Equipo</option>
              <option value="opponent">Rival</option>
            </select>
          </div>

          <div className="field">
            <select 
              value={filterPeriod} 
              onChange={e => setFilterPeriod(e.target.value)}
              style={{ padding: '0.4rem 0.6rem', fontSize: '0.8rem' }}
            >
              <option value="all">Todos los Tiempos</option>
              <option value="p1">{activeSport === 'rugby' ? 'Primer Tiempo (0-40\')' : 'Primer Tiempo (0-30\')'}</option>
              <option value="p2">{activeSport === 'rugby' ? 'Segundo Tiempo (40\'+)' : 'Segundo Tiempo (30\'+)'}</option>
            </select>
          </div>
        </div>

        {/* Event List Table */}
        <div style={{ flex: 1, overflowY: 'auto', maxHeight: '400px' }}>
          {filteredEvents.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#64748b' }}>
              No se encontraron jugadas que coincidan con los filtros.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', color: '#64748b', textTransform: 'uppercase', fontSize: '0.7rem', fontWeight: 700 }}>
                  <th style={{ padding: '0.5rem' }}>Tiempo</th>
                  <th style={{ padding: '0.5rem' }}>Acción</th>
                  <th style={{ padding: '0.5rem' }}>Equipo</th>
                  <th style={{ padding: '0.5rem' }}>Atleta</th>
                  <th style={{ padding: '0.5rem' }}>Zona</th>
                  <th style={{ padding: '0.5rem' }}>Resultado</th>
                  <th style={{ padding: '0.5rem' }}>Etiquetas</th>
                  <th style={{ padding: '0.5rem' }}>Notas</th>
                  <th style={{ padding: '0.5rem', textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map(e => {
                  const matchBtn = buttons.find(b => b.id === e.button_id);
                  const btnColor = matchBtn?.color || '#3b82f6';
                  const isSelected = selectedEventId === e.id;
                  
                  return (
                    <tr 
                      key={e.id} 
                      onClick={() => onSeek(e.timestamp_seconds)}
                      style={{ 
                        borderBottom: '1px solid rgba(255,255,255,0.03)', 
                        cursor: 'pointer',
                        backgroundColor: isSelected ? 'rgba(59,130,246,0.08)' : 'transparent',
                        transition: 'background 0.15s'
                      }}
                      onMouseEnter={ev => { if (!isSelected) ev.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.02)'; }}
                      onMouseLeave={ev => { if (!isSelected) ev.currentTarget.style.backgroundColor = 'transparent'; }}
                    >
                      <td style={{ padding: '0.6rem 0.5rem', fontFamily: 'monospace', fontWeight: 600 }}>
                        {formatRelativeTime(e.timestamp_seconds)}
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem' }}>
                        <span 
                          style={{ 
                            borderLeft: `3px solid ${btnColor}`, 
                            paddingLeft: '0.4rem', 
                            fontWeight: 600,
                            display: 'inline-block' 
                          }}
                        >
                          {e.action_type.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem', color: e.team_id === selectedDivision ? '#60a5fa' : '#f87171' }}>
                        {e.team_name}
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem' }}>
                        {e.player_name || <span style={{ color: '#64748b' }}>-</span>}
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem', color: '#e2e8f0', fontWeight: 500 }}>
                        {e.zone || <span style={{ color: '#475569' }}>-</span>}
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem' }}>
                        <span className={`kpi-trend ${
                          e.stat_value === 'positive' ? 'trend-positive' : 
                          e.stat_value === 'negative' ? 'trend-negative' : ''
                        }`} style={{ padding: '0.1rem 0.4rem', fontSize: '0.7rem' }}>
                          {e.stat_value === 'positive' ? 'GANADO' : e.stat_value === 'negative' ? 'PERDIDO' : 'NEUTRAL'}
                        </span>
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem' }}>
                        <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', maxWidth: '180px' }}>
                          {e.labels && e.labels.length > 0 ? e.labels.map((lbl, idx) => (
                            <span 
                              key={idx}
                              style={{ 
                                fontSize: '0.65rem', padding: '0.1rem 0.3rem', borderRadius: '4px',
                                backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#cbd5e1'
                              }}
                              title={lbl.label_group}
                            >
                              {lbl.label_value}
                            </span>
                          )) : <span style={{ color: '#475569', fontStyle: 'italic' }}>-</span>}
                        </div>
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem', color: '#94a3b8', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={e.notes}>
                        {e.notes || <span style={{ fontStyle: 'italic', color: '#475569' }}>Ninguna</span>}
                      </td>
                      <td style={{ padding: '0.6rem 0.5rem', textAlign: 'right' }} onClick={ev => ev.stopPropagation()}>
                        <div style={{ display: 'flex', gap: '0.25rem', justifyContent: 'flex-end' }}>
                          <button 
                            onClick={() => setSelectedEventId(e.id)}
                            title="Inspeccionar Evento"
                            className="btn-secondary" 
                            style={{ padding: '0.25rem', border: 'none', background: 'transparent' }}
                          >
                            <Edit3 size={14} color="#3b82f6" />
                          </button>
                          
                          <button 
                            onClick={() => onDeleteEvent(e.id)} 
                            className="btn-secondary" 
                            style={{ padding: '0.25rem', border: 'none', background: 'transparent' }}
                          >
                            <Trash2 size={14} color="#ef4444" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Floating Hover Tooltip for Timeline Events */}
      {hoveredEvent && (
        <div style={{
          position: 'fixed',
          top: tooltipPos.y,
          left: tooltipPos.x + 15,
          backgroundColor: '#0f172a',
          border: '1px solid rgba(255,255,255,0.15)',
          borderRadius: '8px',
          padding: '0.5rem 0.75rem',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
          zIndex: 9999,
          pointerEvents: 'none',
          fontSize: '0.8rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.2rem',
          minWidth: '200px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.2rem', fontWeight: 700 }}>
            <span style={{ color: '#60a5fa' }}>{hoveredEvent.action_type.toUpperCase()}</span>
            <span style={{ color: '#94a3b8' }}>{formatRelativeTime(hoveredEvent.timestamp_seconds)}</span>
          </div>
          <div>
            <span style={{ color: '#64748b' }}>Atleta: </span>
            <span style={{ color: '#fff', fontWeight: 600 }}>{hoveredEvent.player_name || 'Sin Atleta'}</span>
          </div>
          <div>
            <span style={{ color: '#64748b' }}>Equipo: </span>
            <span style={{ color: hoveredEvent.team_id === selectedDivision ? '#60a5fa' : '#f87171' }}>{hoveredEvent.team_name}</span>
          </div>
          {hoveredEvent.notes && (
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.2rem', color: '#94a3b8', fontStyle: 'italic' }}>
              "{hoveredEvent.notes}"
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default LineaDeTiempo;
