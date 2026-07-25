import type { DashboardWidget } from '@/components/dashboards/customTypes';
import type { FlatRecord } from './semanticModel';
import { evaluateFormula } from '@/lib/calculations/formulaEvaluator';

export function querySemanticModel(
  records: FlatRecord[],
  widget: DashboardWidget
): any[] {
  const { type, config } = widget;

  // 1. Filter by date range (using config.date_range)
  let data = [...records];
  if (config.date_range && config.date_range !== 'all') {
    const now = new Date();
    let limitDays = 7;
    if (config.date_range === '4weeks') limitDays = 28;
    else if (config.date_range === '8weeks') limitDays = 56;
    
    const cutoff = new Date(now.getTime() - limitDays * 24 * 60 * 60 * 1000);
    data = data.filter(r => new Date(r.date).getTime() >= cutoff.getTime());
  }

  // 2. Filter by template if configured
  if (config.template_id) {
    data = data.filter(r => r.template_id === config.template_id);
  }

  // 3. Resolve Adhoc Measures (evaluate formulas on flat records)
  if (config.adhocMeasures && config.adhocMeasures.length > 0) {
    data = data.map(r => {
      const updated = { ...r };
      config.adhocMeasures?.forEach(measure => {
        const val = evaluateFormula(measure.formula, updated);
        const numVal = Number(val);
        updated[measure.name] = isNaN(numVal) ? val : numVal;
      });
      return updated;
    });
  }

  // 4. Handle Slicers
  if (type === 'slicer') {
    const dim = config.slicerDimension || 'sport';
    const uniqueVals = Array.from(new Set(data.map(r => r[dim]).filter(Boolean)));
    return uniqueVals.map(val => ({ label: String(val), value: val }));
  }

  // 5. Handle Scatter (XY Correlation)
  if (type === 'scatter') {
    const xKey = config.x_field || '';
    const yKey = config.y_field || '';
    return data.map(r => ({
      x: r[xKey] !== undefined ? Number(r[xKey]) : 0,
      y: r[yKey] !== undefined ? Number(r[yKey]) : 0,
      athlete: r.player_name
    }));
  }

  // 6. Handle Table / Availability
  if (type === 'table') {
    return data; // Passed directly to custom rendering
  }

  // 7. Group and Aggregate by xAxis and colorSeries
  const xAxisKey = config.xAxis || 'date';
  const yAxisKeys = config.yAxis || [];
  const colorSeriesKey = config.colorSeries;

  // Group records by xAxis value
  const groups: Record<string, FlatRecord[]> = {};
  data.forEach(r => {
    const groupVal = String(r[xAxisKey] || 'Desconocido');
    if (!groups[groupVal]) groups[groupVal] = [];
    groups[groupVal].push(r);
  });

  return Object.keys(groups).map(xVal => {
    const recordsInGroup = groups[xVal];
    const result: Record<string, any> = { [xAxisKey]: xVal };

    if (colorSeriesKey) {
      // Group records inside this group by colorSeries value
      const seriesGroups: Record<string, FlatRecord[]> = {};
      recordsInGroup.forEach(r => {
        const sVal = String(r[colorSeriesKey] || 'Otro');
        if (!seriesGroups[sVal]) seriesGroups[sVal] = [];
        seriesGroups[sVal].push(r);
      });

      // Aggregate for each combination of colorSeries and yAxis measure
      Object.keys(seriesGroups).forEach(sVal => {
        const recordsInSeries = seriesGroups[sVal];
        yAxisKeys.forEach(mKey => {
          const seriesMeasureKey = `${sVal}_${mKey}`;
          result[seriesMeasureKey] = aggregateValues(recordsInSeries, mKey, config.aggregation);
        });
      });
    } else {
      // Simple aggregation for each yAxis measure
      yAxisKeys.forEach(mKey => {
        result[mKey] = aggregateValues(recordsInGroup, mKey, config.aggregation);
      });
    }

    return result;
  }).sort((a, b) => String(a[xAxisKey]).localeCompare(String(b[xAxisKey])));
}

function aggregateValues(records: FlatRecord[], key: string, method?: string): number {
  const vals = records.map(r => r[key]).filter(v => v !== undefined).map(Number);
  if (vals.length === 0) return 0;

  if (method === 'sum') {
    return vals.reduce((a, b) => a + b, 0);
  }
  if (method === 'last') {
    return vals[vals.length - 1];
  }
  if (method === 'count') {
    return vals.length;
  }
  // Default: avg
  const sum = vals.reduce((a, b) => a + b, 0);
  return parseFloat((sum / vals.length).toFixed(1));
}
