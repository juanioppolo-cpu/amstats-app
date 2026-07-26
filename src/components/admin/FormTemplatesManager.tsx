import { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { DEFAULT_MOCK_TEMPLATES } from '@/components/forms/mockTemplates';
import type { FormTemplate } from '@/components/forms/types';
import { FormBuilder } from './FormBuilder';
import { toast } from 'sonner';
import { ClipboardList, Plus, Copy, Trash2, Eye, ShieldAlert, Archive, Check } from 'lucide-react';

export function FormTemplatesManager() {
  const [templates, setTemplates] = useState<FormTemplate[]>([]);
  const [editingTemplate, setEditingTemplate] = useState<FormTemplate | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [responseCounts, setResponseCounts] = useState<Record<string, number>>({});

  // 1. Load templates and calculate response counts
  const loadTemplatesData = async () => {
    let list: FormTemplate[] = [];

    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_form_templates');
      list = stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES;
      
      // Calculate response counts from local responses
      const storedResponses = localStorage.getItem('mock_form_responses');
      const responses = storedResponses ? JSON.parse(storedResponses) : [];
      const counts: Record<string, number> = {};
      responses.forEach((r: any) => {
        counts[r.template_id] = (counts[r.template_id] || 0) + 1;
      });
      setResponseCounts(counts);
    } else {
      try {
        const { data: tpls } = await supabase.from('form_templates').select('*');
        list = tpls || [];

        // Count responses in Supabase
        const { data: resps } = await supabase.from('form_responses').select('template_id');
        const counts: Record<string, number> = {};
        resps?.forEach((r: any) => {
          counts[r.template_id] = (counts[r.template_id] || 0) + 1;
        });
        setResponseCounts(counts);
      } catch (e) {
        console.error('Error loading templates:', e);
      }
    }
    setTemplates(list);
  };

  useEffect(() => {
    loadTemplatesData();
  }, [editingTemplate, isCreatingNew]);

  // 2. Duplicate template
  const handleDuplicate = (tpl: FormTemplate) => {
    const duplicated: FormTemplate = {
      ...tpl,
      id: `tpl-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      name: `Copia de ${tpl.name}`,
      version: 1,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_form_templates');
      const list: FormTemplate[] = stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES;
      list.push(duplicated);
      localStorage.setItem('mock_form_templates', JSON.stringify(list));
      toast.success(`Plantilla "${tpl.name}" duplicada correctamente`);
      loadTemplatesData();
    } else {
      // Supabase implementation
      supabase
        .from('form_templates')
        .insert({
          organization_id: tpl.organization_id,
          name: duplicated.name,
          description: duplicated.description,
          sport: duplicated.sport,
          fields: duplicated.fields,
          permissions: duplicated.permissions,
          version: 1,
          is_active: true
        })
        .then((res: any) => {
          if (res.error) {
            toast.error('Error al duplicar en base de datos');
          } else {
            toast.success(`Plantilla "${tpl.name}" duplicada correctamente`);
            loadTemplatesData();
          }
        });
    }
  };

  // 3. Archive / Toggle Active
  const handleToggleActive = async (tpl: FormTemplate) => {
    const nextStatus = !tpl.is_active;

    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_form_templates');
      const list: FormTemplate[] = stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES;
      const index = list.findIndex(t => t.id === tpl.id);
      if (index !== -1) {
        list[index].is_active = nextStatus;
        localStorage.setItem('mock_form_templates', JSON.stringify(list));
        toast.success(nextStatus ? `Plantilla "${tpl.name}" activada` : `Plantilla "${tpl.name}" archivada`);
        loadTemplatesData();
      }
    } else {
      try {
        const { error } = await supabase
          .from('form_templates')
          .update({ is_active: nextStatus })
          .eq('id', tpl.id);

        if (error) throw error;
        toast.success(nextStatus ? `Plantilla "${tpl.name}" activada` : `Plantilla "${tpl.name}" archivada`);
        loadTemplatesData();
      } catch (err: any) {
        toast.error('Error al actualizar estado en Supabase');
      }
    }
  };

  if (isCreatingNew) {
    return <FormBuilder onBack={() => setIsCreatingNew(false)} />;
  }

  if (editingTemplate) {
    return <FormBuilder initialTemplate={editingTemplate} onBack={() => setEditingTemplate(null)} />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* List Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800 }}>🛠 Constructor de Formularios Dinámicos</h3>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.8rem' }}>Crea y personaliza cuestionarios clínicos, de bienestar o RPE sin usar código</p>
        </div>
        <button
          onClick={() => setIsCreatingNew(true)}
          className="btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.55rem 1.25rem' }}
        >
          <Plus size={16} /> Crear Nueva Plantilla
        </button>
      </div>

      {/* Grid of Templates Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
        {templates.map(tpl => {
          const count = responseCounts[tpl.id] || 0;
          return (
            <div
              key={tpl.id}
              className="card"
              style={{
                padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem',
                backgroundColor: tpl.is_active ? 'rgba(30,41,59,0.3)' : 'rgba(15,23,42,0.2)',
                border: tpl.is_active ? '1px solid rgba(255,255,255,0.05)' : '1px solid rgba(255,255,255,0.02)',
                opacity: tpl.is_active ? 1 : 0.65
              }}
            >
              
              {/* Header Info */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <div style={{
                    width: '38px', height: '38px', borderRadius: '10px',
                    background: 'rgba(255,255,255,0.04)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: tpl.is_active ? '#60a5fa' : '#64748b'
                  }}>
                    <ClipboardList size={18} />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700 }}>{tpl.name}</h4>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Versión {tpl.version} | {tpl.sport ? tpl.sport.toUpperCase() : 'Todo el Club'}</span>
                  </div>
                </div>

                <span style={{
                  fontSize: '0.65rem', padding: '0.15rem 0.5rem', borderRadius: '8px',
                  fontWeight: 700, color: tpl.is_active ? '#34d399' : '#94a3b8',
                  backgroundColor: tpl.is_active ? 'rgba(16,185,129,0.1)' : 'rgba(255,255,255,0.05)',
                  border: tpl.is_active ? '1px solid rgba(16,185,129,0.2)' : '1px solid rgba(255,255,255,0.1)'
                }}>
                  {tpl.is_active ? 'Activa' : 'Archivada'}
                </span>
              </div>

              {/* Description */}
              <p style={{ margin: 0, fontSize: '0.8rem', color: '#94a3b8', lineHeight: 1.5, flex: 1 }}>
                {tpl.description || 'Cuestionario táctico deportivo de ingreso dinámico.'}
              </p>

              {/* Stats & Actions */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '0.75rem', marginTop: '0.25rem' }}>
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                  📈 {count} respuestas registradas
                </span>

                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    onClick={() => handleDuplicate(tpl)}
                    className="btn-secondary"
                    style={{ padding: '0.35rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Duplicar Plantilla"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    onClick={() => handleToggleActive(tpl)}
                    className="btn-secondary"
                    style={{ padding: '0.35rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: tpl.is_active ? '#fca5a5' : '#34d399' }}
                    title={tpl.is_active ? 'Archivar Plantilla' : 'Activar Plantilla'}
                  >
                    {tpl.is_active ? <Archive size={13} /> : <Check size={13} />}
                  </button>
                  <button
                    onClick={() => setEditingTemplate(tpl)}
                    className="btn-secondary"
                    style={{ padding: '0.35rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', fontWeight: 600 }}
                  >
                    Editar
                  </button>
                </div>
              </div>

            </div>
          );
        })}
      </div>
      
    </div>
  );
}
export default FormTemplatesManager;
