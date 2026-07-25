import { useMemo } from 'react';
import type { DashboardWidget } from './customTypes';
import { flattenFormResponses } from '@/lib/calculations/semanticModel';
import { querySemanticModel } from '@/lib/calculations/semanticQueryEngine';
import { calculatePlayerAvailability } from '@/lib/calculations/availability';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ScatterChart,
  Scatter
} from 'recharts';

interface DynamicChartRendererProps {
  widget: DashboardWidget;
  allResponses: any[];
  athletes: any[];
  templates: any[];
  activeFilters?: Record<string, any>;
  onFilterChange?: (dimension: string, value: any) => void;
}

export function DynamicChartRenderer({
  widget,
  allResponses,
  athletes,
  templates,
  activeFilters = {},
  onFilterChange
}: DynamicChartRendererProps) {
  const { type, config } = widget;

  // 1. Flatten all data into semantic records
  const semanticRecords = useMemo(() => {
    const flat = flattenFormResponses(allResponses, templates, athletes);
    
    // Apply cross-filtering filters from the dashboard
    let filtered = flat;
    Object.keys(activeFilters).forEach(dim => {
      const filterVal = activeFilters[dim];
      if (filterVal) {
        filtered = filtered.filter(r => String(r[dim]) === String(filterVal));
      }
    });

    return filtered;
  }, [allResponses, templates, athletes, activeFilters]);

  // 2. Query semantic model to get aggregated chart payloads
  const chartData = useMemo(() => {
    return querySemanticModel(semanticRecords, widget);
  }, [semanticRecords, widget]);

  // Colors registry
  const COLORS = ['#60a5fa', '#34d399', '#f59e0b', '#ec4899', '#a78bfa', '#f87171'];

  // Handle cross-filtering chart clicks
  const handleChartClick = (clickedData: any) => {
    if (!onFilterChange) return;

    // Get active payload or active label
    if (clickedData && clickedData.activeLabel) {
      const dim = config.xAxis || 'date';
      onFilterChange(dim, clickedData.activeLabel);
    } else if (clickedData && clickedData.activePayload && clickedData.activePayload.length > 0) {
      const payloadObj = clickedData.activePayload[0].payload;
      const dim = config.xAxis || 'date';
      if (payloadObj && payloadObj[dim] !== undefined) {
        onFilterChange(dim, payloadObj[dim]);
      }
    }
  };

  // Render Slicers
  if (type === 'slicer') {
    const dim = config.slicerDimension || 'sport';
    const activeVal = activeFilters[dim] || '';

    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', padding: '0.5rem 0' }}>
        <button
          onClick={() => onFilterChange?.(dim, '')}
          style={{
            fontSize: '0.75rem', padding: '0.25rem 0.6rem', borderRadius: '6px', cursor: 'pointer',
            backgroundColor: !activeVal ? 'rgba(245,158,11,0.2)' : 'rgba(255,255,255,0.02)',
            border: !activeVal ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.08)',
            color: !activeVal ? '#f59e0b' : '#94a3b8', fontWeight: 700
          }}
        >
          Todos
        </button>
        {chartData.map(opt => {
          const isSel = String(activeVal) === String(opt.value);
          return (
            <button
              key={opt.value}
              onClick={() => onFilterChange?.(dim, opt.value)}
              style={{
                fontSize: '0.75rem', padding: '0.25rem 0.6rem', borderRadius: '6px', cursor: 'pointer',
                backgroundColor: isSel ? 'rgba(245,158,11,0.2)' : 'rgba(255,255,255,0.02)',
                border: isSel ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.08)',
                color: isSel ? '#f59e0b' : '#94a3b8', fontWeight: 700
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  // Render Time Series
  if (type === 'timeseries') {
    const xAxisKey = config.xAxis || 'date';
    
    // Dynamically retrieve all keys that are measures (e.g. sleepHours or rugby_sleepHours)
    const seriesKeys = chartData.length > 0
      ? Object.keys(chartData[0]).filter(k => k !== xAxisKey)
      : [];

    return (
      <ResponsiveContainer width="100%" height="85%">
        <LineChart
          data={chartData}
          margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
          onClick={handleChartClick}
          style={{ cursor: 'pointer' }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey={xAxisKey} stroke="#64748b" fontSize={11} />
          <YAxis stroke="#64748b" fontSize={11} />
          <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '5px' }} />
          {seriesKeys.map((sKey, idx) => (
            <Line
              key={sKey}
              type="monotone"
              dataKey={sKey}
              stroke={COLORS[idx % COLORS.length]}
              strokeWidth={2}
              activeDot={{ r: 6 }}
              name={sKey.replace(/_/g, ' ')}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  // Render Categorical (Bar)
  if (type === 'categorical') {
    const xAxisKey = config.xAxis || 'player_name';
    
    const seriesKeys = chartData.length > 0
      ? Object.keys(chartData[0]).filter(k => k !== xAxisKey)
      : [];

    return (
      <ResponsiveContainer width="100%" height="85%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 10, left: -20, bottom: 5 }}
          onClick={handleChartClick}
          style={{ cursor: 'pointer' }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey={xAxisKey} stroke="#64748b" fontSize={10} />
          <YAxis stroke="#64748b" fontSize={11} />
          <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
          <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '5px' }} />
          {seriesKeys.map((sKey, idx) => (
            <Bar
              key={sKey}
              dataKey={sKey}
              fill={COLORS[idx % COLORS.length]}
              radius={[4, 4, 0, 0]}
              name={sKey.replace(/_/g, ' ')}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  // Render Radar Chart
  if (type === 'radar') {
    // For radar, map subject metrics from config.yAxis or config.fields
    const metrics = config.yAxis || config.fields || [];
    if (semanticRecords.length === 0) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '0.75rem', color: '#64748b' }}>
          Esperando logs...
        </div>
      );
    }
    const latestResponse = semanticRecords[semanticRecords.length - 1];

    const radarData = metrics.map(f => ({
      subject: f === 'sleepQuality' ? 'Calidad Sueño' : f === 'soreness' ? 'Dolores' : f === 'stress' ? 'Estrés' : f,
      value: latestResponse[f] !== undefined ? Number(latestResponse[f]) : 0
    }));

    return (
      <ResponsiveContainer width="100%" height="85%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
          <PolarGrid stroke="rgba(255,255,255,0.08)" />
          <PolarAngleAxis dataKey="subject" stroke="#64748b" fontSize={9} />
          <PolarRadiusAxis angle={30} domain={[0, 10]} stroke="#475569" fontSize={9} />
          <Radar name="Valor actual" dataKey="value" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.25} />
        </RadarChart>
      </ResponsiveContainer>
    );
  }

  // Render XY Scatter
  if (type === 'scatter') {
    return (
      <ResponsiveContainer width="100%" height="85%">
        <ScatterChart margin={{ top: 15, right: 15, left: -20, bottom: 5 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" />
          <XAxis type="number" dataKey="x" name={config.x_field} stroke="#64748b" fontSize={11} />
          <YAxis type="number" dataKey="y" name={config.y_field} stroke="#64748b" fontSize={11} />
          <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
          <Scatter name="Correlación" data={chartData} fill="#34d399" />
        </ScatterChart>
      </ResponsiveContainer>
    );
  }

  // Render Semáforo Table
  if (type === 'table') {
    const availabilityList = athletes.map(ath => {
      const med = semanticRecords
        .filter(r => r.player_id === ath.id && r.template_id === 'medical-template-id')
        .map(r => ({ readyToPlay: r.readyToPlay, injury: r.injuryType, notes: r.notes }));
      
      const well = semanticRecords
        .filter(r => r.player_id === ath.id && r.template_id === 'wellness-template-id')
        .map(r => ({ sleep: r.sleepHours, soreness: r.soreness, stress: r.stress }));

      const rtpStored = localStorage.getItem(`rtp_status_${ath.id}`);
      const rtp = rtpStored ? JSON.parse(rtpStored) : null;

      const avail = calculatePlayerAvailability(well, med, rtp);
      return {
        ...ath,
        avail
      };
    });

    return (
      <div style={{ overflowY: 'auto', height: '85%', paddingRight: '0.25rem' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#64748b', textAlign: 'left' }}>
              <th style={{ padding: '0.4rem 0.6rem' }}>Jugador</th>
              <th style={{ padding: '0.4rem 0.6rem' }}>Estado</th>
              <th style={{ padding: '0.4rem 0.6rem' }}>Alertas/Motivos</th>
            </tr>
          </thead>
          <tbody>
            {availabilityList.map(item => (
              <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                <td style={{ padding: '0.5rem 0.6rem', fontWeight: 700, color: '#f1f5f9' }}>{item.full_name}</td>
                <td style={{ padding: '0.5rem 0.6rem' }}>
                  <span style={{
                    fontSize: '0.65rem', padding: '0.15rem 0.45rem', borderRadius: '10px',
                    fontWeight: 700, color: item.avail.color, backgroundColor: item.avail.bgColor
                  }}>
                    {item.avail.label.replace(' (Rehabilitación)', '')}
                  </span>
                </td>
                <td style={{ padding: '0.5rem 0.6rem', color: '#94a3b8', fontSize: '0.72rem' }}>
                  {item.avail.reasons.join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return null;
}
export default DynamicChartRenderer;
