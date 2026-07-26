import React from 'react';

interface KPICardProps {
  label: string;
  value: string | number;
  trend?: string;
  trendType?: 'positive' | 'negative' | 'warning' | 'danger';
}

export function KPICard({ label, value, trend, trendType }: KPICardProps) {
  const trendClass = trendType ? `trend-${trendType}` : '';
  return (
    <div className="kpi-card card" style={{ padding: '24px' }}>
      <div className="kpi-label text-small-label">{label}</div>
      <div className="kpi-value tabular-nums" style={{ fontSize: '32px', fontWeight: 700, margin: '0.25rem 0 0.5rem' }}>{value}</div>
      {trend && <div className={`kpi-trend text-caption ${trendClass}`}>{trend}</div>}
    </div>
  );
}

export default KPICard;
