import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';
import { toast } from 'sonner';

interface PhysicalStrengthData {
  athleteId: string;
  date: string;
  benchPress: number;
  squat: number;
  deadlift: number;
  pullups: number;
  notes: string;
}

const MOCK_PLAYERS = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar' },
];

const STRENGTH_CSV_FIELDS = [
  { key: 'date', label: 'Date', type: 'date' as const, required: true },
  { key: 'benchPress', label: 'Bench Press 1RM (kg)', type: 'number' as const },
  { key: 'squat', label: 'Squat 1RM (kg)', type: 'number' as const },
  { key: 'deadlift', label: 'Deadlift 1RM (kg)', type: 'number' as const },
  { key: 'pullups', label: 'Pullups (Max Reps)', type: 'number' as const },
  { key: 'notes', label: 'Notes', type: 'text' as const }
];

export function PhysicalStrengthForm() {
  const queryClient = useQueryClient();
  const [athletes, setAthletes] = useState<any[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const [formData, setFormData] = useState<PhysicalStrengthData>({
    athleteId: '',
    date: new Date().toISOString().split('T')[0],
    benchPress: 0,
    squat: 0,
    deadlift: 0,
    pullups: 0,
    notes: '',
  });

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

  const saveToLocalStorage = (newSubmissions: any[]) => {
    const stored = localStorage.getItem('mock_strength_submissions');
    const existing = stored ? JSON.parse(stored) : [];
    const formatted = newSubmissions.map(s => {
      const athleteObj = athletes.find(a => a.id === s.athleteId);
      return {
        id: `local-str-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        date: s.date,
        athlete: {
          id: s.athleteId,
          name: athleteObj ? athleteObj.full_name : 'Unknown Athlete'
        },
        bench: s.benchPress || 0,
        squat: s.squat || 0,
        deadlift: s.deadlift || 0,
        pullups: s.pullups || 0,
        notes: s.notes || ''
      };
    });
    localStorage.setItem('mock_strength_submissions', JSON.stringify([...formatted, ...existing]));
  };

  const submitMutation = useMutation({
    mutationFn: async (data: PhysicalStrengthData) => {
      saveToLocalStorage([data]);

      if (!isSupabaseConfigured) {
        return new Promise((resolve) => setTimeout(() => resolve({ success: true }), 400));
      }

      // Supabase mock post
      return new Promise((resolve) => setTimeout(resolve, 500));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['physical-dashboard'] });
      toast.success('Strength metrics updated');
      resetForm();
    },
  });

  const handleCSVImport = async (rows: any[]) => {
    saveToLocalStorage(rows);
    queryClient.invalidateQueries({ queryKey: ['physical-dashboard'] });
  };

  const resetForm = () => {
    setFormData({
      athleteId: athletes[0]?.id || '',
      date: new Date().toISOString().split('T')[0],
      benchPress: 0,
      squat: 0,
      deadlift: 0,
      pullups: 0,
      notes: '',
    });
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="form-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>Gym Strength (1RMs)</h2>
        <button 
          type="button" 
          onClick={() => setIsImportOpen(true)} 
          className="btn-secondary"
          style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
        >
          Import CSV
        </button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submitMutation.mutate(formData); }} className="form-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="flex-row" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Athlete</label>
            <select value={formData.athleteId} onChange={e => setFormData({ ...formData, athleteId: e.target.value })} required>
              <option value="">Select Athlete</option>
              {athletes.map(a => (
                <option key={a.id} value={a.id}>{a.full_name} ({a.position})</option>
              ))}
            </select>
          </div>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Date</label>
            <input type="date" value={formData.date} onChange={e => setFormData({ ...formData, date: e.target.value })} required />
          </div>
        </div>

        <div className="flex-row" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Bench Press 1RM (kg)</label>
            <input type="number" min="0" value={formData.benchPress || ''} onChange={e => setFormData({ ...formData, benchPress: Number(e.target.value) })} />
          </div>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Squat 1RM (kg)</label>
            <input type="number" min="0" value={formData.squat || ''} onChange={e => setFormData({ ...formData, squat: Number(e.target.value) })} />
          </div>
        </div>

        <div className="flex-row" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Deadlift 1RM (kg)</label>
            <input type="number" min="0" value={formData.deadlift || ''} onChange={e => setFormData({ ...formData, deadlift: Number(e.target.value) })} />
          </div>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Pull-ups (Max Reps)</label>
            <input type="number" min="0" value={formData.pullups || ''} onChange={e => setFormData({ ...formData, pullups: Number(e.target.value) })} />
          </div>
        </div>

        <div className="field">
          <label>Coach Notes</label>
          <textarea value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Technique notes..." style={{ width: '100%', minHeight: '60px' }} />
        </div>
        
        <div className="form-footer" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.25rem' }}>
          <button type="submit" className="btn-primary" disabled={submitMutation.isPending}>
            {submitMutation.isPending ? 'Saving...' : 'Save Metrics'}
          </button>
        </div>
      </form>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={STRENGTH_CSV_FIELDS}
        title="Strength Records"
        onImport={handleCSVImport}
      />
    </div>
  );
}
