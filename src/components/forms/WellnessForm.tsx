import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/legacy/api/client';
import { usePermissions } from '@/hooks/usePermissions';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';
import { toast } from 'sonner';

interface WellnessFormData {
  athleteId: string;
  date: string;
  sleepHours: number;
  sleepQuality: number;
  soreness: number;
  stress: number;
  notes: string;
}

const MOCK_PLAYERS = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
  { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar' },
  { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante' },
];

const WELLNESS_CSV_FIELDS = [
  { key: 'date', label: 'Date', type: 'date' as const, required: true },
  { key: 'sleepHours', label: 'Sleep Hours', type: 'number' as const, required: true },
  { key: 'sleepQuality', label: 'Sleep Quality (1-5)', type: 'number' as const },
  { key: 'soreness', label: 'Muscle Soreness (1-10)', type: 'number' as const },
  { key: 'stress', label: 'Stress Level (1-10)', type: 'number' as const },
  { key: 'notes', label: 'Notes', type: 'text' as const }
];

export function WellnessForm() {
  const { canWriteModule } = usePermissions();
  const queryClient = useQueryClient();

  const [athletes, setAthletes] = useState<any[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const [formData, setFormData] = useState<WellnessFormData>({
    athleteId: '',
    date: new Date().toISOString().split('T')[0],
    sleepHours: 7,
    sleepQuality: 3,
    soreness: 3,
    stress: 3,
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
    const stored = localStorage.getItem('mock_wellness_submissions');
    const existing = stored ? JSON.parse(stored) : [];
    const formatted = newSubmissions.map(s => {
      const athleteObj = athletes.find(a => a.id === s.athleteId);
      return {
        id: `local-well-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        date: s.date,
        athlete: {
          id: s.athleteId,
          name: athleteObj ? athleteObj.full_name : 'Unknown Athlete',
          number: 10
        },
        sleep: s.sleepHours,
        sleepQuality: s.sleepQuality || 3,
        soreness: s.soreness || 3,
        stress: s.stress || 3,
        notes: s.notes || ''
      };
    });
    localStorage.setItem('mock_wellness_submissions', JSON.stringify([...formatted, ...existing]));
  };

  const submitMutation = useMutation({
    mutationFn: async (data: WellnessFormData) => {
      // Offline fallback saving
      saveToLocalStorage([data]);

      if (!isSupabaseConfigured) {
        return new Promise(resolve => setTimeout(() => resolve({ success: true }), 400));
      }

      const response = await apiClient.post('/submissions', {
        athleteId: data.athleteId,
        templateId: 'wellness-template-id',
        values: {
          sleepHours: data.sleepHours,
          sleepQuality: data.sleepQuality,
          soreness: data.soreness,
          stress: data.stress,
          notes: data.notes,
        },
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wellness-dashboard'] });
      toast.success('Wellness submission saved');
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error || 'Failed to save submission');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWriteModule('wellness')) {
      toast.error('You do not have permission to submit wellness data');
      return;
    }
    submitMutation.mutate(formData);
  };

  const handleCSVImport = async (rows: any[]) => {
    // Save to local storage for instant dashboard updates
    saveToLocalStorage(rows);

    if (isSupabaseConfigured) {
      // Loop endpoints submission if online
      for (const row of rows) {
        await apiClient.post('/submissions', {
          athleteId: row.athleteId,
          templateId: 'wellness-template-id',
          values: {
            sleepHours: row.sleepHours,
            sleepQuality: row.sleepQuality || 3,
            soreness: row.soreness || 3,
            stress: row.stress || 3,
            notes: row.notes || '',
          },
        });
      }
    }
    queryClient.invalidateQueries({ queryKey: ['wellness-dashboard'] });
  };

  const resetForm = () => {
    setFormData({
      athleteId: athletes[0]?.id || '',
      date: new Date().toISOString().split('T')[0],
      sleepHours: 7,
      sleepQuality: 3,
      soreness: 3,
      stress: 3,
      notes: '',
    });
  };

  return (
    <div className="wellness-form card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="form-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>Wellness Check-in</h2>
        <button 
          type="button" 
          onClick={() => setIsImportOpen(true)} 
          className="btn-secondary"
          style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
        >
          Import CSV
        </button>
      </div>

      <form onSubmit={handleSubmit} className="form-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="field">
          <label>Athlete</label>
          <select
            value={formData.athleteId}
            onChange={(e) => setFormData({ ...formData, athleteId: e.target.value })}
            required
          >
            <option value="">Select athlete</option>
            {athletes.map(a => (
              <option key={a.id} value={a.id}>{a.full_name} ({a.position})</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Date</label>
          <input
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            required
          />
        </div>

        <div className="field">
          <label>Sleep hours: {formData.sleepHours}</label>
          <input
            type="range"
            min="0"
            max="12"
            step="0.5"
            value={formData.sleepHours}
            onChange={(e) => setFormData({ ...formData, sleepHours: parseFloat(e.target.value) })}
          />
          <div className="scale-labels" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#94a3b8' }}>
            <span>0h</span>
            <span>6h</span>
            <span>12h</span>
          </div>
        </div>

        <div className="field">
          <label>Sleep quality: {formData.sleepQuality}</label>
          <input
            type="range"
            min="1"
            max="5"
            step="1"
            value={formData.sleepQuality}
            onChange={(e) => setFormData({ ...formData, sleepQuality: parseInt(e.target.value) })}
          />
          <div className="scale-labels" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#94a3b8' }}>
            <span>Poor</span>
            <span>Moderate</span>
            <span>Excellent</span>
          </div>
        </div>

        <div className="field">
          <label>Muscle soreness: {formData.soreness}</label>
          <input
            type="range"
            min="1"
            max="10"
            step="1"
            value={formData.soreness}
            onChange={(e) => setFormData({ ...formData, soreness: parseInt(e.target.value) })}
          />
          <div className="scale-labels" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#94a3b8' }}>
            <span>1 None</span>
            <span>5</span>
            <span>10 Max</span>
          </div>
        </div>

        <div className="field">
          <label>Stress level: {formData.stress}</label>
          <input
            type="range"
            min="1"
            max="10"
            step="1"
            value={formData.stress}
            onChange={(e) => setFormData({ ...formData, stress: parseInt(e.target.value) })}
          />
          <div className="scale-labels" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#94a3b8' }}>
            <span>1 None</span>
            <span>5</span>
            <span>10 Max</span>
          </div>
        </div>

        <div className="field">
          <label>Notes (optional)</label>
          <textarea
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="Anything relevant today..."
            style={{ width: '100%', minHeight: '60px', boxSizing: 'border-box' }}
          />
        </div>

        <div className="form-footer" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.25rem' }}>
          <button type="button" onClick={resetForm} className="btn-secondary">
            Clear
          </button>
          <button type="submit" className="btn-primary" disabled={submitMutation.isPending}>
            {submitMutation.isPending ? 'Saving...' : 'Submit'}
          </button>
        </div>
      </form>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={WELLNESS_CSV_FIELDS}
        title="Wellness Records"
        onImport={handleCSVImport}
      />
    </div>
  );
}
