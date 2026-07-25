import { exportToCSV } from '@/lib/utils/export';
import { toast } from 'sonner';

export function ExportButtons({ data, reportName }: { data: any[], reportName: string }) {
  const handleCSV = () => {
    if (data.length === 0) return toast.error('No data to export');
    exportToCSV(data, reportName);
    toast.success('Downloaded CSV successfully');
  };

  const handleExcel = () => {
    // In production we'd use sheetjs or similar, for now fallback to CSV
    toast('Excel export falls back to CSV in this demo');
    handleCSV();
  };

  return (
    <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
      <button className="btn-secondary" onClick={handleCSV}>Export to CSV</button>
      <button className="btn-secondary" onClick={handleExcel}>Export to Excel</button>
    </div>
  );
}
