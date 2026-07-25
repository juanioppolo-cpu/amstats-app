import { useState, useEffect } from 'react';
import { ReportFilters } from '@/components/reports/ReportFilters';
import { DataTable } from '@/components/reports/DataTable';
import { ExportButtons } from '@/components/reports/ExportButtons';

const INITIAL_WELLNESS = [
  { id: 'seed-well-1', date: '2026-06-20', athlete: { id: '55555555-1111-1111-1111-111111111111', name: 'John Doe' }, sleep: 8, sleepQuality: 4, soreness: 3, stress: 3, notes: 'Feeling great!' },
  { id: 'seed-well-2', date: '2026-06-21', athlete: { id: '77777777-1111-1111-1111-111111111111', name: 'Santiago Gomez' }, sleep: 5.5, sleepQuality: 2, soreness: 7, stress: 6, notes: 'Slight fatigue' },
  { id: 'seed-well-3', date: '2026-06-20', athlete: { id: '66666666-1111-1111-1111-111111111111', name: 'Jane Smith' }, sleep: 7.5, sleepQuality: 4, soreness: 2, stress: 2, notes: '' }
];

const INITIAL_STRENGTH = [
  { id: 'seed-str-1', date: '2026-06-15', athlete: { id: '55555555-1111-1111-1111-111111111111', name: 'John Doe' }, bench: 100, squat: 120, deadlift: 140, pullups: 15, notes: '' },
  { id: 'seed-str-2', date: '2026-06-16', athlete: { id: '77777777-1111-1111-1111-111111111111', name: 'Santiago Gomez' }, bench: 120, squat: 160, deadlift: 180, pullups: 8, notes: 'Very strong' },
  { id: 'seed-str-3', date: '2026-06-15', athlete: { id: '66666666-1111-1111-1111-111111111111', name: 'Jane Smith' }, bench: 60, squat: 80, deadlift: 90, pullups: 12, notes: '' }
];

const INITIAL_ATTENDANCE = [
  { id: 'seed-att-1', date: '2026-06-20', athlete: { id: '55555555-1111-1111-1111-111111111111', name: 'John Doe' }, status: 'Presente' },
  { id: 'seed-att-2', date: '2026-06-20', athlete: { id: '77777777-1111-1111-1111-111111111111', name: 'Santiago Gomez' }, status: 'Tarde' },
  { id: 'seed-att-3', date: '2026-06-20', athlete: { id: '66666666-1111-1111-1111-111111111111', name: 'Jane Smith' }, status: 'Ausente' }
];

export default function ReportsPage() {
  const [filters, setFilters] = useState({ search: '', module: 'wellness' });
  const [data, setData] = useState<any[]>([]);

  useEffect(() => {
    const loadDynamicData = () => {
      let loaded: any[] = [];
      const storedResponses = localStorage.getItem('mock_form_responses');
      const responses: any[] = storedResponses ? JSON.parse(storedResponses) : [];

      if (filters.module === 'wellness') {
        const filtered = responses.filter(r => r.template_id === 'wellness-template-id');
        loaded = filtered.map(r => ({
          id: r.id,
          date: r.timestamp.split('T')[0],
          athlete: r.player_name || 'Desconocido',
          sleepHours: r.values.sleepHours || 7,
          soreness: r.values.soreness || 3,
          stress: r.values.stress || 3,
          notes: r.values.notes || ''
        }));
      } else if (filters.module === 'strength') {
        const filtered = responses.filter(r => r.template_id === 'strength-template-id');
        loaded = filtered.map(r => ({
          id: r.id,
          date: r.timestamp.split('T')[0],
          athlete: r.player_name || 'Desconocido',
          exercise: r.values.exercise || 'N/A',
          oneRepMax: r.values.oneRepMax || 0,
          reps: r.values.reps || 0,
          notes: r.values.notes || ''
        }));
      } else if (filters.module === 'medical') {
        const filtered = responses.filter(r => r.template_id === 'medical-template-id');
        loaded = filtered.map(r => ({
          id: r.id,
          date: r.timestamp.split('T')[0],
          athlete: r.player_name || 'Desconocido',
          injuryType: r.values.injuryType || 'Dolor',
          severity: r.values.severity || 1,
          readyToPlay: r.values.readyToPlay ? 'Apto' : 'En tratamiento',
          notes: r.values.notes || ''
        }));
      } else if (filters.module === 'nutrition') {
        const filtered = responses.filter(r => r.template_id === 'nutrition-template-id');
        loaded = filtered.map(r => ({
          id: r.id,
          date: r.timestamp.split('T')[0],
          athlete: r.player_name || 'Desconocido',
          calories: r.values.calories || 0,
          waterIntake: r.values.waterIntake || 0,
          compliance: r.values.compliance || 1,
          notes: r.values.notes || ''
        }));
      } else {
        // Attendance
        const stored = localStorage.getItem('mock_attendance_submissions');
        const list = stored ? JSON.parse(stored) : INITIAL_ATTENDANCE;
        loaded = list.map((x: any) => ({
          id: x.id,
          date: x.date,
          athlete: x.athlete?.name || 'Unknown',
          status: x.status
        }));
      }

      if (filters.search) {
        loaded = loaded.filter(item => item.athlete.toLowerCase().includes(filters.search.toLowerCase()));
      }
      setData(loaded);
    };

    loadDynamicData();
  }, [filters]);

  const columns = data.length > 0 ? Object.keys(data[0]).filter(k => k !== 'id') : [];

  return (
    <div style={{ color: '#fff', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div>
        <h1 style={{ margin: 0, fontSize: '2rem', fontWeight: 600 }}>Reports & Analytics</h1>
        <p className="text-gray-400" style={{ margin: 0, fontSize: '0.9rem' }}>Filter database records, verify metrics, and export data logs to CSV.</p>
      </div>

      <ReportFilters onFilter={setFilters} />
      
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h3 style={{ margin: 0 }}>{filters.module.toUpperCase()} Data Logs</h3>
        <p style={{ color: '#94a3b8', margin: 0, fontSize: '0.85rem' }}>Displaying {data.length} records</p>
        
        <DataTable data={data} columns={columns} />
        <div style={{ marginTop: '0.5rem' }}>
          <ExportButtons data={data} reportName={`${filters.module}_export`} />
        </div>
      </div>
    </div>
  );
}
