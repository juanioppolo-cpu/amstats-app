import { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_TEMPLATES } from '@/components/forms/mockTemplates';
import type { FormTemplate, FormFieldDefinition } from '@/components/forms/types';
import { evaluateFormula, validateFormula } from '@/lib/calculations/formulaEvaluator';
import { toast } from 'sonner';
import {
  ChevronLeft,
  Plus,
  Trash2,
  Settings,
  Eye,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Check,
  AlertTriangle,
  Info,
  FunctionSquare
} from 'lucide-react';

interface FormBuilderProps {
  initialTemplate?: FormTemplate | null;
  onBack: () => void;
}

export function FormBuilder({ initialTemplate = null, onBack }: FormBuilderProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sport, setSport] = useState<'rugby' | 'hockey' | ''>('');
  const [fields, setFields] = useState<FormFieldDefinition[]>([]);
  const [permissions, setPermissions] = useState({
    view_roles: ['owner', 'coach'],
    write_roles: ['owner', 'coach', 'player']
  });

  // Add field form states
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<FormFieldDefinition['type']>('number');
  const [newRequired, setNewRequired] = useState(false);
  const [newOptions, setNewOptions] = useState('');
  const [newMin, setNewMin] = useState<number | ''>('');
  const [newMax, setNewMax] = useState<number | ''>('');
  const [newStep, setNewStep] = useState<number | ''>('');
  const [newFormula, setNewFormula] = useState('');
  const [newCalculationType, setNewCalculationType] = useState<'number' | 'string' | 'duration' | 'option'>('number');

  // Preview interactive values state
  const [previewValues, setPreviewValues] = useState<Record<string, any>>({});

  // Threshold / Alert edit states
  const [editingThresholdFieldId, setEditingThresholdFieldId] = useState<string | null>(null);
  const [alertOp, setAlertOp] = useState<'<' | '>' | '==' | '<=' | '>=' | ''>('');
  const [alertVal, setAlertVal] = useState<string>('');
  const [alertMsg, setAlertMsg] = useState<string>('');

  // Initialize editor
  useEffect(() => {
    if (initialTemplate) {
      setName(initialTemplate.name);
      setDescription(initialTemplate.description || '');
      setSport(initialTemplate.sport || '');
      setFields(initialTemplate.fields);
      setPermissions(initialTemplate.permissions || {
        view_roles: ['owner', 'coach'],
        write_roles: ['owner', 'coach', 'player']
      });
    } else {
      setName('');
      setDescription('');
      setSport('');
      setFields([
        { id: 'sleepHours', label: 'Horas de Sueño', type: 'number', required: true, min: 0, max: 12, step: 0.5 }
      ]);
    }
  }, [initialTemplate]);

  // Recalculate calculations in preview when inputs or fields list changes
  useEffect(() => {
    const updatedValues = { ...previewValues };
    let changed = false;

    fields.forEach(f => {
      if (f.type === 'calculation' && f.formula) {
        const newVal = evaluateFormula(f.formula, updatedValues);
        if (updatedValues[f.id] !== newVal) {
          updatedValues[f.id] = newVal;
          changed = true;
        }
      }
    });

    if (changed) {
      setPreviewValues(updatedValues);
    }
  }, [previewValues, fields]);

  // Roles available in Orc Performance
  const ROLES = ['owner', 'coach', 'medical', 'nutritionist', 'analyst', 'player'];

  const togglePermission = (type: 'view_roles' | 'write_roles', role: string) => {
    const list = [...permissions[type]];
    const index = list.indexOf(role);
    if (index !== -1) {
      if (role === 'owner') return;
      list.splice(index, 1);
    } else {
      list.push(role);
    }
    setPermissions(prev => ({ ...prev, [type]: list }));
  };

  // Add field helper
  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) {
      toast.error('Escribí una etiqueta para el campo');
      return;
    }

    // Slugify label to valid JS variable name for calculations
    let fieldId = newLabel.trim().toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!fieldId || /^[0-9]/.test(fieldId)) {
      fieldId = `f_${Date.now()}`;
    }

    if (fields.some(f => f.id === fieldId)) {
      fieldId = `${fieldId}_${Date.now().toString().slice(-4)}`;
    }

    const newField: FormFieldDefinition = {
      id: fieldId,
      label: newLabel.trim(),
      type: newType,
      required: newRequired
    };

    if (newType === 'calculation') {
      if (!newFormula.trim()) {
        toast.error('Escribí una fórmula para el campo de cálculo');
        return;
      }

      // Validate formula variables reference preceding fields only
      const allowedVars = fields.map(f => f.id);
      const validationError = validateFormula(newFormula, allowedVars);
      if (validationError) {
        toast.error(validationError);
        return;
      }

      newField.formula = newFormula.trim();
      newField.calculationType = newCalculationType;
    }

    if (newType === 'select' && newOptions) {
      newField.options = newOptions.split(',').map(o => o.trim()).filter(Boolean);
    }
    if (newType === 'number' || newType === 'likert') {
      if (newMin !== '') newField.min = Number(newMin);
      if (newMax !== '') newField.max = Number(newMax);
      if (newStep !== '') newField.step = Number(newStep);
      
      if (newType === 'likert') {
        if (newField.min === undefined) newField.min = 1;
        if (newField.max === undefined) newField.max = 10;
      }
    }

    setFields(prev => [...prev, newField]);
    
    // Reset state
    setNewLabel('');
    setNewRequired(false);
    setNewOptions('');
    setNewMin('');
    setNewMax('');
    setNewStep('');
    setNewFormula('');
    toast.success(`Campo "${newLabel}" añadido con ID: ${fieldId}`);
  };

  // Delete field
  const handleDeleteField = (id: string) => {
    setFields(prev => prev.filter(f => f.id !== id));
    setPreviewValues(prev => {
      const updated = { ...prev };
      delete updated[id];
      return updated;
    });
  };

  // Up / Down ordering
  const moveField = (index: number, direction: 'up' | 'down') => {
    const nextIndex = direction === 'up' ? index - 1 : index + 1;
    if (nextIndex < 0 || nextIndex >= fields.length) return;

    // Check if moving changes order such that calculations break (reference non-preceding fields)
    const list = [...fields];
    const temp = list[index];
    list[index] = list[nextIndex];
    list[nextIndex] = temp;

    // Validate calculations ordering in new list
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (f.type === 'calculation' && f.formula) {
        const allowed = list.slice(0, i).map(x => x.id);
        const err = validateFormula(f.formula, allowed);
        if (err) {
          toast.error(`No podés mover este campo: rompería la fórmula del campo "${f.label}"`);
          return;
        }
      }
    }

    setFields(list);
  };

  // Drag & Drop HTML5 Swapping
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    
    const list = [...fields];
    const draggedItem = list[draggedIndex];
    list.splice(draggedIndex, 1);
    list.splice(index, 0, draggedItem);

    // Validate calculation references in new list order
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (f.type === 'calculation' && f.formula) {
        const allowed = list.slice(0, i).map(x => x.id);
        const err = validateFormula(f.formula, allowed);
        if (err) {
          toast.error(`Reordenamiento denegado: Rompería el orden de precedencia de "${f.label}"`);
          return;
        }
      }
    }
    
    setFields(list);
    setDraggedIndex(null);
  };

  // Threshold alerts configure modal helper
  const handleOpenThreshold = (field: FormFieldDefinition) => {
    setEditingThresholdFieldId(field.id);
    if (field.thresholds) {
      setAlertOp(field.thresholds.warning_operator || '');
      setAlertVal(String(field.thresholds.warning_value || ''));
      setAlertMsg(field.thresholds.message || '');
    } else {
      setAlertOp('');
      setAlertVal('');
      setAlertMsg('');
    }
  };

  const handleSaveThreshold = () => {
    if (!editingThresholdFieldId) return;

    const updated = fields.map(f => {
      if (f.id === editingThresholdFieldId) {
        if (!alertOp || !alertVal) {
          const { thresholds, ...rest } = f;
          return rest;
        }
        return {
          ...f,
          thresholds: {
            warning_operator: alertOp as any,
            warning_value: isNaN(Number(alertVal)) ? alertVal : Number(alertVal),
            message: alertMsg
          }
        };
      }
      return f;
    });

    setFields(updated);
    setEditingThresholdFieldId(null);
    toast.success('Alerta de umbral configurada');
  };

  // Save & Versioning logic (Supabase & localStorage)
  const handlePublish = async () => {
    if (!name.trim()) {
      toast.error('Escribí un nombre para el formulario');
      return;
    }
    if (fields.length === 0) {
      toast.error('Añadí al menos un campo al formulario');
      return;
    }

    const tplId = initialTemplate?.id || `tpl-${Date.now()}`;
    const nextVersion = initialTemplate ? initialTemplate.version + 1 : 1;

    let needsNewVersion = false;
    if (initialTemplate) {
      if (!isSupabaseConfigured) {
        const resps = localStorage.getItem('mock_form_responses');
        const list = resps ? JSON.parse(resps) : [];
        const hasResponses = list.some((r: any) => r.template_id === initialTemplate.id);
        if (hasResponses) needsNewVersion = true;
      } else {
        const { count } = await supabase
          .from('form_responses')
          .select('*', { count: 'exact', head: true })
          .eq('template_id', initialTemplate.id);
        if (count && count > 0) needsNewVersion = true;
      }
    }

    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_form_templates');
      const templates: FormTemplate[] = stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES;

      if (initialTemplate) {
        if (needsNewVersion) {
          const updatedTemplates = templates.map(t => {
            if (t.id === initialTemplate.id) {
              return { ...t, is_active: false };
            }
            return t;
          });

          const newVersionTpl: FormTemplate = {
            id: `tpl-v${nextVersion}-${Date.now()}`,
            organization_id: initialTemplate.organization_id,
            name,
            description,
            sport: sport || null,
            fields,
            permissions,
            version: nextVersion,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          updatedTemplates.push(newVersionTpl);
          localStorage.setItem('mock_form_templates', JSON.stringify(updatedTemplates));
          toast.success(`Cuestionario publicado como versión ${nextVersion} (Respuestas previas conservadas)`);
        } else {
          const updatedTemplates = templates.map(t => {
            if (t.id === initialTemplate.id) {
              return {
                ...t,
                name,
                description,
                sport: sport || null,
                fields,
                permissions,
                updated_at: new Date().toISOString()
              };
            }
            return t;
          });
          localStorage.setItem('mock_form_templates', JSON.stringify(updatedTemplates));
          toast.success('Cambios guardados correctamente');
        }
      } else {
        const newTpl: FormTemplate = {
          id: tplId,
          organization_id: '11111111-1111-1111-1111-111111111111',
          name,
          description,
          sport: sport || null,
          fields,
          permissions,
          version: 1,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        templates.push(newTpl);
        localStorage.setItem('mock_form_templates', JSON.stringify(templates));
        toast.success('Formulario publicado correctamente');
      }
      onBack();
    } else {
      try {
        if (initialTemplate) {
          if (needsNewVersion) {
            await supabase.from('form_templates').update({ is_active: false }).eq('id', initialTemplate.id);
            await supabase.from('form_templates').insert({
              organization_id: initialTemplate.organization_id,
              name,
              description,
              sport: sport || null,
              fields,
              permissions,
              version: nextVersion,
              is_active: true
            });
            toast.success(`Cuestionario publicado como versión ${nextVersion}`);
          } else {
            await supabase.from('form_templates').update({
              name,
              description,
              sport: sport || null,
              fields,
              permissions
            }).eq('id', initialTemplate.id);
            toast.success('Cambios guardados correctamente');
          }
        } else {
          await supabase.from('form_templates').insert({
            organization_id: '11111111-1111-1111-1111-111111111111',
            name,
            description,
            sport: sport || null,
            fields,
            permissions,
            version: 1,
            is_active: true
          });
          toast.success('Formulario publicado correctamente');
        }
        onBack();
      } catch (err) {
        toast.error('Error al guardar en Supabase');
      }
    }
  };

  // Helper buttons actions to write formulas
  const insertFormulaText = (txt: string) => {
    setNewFormula(prev => prev + txt);
  };

  return (
    <div style={{ color: '#fff', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Editor Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem' }}>
        <button
          onClick={onBack}
          className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.45rem 1rem' }}
        >
          <ChevronLeft size={16} /> Volver al Gestor
        </button>

        <button
          onClick={handlePublish}
          className="btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1.5rem' }}
        >
          <Check size={16} /> Publicar Plantilla
        </button>
      </div>

      {/* Editor Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '2.5rem', alignItems: 'flex-start' }} className="responsive-editor-grid">
        
        {/* Left Column: Config Panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Metadata Section */}
          <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
              📝 Metadatos del Formulario
            </h4>

            <div className="field">
              <label>Nombre del Formulario</label>
              <input
                type="text"
                placeholder="Ej: Wellness Check-in, Test de Fuerza..."
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>Descripción / Instrucciones</label>
              <textarea
                placeholder="Escribí notes que verán los atletas o el staff..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={2}
                style={{ width: '100%' }}
              />
            </div>

            <div className="field">
              <label>Disciplina / Deporte Asociado</label>
              <select value={sport} onChange={e => setSport(e.target.value as any)}>
                <option value="">Global / Todo el Club</option>
                <option value="rugby">Rugby</option>
                <option value="hockey">Hockey</option>
              </select>
            </div>

            {/* Access Permissions Matrix */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '0.5rem' }}>
              <div>
                <label style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '0.5rem' }}>
                  Lectura (Roles)
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {ROLES.map(role => (
                    <label key={role} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={permissions.view_roles.includes(role)}
                        onChange={() => togglePermission('view_roles', role)}
                      />
                      <span style={{ textTransform: 'capitalize' }}>{role}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '0.5rem' }}>
                  Escritura (Roles)
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {ROLES.map(role => (
                    <label key={role} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={permissions.write_roles.includes(role)}
                        onChange={() => togglePermission('write_roles', role)}
                      />
                      <span style={{ textTransform: 'capitalize' }}>{role}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

          </div>

          {/* Add Field Tool */}
          <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
              ➕ Agregar Campo de Datos
            </h4>

            <form onSubmit={handleAddField} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1rem' }}>
                <div className="field">
                  <label>Etiqueta del Campo</label>
                  <input
                    type="text"
                    placeholder="Ej: Fatiga, Salto CMJ (cm)..."
                    value={newLabel}
                    onChange={e => setNewLabel(e.target.value)}
                  />
                </div>
                
                <div className="field">
                  <label>Tipo de Input</label>
                  <select value={newType} onChange={e => setNewType(e.target.value as any)}>
                    <option value="number">Numérico</option>
                    <option value="likert">Escala Likert (1-10)</option>
                    <option value="text">Texto Libre</option>
                    <option value="select">Opciones (Select)</option>
                    <option value="boolean">Booleano (Sí/No)</option>
                    <option value="date">Fecha</option>
                    <option value="signature">Firma Digital</option>
                    <option value="file">Adjunto / Archivo</option>
                    <option value="calculation">🧮 Campo de Cálculo</option>
                  </select>
                </div>
              </div>

              {/* Formula calculations config fields */}
              {newType === 'calculation' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', backgroundColor: 'rgba(99,102,241,0.03)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(99,102,241,0.1)' }}>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '1rem' }}>
                    <div className="field">
                      <label>Tipo de Retorno</label>
                      <select value={newCalculationType} onChange={e => setNewCalculationType(e.target.value as any)}>
                        <option value="number">Numérico</option>
                        <option value="string">Texto / Cadena</option>
                        <option value="option">Categoría (IF)</option>
                      </select>
                    </div>

                    <div className="field">
                      <label>Fórmula matemática / lógica</label>
                      <input
                        type="text"
                        placeholder="Ej: sleepHours * 1.5 o IF(soreness > 5, 'Riesgo', 'OK')"
                        value={newFormula}
                        onChange={e => setNewFormula(e.target.value)}
                      />
                    </div>
                  </div>

                  {/* Badges references of preceding variables */}
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block', marginBottom: '0.35rem', fontWeight: 600 }}>
                      Variables disponibles (click para insertar):
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      {fields.map(f => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => insertFormulaText(` ${f.id} `)}
                          style={{
                            fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: '4px',
                            backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
                            color: '#e2e8f0', cursor: 'pointer'
                          }}
                        >
                          {f.label} ({f.id})
                        </button>
                      ))}
                      {fields.length === 0 && <span style={{ fontSize: '0.65rem', color: '#64748b', fontStyle: 'italic' }}>Ningún campo anterior.</span>}
                    </div>
                  </div>

                  {/* Math operators helper */}
                  <div>
                    <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block', marginBottom: '0.35rem', fontWeight: 600 }}>
                      Operadores rápidos:
                    </span>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      {[' + ', ' - ', ' * ', ' / ', ' > ', ' < ', ' == ', 'IF( , , )'].map(op => (
                        <button
                          key={op}
                          type="button"
                          onClick={() => insertFormulaText(op)}
                          style={{
                            fontSize: '0.65rem', padding: '0.15rem 0.4rem', borderRadius: '4px',
                            backgroundColor: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)',
                            color: '#818cf8', cursor: 'pointer', fontWeight: 700
                          }}
                        >
                          {op.trim()}
                        </button>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* Conditional Options */}
              {newType === 'select' && (
                <div className="field">
                  <label>Opciones (separadas por comas)</label>
                  <input
                    type="text"
                    placeholder="Ej: Opción A, Opción B, Opción C"
                    value={newOptions}
                    onChange={e => setNewOptions(e.target.value)}
                  />
                </div>
              )}

              {newType === 'number' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '0.75rem' }}>
                  <div className="field">
                    <label>Incremento (Paso)</label>
                    <input
                      type="number"
                      placeholder="Ej: 1, 0.5"
                      value={newStep}
                      onChange={e => setNewStep(e.target.value !== '' ? Number(e.target.value) : '')}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.25rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={newRequired}
                    onChange={e => setNewRequired(e.target.checked)}
                  />
                  ¿Es campo obligatorio?
                </label>

                <button type="submit" className="btn-secondary" style={{ padding: '0.45rem 1rem' }}>
                  Agregar Campo
                </button>
              </div>
            </form>
          </div>

          {/* Fields Reordering List */}
          <div className="card" style={{ padding: '1.75rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.5rem' }}>
              🗂 Estructura & Reordenamiento (Arrastrar para ordenar)
            </h4>

            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
              onDragOver={e => e.preventDefault()}
            >
              {fields.map((field, idx) => (
                <div
                  key={field.id}
                  draggable
                  onDragStart={e => handleDragStart(e, idx)}
                  onDragOver={e => handleDragOver(e, idx)}
                  onDrop={e => handleDrop(e, idx)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '0.75rem',
                    padding: '0.75rem 1rem', borderRadius: '10px',
                    backgroundColor: draggedIndex === idx ? 'rgba(99,102,241,0.05)' : 'rgba(255,255,255,0.01)',
                    border: draggedIndex === idx ? '1px dashed #6366f1' : '1px solid rgba(255,255,255,0.04)',
                    cursor: 'grab'
                  }}
                >
                  <GripVertical size={16} style={{ color: '#64748b', cursor: 'grab', flexShrink: 0 }} />
                  
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{field.label}</span>
                      {field.required && <span style={{ fontSize: '0.65rem', color: '#ef4444', backgroundColor: 'rgba(239,68,68,0.1)', padding: '0.05rem 0.3rem', borderRadius: '4px' }}>Req</span>}
                      {field.thresholds && <span style={{ fontSize: '0.65rem', color: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.1)', padding: '0.05rem 0.3rem', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '0.1rem' }}><AlertTriangle size={8} /> Alerta</span>}
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#64748b', textTransform: 'capitalize' }}>
                      Tipo: {field.type === 'calculation' ? `cálculo (fórmula: ${field.formula})` : field.type}
                    </span>
                  </div>

                  {/* Ordering & Threshold Buttons */}
                  <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                    <button
                      onClick={() => handleOpenThreshold(field)}
                      className="btn-secondary"
                      style={{ padding: '0.25rem 0.45rem', fontSize: '0.7rem' }}
                      title="Configurar Alertas"
                    >
                      <Settings size={12} />
                    </button>
                    <button
                      onClick={() => moveField(idx, 'up')}
                      disabled={idx === 0}
                      className="btn-secondary"
                      style={{ padding: '0.25rem 0.45rem' }}
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      onClick={() => moveField(idx, 'down')}
                      disabled={idx === fields.length - 1}
                      className="btn-secondary"
                      style={{ padding: '0.25rem 0.45rem' }}
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      onClick={() => handleDeleteField(field.id)}
                      className="btn-secondary"
                      style={{ padding: '0.25rem 0.45rem', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.15)' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                </div>
              ))}

              {fields.length === 0 && (
                <div style={{ textAlign: 'center', padding: '2rem 1rem', border: '1px dashed rgba(255,255,255,0.06)', borderRadius: '8px', color: '#64748b', fontSize: '0.8rem' }}>
                  Sin campos añadidos. Agregá un campo arriba.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Right Column: Live Preview Panel */}
        <div style={{ position: 'sticky', top: '2rem' }}>
          <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', border: '1px solid rgba(96,165,250,0.15)', backgroundColor: 'rgba(30,41,59,0.2)' }}>
            
            {/* Preview Banner */}
            <div style={{ display: 'flex', justifyItems: 'center', alignItems: 'center', gap: '0.5rem', color: '#60a5fa', borderBottom: '1px solid rgba(96,165,250,0.15)', paddingBottom: '0.75rem', marginBottom: '0.25rem' }}>
              <Eye size={18} />
              <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>Vista Previa en Vivo</h4>
            </div>

            <div>
              <h3 style={{ margin: '0 0 0.25rem 0', fontSize: '1.40rem', fontWeight: 800 }}>{name || 'Nombre del Cuestionario'}</h3>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.82rem' }}>{description || 'Instrucciones del formulario...'}</p>
            </div>

            {/* Dynamic Dummy Form */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '0.5rem' }}>
              {fields.map(f => {
                const isCalc = f.type === 'calculation';
                const currentVal = previewValues[f.id] ?? '';

                return (
                  <div key={f.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    <label style={{ display: 'flex', justifyItems: 'center', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem', fontWeight: 600, color: isCalc ? '#a78bfa' : '#cbd5e1' }}>
                      {isCalc && <FunctionSquare size={13} />}
                      {f.label} {f.required && !isCalc && <span style={{ color: '#ef4444' }}>*</span>}
                      {isCalc && <span style={{ fontSize: '0.65rem', color: '#a78bfa', background: 'rgba(167,139,250,0.1)', padding: '0.05rem 0.35rem', borderRadius: '4px', marginLeft: '0.25rem' }}>Cálculo</span>}
                    </label>

                    {f.type === 'number' && (
                      <input
                        type="number"
                        placeholder={`Ingresá valor numérico (${f.min !== undefined ? `Min: ${f.min}` : ''} ${f.max !== undefined ? `Max: ${f.max}` : ''})`}
                        value={previewValues[f.id] || ''}
                        onChange={e => setPreviewValues(prev => ({ ...prev, [f.id]: Number(e.target.value) }))}
                        style={{ width: '100%' }}
                      />
                    )}

                    {f.type === 'text' && (
                      <textarea
                        placeholder="Escribí texto libre..."
                        value={previewValues[f.id] || ''}
                        onChange={e => setPreviewValues(prev => ({ ...prev, [f.id]: e.target.value }))}
                        rows={2}
                        style={{ width: '100%' }}
                      />
                    )}

                    {f.type === 'select' && (
                      <select
                        value={previewValues[f.id] || ''}
                        onChange={e => setPreviewValues(prev => ({ ...prev, [f.id]: e.target.value }))}
                        style={{ width: '100%' }}
                      >
                        <option value="">Seleccionar opción...</option>
                        {f.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    )}

                    {f.type === 'boolean' && (
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={!!previewValues[f.id]}
                          onChange={e => setPreviewValues(prev => ({ ...prev, [f.id]: e.target.checked }))}
                          style={{ width: '16px', height: '16px' }}
                        />
                        <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Marcar check</span>
                      </label>
                    )}

                    {f.type === 'likert' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                          {Array.from({ length: (f.max || 10) - (f.min || 1) + 1 }, (_, i) => {
                            const val = (f.min || 1) + i;
                            const isSel = previewValues[f.id] === val;
                            return (
                              <button
                                key={i}
                                type="button"
                                onClick={() => setPreviewValues(prev => ({ ...prev, [f.id]: val }))}
                                style={{
                                  width: '32px', height: '32px', borderRadius: '6px',
                                  backgroundColor: isSel ? 'rgba(96,165,250,0.2)' : 'rgba(255,255,255,0.02)',
                                  border: isSel ? '1px solid #60a5fa' : '1px solid rgba(255,255,255,0.06)',
                                  color: isSel ? '#60a5fa' : '#94a3b8', fontSize: '0.75rem', display: 'flex',
                                  alignItems: 'center', justifyContent: 'center', fontWeight: 700, cursor: 'pointer'
                                }}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b' }}>
                          <span>Bajo ({f.min || 1})</span>
                          <span>Alto ({f.max || 10})</span>
                        </div>
                      </div>
                    )}

                    {f.type === 'signature' && (
                      <div style={{ border: '1px dashed rgba(255,255,255,0.08)', borderRadius: '10px', padding: '1rem', textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.1)' }}>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Área de firma habilitada</span>
                      </div>
                    )}

                    {f.type === 'file' && (
                      <div style={{ border: '1px dashed rgba(255,255,255,0.08)', borderRadius: '10px', padding: '1rem', textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.1)' }}>
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Arrastrar archivo aquí</span>
                      </div>
                    )}

                    {/* Calculated Field Preview Display Box */}
                    {isCalc && (
                      <div
                        style={{
                          backgroundColor: 'rgba(167,139,250,0.08)',
                          border: '1px solid rgba(167,139,250,0.25)',
                          borderRadius: '8px',
                          padding: '0.6rem 1rem',
                          color: '#c084fc',
                          fontSize: '0.9rem',
                          fontWeight: 700,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <span style={{ fontSize: '0.75rem', color: '#a78bfa', fontFamily: 'monospace' }}>
                          {f.formula}
                        </span>
                        <span>
                          {currentVal === '' ? 'Esperando valores...' : String(currentVal)}
                        </span>
                      </div>
                    )}

                  </div>
                );
              })}
            </div>

          </div>
        </div>

      </div>

      {/* Threshold Config Dialog Modal */}
      {editingThresholdFieldId && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1000, display: 'flex',
          alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)'
        }}>
          <div className="card" style={{ padding: '2rem', maxWidth: '440px', width: '100%', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
              <Settings size={18} color="#f59e0b" />
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>Configurar Alerta de Umbral</h3>
            </div>

            <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.8rem', lineHeight: 1.4 }}>
              Define una regla crítica para este campo. Si la respuesta cruza esta condición, el staff recibirá una notificación inmediata.
            </p>

            <div className="field">
              <label>Operador de Alerta</label>
              <select value={alertOp} onChange={e => setAlertOp(e.target.value as any)}>
                <option value="">Sin alerta</option>
                <option value="<">Menor que (&lt;)</option>
                <option value=">">Mayor que (&gt;)</option>
                <option value="==">Igual a (==)</option>
                <option value="<=">Menor o igual que (&lt;=)</option>
                <option value=">=">Mayor o igual que (&gt;=)</option>
              </select>
            </div>

            <div className="field">
              <label>Valor de Umbral</label>
              <input
                type="text"
                placeholder="Ej: 6, 8, true"
                value={alertVal}
                onChange={e => setAlertVal(e.target.value)}
              />
            </div>

            <div className="field">
              <label>Mensaje de Alerta personalizado</label>
              <input
                type="text"
                placeholder="Ej: Fatiga extrema detectada"
                value={alertMsg}
                onChange={e => setAlertMsg(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1rem', marginTop: '0.5rem' }}>
              <button onClick={() => setEditingThresholdFieldId(null)} className="btn-secondary" style={{ padding: '0.45rem 1rem' }}>
                Cancelar
              </button>
              <button onClick={handleSaveThreshold} className="btn-primary" style={{ padding: '0.45rem 1.25rem', backgroundColor: '#f59e0b', borderColor: '#f59e0b' }}>
                Guardar Regla
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
export default FormBuilder;
