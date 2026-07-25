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
    <div className="kpi-card card">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {trend && <div className={`kpi-trend ${trendClass}`}>{trend}</div>}
    </div>
  );
}
