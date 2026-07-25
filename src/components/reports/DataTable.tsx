import React from 'react';

export function DataTable({ data, columns }: { data: any[], columns: string[] }) {
  if (!data || data.length === 0) return <div className="text-gray-400">No data matches the current filters.</div>;

  return (
    <div style={{ overflowX: 'auto', background: '#2f2f2f', borderRadius: '8px', border: '1px solid #444', maxHeight: '500px' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead style={{ position: 'sticky', top: 0, background: '#1f1f1f' }}>
          <tr>
            {columns.map(c => (
              <th key={c} style={{ padding: '1rem', borderBottom: '1px solid #444', textTransform: 'capitalize' }}>
                {c.replace(/([A-Z])/g, ' $1')}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #333' }}>
              {columns.map(col => (
                <td key={col} style={{ padding: '0.75rem 1rem' }}>{row[col]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
