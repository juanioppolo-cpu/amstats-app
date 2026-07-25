import type { CustomDashboard, DashboardWidget } from './customTypes';

export const DEFAULT_MOCK_DASHBOARDS: CustomDashboard[] = [
  {
    id: 'db-rendimiento-fisico',
    organization_id: '11111111-1111-1111-1111-111111111111',
    name: 'Control y Rendimiento Físico',
    description: 'Monitoreo de fatiga, horas de sueño, cargas RPE acumuladas y simetrías físicas.',
    is_active: true,
    is_published: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

export const DEFAULT_MOCK_WIDGETS: DashboardWidget[] = [
  {
    id: 'widget-1-sleep-trend',
    dashboard_id: 'db-rendimiento-fisico',
    title: 'Tendencia Horas de Sueño (John Doe)',
    type: 'timeseries',
    grid_layout: { x: 0, y: 0, w: 6, h: 4 },
    config: {
      template_id: 'wellness-template-id',
      fields: ['sleepHours'],
      player_id: '55555555-1111-1111-1111-111111111111',
      date_range: '4weeks'
    }
  },
  {
    id: 'widget-2-soreness-compare',
    dashboard_id: 'db-rendimiento-fisico',
    title: 'Promedio Dolores Musculares (Roster)',
    type: 'categorical',
    grid_layout: { x: 6, y: 0, w: 6, h: 4 },
    config: {
      template_id: 'wellness-template-id',
      fields: ['soreness'],
      date_range: '4weeks',
      aggregation: 'avg'
    }
  },
  {
    id: 'widget-3-radar-wellness',
    dashboard_id: 'db-rendimiento-fisico',
    title: 'Polígono de Wellness (John Doe)',
    type: 'radar',
    grid_layout: { x: 0, y: 4, w: 4, h: 4 },
    config: {
      template_id: 'wellness-template-id',
      fields: ['sleepQuality', 'soreness', 'stress'],
      player_id: '55555555-1111-1111-1111-111111111111',
      date_range: '4weeks'
    }
  },
  {
    id: 'widget-4-availability-table',
    dashboard_id: 'db-rendimiento-fisico',
    title: 'Semáforo de Disponibilidad',
    type: 'table',
    grid_layout: { x: 4, y: 4, w: 8, h: 4 },
    config: {
      template_id: 'medical-template-id',
      fields: []
    }
  }
];

export function seedMockDashboards() {
  if (!localStorage.getItem('mock_dashboards')) {
    localStorage.setItem('mock_dashboards', JSON.stringify(DEFAULT_MOCK_DASHBOARDS));
  }
  if (!localStorage.getItem('mock_dashboard_widgets')) {
    localStorage.setItem('mock_dashboard_widgets', JSON.stringify(DEFAULT_MOCK_WIDGETS));
  }
}
