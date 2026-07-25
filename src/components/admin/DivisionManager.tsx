import { toast } from 'sonner';

export function DivisionManager() {
  const divisions = ['M15', 'M16', 'M17', 'M19', 'Plantel Superior', 'Reserva'];

  const handleDelete = (div: string) => toast.error(`Cannot delete ${div}: Contains active users.`);

  return (
    <div className="division-manager card">
       <div className="flex-row items-center border-b pb-4 mb-4" style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #333', paddingBottom: '1rem', marginBottom: '1rem' }}>
        <h3>Club Categories / Divisions</h3>
        <button className="btn-primary">+ Add Category</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '1rem' }}>
        {divisions.map(div => (
          <div key={div} style={{ background: '#1f1f1f', padding: '1rem', borderRadius: '4px', border: '1px solid #444', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 'bold' }}>{div}</span>
            <button className="btn-secondary" style={{ padding: '0.2rem 0.5rem', fontSize: '0.8rem' }} onClick={() => handleDelete(div)}>X</button>
          </div>
        ))}
      </div>
    </div>
  );
}
