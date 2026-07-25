export interface FlatRecord {
  id: string;
  player_id: string;
  player_name: string;
  sport: string;
  date: string; // YYYY-MM-DD
  year: number;
  month: string; // "01 - Enero", "02 - Febrero", etc.
  week: number; // week of the year
  template_id: string;
  template_name: string;
  [key: string]: any; // dynamic metrics & dimensions
}

// Helper to get week of year
function getWeekNumber(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return weekNo;
}

const MONTH_NAMES = [
  '01 - Enero', '02 - Febrero', '03 - Marzo', '04 - Abril',
  '05 - Mayo', '06 - Junio', '07 - Julio', '08 - Agosto',
  '09 - Septiembre', '10 - Octubre', '11 - Noviembre', '12 - Diciembre'
];

export function flattenFormResponses(
  responses: any[],
  templates: any[],
  players: any[]
): FlatRecord[] {
  return responses.map(r => {
    const player = players.find(p => p.id === r.player_id);
    const template = templates.find(t => t.id === r.template_id);
    const dateObj = new Date(r.timestamp);

    const record: FlatRecord = {
      id: r.id,
      player_id: r.player_id,
      player_name: r.player_name || player?.full_name || 'Desconocido',
      sport: player?.sport || 'rugby',
      date: r.timestamp.split('T')[0],
      year: dateObj.getFullYear(),
      month: MONTH_NAMES[dateObj.getMonth()],
      week: getWeekNumber(dateObj),
      template_id: r.template_id,
      template_name: template?.name || 'Formulario Desconocido'
    };

    // Flatten values and parse numeric values
    if (r.values) {
      Object.keys(r.values).forEach(key => {
        const val = r.values[key];
        const numVal = Number(val);
        record[key] = isNaN(numVal) ? val : numVal;
      });
    }

    return record;
  });
}
