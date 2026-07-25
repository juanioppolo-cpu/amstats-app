import { useState } from 'react';
import { Plus, Trash2, X, Save, Settings } from 'lucide-react';
import type { TagButtonGroup, TagButton, TaggingTemplate } from './types';
import { PRESETS_COLORS } from './mockData';

interface ConstructorPlantillaProps {
  buttonGroups: TagButtonGroup[];
  buttons: TagButton[];
  templates: TaggingTemplate[];
  selectedTemplateId: string;
  setSelectedTemplateId: (id: string) => void;
  activeSport: 'rugby' | 'hockey';
  onAddGroup: (name: string) => void;
  onDeleteGroup: (id: string) => void;
  onAddButton: (groupId: string, btnData: any) => void;
  onDeleteButton: (id: string) => void;
  onCreateTemplate: (name: string, sport: 'rugby' | 'hockey') => void;
}

export function ConstructorPlantilla({
  buttonGroups,
  buttons,
  templates,
  selectedTemplateId,
  setSelectedTemplateId,
  activeSport,
  onAddGroup,
  onDeleteGroup,
  onAddButton,
  onDeleteButton,
  onCreateTemplate
}: ConstructorPlantillaProps) {
  // Add group state
  const [newGroupName, setNewGroupName] = useState('');

  // Add template state
  const [showCreateTemplate, setShowCreateTemplate] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateSport, setNewTemplateSport] = useState<'rugby' | 'hockey'>(activeSport);

  // Add button state
  const [showAddButtonGroupId, setShowAddButtonGroupId] = useState<string | null>(null);
  const [newBtnName, setNewBtnName] = useState('');
  const [newBtnType, setNewBtnType] = useState<'event' | 'label' | 'player' | 'team' | 'zone'>('event');
  const [newBtnActionType, setNewBtnActionType] = useState('trigger'); // state or trigger
  const [newBtnStatCategory, setNewBtnStatCategory] = useState('');
  const [newBtnStatValue, setNewBtnStatValue] = useState('positive');
  const [newBtnResultType, setNewBtnResultType] = useState('');
  const [newBtnReqPlayer, setNewBtnReqPlayer] = useState(false);
  const [newBtnReqTeam, setNewBtnReqTeam] = useState(false);
  const [newBtnShortcut, setNewBtnShortcut] = useState('');
  const [newBtnColor, setNewBtnColor] = useState('#3b82f6');
  const [newBtnStartOffset, setNewBtnStartOffset] = useState(5);
  const [newBtnEndOffset, setNewBtnEndOffset] = useState(10);
  const [newBtnRequiresResult, setNewBtnRequiresResult] = useState(false);
  const [newBtnShowTimelineLane, setNewBtnShowTimelineLane] = useState(true);
  const [newBtnTimelineLaneName, setNewBtnTimelineLaneName] = useState('');
  const [newBtnTimelineLaneOrder, setNewBtnTimelineLaneOrder] = useState(1);
  const [newBtnTimelineMarkerStyle, setNewBtnTimelineMarkerStyle] = useState('standard');
  const [newBtnLabelGroup, setNewBtnLabelGroup] = useState('');
  const [newBtnLabelValue, setNewBtnLabelValue] = useState('');
  const [newBtnLabelBehavior, setNewBtnLabelBehavior] = useState<'apply_to_next_event' | 'apply_to_selected_event'>('apply_to_selected_event');

  const resetButtonForm = () => {
    setNewBtnName('');
    setNewBtnType('event');
    setNewBtnActionType('trigger');
    setNewBtnStatCategory('');
    setNewBtnStatValue('positive');
    setNewBtnResultType('');
    setNewBtnReqPlayer(false);
    setNewBtnReqTeam(false);
    setNewBtnShortcut('');
    setNewBtnColor('#3b82f6');
    setNewBtnStartOffset(5);
    setNewBtnEndOffset(10);
    setNewBtnRequiresResult(false);
    setNewBtnShowTimelineLane(true);
    setNewBtnTimelineLaneName('');
    setNewBtnTimelineLaneOrder(1);
    setNewBtnTimelineMarkerStyle('standard');
    setNewBtnLabelGroup('');
    setNewBtnLabelValue('');
    setNewBtnLabelBehavior('apply_to_selected_event');
  };

  const handleAddButtonSubmit = (groupId: string) => {
    if (!newBtnName.trim()) return;

    const resolvedTimelineLaneName = newBtnTimelineLaneName.trim() || newBtnName.trim();

    onAddButton(groupId, {
      name: newBtnName.trim(),
      button_type: newBtnType,
      action_type: newBtnType === 'event' ? newBtnActionType : newBtnType,
      stat_category: newBtnType === 'event' ? newBtnStatCategory.toLowerCase() : '',
      stat_value: newBtnType === 'event' ? newBtnStatValue : '',
      result_type: newBtnType === 'event' ? newBtnResultType.toLowerCase() : '',
      requires_player: newBtnType === 'event' ? newBtnReqPlayer : false,
      requires_team: newBtnType === 'event' ? newBtnReqTeam : false,
      keyboard_shortcut: newBtnShortcut.toLowerCase(),
      color: newBtnColor,
      clip_start_offset: newBtnType === 'event' && newBtnActionType === 'trigger' ? newBtnStartOffset : 0,
      clip_end_offset: newBtnType === 'event' && newBtnActionType === 'trigger' ? newBtnEndOffset : 0,
      requires_result: newBtnType === 'event' ? newBtnRequiresResult : false,
      show_as_timeline_lane: newBtnType === 'event' ? newBtnShowTimelineLane : false,
      timeline_lane_name: newBtnType === 'event' && newBtnShowTimelineLane ? resolvedTimelineLaneName : undefined,
      timeline_lane_order: newBtnType === 'event' && newBtnShowTimelineLane ? newBtnTimelineLaneOrder : undefined,
      timeline_marker_style: newBtnType === 'event' && newBtnShowTimelineLane ? newBtnTimelineMarkerStyle : undefined,
      label_group: newBtnType === 'label' ? newBtnLabelGroup : undefined,
      label_value: newBtnType === 'label' ? newBtnLabelValue : undefined,
      label_behavior: newBtnType === 'label' ? newBtnLabelBehavior : undefined,
    });

    setShowAddButtonGroupId(null);
    resetButtonForm();
  };

  const handleAddGroupSubmit = () => {
    if (!newGroupName.trim()) return;
    onAddGroup(newGroupName.trim());
    setNewGroupName('');
  };

  const handleCreateTemplateSubmit = () => {
    if (!newTemplateName.trim()) return;
    onCreateTemplate(newTemplateName.trim(), newTemplateSport);
    setNewTemplateName('');
    setShowCreateTemplate(false);
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem', flexWrap: 'wrap' }}>
      
      {/* Left Column: Manage groups and buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <h3 style={{ margin: '0 0 0.5rem 0' }}>Configurar Paneles de la Plantilla</h3>
            <p className="text-gray-400" style={{ fontSize: '0.85rem', margin: 0 }}>
              Creá grupos de botones personalizados y asigná atajos de teclado para esta plantilla.
            </p>
          </div>
          
          {/* Active template groups management list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {buttonGroups.filter(g => g.template_id === selectedTemplateId).map(group => {
              const groupBtns = buttons.filter(b => b.group_id === group.id);
              return (
                <div 
                  key={group.id} 
                  style={{ 
                    border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', 
                    padding: '1.25rem', backgroundColor: 'rgba(255,255,255,0.01)' 
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', color: '#60a5fa', fontWeight: 700 }}>Grupo: {group.name}</h4>
                    <button 
                      onClick={() => onDeleteGroup(group.id)} 
                      className="btn-secondary" 
                      style={{ padding: '0.25rem 0.5rem', fontSize: '0.72rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.2)' }}
                    >
                      Eliminar Grupo
                    </button>
                  </div>

                  {/* Existing buttons list inside group */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1rem' }}>
                    {groupBtns.length === 0 ? (
                      <p style={{ fontStyle: 'italic', fontSize: '0.8rem', color: '#475569', margin: 0 }}>No hay botones creados en este grupo.</p>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.5rem' }}>
                        {groupBtns.map(btn => (
                          <div 
                            key={btn.id}
                            style={{ 
                              display: 'flex', justifyContent: 'space-between', alignItems: 'center', 
                              padding: '0.4rem 0.6rem', borderRadius: '6px', border: `1px solid ${btn.color || '#3b82f6'}`,
                              backgroundColor: 'rgba(15,23,42,0.3)', fontSize: '0.8rem'
                            }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                              <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={btn.name}>{btn.name}</span>
                              <span style={{ fontSize: '0.65rem', color: '#94a3b8' }}>Tecla: {btn.keyboard_shortcut || 'ninguna'}</span>
                            </div>
                            <button 
                              onClick={() => onDeleteButton(btn.id)}
                              style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '0.2rem', display: 'flex', flexShrink: 0 }}
                            >
                              <X size={12} color="#ef4444" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Add button trigger */}
                  {showAddButtonGroupId === group.id ? (
                    <div 
                      style={{ 
                        marginTop: '1rem', borderTop: '1px dashed rgba(255,255,255,0.08)', 
                        paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' 
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                        <div className="field">
                          <label style={{ fontSize: '0.75rem' }}>Tipo de Botón</label>
                          <select 
                            value={newBtnType} 
                            onChange={e => {
                              const val = e.target.value as any;
                              setNewBtnType(val);
                              if (val !== 'event') {
                                setNewBtnActionType('trigger');
                              }
                            }}
                            style={{ backgroundColor: '#0f172a', padding: '0.4rem', fontSize: '0.8rem' }}
                          >
                            <option value="event">Botón de Evento (Línea de Tiempo)</option>
                            <option value="label">Botón de Etiqueta (Metadato)</option>
                            <option value="player">Botón de Atleta (Vínculo Rápido)</option>
                            <option value="team">Botón de Equipo (Vínculo Rápido)</option>
                            <option value="zone">Botón de Zona (Vínculo Rápido)</option>
                          </select>
                        </div>
                        <div className="field">
                          <label style={{ fontSize: '0.75rem' }}>Atajo de Teclado</label>
                          <input 
                            type="text" 
                            maxLength={1} 
                            placeholder="ej. t" 
                            value={newBtnShortcut}
                            onChange={e => setNewBtnShortcut(e.target.value)}
                            style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
                        <div className="field">
                          <label style={{ fontSize: '0.75rem' }}>Nombre / Etiqueta</label>
                          <input 
                            type="text" 
                            placeholder={
                              newBtnType === 'player' ? "Nombre del Jugador" :
                              newBtnType === 'zone' ? "ej. Ataque 22m" :
                              newBtnType === 'team' ? "ej. Nosotros / Rival" :
                              "ej. Tackle Ganado"
                            } 
                            value={newBtnName}
                            onChange={e => setNewBtnName(e.target.value)}
                            style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                          />
                        </div>
                        <div className="field">
                          <label style={{ fontSize: '0.75rem' }}>Color del Botón</label>
                          <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
                            {PRESETS_COLORS.map(c => (
                              <div 
                                key={c.hex} 
                                onClick={() => setNewBtnColor(c.hex)}
                                style={{ 
                                  width: '18px', height: '18px', backgroundColor: c.hex, borderRadius: '4px', cursor: 'pointer',
                                  border: newBtnColor === c.hex ? '2px solid #fff' : 'none'
                                }}
                              ></div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* EVENT BUTTON FIELDS */}
                      {newBtnType === 'event' && (
                        <>
                          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
                            <div className="field">
                              <label style={{ fontSize: '0.75rem' }}>Tipo de Comportamiento</label>
                              <select 
                                value={newBtnActionType} 
                                onChange={e => setNewBtnActionType(e.target.value)}
                                style={{ backgroundColor: '#0f172a', padding: '0.4rem', fontSize: '0.8rem' }}
                              >
                                <option value="state">Estado Continuo (Fase / Situación)</option>
                                <option value="trigger">Acción Puntual (Individual)</option>
                              </select>
                            </div>
                            <div className="field">
                              <label style={{ fontSize: '0.75rem' }}>Categoría de Estadística</label>
                              <input 
                                type="text" 
                                placeholder="ej. tackle, carry, kick" 
                                value={newBtnStatCategory}
                                onChange={e => setNewBtnStatCategory(e.target.value)}
                                style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                              />
                            </div>
                          </div>

                          {newBtnActionType === 'trigger' && (
                            <>
                              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.75rem' }}>
                                <div className="field">
                                  <label style={{ fontSize: '0.75rem' }}>Valor Estadístico</label>
                                  <select 
                                    value={newBtnStatValue} 
                                    onChange={e => setNewBtnStatValue(e.target.value)}
                                    style={{ backgroundColor: '#0f172a', padding: '0.4rem', fontSize: '0.8rem' }}
                                  >
                                    <option value="positive">Positivo</option>
                                    <option value="negative">Negativo</option>
                                    <option value="neutral">Neutral</option>
                                  </select>
                                </div>
                                <div className="field">
                                  <label style={{ fontSize: '0.75rem' }}>Resultado Sugerido</label>
                                  <input 
                                    type="text" 
                                    placeholder="ej. exito, fallo, perdida" 
                                    value={newBtnResultType}
                                    onChange={e => setNewBtnResultType(e.target.value)}
                                    style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                                  />
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem' }}>
                                <div className="field">
                                  <label style={{ fontSize: '0.75rem' }}>Desfase de Clip (Segundos antes/después)</label>
                                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                                    <input 
                                      type="number" 
                                      placeholder="Antes (ej. 5)" 
                                      value={newBtnStartOffset} 
                                      onChange={e => setNewBtnStartOffset(Number(e.target.value))} 
                                      style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                                    />
                                    <input 
                                      type="number" 
                                      placeholder="Después (ej. 10)" 
                                      value={newBtnEndOffset} 
                                      onChange={e => setNewBtnEndOffset(Number(e.target.value))} 
                                      style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.25rem', flexWrap: 'wrap' }}>
                                <label style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.8rem', cursor: 'pointer' }}>
                                  <input 
                                    type="checkbox" 
                                    checked={newBtnReqPlayer} 
                                    onChange={e => setNewBtnReqPlayer(e.target.checked)} 
                                  /> Requiere Vincular Atleta
                                </label>
                                <label style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.8rem', cursor: 'pointer' }}>
                                  <input 
                                    type="checkbox" 
                                    checked={newBtnReqTeam} 
                                    onChange={e => setNewBtnReqTeam(e.target.checked)} 
                                  /> Requiere Vincular Equipo
                                </label>
                                <label style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.8rem', cursor: 'pointer' }}>
                                  <input 
                                    type="checkbox" 
                                    checked={newBtnRequiresResult} 
                                    onChange={e => setNewBtnRequiresResult(e.target.checked)} 
                                  /> Solicitar Resultado (Modal)
                                </label>
                              </div>
                            </>
                          )}
                          
                          <div style={{ borderTop: '1px dashed rgba(255,255,255,0.08)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                            <label style={{ display: 'flex', gap: '0.3rem', alignItems: 'center', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 600 }}>
                              <input 
                                type="checkbox" 
                                checked={newBtnShowTimelineLane} 
                                onChange={e => {
                                  setNewBtnShowTimelineLane(e.target.checked);
                                  if (e.target.checked && !newBtnTimelineLaneName) {
                                    setNewBtnTimelineLaneName(newBtnName || '');
                                  }
                                }} 
                              /> Mostrar como fila propia en Línea de Tiempo
                            </label>
                          </div>

                          {newBtnShowTimelineLane && (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.75rem', marginTop: '0.5rem' }}>
                              <div className="field">
                                <label style={{ fontSize: '0.75rem' }}>Nombre de Fila</label>
                                <input 
                                  type="text" 
                                  placeholder="ej. Rucks, Kicks" 
                                  value={newBtnTimelineLaneName}
                                  onChange={e => setNewBtnTimelineLaneName(e.target.value)}
                                  style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                                />
                              </div>
                              <div className="field">
                                <label style={{ fontSize: '0.75rem' }}>Orden de Fila</label>
                                <input 
                                  type="number" 
                                  placeholder="ej. 1" 
                                  value={newBtnTimelineLaneOrder}
                                  onChange={e => setNewBtnTimelineLaneOrder(Number(e.target.value))}
                                  style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                                />
                              </div>
                              <div className="field">
                                <label style={{ fontSize: '0.75rem' }}>Estilo de Marcador</label>
                                <select 
                                  value={newBtnTimelineMarkerStyle}
                                  onChange={e => setNewBtnTimelineMarkerStyle(e.target.value)}
                                  style={{ backgroundColor: '#0f172a', padding: '0.4rem', fontSize: '0.8rem' }}
                                >
                                  <option value="standard">Barra Estándar</option>
                                  <option value="circle">Círculo</option>
                                  <option value="square">Cuadrado</option>
                                  <option value="dashed">Línea Punteada</option>
                                </select>
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      {/* LABEL BUTTON FIELDS */}
                      {newBtnType === 'label' && (
                        <>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div className="field">
                              <label style={{ fontSize: '0.75rem' }}>Grupo de Etiqueta (Categoría)</label>
                              <input 
                                type="text" 
                                placeholder="ej. Disciplina, Táctica" 
                                value={newBtnLabelGroup}
                                onChange={e => setNewBtnLabelGroup(e.target.value)}
                                style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                              />
                            </div>
                            <div className="field">
                              <label style={{ fontSize: '0.75rem' }}>Valor de Etiqueta</label>
                              <input 
                                type="text" 
                                placeholder="ej. Amarilla, Try, Pase extra" 
                                value={newBtnLabelValue}
                                onChange={e => setNewBtnLabelValue(e.target.value)}
                                style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                              />
                            </div>
                          </div>
                          <div className="field">
                            <label style={{ fontSize: '0.75rem' }}>Comportamiento de Etiqueta</label>
                            <select 
                              value={newBtnLabelBehavior} 
                              onChange={e => setNewBtnLabelBehavior(e.target.value as any)}
                              style={{ backgroundColor: '#0f172a', padding: '0.4rem', fontSize: '0.8rem' }}
                            >
                              <option value="apply_to_next_event">Aplicar al PRÓXIMO evento creado (Cola)</option>
                              <option value="apply_to_selected_event">Aplicar al evento SELECCIONADO actualmente</option>
                            </select>
                          </div>
                        </>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
                        <button onClick={() => setShowAddButtonGroupId(null)} className="btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Cancelar</button>
                        <button onClick={() => handleAddButtonSubmit(group.id)} className="btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Agregar Botón</button>
                      </div>
                    </div>
                  ) : (
                    <button 
                      onClick={() => {
                        setShowAddButtonGroupId(group.id);
                        resetButtonForm();
                      }}
                      className="btn-secondary" 
                      style={{ width: '100%', borderStyle: 'dashed', padding: '0.4rem', fontSize: '0.8rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.3rem' }}
                    >
                      <Plus size={14} /> Agregar Botón de Etiquetado
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Column: Manage group and templates */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        
        {/* Create template group form */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{ margin: 0 }}>Crear Nuevo Grupo de Botones</h3>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input 
              type="text" 
              placeholder="ej. Formaciones, Ataque..." 
              value={newGroupName} 
              onChange={e => setNewGroupName(e.target.value)}
              style={{ flex: 1, padding: '0.4rem', fontSize: '0.85rem' }}
            />
            <button onClick={handleAddGroupSubmit} className="btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', whiteSpace: 'nowrap' }}>
              Crear Grupo
            </button>
          </div>
        </div>

        {/* Change Active Template */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <h3 style={{ margin: '0 0 0.5rem 0' }}>Cambiar de Plantilla</h3>
            <p className="text-gray-400" style={{ fontSize: '0.85rem', margin: 0 }}>
              Seleccioná una plantilla diferente de código para cambiar la botonera.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {templates.map(t => (
              <div 
                key={t.id} 
                onClick={() => setSelectedTemplateId(t.id)}
                style={{ 
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer',
                  padding: '0.5rem 0.75rem', borderRadius: '8px', 
                  backgroundColor: selectedTemplateId === t.id ? 'rgba(59,130,246,0.08)' : 'rgba(255,255,255,0.02)',
                  border: selectedTemplateId === t.id ? '1px solid #3b82f6' : '1px solid rgba(255,255,255,0.05)'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{t.name}</span>
                  <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'capitalize' }}>Deporte: {t.sport === 'rugby' ? 'Rugby' : 'Hockey'}</span>
                </div>
                {t.is_default && (
                  <span style={{ fontSize: '0.65rem', padding: '0.1rem 0.3rem', borderRadius: '4px', backgroundColor: 'rgba(96,165,250,0.1)', color: '#60a5fa' }}>Predeterminada</span>
                )}
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px dashed rgba(255,255,255,0.08)', paddingTop: '1rem', marginTop: '0.5rem' }}>
            {showCreateTemplate ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="field">
                  <label style={{ fontSize: '0.75rem' }}>Nombre de la Plantilla</label>
                  <input 
                    type="text" 
                    placeholder="ej. Plantilla URBA Top 12" 
                    value={newTemplateName}
                    onChange={e => setNewTemplateName(e.target.value)}
                    style={{ padding: '0.4rem', fontSize: '0.85rem' }}
                  />
                </div>
                <div className="field">
                  <label style={{ fontSize: '0.75rem' }}>Disciplina Deportiva</label>
                  <select 
                    value={newTemplateSport}
                    onChange={e => setNewTemplateSport(e.target.value as any)}
                    style={{ backgroundColor: '#0f172a', padding: '0.4rem', fontSize: '0.85rem' }}
                  >
                    <option value="rugby">Rugby</option>
                    <option value="hockey">Hockey</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  <button onClick={() => setShowCreateTemplate(false)} className="btn-secondary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Cancelar</button>
                  <button onClick={handleCreateTemplateSubmit} className="btn-primary" style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}>Crear</button>
                </div>
              </div>
            ) : (
              <button 
                onClick={() => {
                  setShowCreateTemplate(true);
                  setNewTemplateSport(activeSport);
                }} 
                className="btn-primary" 
                style={{ width: '100%', fontSize: '0.85rem', padding: '0.5rem' }}
              >
                Crear Nueva Plantilla
              </button>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}

export default ConstructorPlantilla;
