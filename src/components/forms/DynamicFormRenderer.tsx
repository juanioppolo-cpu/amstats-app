import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/legacy/api/client';
import { usePermissions } from '@/hooks/usePermissions';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';
import { DEFAULT_MOCK_TEMPLATES, INITIAL_MOCK_RESPONSES } from './mockTemplates';
import type { FormTemplate, FormResponse } from './types';
import { evaluateFormula } from '@/lib/calculations/formulaEvaluator';
import { toast } from 'sonner';
import { ChevronLeft, Save, Upload, Calendar, User, FileText, CheckSquare, Award } from 'lucide-react';
import Body from '@mjcdev/react-body-highlighter';
import type { Slug, ExtendedBodyPart } from '@mjcdev/react-body-highlighter';
import { WellnessCheckin } from '@/components/wellness/WellnessCheckin';
import GameSequencesImport from '@/pages/GameSequencesImport';

const DIAGNOSIS_MAPPING: Record<string, string> = {
  'quadriceps': 'Desgarro muscular cuádriceps',
  'hamstring': 'Desgarro muscular isquiotibial',
  'calves': 'Desgarro muscular gemelo',
  'adductors': 'Desgarro muscular aductor',
  'neck': 'Contractura muscular',
  'trapezius': 'Contractura muscular',
  'deltoids': 'Síndrome de impingement',
  'chest': 'Contractura muscular',
  'abs': 'Pubalgia',
  'obliques': 'Pubalgia',
  'lower-back': 'Lumbalgia mecánica',
  'upper-back': 'Hernia discal',
  'gluteal': 'Contractura muscular',
  'knees': 'Esguince de rodilla (LCA)',
  'ankles': 'Esguince de tobillo grado I',
  'tibialis': 'Periostitis tibial',
  'biceps': 'Distensión muscular',
  'triceps': 'Distensión muscular',
  'forearm': 'Distensión muscular',
  'head': 'Conmoción cerebral'
};

const SLUG_LABELS: Record<string, string> = {
  'abs': 'Abdomen',
  'adductors': 'Aductores',
  'ankles': 'Tobillos',
  'biceps': 'Bíceps',
  'calves': 'Gemelos',
  'chest': 'Pectorales',
  'deltoids': 'Deltoides',
  'feet': 'Pies',
  'forearm': 'Antebrazo',
  'gluteal': 'Glúteos',
  'hamstring': 'Isquiotibiales',
  'hands': 'Manos',
  'head': 'Cabeza',
  'hair': 'Cabello',
  'knees': 'Rodillas',
  'lower-back': 'Lumbar',
  'neck': 'Cuello',
  'obliques': 'Oblicuos',
  'quadriceps': 'Cuádriceps',
  'tibialis': 'Tibial Anterior',
  'trapezius': 'Trapecio',
  'triceps': 'Tríceps',
  'upper-back': 'Dorsales'
};

export function DynamicFormRenderer() {
  const { templateId } = useParams<{ templateId: string }>();
  const navigate = useNavigate();
  const { canWriteModule, getAvailableModules } = usePermissions();
  const queryClient = useQueryClient();

  const [template, setTemplate] = useState<FormTemplate | null>(null);
  const [athletes, setAthletes] = useState<any[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState<{ slug: Slug; side: 'left' | 'right' | 'both' } | null>(null);

  // Local state for specialized Strength, Jump, and Field forms
  const [testCategory, setTestCategory] = useState<'Fuerza' | 'Salto' | 'Campo'>('Fuerza');
  
  // Fuerza states
  const [fuerzaSubtype, setFuerzaSubtype] = useState<string>('Press plano');
  const [fuerzaValue, setFuerzaValue] = useState<number>(0);

  // Salto states
  const [saltoSubtype, setSaltoSubtype] = useState<string>('CMJ');
  const [saltoValue, setSaltoValue] = useState<number>(0);

  // Campo states
  const [campoSubtype, setCampoSubtype] = useState<string>('Bronco');
  
  // Bronco inputs
  const [broncoMin, setBroncoMin] = useState<number>(0);
  const [broncoSec, setBroncoSec] = useState<number>(0);

  // Yo-yo inputs
  const [yoyoLevel, setYoyoLevel] = useState<number>(14);
  const [yoyoShuttle, setYoyoShuttle] = useState<number>(1);

  // 30-15 IFT inputs
  const [iftLevel, setIftLevel] = useState<number>(18);

  // Velocidad inputs
  const [speedDistance, setSpeedDistance] = useState<number>(30);
  const [speedSeconds, setSpeedSeconds] = useState<number>(0);

  // Aceleración inputs
  const [accelDistance, setAccelDistance] = useState<number>(10);
  const [accelSeconds, setAccelSeconds] = useState<number>(0);

  // Helper for Yo-Yo distance calculation
  const calculateYoyoDistance = (levelNum: number, shuttleNum: number): number => {
    const levels = [5, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];
    const shuttlesPerLevel: Record<number, number> = {
      5: 1, 9: 1, 11: 2, 12: 3, 13: 4, 14: 8, 15: 8, 16: 8, 17: 8, 18: 8, 19: 8, 20: 8, 21: 8, 22: 8, 23: 8, 24: 8
    };
    
    let distance = 0;
    for (let i = 0; i < levels.length; i++) {
      const lvl = levels[i];
      if (lvl < levelNum) {
        distance += shuttlesPerLevel[lvl] * 40;
      } else if (lvl === levelNum) {
        distance += shuttleNum * 40;
        break;
      } else {
        break;
      }
    }
    return distance;
  };

  const getMaxShuttlesForLevel = (lvl: number): number => {
    const shuttlesPerLevel: Record<number, number> = {
      5: 1, 9: 1, 11: 2, 12: 3, 13: 4, 14: 8, 15: 8, 16: 8, 17: 8, 18: 8, 19: 8, 20: 8, 21: 8, 22: 8, 23: 8, 24: 8
    };
    return shuttlesPerLevel[lvl] || 8;
  };

  // Synchronize specialized states into formValues
  useEffect(() => {
    if (templateId !== 'strength-template-id' && templateId !== 'fuerza-template-id' && templateId !== 'campo-template-id') return;

    const values: Record<string, any> = {
      testCategory,
      notes: formValues.notes || ''
    };

    if (testCategory === 'Fuerza') {
      values.exercise = fuerzaSubtype;
      values.valueKg = fuerzaValue;
      values.oneRepMax = fuerzaValue; // Sync with legacy
    } else if (testCategory === 'Salto') {
      values.exercise = saltoSubtype;
      values.valueCm = saltoValue;
      values.jumpHeight = saltoValue; // Sync with legacy
    } else if (testCategory === 'Campo') {
      values.exercise = campoSubtype;
      if (campoSubtype === 'Bronco') {
        const totalSec = (broncoMin * 60) + broncoSec;
        values.broncoMinutes = broncoMin;
        values.broncoSeconds = broncoSec;
        values.totalSeconds = totalSec;
        values.vam = totalSec > 0 ? parseFloat((1200 / totalSec).toFixed(2)) : 0;
        values.vamKmh = values.vam ? parseFloat((values.vam * 3.6).toFixed(2)) : 0;
      } else if (campoSubtype === 'Yoyo Test R1') {
        const dist = calculateYoyoDistance(yoyoLevel, yoyoShuttle);
        const vo2 = parseFloat((dist * 0.0084 + 36.4).toFixed(2));
        const vamK = parseFloat((vo2 / 3.5).toFixed(2));
        values.yoyoLevel = yoyoLevel;
        values.yoyoShuttle = yoyoShuttle;
        values.distance = dist;
        values.vo2max = vo2;
        values.vam = parseFloat((vamK / 3.6).toFixed(2)); // m/s
        values.vamKmh = vamK;
      } else if (campoSubtype === '30-15 IFT') {
        values.iftLevel = iftLevel;
        values.vift = iftLevel;
        values.vamKmh = parseFloat((iftLevel / 1.15).toFixed(2));
        values.vam = parseFloat((values.vamKmh / 3.6).toFixed(2)); // m/s
      } else if (campoSubtype === 'Velocidad') {
        values.speedDistance = speedDistance;
        values.speedSeconds = speedSeconds;
        values.speedMs = speedSeconds > 0 ? parseFloat((speedDistance / speedSeconds).toFixed(2)) : 0;
        values.speedKmh = values.speedMs ? parseFloat((values.speedMs * 3.6).toFixed(2)) : 0;
      } else if (campoSubtype === 'Aceleración') {
        values.accelDistance = accelDistance;
        values.accelSeconds = accelSeconds;
        values.accel = accelSeconds > 0 ? parseFloat((2 * accelDistance / (accelSeconds * accelSeconds)).toFixed(2)) : 0;
        values.speedMs = accelSeconds > 0 ? parseFloat((2 * accelDistance / accelSeconds).toFixed(2)) : 0;
        values.speedKmh = values.speedMs ? parseFloat((values.speedMs * 3.6).toFixed(2)) : 0;
      }
    }

    setFormValues(values);
  }, [
    templateId,
    testCategory,
    fuerzaSubtype,
    fuerzaValue,
    saltoSubtype,
    saltoValue,
    campoSubtype,
    broncoMin,
    broncoSec,
    yoyoLevel,
    yoyoShuttle,
    iftLevel,
    speedDistance,
    speedSeconds,
    accelDistance,
    accelSeconds,
  ]);

  // Load Template and Athletes
  useEffect(() => {
    const loadData = async () => {
      // 1. Load athletes
      let loadedAthletes: any[] = [];
      if (!isSupabaseConfigured) {
        const mockPlayers = [
          { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
          { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
          { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar' },
          { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante' }
        ];
        loadedAthletes = mockPlayers;
        setAthletes(mockPlayers);
      } else {
        try {
          const { data } = await supabase.from('players').select('id, full_name, sport, position');
          if (data && data.length > 0) {
            loadedAthletes = data;
            setAthletes(data);
          }
        } catch (e) {
          console.error(e);
        }
      }

      if (loadedAthletes.length > 0) {
        setSelectedAthleteId(loadedAthletes[0].id);
      }

      // 2. Load template
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_form_templates');
        const templates: FormTemplate[] = stored ? JSON.parse(stored) : DEFAULT_MOCK_TEMPLATES;
        const found = templates.find(t => t.id === templateId);
        if (found) {
          setTemplate(found);
          initializeFormValues(found);
        } else {
          toast.error('Plantilla no encontrada');
          navigate('/data-entry');
        }
      } else {
        try {
          const { data, error } = await supabase
            .from('form_templates')
            .select('*')
            .eq('id', templateId)
            .single();

          if (data) {
            setTemplate(data);
            initializeFormValues(data);
          } else {
            console.error(error);
            toast.error('Plantilla no encontrada en Supabase');
            navigate('/data-entry');
          }
        } catch {
          toast.error('Error al cargar plantilla');
          navigate('/data-entry');
        }
      }
    };

    loadData();
  }, [templateId]);

  const initializeFormValues = (tpl: FormTemplate) => {
    const initial: Record<string, any> = {};
    tpl.fields.forEach(f => {
      if (f.type === 'boolean') initial[f.id] = false;
      else if (f.type === 'number' || f.type === 'likert') initial[f.id] = f.min !== undefined ? f.min : 0;
      else if (f.type === 'select') initial[f.id] = f.options && f.options.length > 0 ? f.options[0] : '';
      else initial[f.id] = '';
    });
    setFormValues(initial);
  };

  // Reactively calculate values in the form
  useEffect(() => {
    if (!template) return;
    const updated = { ...formValues };
    let changed = false;

    template.fields.forEach(f => {
      if (f.type === 'calculation' && f.formula) {
        const newVal = evaluateFormula(f.formula, updated);
        if (updated[f.id] !== newVal) {
          updated[f.id] = newVal;
          changed = true;
        }
      }
    });

    if (changed) {
      setFormValues(updated);
    }
  }, [formValues, template]);

  const handleFieldChange = (fieldId: string, val: any) => {
    setFormValues(prev => ({ ...prev, [fieldId]: val }));
  };

  const saveToLocalStorage = (newResponses: any[]) => {
    const stored = localStorage.getItem('mock_form_responses');
    const existing: FormResponse[] = stored ? JSON.parse(stored) : INITIAL_MOCK_RESPONSES;
    
    const formatted: FormResponse[] = newResponses.map(r => {
      const athlete = athletes.find(a => a.id === r.player_id);
      return {
        id: `local-resp-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        template_id: templateId || '',
        player_id: r.player_id,
        submitted_by: null,
        timestamp: r.timestamp || new Date().toISOString(),
        values: r.values,
        template_version: template?.version || 1,
        created_at: new Date().toISOString(),
        player_name: athlete ? athlete.full_name : 'Atleta Desconocido'
      };
    });

    localStorage.setItem('mock_form_responses', JSON.stringify([...formatted, ...existing]));

    // Dual-write sync layer to support legacy dashboards
    formatted.forEach(r => {
      const athlete = athletes.find(a => a.id === r.player_id);

      if (r.template_id === 'wellness-template-id') {
        const storedWell = localStorage.getItem('mock_wellness_submissions');
        const wellness = storedWell ? JSON.parse(storedWell) : [];
        wellness.unshift({
          id: r.id,
          date: r.timestamp.split('T')[0],
          athlete: {
            id: r.player_id,
            name: athlete ? athlete.full_name : 'Atleta Desconocido',
            number: 10
          },
          sleep: r.values.sleepHours || 7,
          sleepQuality: r.values.sleepQuality || 3,
          soreness: r.values.soreness || 3,
          stress: r.values.stress || 3,
          notes: r.values.notes || ''
        });
        localStorage.setItem('mock_wellness_submissions', JSON.stringify(wellness));
      }

      if (r.template_id === 'strength-template-id' || r.template_id === 'fuerza-template-id' || r.template_id === 'campo-template-id') {
        // 1. Gym / Strength Sync
        if (r.values.testCategory === 'Fuerza') {
          const storedStr = localStorage.getItem('mock_strength_submissions');
          const strength = storedStr ? JSON.parse(storedStr) : [];
          strength.unshift({
            id: r.id,
            date: r.timestamp.split('T')[0],
            athlete: {
              id: r.player_id,
              name: athlete ? athlete.full_name : 'Atleta Desconocido'
            },
            bench: r.values.exercise === 'Press plano' ? r.values.valueKg : 100,
            squat: r.values.exercise === 'Sentadillas' ? r.values.valueKg : 120,
            deadlift: r.values.exercise === 'Peso muerto' ? r.values.valueKg : 140,
            pullups: r.values.exercise === 'Dominadas' ? r.values.valueKg : 10,
            notes: r.values.notes || ''
          });
          localStorage.setItem('mock_strength_submissions', JSON.stringify(strength));
        }

        // 2. Field / Jump Sync (to keep Physical Dashboard up-to-date)
        if (r.values.testCategory === 'Salto' || r.values.testCategory === 'Campo') {
          const storedFld = localStorage.getItem('mock_field_submissions');
          const field = storedFld ? JSON.parse(storedFld) : [];
          field.unshift({
            id: r.id,
            date: r.timestamp.split('T')[0],
            athlete: {
              id: r.player_id,
              name: athlete ? athlete.full_name : 'Atleta Desconocido'
            },
            cooperTest: r.values.exercise === 'Bronco' ? 1200 : (r.values.exercise === 'Yoyo Test R1' ? r.values.distance : 0),
            sprint10m: r.values.exercise === 'Velocidad' && r.values.speedDistance === 10 ? r.values.speedSeconds : 1.72,
            sprint40m: r.values.exercise === 'Velocidad' && r.values.speedDistance === 30 ? r.values.speedSeconds : 5.4,
            verticalJump: r.values.testCategory === 'Salto' ? r.values.valueCm : 40,
            notes: r.values.notes || ''
          });
          localStorage.setItem('mock_field_submissions', JSON.stringify(field));
        }
      }

      if (r.template_id === 'nutrition-template-id' || r.template_id === 'antropometria-template-id') {
        const storedNut = localStorage.getItem('mock_nutrition_submissions');
        const nutrition = storedNut ? JSON.parse(storedNut) : [];
        nutrition.unshift({
          id: r.id,
          date: r.timestamp.split('T')[0],
          athlete: {
            id: r.player_id,
            name: athlete ? athlete.full_name : 'Atleta Desconocido'
          },
          weight: r.values.weight || 80,
          height: r.values.height || 180,
          musclePct: 45.2,
          fatPct: 14.5,
          harrisBenedict: r.values.calories || 2500
        });
        localStorage.setItem('mock_nutrition_submissions', JSON.stringify(nutrition));
      }

      if (r.template_id === 'medical-template-id' || r.template_id === 'medico-template-id') {
        const storedMed = localStorage.getItem('mock_medical_submissions');
        const medical = storedMed ? JSON.parse(storedMed) : [];
        medical.unshift({
          id: r.id,
          date: r.values.injuryDate || r.timestamp.split('T')[0],
          athlete: {
            id: r.player_id,
            name: athlete ? athlete.full_name : 'Atleta Desconocido'
          },
          injury: r.values.diagnosis || r.values.injuryType || 'Lesión sin especificar',
          injuryType: r.values.injuryType || '',
          mechanism: r.values.mechanism || '',
          zone: r.values.zone || '',
          hemisphere: r.values.hemisphere || '',
          recurrence: r.values.recurrence || '',
          moment: r.values.moment || '',
          status: 'Tratamiento',
          expectedReturn: '7 días'
        });
        localStorage.setItem('mock_medical_submissions', JSON.stringify(medical));
      }
    });

    // Notify other components/context in same tab of storage updates
    window.dispatchEvent(new Event('storage'));
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        player_id: selectedAthleteId,
        timestamp: new Date(date).toISOString(),
        values: formValues,
        template_version: template?.version || 1
      };

      // Guardar en offline local storage
      saveToLocalStorage([payload]);

      // Verificar si hay umbrales cruzados para guardar alerta
      checkThresholdsAndLogAlert(payload);

      if (!isSupabaseConfigured) {
        return new Promise(resolve => setTimeout(() => resolve({ success: true }), 400));
      }

      // Online submission
      const { data, error } = await supabase
        .from('form_responses')
        .insert({
          template_id: templateId,
          player_id: selectedAthleteId,
          timestamp: payload.timestamp,
          values: formValues,
          template_version: payload.template_version
        });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wellness-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['player-timeline', selectedAthleteId] });
      toast.success(`${template?.name || 'Formulario'} guardado correctamente`);
      // Reset form values
      if (template) initializeFormValues(template);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Error al guardar el formulario');
    }
  });

  const checkThresholdsAndLogAlert = (payload: any) => {
    if (!template) return;
    const athlete = athletes.find(a => a.id === payload.player_id);
    const athleteName = athlete ? athlete.full_name : 'Atleta';

    template.fields.forEach(f => {
      if (f.thresholds && f.thresholds.warning_operator && f.thresholds.warning_value !== undefined) {
        const val = payload.values[f.id];
        const op = f.thresholds.warning_operator;
        const limit = f.thresholds.warning_value;
        let triggered = false;

        if (op === '<' && val < limit) triggered = true;
        else if (op === '>' && val > limit) triggered = true;
        else if (op === '==' && val === limit) triggered = true;
        else if (op === '<=' && val <= limit) triggered = true;
        else if (op === '>=' && val >= limit) triggered = true;

        if (triggered) {
          const alertMsg = `${athleteName} cruzó umbral crítico en ${f.label}: valor ${val} (umbral ${op} ${limit}). ${f.thresholds.message || ''}`;
          
          // Log alert in LocalStorage
          const storedAlerts = localStorage.getItem('mock_alerts_log');
          const alerts = storedAlerts ? JSON.parse(storedAlerts) : [];
          alerts.unshift({
            id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            player_id: payload.player_id,
            player_name: athleteName,
            message: alertMsg,
            resolved: false,
            created_at: new Date().toISOString()
          });
          localStorage.setItem('mock_alerts_log', JSON.stringify(alerts));
          toast.warning(`Alerta de Umbral: ${alertMsg}`, { duration: 5000 });
        }
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAthleteId) {
      toast.error('Seleccioná un jugador');
      return;
    }
    submitMutation.mutate();
  };

  const handleCSVImport = async (rows: any[]) => {
    const payloads = rows.map(r => {
      // Map row values dynamically to form field structure
      const values: Record<string, any> = {};
      template?.fields.forEach(f => {
        if (r[f.id] !== undefined) {
          values[f.id] = f.type === 'number' || f.type === 'likert' ? parseFloat(r[f.id]) : r[f.id];
        }
      });
      return {
        player_id: r.athleteId || selectedAthleteId,
        timestamp: r.date ? new Date(r.date).toISOString() : new Date().toISOString(),
        values,
        template_version: template?.version || 1
      };
    });

    saveToLocalStorage(payloads);
    
    // Log alerts for imported records
    payloads.forEach(p => checkThresholdsAndLogAlert(p));

    if (isSupabaseConfigured) {
      for (const p of payloads) {
        await supabase.from('form_responses').insert({
          template_id: templateId,
          player_id: p.player_id,
          timestamp: p.timestamp,
          values: p.values,
          template_version: p.template_version
        });
      }
    }

    queryClient.invalidateQueries({ queryKey: ['wellness-dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['player-timeline'] });
    toast.success(`${payloads.length} registros importados correctamente`);
    setIsImportOpen(false);
  };

  if (!template) {
    return (
      <div style={{ color: '#fff', padding: '2rem', textAlign: 'center' }}>
        Cargando formulario táctico...
      </div>
    );
  }

  // Build CSV fields mapping
  const csvFields = [
    { key: 'athleteId', label: 'Athlete ID (UUID)', type: 'text' as const },
    { key: 'date', label: 'Fecha (YYYY-MM-DD)', type: 'date' as const, required: true },
    ...template.fields.map(f => ({
      key: f.id,
      label: `${f.label} (${f.type})`,
      type: (f.type === 'number' || f.type === 'likert' ? 'number' : 'text') as any,
      required: f.required
    }))
  ];

  if (templateId === 'wellness-template-id') {
    return <WellnessCheckin />;
  }

  if (templateId === 'secuencias-template-id' || templateId === 'game-sequences' || templateId === 'secuencias') {
    return <GameSequencesImport />;
  }

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', paddingBottom: '3rem' }}>
      
      {/* Back Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <button
          onClick={() => navigate('/data-entry')}
          className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}
        >
          <ChevronLeft size={16} />
          Volver a Carga de Datos
        </button>

        <button
          onClick={() => setIsImportOpen(true)}
          className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.25rem', borderColor: '#10b981', color: '#34d399' }}
        >
          <Upload size={16} />
          Importar CSV
        </button>
      </div>

      {/* Form Card Container */}
      <div className="card" style={{ padding: '2.5rem', display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        {/* Title */}
        <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '1.25rem' }}>
          <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.75rem', fontWeight: 800 }}>{template.name}</h2>
          <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.9rem' }}>{template.description}</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          
          {/* Metadata selectors */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
            <div className="field">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#94a3b8', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>
                <User size={14} /> Atleta / Jugador
              </label>
              <select
                value={selectedAthleteId}
                onChange={e => setSelectedAthleteId(e.target.value)}
                required
                style={{ width: '100%' }}
              >
                <option value="">Seleccioná jugador</option>
                {athletes.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.full_name} ({a.position || a.sport})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#94a3b8', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>
                <Calendar size={14} /> Fecha de Registro
              </label>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                required
                style={{ width: '100%' }}
              />
            </div>
          </div>

          {/* Symmetrical Body Map Selection for Medical Reports */}
          {(templateId === 'medical-template-id' || templateId === 'medico-template-id') && (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
              padding: '1.25rem',
              backgroundColor: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: '10px',
              marginTop: '0.5rem'
            }}>
              <div>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', display: 'block', marginBottom: '0.25rem' }}>
                  🎯 Selección de Zona Afectada
                </span>
                <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                  Hacé click directamente en el músculo del mapa para auto-completar los datos de zona, hemisferio y diagnóstico:
                </span>
              </div>

              {/* Front/Back views centered side-by-side */}
              <div style={{ display: 'flex', gap: '2.5rem', justifyContent: 'center', margin: '0.5rem 0' }}>
                {/* Front view */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: '110px' }}>
                  <span style={{ fontSize: '0.62rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.35rem' }}>Anterior</span>
                  <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '0.35rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
                    <Body
                      data={selectedPart ? [{
                        slug: selectedPart.slug,
                        leftSideIntensity: selectedPart.side === 'left' ? 3 : (selectedPart.side === 'both' ? 3 : undefined),
                        rightSideIntensity: selectedPart.side === 'right' ? 3 : (selectedPart.side === 'both' ? 3 : undefined)
                      }] : []}
                      colors={['#cbd5e1', '#cbd5e1', '#EF4444', '#cbd5e1']} // Red at index 2 (intensity 3 maps to colors[2])
                      side="front"
                      gender="male"
                      scale={0.7}
                      border="#cbd5e1"
                      onBodyPartClick={(bodyPart, side) => {
                        const slug = bodyPart.slug as Slug;
                        const clickedSide = side || 'both';
                        setSelectedPart({ slug, side: clickedSide });
                        
                        // Update form inputs dynamically
                        const updated = { ...formValues };
                        updated.selectedSlug = slug;
                        updated.selectedSide = clickedSide;
                        
                        updated.zone = 'Anterior';
                        if (clickedSide === 'left') updated.hemisphere = 'Izquierdo';
                        else if (clickedSide === 'right') updated.hemisphere = 'Derecho';
                        else updated.hemisphere = 'Bilateral';
                        
                        if (DIAGNOSIS_MAPPING[slug]) {
                          updated.diagnosis = DIAGNOSIS_MAPPING[slug];
                        }
                        
                        setFormValues(updated);
                        toast.info(`Zona seleccionada: ${SLUG_LABELS[slug] || slug}`);
                      }}
                    />
                  </div>
                </div>

                {/* Back view */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: '110px' }}>
                  <span style={{ fontSize: '0.62rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.35rem' }}>Posterior</span>
                  <div style={{ backgroundColor: 'rgba(0,0,0,0.2)', padding: '0.35rem', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.04)' }}>
                    <Body
                      data={selectedPart ? [{
                        slug: selectedPart.slug,
                        leftSideIntensity: selectedPart.side === 'left' ? 3 : (selectedPart.side === 'both' ? 3 : undefined),
                        rightSideIntensity: selectedPart.side === 'right' ? 3 : (selectedPart.side === 'both' ? 3 : undefined)
                      }] : []}
                      colors={['#cbd5e1', '#cbd5e1', '#EF4444', '#cbd5e1']}
                      side="back"
                      gender="male"
                      scale={0.7}
                      border="#cbd5e1"
                      onBodyPartClick={(bodyPart, side) => {
                        const slug = bodyPart.slug as Slug;
                        const clickedSide = side || 'both';
                        setSelectedPart({ slug, side: clickedSide });
                        
                        // Update form inputs dynamically
                        const updated = { ...formValues };
                        updated.selectedSlug = slug;
                        updated.selectedSide = clickedSide;
                        
                        updated.zone = 'Posterior';
                        if (clickedSide === 'left') updated.hemisphere = 'Izquierdo';
                        else if (clickedSide === 'right') updated.hemisphere = 'Derecho';
                        else updated.hemisphere = 'Bilateral';
                        
                        if (DIAGNOSIS_MAPPING[slug]) {
                          updated.diagnosis = DIAGNOSIS_MAPPING[slug];
                        }
                        
                        setFormValues(updated);
                        toast.info(`Zona seleccionada: ${SLUG_LABELS[slug] || slug}`);
                      }}
                    />
                  </div>
                </div>
              </div>

              {selectedPart && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '0.65rem' }}>
                  <span style={{ color: '#94a3b8' }}>
                    Selección: <strong style={{ color: '#fff' }}>{SLUG_LABELS[selectedPart.slug] || selectedPart.slug} ({selectedPart.side === 'left' ? 'Izquierdo' : (selectedPart.side === 'right' ? 'Derecho' : 'Bilateral')})</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPart(null);
                      const updated = { ...formValues };
                      delete updated.selectedSlug;
                      delete updated.selectedSide;
                      setFormValues(updated);
                    }}
                    style={{
                      border: 'none',
                      backgroundColor: 'transparent',
                      color: '#f87171',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    Quitar Selección
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Dynamic Fields or Specialized Gym & Field Form */}
          {(templateId === 'strength-template-id' || templateId === 'fuerza-template-id' || templateId === 'campo-template-id') ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.5rem' }}>
              
              {/* Category tabs */}
              <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.5rem' }}>
                {(['Fuerza', 'Salto', 'Campo'] as const).map(cat => {
                  const isActive = testCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTestCategory(cat)}
                      style={{
                        flex: 1,
                        padding: '0.85rem 1rem',
                        borderRadius: '10px',
                        border: '1px solid',
                        borderColor: isActive ? '#f59e0b' : 'rgba(255,255,255,0.06)',
                        backgroundColor: isActive ? 'rgba(245,158,11,0.08)' : 'rgba(30,41,59,0.2)',
                        color: isActive ? '#f59e0b' : '#94a3b8',
                        fontWeight: 800,
                        fontSize: '0.88rem',
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        textAlign: 'center'
                      }}
                    >
                      {cat === 'Fuerza' && '💪 Fuerza'}
                      {cat === 'Salto' && '🦘 Salto'}
                      {cat === 'Campo' && '🏃 Campo'}
                    </button>
                  );
                })}
              </div>

              {/* Sub-inputs panel & Real-time Calculations panel in a responsive 2-column flex */}
              <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                
                {/* Inputs (Left side) */}
                <div style={{ flex: 1, minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                  {testCategory === 'Fuerza' && (
                    <>
                      <div className="field">
                        <label style={{ fontWeight: 600, fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Ejercicios de Fuerza</label>
                        <select
                          value={fuerzaSubtype}
                          onChange={e => setFuerzaSubtype(e.target.value)}
                          style={{ width: '100%' }}
                        >
                          <option value="Press plano">Press plano</option>
                          <option value="Dominadas">Dominadas</option>
                          <option value="Peso muerto">Peso muerto</option>
                          <option value="Sentadillas">Sentadillas</option>
                        </select>
                      </div>

                      <div className="field">
                        <label style={{ fontWeight: 600, fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Carga Levantada (kg)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={fuerzaValue || ''}
                          onChange={e => setFuerzaValue(parseFloat(e.target.value) || 0)}
                          placeholder="Ingresá los kg..."
                          style={{ width: '100%' }}
                        />
                      </div>
                    </>
                  )}

                  {testCategory === 'Salto' && (
                    <>
                      <div className="field">
                        <label style={{ fontWeight: 600, fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Test de Salto</label>
                        <select
                          value={saltoSubtype}
                          onChange={e => setSaltoSubtype(e.target.value)}
                          style={{ width: '100%' }}
                        >
                          <option value="CMJ">CMJ</option>
                          <option value="Squat Jump">Squat Jump</option>
                          <option value="Drop Jump">Drop Jump</option>
                        </select>
                      </div>

                      <div className="field">
                        <label style={{ fontWeight: 600, fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Altura (cm)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={saltoValue || ''}
                          onChange={e => setSaltoValue(parseFloat(e.target.value) || 0)}
                          placeholder="Ingresá los cm..."
                          style={{ width: '100%' }}
                        />
                      </div>
                    </>
                  )}

                  {testCategory === 'Campo' && (
                    <>
                      <div className="field">
                        <label style={{ fontWeight: 600, fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Test de Campo</label>
                        <select
                          value={campoSubtype}
                          onChange={e => setCampoSubtype(e.target.value)}
                          style={{ width: '100%' }}
                        >
                          <option value="Bronco">Bronco</option>
                          <option value="Yoyo Test R1">Yoyo Test R1</option>
                          <option value="30-15 IFT">30-15 IFT</option>
                          <option value="Velocidad">Velocidad</option>
                          <option value="Aceleración">Aceleración</option>
                        </select>
                      </div>

                      {/* Bronco Sub-inputs */}
                      {campoSubtype === 'Bronco' && (
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Minutos</label>
                            <input
                              type="number"
                              min="0"
                              value={broncoMin || ''}
                              onChange={e => setBroncoMin(parseInt(e.target.value) || 0)}
                              placeholder="Minutos"
                              style={{ width: '100%' }}
                            />
                          </div>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Segundos</label>
                            <input
                              type="number"
                              min="0"
                              max="59"
                              value={broncoSec || ''}
                              onChange={e => setBroncoSec(parseInt(e.target.value) || 0)}
                              placeholder="Segundos"
                              style={{ width: '100%' }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Yoyo Test R1 Sub-inputs */}
                      {campoSubtype === 'Yoyo Test R1' && (
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Nivel</label>
                            <select
                              value={yoyoLevel}
                              onChange={e => {
                                const newLvl = parseInt(e.target.value);
                                setYoyoLevel(newLvl);
                                setYoyoShuttle(1); // Reset shuttle
                              }}
                              style={{ width: '100%' }}
                            >
                              {[5, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].map(lvl => (
                                <option key={lvl} value={lvl}>Nivel {lvl}</option>
                              ))}
                            </select>
                          </div>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Shuttle</label>
                            <select
                              value={yoyoShuttle}
                              onChange={e => setYoyoShuttle(parseInt(e.target.value))}
                              style={{ width: '100%' }}
                            >
                              {Array.from({ length: getMaxShuttlesForLevel(yoyoLevel) }, (_, i) => i + 1).map(sh => (
                                <option key={sh} value={sh}>Shuttle {sh}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      {/* 30-15 IFT Sub-inputs */}
                      {campoSubtype === '30-15 IFT' && (
                        <div className="field">
                          <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Nivel (Velocidad IFT en km/h)</label>
                          <select
                            value={iftLevel}
                            onChange={e => setIftLevel(parseFloat(e.target.value))}
                            style={{ width: '100%' }}
                          >
                            {Array.from({ length: (25 - 8) * 2 + 1 }, (_, i) => 8 + i * 0.5).map(lvl => (
                              <option key={lvl} value={lvl}>{lvl} km/h</option>
                            ))}
                          </select>
                        </div>
                      )}

                      {/* Velocidad Sub-inputs */}
                      {campoSubtype === 'Velocidad' && (
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Distancia (m)</label>
                            <input
                              type="number"
                              min="1"
                              value={speedDistance || ''}
                              onChange={e => setSpeedDistance(parseFloat(e.target.value) || 0)}
                              placeholder="m"
                              style={{ width: '100%' }}
                            />
                          </div>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Tiempo (seg)</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={speedSeconds || ''}
                              onChange={e => setSpeedSeconds(parseFloat(e.target.value) || 0)}
                              placeholder="seg"
                              style={{ width: '100%' }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Aceleración Sub-inputs */}
                      {campoSubtype === 'Aceleración' && (
                        <div style={{ display: 'flex', gap: '1rem' }}>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Distancia (m)</label>
                            <input
                              type="number"
                              min="1"
                              value={accelDistance || ''}
                              onChange={e => setAccelDistance(parseFloat(e.target.value) || 0)}
                              placeholder="m"
                              style={{ width: '100%' }}
                            />
                          </div>
                          <div className="field" style={{ flex: 1 }}>
                            <label style={{ fontWeight: 600, fontSize: '0.8rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Tiempo (seg)</label>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={accelSeconds || ''}
                              onChange={e => setAccelSeconds(parseFloat(e.target.value) || 0)}
                              placeholder="seg"
                              style={{ width: '100%' }}
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* Optional general note field */}
                  <div className="field">
                    <label style={{ fontWeight: 600, fontSize: '0.85rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>Observaciones del Test</label>
                    <textarea
                      value={formValues.notes || ''}
                      rows={2}
                      onChange={e => setFormValues(prev => ({ ...prev, notes: e.target.value }))}
                      placeholder="Anotaciones técnicas del preparador físico..."
                      style={{ width: '100%', boxSizing: 'border-box' }}
                    />
                  </div>
                </div>

                {/* Real-time Calculations Panel (Right side) */}
                <div style={{
                  flex: 1,
                  minWidth: '280px',
                  backgroundColor: 'rgba(30, 41, 59, 0.45)',
                  border: '1px solid rgba(255,255,255,0.06)',
                  borderRadius: '12px',
                  padding: '1.5rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem',
                  justifyContent: 'center'
                }}>
                  <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.5rem' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      📊 Cálculos en Tiempo Real
                    </span>
                  </div>

                  {testCategory === 'Fuerza' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Categoría: <strong style={{ color: '#fff' }}>Gimnasio</strong></span>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Ejercicio: <strong style={{ color: '#fff' }}>{fuerzaSubtype}</strong></span>
                      <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', marginTop: '0.5rem' }}>
                        {fuerzaValue || 0} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>kg (1RM)</span>
                      </div>
                    </div>
                  )}

                  {testCategory === 'Salto' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Categoría: <strong style={{ color: '#fff' }}>Salto Vertical</strong></span>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Tipo: <strong style={{ color: '#fff' }}>{saltoSubtype}</strong></span>
                      <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981', marginTop: '0.5rem' }}>
                        {saltoValue || 0} <span style={{ fontSize: '1rem', color: '#94a3b8' }}>cm</span>
                      </div>
                    </div>
                  )}

                  {testCategory === 'Campo' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Test de Resistencia/Velocidad: <strong style={{ color: '#fff' }}>{campoSubtype}</strong></span>
                      
                      {campoSubtype === 'Bronco' && (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Tiempo Total:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{(broncoMin * 60) + broncoSec} seg ({broncoMin}m {broncoSec}s)</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Distancia Fija:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>1200 metros</span>
                          </div>
                          <div style={{ marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Velocidad Aeróbica Máxima (VAM):</span>
                            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>
                              {formValues.vam || 0} <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>m/s</span>
                            </div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#a78bfa', marginTop: '0.1rem' }}>
                              {formValues.vamKmh || 0} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>km/h</span>
                            </div>
                          </div>
                        </>
                      )}

                      {campoSubtype === 'Yoyo Test R1' && (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Nivel Alcanzado:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{yoyoLevel}.{yoyoShuttle}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Distancia Total:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{formValues.distance || 0} metros</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>VO₂ Máx Estimado:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#38bdf8' }}>{formValues.vo2max || 0} ml/kg/min</span>
                          </div>
                          <div style={{ marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>VAM Estimada:</span>
                            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>
                              {formValues.vam || 0} <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>m/s</span>
                            </div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#a78bfa', marginTop: '0.1rem' }}>
                              {formValues.vamKmh || 0} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>km/h</span>
                            </div>
                          </div>
                        </>
                      )}

                      {campoSubtype === '30-15 IFT' && (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Velocidad de Entrada (VIFT):</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{iftLevel} km/h</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>VIFT en m/s:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{parseFloat((iftLevel / 3.6).toFixed(2))} m/s</span>
                          </div>
                          <div style={{ marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>VAM Estimada (VIFT / 1.15):</span>
                            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>
                              {formValues.vam || 0} <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>m/s</span>
                            </div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#a78bfa', marginTop: '0.1rem' }}>
                              {formValues.vamKmh || 0} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>km/h</span>
                            </div>
                          </div>
                        </>
                      )}

                      {campoSubtype === 'Velocidad' && (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Distancia de Carrera:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{speedDistance} m</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Tiempo de Carrera:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{speedSeconds} seg</span>
                          </div>
                          <div style={{ marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Velocidad Promedio:</span>
                            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>
                              {formValues.speedMs || 0} <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>m/s</span>
                            </div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#a78bfa', marginTop: '0.1rem' }}>
                              {formValues.speedKmh || 0} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>km/h</span>
                            </div>
                          </div>
                        </>
                      )}

                      {campoSubtype === 'Aceleración' && (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Distancia Recorrida:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{accelDistance} m</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Tiempo:</span>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fff' }}>{accelSeconds} seg</span>
                          </div>
                          <div style={{ marginTop: '0.5rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Aceleración (a = 2d / t²):</span>
                            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>
                              {formValues.accel || 0} <span style={{ fontSize: '0.9rem', color: '#94a3b8' }}>m/s²</span>
                            </div>
                          </div>
                          <div style={{ marginTop: '0.25rem' }}>
                            <span style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', display: 'block' }}>Velocidad Final Estimada:</span>
                            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#38bdf8' }}>
                              {formValues.speedMs || 0} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>m/s</span>
                            </div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#a78bfa', marginTop: '0.1rem' }}>
                              {formValues.speedKmh || 0} <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>km/h</span>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                </div>

              </div>

            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.5rem' }}>
              {template.fields.map(f => {
                const value = formValues[f.id] !== undefined ? formValues[f.id] : '';

                return (
                  <div key={f.id} className="field" style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ fontWeight: 600, fontSize: '0.9rem', color: '#f1f5f9' }}>
                        {f.label} {f.required && <span style={{ color: '#ef4444' }}>*</span>}
                      </label>
                      {f.thresholds && (
                        <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          Alerta: {f.thresholds.warning_operator} {f.thresholds.warning_value}
                        </span>
                      )}
                    </div>

                    {/* Rendering inputs according to types */}
                    {f.type === 'number' && (
                      <input
                        type="number"
                        value={value}
                        min={f.min}
                        max={f.max}
                        step={f.step || 1}
                        required={f.required}
                        onChange={e => handleFieldChange(f.id, parseFloat(e.target.value) || 0)}
                        style={{ width: '100%' }}
                      />
                    )}

                    {f.type === 'text' && (
                      <textarea
                        value={value}
                        required={f.required}
                        rows={3}
                        placeholder="Escribí notas relevantes..."
                        onChange={e => handleFieldChange(f.id, e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box' }}
                      />
                    )}

                    {f.type === 'select' && (
                      <select
                        value={value}
                        required={f.required}
                        onChange={e => handleFieldChange(f.id, e.target.value)}
                        style={{ width: '100%' }}
                      >
                        {f.options?.map(opt => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    )}

                    {f.type === 'boolean' && (
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '0.5rem 0' }}>
                        <input
                          type="checkbox"
                          checked={!!value}
                          onChange={e => handleFieldChange(f.id, e.target.checked)}
                          style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                        />
                        <span style={{ fontSize: '0.9rem', color: '#e2e8f0' }}>Marcar como Afirmativo / Apto</span>
                      </label>
                    )}

                    {f.type === 'likert' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                          {Array.from({ length: (f.max || 10) - (f.min || 1) + 1 }, (_, i) => {
                            const num = (f.min || 1) + i;
                            const isSelected = value === num;
                            
                            // Custom colors for likert nodes
                            let btnBg = 'rgba(255,255,255,0.03)';
                            let btnBorder = 'rgba(255,255,255,0.06)';
                            let textColor = '#94a3b8';
                            if (isSelected) {
                              btnBg = 'rgba(59,130,246,0.15)';
                              btnBorder = '#3b82f6';
                              textColor = '#60a5fa';
                            }

                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => handleFieldChange(f.id, num)}
                                style={{
                                  width: '38px',
                                  height: '38px',
                                  borderRadius: '8px',
                                  backgroundColor: btnBg,
                                  border: `1px solid ${btnBorder}`,
                                  color: textColor,
                                  fontWeight: 700,
                                  fontSize: '0.85rem',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                {num}
                              </button>
                            );
                          })}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', padding: '0 0.25rem' }}>
                          <span>Bajo ({f.min || 1})</span>
                          <span>Medio ({Math.round(((f.max || 10) + (f.min || 1)) / 2)})</span>
                          <span>Alto ({f.max || 10})</span>
                        </div>
                      </div>
                    )}

                    {f.type === 'signature' && (
                      <div style={{ border: '1px dashed rgba(255,255,255,0.12)', borderRadius: '12px', padding: '1.25rem', backgroundColor: 'rgba(0,0,0,0.15)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
                        <FileText size={32} style={{ opacity: 0.3 }} />
                        <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Firma Digital Requerida</span>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={!!value}
                            onChange={e => handleFieldChange(f.id, e.target.checked ? 'FIRMADO_DIGITALMENTE' : '')}
                            style={{ cursor: 'pointer' }}
                          />
                          <span style={{ fontSize: '0.85rem', color: '#f1f5f9' }}>Declaro firma en conformidad</span>
                        </label>
                      </div>
                    )}

                    {f.type === 'file' && (
                      <div style={{ border: '1px dashed rgba(255,255,255,0.12)', borderRadius: '12px', padding: '1.5rem', textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.15)', cursor: 'pointer' }}>
                        <Upload size={24} style={{ margin: '0 auto 0.5rem', opacity: 0.4 }} />
                        <div style={{ fontSize: '0.85rem', color: '#e2e8f0', fontWeight: 600 }}>Cargar archivo adjunto</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>Arrastrá tus imágenes, PDFs o audios de lesiones</div>
                        <input 
                          type="file" 
                          style={{ display: 'none' }} 
                          id={`file-upload-${f.id}`}
                          onChange={() => handleFieldChange(f.id, 'mock_attached_file.pdf')}
                        />
                      </div>
                    )}

                    {f.type === 'calculation' && (
                      <div
                        style={{
                          backgroundColor: 'rgba(167,139,250,0.06)',
                          border: '1px solid rgba(167,139,250,0.2)',
                          borderRadius: '10px',
                          padding: '0.75rem 1.25rem',
                          color: '#c084fc',
                          fontSize: '1rem',
                          fontWeight: 700,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <span style={{ fontSize: '0.75rem', color: '#a78bfa', fontFamily: 'monospace', opacity: 0.8 }}>
                          Fórmula: {f.formula}
                        </span>
                        <span>
                          {value === '' ? 'Esperando valores...' : String(value)}
                        </span>
                      </div>
                    )}

                  </div>
                );
              })}
            </div>
          )}

          {/* Form Actions */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.75rem', marginTop: '1rem' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => initializeFormValues(template)}
              style={{ padding: '0.6rem 1.5rem' }}
            >
              Limpiar Formulario
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={submitMutation.isPending}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.6rem 1.75rem' }}
            >
              <Save size={16} />
              {submitMutation.isPending ? 'Guardando...' : 'Guardar Registro'}
            </button>
          </div>

        </form>
      </div>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={csvFields}
        title={`Importar registros de ${template.name}`}
        onImport={handleCSVImport}
      />
    </div>
  );
}
