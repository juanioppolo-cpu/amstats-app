/**
 * Export utilities for generating CSV files from JSON data in the browser.
 */

export function exportToCSV(data: any[], filename: string) {
  if (!data || !data.length) {
    console.warn('No data to export');
    return;
  }

  const headers = Object.keys(data[0]);
  const csvRows = [];

  // Enclose fields in quotes to handle commas inside text
  const formatField = (field: any) => {
    if (field === null || field === undefined) return '""';
    const stringField = String(field);
    if (stringField.includes('"') || stringField.includes(',')) {
      return `"${stringField.replace(/"/g, '""')}"`;
    }
    return `"${stringField}"`;
  };

  // Add Headers
  csvRows.push(headers.map(formatField).join(','));

  // Add Rows
  for (const row of data) {
    const values = headers.map(header => formatField(row[header]));
    csvRows.push(values.join(','));
  }

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}-${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
