import { useState, useEffect } from 'react';

export function ReportFilters({ onFilter }: { onFilter: (filters: any) => void }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [module, setModule] = useState('wellness');

  useEffect(() => {
    const timeout = setTimeout(() => {
      onFilter({ search: searchTerm, module });
    }, 400); // 400ms debounce
    return () => clearTimeout(timeout);
  }, [searchTerm, module, onFilter]);

  return (
    <div className="card mb-4" style={{ marginBottom: '2rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
      <div>
        <label style={{ display: 'block', fontSize: '0.8rem', color: '#888', marginBottom: '0.2rem' }}>Global Search</label>
        <input 
          type="text" 
          className="field" 
          style={{ padding: '0.5rem', background: '#1f1f1f', border: '1px solid #555', color: '#fff', borderRadius: '4px' }}
          placeholder="Search athlete naming..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div>
        <label style={{ display: 'block', fontSize: '0.8rem', color: '#888', marginBottom: '0.2rem' }}>Data Source module</label>
        <select 
          className="field" 
          style={{ padding: '0.5rem', background: '#1f1f1f', border: '1px solid #555', color: '#fff', borderRadius: '4px' }}
          value={module}
          onChange={(e) => setModule(e.target.value)}
        >
          <option value="wellness">Wellness Logs</option>
          <option value="strength">Gym Strength Tracker</option>
          <option value="attendance">Daily Attendance</option>
          <option value="medical">Medical Log</option>
          <option value="nutrition">Nutrition Log</option>
        </select>
      </div>
    </div>
  );
}
