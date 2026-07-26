import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';
import { toast } from 'sonner';

interface PhysicalFieldFormData {
  athleteId: string;
  date: string;
  cooperTest: number;
  sprint10m: number;
  sprint40m: number;
  verticalJump: number;
}

const MOCK_PLAYERS = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
];

const FIELD_CSV_FIELDS = [
  { key: 'date', label: 'Date', type: 'date' as const, required: true },
  { key: 'cooperTest', label: 'Cooper Test (meters)', type: 'number' as const },
  { key: 'verticalJump', label: 'Vertical Jump (cm)', type: 'number' as const },
  { key: 'sprint10m', label: 'Sprint 10m (seconds)', type: 'number' as const },
  { key: 'sprint40m', label: 'Sprint 40m (seconds)', type: 'number' as const }
];

export function PhysicalFieldForm() {
  const queryClient = useQueryClient();
  const [athletes, setAthletes] = useState<any[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const [formData, setFormData] = useState<PhysicalFieldFormData>({
    athleteId: '',
    date: new Date().toISOString().split('T')[0],
    cooperTest: 0,
    sprint10m: 0,
    sprint40m: 0,
    verticalJump: 0,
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
    const stored = localStorage.getItem('mock_field_submissions');
    const existing = stored ? JSON.parse(stored) : [];
    const formatted = newSubmissions.map(s => {
      const athleteObj = athletes.find(a => a.id === s.athleteId);
      return {
        id: `local-fld-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        date: s.date,
        athlete: {
          id: s.athleteId,
          name: athleteObj ? athleteObj.full_name : 'Unknown Athlete'
        },
        cooperTest: s.cooperTest || 0,
        sprint10m: s.sprint10m || 0,
        sprint40m: s.sprint40m || 0,
        verticalJump: s.verticalJump || 0
      };
    });
    localStorage.setItem('mock_field_submissions', JSON.stringify([...formatted, ...existing]));
  };

  const submitMutation = useMutation({
    mutationFn: async (data: PhysicalFieldFormData) => {
      saveToLocalStorage([data]);

      if (!isSupabaseConfigured) {
        return new Promise(resolve => setTimeout(() => resolve({ success: true }), 400));
      }

      // Supabase mock post
      return new Promise((resolve) => setTimeout(resolve, 500));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['physical-dashboard'] });
      toast.success('Field metrics saved');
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
      cooperTest: 0,
      sprint10m: 0,
      sprint40m: 0,
      verticalJump: 0,
    });
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="form-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>Field Performance Tests</h2>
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

        <div className="flex-row" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Cooper Test (meters)</label>
            <input type="number" min="0" value={formData.cooperTest || ''} onChange={e => setFormData({ ...formData, cooperTest: Number(e.target.value) })} />
          </div>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Vertical Jump (cm)</label>
            <input type="number" min="0" value={formData.verticalJump || ''} onChange={e => setFormData({ ...formData, verticalJump: Number(e.target.value) })} />
          </div>
        </div>

        <div className="flex-row" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Sprint 10m (seconds)</label>
            <input type="number" step="0.01" min="0" value={formData.sprint10m || ''} onChange={e => setFormData({ ...formData, sprint10m: Number(e.target.value) })} />
          </div>
          <div className="field flex-1" style={{ minWidth: '250px' }}>
            <label>Sprint 40m (seconds)</label>
            <input type="number" step="0.01" min="0" value={formData.sprint40m || ''} onChange={e => setFormData({ ...formData, sprint40m: Number(e.target.value) })} />
          </div>
        </div>

        <div className="form-footer" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.25rem' }}>
          <button type="submit" className="btn-primary" disabled={submitMutation.isPending}>
            {submitMutation.isPending ? 'Saving...' : 'Save Tests'}
          </button>
        </div>
      </form>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={FIELD_CSV_FIELDS}
        title="Field Test Records"
        onImport={handleCSVImport}
      />
    </div>
  );
}
