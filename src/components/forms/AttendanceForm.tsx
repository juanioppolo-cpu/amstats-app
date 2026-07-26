import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { CSVImporterModal } from '@/components/shared/CSVImporterModal';
import { AthleteAvatar } from '@/components/shared/AthleteAvatar';
import { toast } from 'sonner';

interface Athlete {
  id: string;
  full_name: string;
  sport: 'rugby' | 'hockey';
  position: string;
}

const MOCK_PLAYERS: Athlete[] = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
  { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar' },
  { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante' },
];

const ATTENDANCE_CSV_FIELDS = [
  { key: 'date', label: 'Date', type: 'date' as const, required: true },
  { key: 'status', label: 'Status (Presente/Ausente/Tarde/Justificado)', type: 'text' as const, required: true }
];

export function AttendanceForm() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, string>>({});
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Load athletes list
  useEffect(() => {
    const loadAthletes = async () => {
      if (!isSupabaseConfigured) {
        setAthletes(MOCK_PLAYERS);
        return;
      }
      try {
        const { data } = await supabase
          .from('players')
          .select('id, full_name, sport, position');
        if (data && data.length > 0) {
          setAthletes(data);
        } else {
          setAthletes(MOCK_PLAYERS);
        }
      } catch {
        setAthletes(MOCK_PLAYERS);
      }
    };
    loadAthletes();
  }, []);

  const handleStatusChange = (athleteId: string, status: string) => {
    setAttendanceMap(prev => ({ ...prev, [athleteId]: status }));
  };

  const saveToLocalStorage = (newSubmissions: any[]) => {
    const stored = localStorage.getItem('mock_attendance_submissions');
    const existing = stored ? JSON.parse(stored) : [];
    const formatted = newSubmissions.map(s => {
      const athleteObj = athletes.find(a => a.id === s.athleteId);
      return {
        id: `local-att-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        date: s.date,
        athlete: {
          id: s.athleteId,
          name: athleteObj ? athleteObj.full_name : 'Unknown Athlete'
        },
        status: s.status || 'Presente'
      };
    });
    localStorage.setItem('mock_attendance_submissions', JSON.stringify([...formatted, ...existing]));
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      // Map all current statuses
      const recordsToSave = athletes.map(athlete => ({
        athleteId: athlete.id,
        date: date,
        status: attendanceMap[athlete.id] || 'Presente'
      }));

      saveToLocalStorage(recordsToSave);

      return new Promise(resolve => setTimeout(resolve, 600));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-dashboard'] });
      toast.success('Attendance published successfully');
    },
  });

  const handleCSVImport = async (rows: any[]) => {
    saveToLocalStorage(rows);
    queryClient.invalidateQueries({ queryKey: ['attendance-dashboard'] });
  };

  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="form-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
        <h2 style={{ margin: 0 }}>Daily Attendance</h2>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <input 
            type="date" 
            value={date} 
            onChange={e => setDate(e.target.value)} 
            style={{ padding: '0.4rem', background: '#1f1f1f', color: '#fff', border: '1px solid #555', borderRadius: '4px', fontSize: '0.85rem' }} 
          />
          <button 
            type="button" 
            onClick={() => setIsImportOpen(true)} 
            className="btn-secondary"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
          >
            Import CSV
          </button>
        </div>
      </div>

      <div className="form-body" style={{ maxHeight: '400px', overflowY: 'auto' }}>
        {athletes.map(athlete => {
          const status = attendanceMap[athlete.id] || 'Presente';
          return (
            <div key={athlete.id} className="flex-row items-center border-b py-2" style={{ display: 'flex', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.03)', padding: '0.75rem 0', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <AthleteAvatar name={athlete.full_name} />
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{athlete.full_name}</span>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{athlete.position}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                {['Presente', 'Ausente', 'Tarde', 'Justificado'].map(s => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleStatusChange(athlete.id, s)}
                    style={{
                      padding: '0.35rem 0.75rem',
                      fontSize: '0.8rem',
                      borderRadius: '6px',
                      border: '1px solid rgba(255,255,255,0.1)',
                      background: status === s ? '#3b82f6' : 'rgba(255,255,255,0.02)',
                      color: status === s ? '#fff' : '#94a3b8',
                      cursor: 'pointer',
                      transition: 'all 0.15s'
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      
      <div className="form-footer" style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '1.25rem' }}>
        <button className="btn-primary" onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}>
          {submitMutation.isPending ? 'Publishing...' : 'Publish Group Attendance'}
        </button>
      </div>

      <CSVImporterModal 
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        fields={ATTENDANCE_CSV_FIELDS}
        title="Attendance Records"
        onImport={handleCSVImport}
      />
    </div>
  );
}
