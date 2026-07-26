import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/legacy/api/client';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';
import { toast } from 'sonner';

interface MedicalFormData {
  athleteId: string;
  date: string;
  injuryType: string;
  severity: number;
  status: string;
  notes: string;
}

const MOCK_PLAYERS = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
];

const MEDICAL_CSV_FIELDS = [
  { key: 'date', label: 'Date', type: 'date' as const, required: true },
  { key: 'injuryType', label: 'Injury Type (e.g. Muscular)', type: 'text' as const, required: true },
  { key: 'severity', label: 'Severity (1-5)', type: 'number' as const },
  { key: 'status', label: 'Status (e.g. Reposo)', type: 'text' as const },
  { key: 'notes', label: 'Medical Notes', type: 'text' as const }
];

export function MedicalForm() {
  const queryClient = useQueryClient();

  const [athletes, setAthletes] = useState<any[]>([]);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const [formData, setFormData] = useState<MedicalFormData>({
    athleteId: '',
    date: new Date().toISOString().split('T')[0],
    injuryType: 'Muscular',
    severity: 1,
    status: 'Reposo',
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
    const stored = localStorage.getItem('mock_medical_submissions');
    const existing = stored ? JSON.parse(stored) : [];
    const formatted = newSubmissions.map(s => {
      const athleteObj = athletes.find(a => a.id === s.athleteId);
      return {
        id: `local-med-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        date: s.date,
        athlete: {
          id: s.athleteId,
          name: athleteObj ? athleteObj.full_name : 'Unknown Athlete',
          position: athleteObj ? athleteObj.position : 'Jugador'
        },
        injuryType: s.injuryType || 'Muscular',
        severity: s.severity || 1,
        status: s.status || 'Reposo',
        notes: s.notes || ''
      };
    });
    localStorage.setItem('mock_medical_submissions', JSON.stringify([...formatted, ...existing]));
  };

  const submitMutation = useMutation({
    mutationFn: async (data: MedicalFormData) => {
      saveToLocalStorage([data]);

      if (!isSupabaseConfigured) {
        return new Promise((resolve) => setTimeout(() => resolve({ success: true }), 400));
      }

      // Supabase mock post
      return new Promise((resolve) => setTimeout(resolve, 500));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medical-dashboard'] });
      toast.success('Medical report saved');
      setFormData(prev => ({ ...prev, notes: '', severity: 1 }));
    },
    onError: () => toast.error('Failed to save medical report'),
  });

  const handleCSVImport = async (rows: any[]) => {
    saveToLocalStorage(rows);
    queryClient.invalidateQueries({ queryKey: ['medical-dashboard'] });
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="form-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>Medical & Kinesiology</h2>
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

        <div className="field">
          <label>Injury Type</label>
          <select value={formData.injuryType} onChange={e => setFormData({ ...formData, injuryType: e.target.value })}>
            <option value="Muscular">Muscular</option>
            <option value="Articular">Articular</option>
            <option value="Ósea">Ósea (Bone)</option>
            <option value="Ligamento">Ligamento</option>
            <option value="Otro">Otro</option>
          </select>
        </div>

        <div className="field">
          <label>Severity (1 to 5): {formData.severity}</label>
          <input type="range" min="1" max="5" value={formData.severity} onChange={e => setFormData({ ...formData, severity: parseInt(e.target.value) })} />
        </div>

        <div className="field">
          <label>Status</label>
          <select value={formData.status} onChange={e => setFormData({ ...formData, status: e.target.value })}>
            <option value="Reposo">Reposo absoluto</option>
            <option value="Rehabilitación">Rehabilitación (Kinesiología)</option>
            <option value="Diferenciado">Entrenamiento diferido</option>
            <option value="Alta">Alta Deportiva</option>
          </select>
        </div>

        <div className="field">
          <label>Medical Notes</label>
          <textarea value={formData.notes} onChange={e => setFormData({ ...formData, notes: e.target.value })} placeholder="Details of injury, treatments, etc..." style={{ width: '100%', minHeight: '60px' }} />
        </div>

        <div className="form-footer" style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.25rem' }}>
          <button type="submit" className="btn-primary" disabled={submitMutation.isPending}>
            {submitMutation.isPending ? 'Saving...' : 'Save Record'}
          </button>
        </div>
      </form>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={MEDICAL_CSV_FIELDS}
        title="Medical Reports"
        onImport={handleCSVImport}
      />
    </div>
  );
}
