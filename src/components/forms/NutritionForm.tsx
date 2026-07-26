import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/legacy/api/client';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { calculateBodyComposition, calculateSomatotype, calculateEnergy } from '@/lib/calculations';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';
import { toast } from 'sonner';

interface NutritionFormData {
  athleteId: string;
  date: string;
  weight: number;
  height: number;
  diameters: {
    biacromial: number;
    biiliocrestideo: number;
    humero: number;
    femur: number;
  };
  perimeters: {
    brazoRelajado: number;
    brazoContraido: number;
    musloMedio: number;
    pierna: number;
  };
  skinfolds: {
    triceps: number;
    subescapular: number;
    supraespinal: number;
    abdominal: number;
    musloAnterior: number;
    piernaMedial: number;
  };
}

const MOCK_PLAYERS = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
];

const NUTRITION_CSV_FIELDS = [
  { key: 'date', label: 'Date', type: 'date' as const, required: true },
  { key: 'weight', label: 'Weight (kg)', type: 'number' as const, required: true },
  { key: 'height', label: 'Height (cm)', type: 'number' as const, required: true }
];

export function NutritionForm() {
  const queryClient = useQueryClient();
  const [athletes, setAthletes] = useState<any[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const [formData, setFormData] = useState<NutritionFormData>({
    athleteId: '',
    date: new Date().toISOString().split('T')[0],
    weight: 0,
    height: 0,
    diameters: { biacromial: 0, biiliocrestideo: 0, humero: 0, femur: 0 },
    perimeters: { brazoRelajado: 0, brazoContraido: 0, musloMedio: 0, pierna: 0 },
    skinfolds: { triceps: 0, subescapular: 0, supraespinal: 0, abdominal: 0, musloAnterior: 0, piernaMedial: 0 },
  });

  const [computed, setComputed] = useState<any>(null);

  // Load athletes list
  useEffect(() => {
    const loadAthletes = async () => {
      if (!isSupabaseConfigured) {
        setAthletes(MOCK_PLAYERS);
        if (MOCK_PLAYERS.length > 0) {
          setFormData(prev => ({ ...prev, athleteId: MOCK_PLAYERS[0].id }));
        }
        return;
      }
      try {
        const { data } = await supabase
          .from('players')
          .select('id, full_name, sport, position');
        if (data && data.length > 0) {
          setAthletes(data);
          setFormData(prev => ({ ...prev, athleteId: data[0].id }));
        } else {
          setAthletes(MOCK_PLAYERS);
          setFormData(prev => ({ ...prev, athleteId: MOCK_PLAYERS[0].id }));
        }
      } catch {
        setAthletes(MOCK_PLAYERS);
        setFormData(prev => ({ ...prev, athleteId: MOCK_PLAYERS[0].id }));
      }
    };
    loadAthletes();
  }, []);

  useEffect(() => {
    if (formData.weight > 0 && formData.height > 0) {
      const bodyComp = calculateBodyComposition(formData);
      const somato = calculateSomatotype(formData, bodyComp);
      const energy = calculateEnergy(formData.weight, formData.height, 22);

      setComputed({ bodyComp, somato, energy });
    }
  }, [formData]);

  const saveToLocalStorage = (newSubmissions: any[]) => {
    const stored = localStorage.getItem('mock_nutrition_submissions');
    const existing = stored ? JSON.parse(stored) : [];
    const formatted = newSubmissions.map(s => {
      const athleteObj = athletes.find(a => a.id === s.athleteId);
      
      // Calculate inline computed parameters
      const tempForm = {
        ...formData,
        athleteId: s.athleteId,
        date: s.date,
        weight: s.weight,
        height: s.height
      };
      const bodyComp = calculateBodyComposition(tempForm);
      const somato = calculateSomatotype(tempForm, bodyComp);
      const energy = calculateEnergy(s.weight, s.height, 22);

      return {
        id: `local-nut-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        date: s.date,
        athlete: {
          id: s.athleteId,
          name: athleteObj ? athleteObj.full_name : 'Unknown Athlete'
        },
        weight: s.weight,
        height: s.height,
        musclePct: bodyComp.muscle.pct,
        fatPct: bodyComp.fat.pct,
        harrisBenedict: energy.harrisBenedict
      };
    });
    localStorage.setItem('mock_nutrition_submissions', JSON.stringify([...formatted, ...existing]));
  };

  const submitMutation = useMutation({
    mutationFn: async (data: NutritionFormData) => {
      saveToLocalStorage([data]);

      if (!isSupabaseConfigured) {
        return new Promise(resolve => setTimeout(() => resolve({ success: true }), 400));
      }

      const response = await apiClient.post('/submissions', {
        athleteId: data.athleteId,
        templateId: 'nutrition-template-id',
        values: data,
        computed,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['nutrition-dashboard'] });
      toast.success('Nutrition record saved');
      resetForm();
    },
    onError: () => toast.error('Failed to save nutrition record')
  });

  const handleCSVImport = async (rows: any[]) => {
    saveToLocalStorage(rows);
    queryClient.invalidateQueries({ queryKey: ['nutrition-dashboard'] });
  };

  const resetForm = () => {
    setFormData({
      athleteId: athletes[0]?.id || '',
      date: new Date().toISOString().split('T')[0],
      weight: 0,
      height: 0,
      diameters: { biacromial: 0, biiliocrestideo: 0, humero: 0, femur: 0 },
      perimeters: { brazoRelajado: 0, brazoContraido: 0, musloMedio: 0, pierna: 0 },
      skinfolds: { triceps: 0, subescapular: 0, supraespinal: 0, abdominal: 0, musloAnterior: 0, piernaMedial: 0 },
    });
    setComputed(null);
  };

  return (
    <div className="nutrition-form card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="form-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>Nutrition Entry</h2>
        <button 
          type="button" 
          onClick={() => setIsImportOpen(true)} 
          className="btn-secondary"
          style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
        >
          Import CSV
        </button>
      </div>

      <div className="form-body flex-row" style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
        <div className="form-inputs flex-1" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: '280px' }}>
          <div className="field">
            <label>Athlete</label>
            <select value={formData.athleteId} onChange={e => setFormData({ ...formData, athleteId: e.target.value })} required>
              <option value="">Select Athlete</option>
              {athletes.map(a => (
                <option key={a.id} value={a.id}>{a.full_name} ({a.position})</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>Date</label>
            <input type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} required />
          </div>

          <div className="field">
            <label>Weight (kg)</label>
            <input
              type="number"
              placeholder="Weight (kg)"
              value={formData.weight || ''}
              onChange={(e) => setFormData({ ...formData, weight: parseFloat(e.target.value) || 0 })}
            />
          </div>

          <div className="field">
            <label>Height (cm)</label>
            <input
              type="number"
              placeholder="Height (cm)"
              value={formData.height || ''}
              onChange={(e) => setFormData({ ...formData, height: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <p className="text-sm text-gray-500 mt-2" style={{ fontSize: '0.8rem', color: '#64748b' }}>More skinfold/perimeter inputs simulated in production...</p>
        </div>

        <div className="computed-results flex-1" style={{ minWidth: '280px' }}>
          {computed ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', color: '#60a5fa' }}>Body Composition</h4>
                <div>Muscle: {computed.bodyComp.muscle.kg.toFixed(1)} kg ({computed.bodyComp.muscle.pct.toFixed(1)}%)</div>
                <div>Fat: {computed.bodyComp.fat.kg.toFixed(1)} kg ({computed.bodyComp.fat.pct.toFixed(1)}%)</div>
                <div>BMI: {computed.bodyComp.bmi.toFixed(1)}</div>
              </div>

              <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', color: '#10b981' }}>Somatotype</h4>
                <div>Endomorphy: {computed.somato.endomorphy.toFixed(1)}</div>
                <div>Mesomorphy: {computed.somato.mesomorphy.toFixed(1)}</div>
                <div>Ectomorphy: {computed.somato.ectomorphy.toFixed(1)}</div>
                <div>Classification: {computed.somato.classification}</div>
              </div>

              <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <h4 style={{ margin: '0 0 0.5rem 0', color: '#f59e0b' }}>Energy Expenditure</h4>
                <div>Harris-Benedict: {computed.energy.harrisBenedict} kcal/day</div>
                <div>Kleiber: {computed.energy.kleiber} kcal/day</div>
              </div>
            </div>
          ) : (
            <div className="text-gray-400" style={{ padding: '2rem 1rem', textAlign: 'center', border: '1px dashed rgba(255,255,255,0.1)', borderRadius: '8px', color: '#64748b' }}>
              Enter weight and height to see somatotype calculations.
            </div>
          )}
        </div>
      </div>

      <div className="form-footer" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.25rem' }}>
        <button
          className="btn-primary"
          onClick={() => submitMutation.mutate(formData)}
          disabled={submitMutation.isPending}
        >
          {submitMutation.isPending ? 'Saving...' : 'Save Nutrition'}
        </button>
      </div>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={NUTRITION_CSV_FIELDS}
        title="Nutrition Records"
        onImport={handleCSVImport}
      />
    </div>
  );
}
