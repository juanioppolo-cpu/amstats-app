import type {
  MetricDefinition,
  VisualizationType,
  WidgetSize,
  AggregationType
} from './metricsCatalogService';

export interface DashboardWidgetConfig {
  id: string;
  metricInternalId: string;
  secondaryMetricInternalId?: string;
  secondaryVisualization?: VisualizationType;
  secondaryAggregation?: AggregationType;
  customTitle?: string;
  visualization: VisualizationType;
  size: WidgetSize;
  aggregation: AggregationType;
  dateRange?: string;
  teamFilter?: string;
  athleteFilter?: string;
  positionFilter?: string;
  valdDevice?: string;
  valdTestType?: string;
  valdProtocol?: string;
  valdSide?: string;
}

export interface AMStatsDashboard {
  id: string;
  name: string;
  description: string;
  category: 'Rendimiento' | 'GPS' | 'Fuerza' | 'Médico' | 'Wellness' | 'Personalizado';
  widgets: DashboardWidgetConfig[];
  isTemplate?: boolean;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_DASHBOARDS_KEY = 'ams_dashboards_store_v1';

const INITIAL_DASHBOARDS: AMStatsDashboard[] = [
  {
    id: 'dash_exec_bi',
    name: 'Rendimiento General (Executive BI)',
    description: 'Tablero BI ejecutivo que combina métricas GPS de Catapult, evaluaciones de fuerza VALD y datos de Wellness.',
    category: 'Rendimiento',
    createdAt: '2026-01-20T00:00:00Z',
    updatedAt: '2026-07-29T00:00:00Z',
    widgets: [
      {
        id: 'w1',
        metricInternalId: 'cat_total_distance',
        customTitle: 'Volumen Total GPS (Distancia)',
        visualization: 'line',
        size: 'large',
        aggregation: 'avg',
      },
      {
        id: 'w2',
        metricInternalId: 'vald_fd_jump_height_cmj',
        customTitle: 'Altura de Salto CMJ (ForceDecks)',
        visualization: 'kpi',
        size: 'medium',
        aggregation: 'latest',
      },
      {
        id: 'w3',
        metricInternalId: 'ams_wellness_score',
        customTitle: 'Puntaje de Predisposición Wellness',
        visualization: 'gauge',
        size: 'medium',
        aggregation: 'avg',
      },
      {
        id: 'w4',
        metricInternalId: 'cat_max_velocity',
        customTitle: 'Ranking de Velocidad Máxima (Vmax)',
        visualization: 'ranking',
        size: 'large',
        aggregation: 'max',
      },
      {
        id: 'w5',
        metricInternalId: 'vald_nb_nordic_max_force_asym',
        customTitle: 'Asimetría Isquiotibial Excéntrica',
        visualization: 'heatmap',
        size: 'full',
        aggregation: 'latest',
      },
    ],
  },
  {
    id: 'dash_catapult_gps',
    name: 'Cargas Físicas & GPS (Catapult)',
    description: 'Monitoreo de volumen, intensidad, aceleraciones y Player Load acumulado.',
    category: 'GPS',
    createdAt: '2026-01-20T00:00:00Z',
    updatedAt: '2026-07-29T00:00:00Z',
    widgets: [
      {
        id: 'w_cat_1',
        metricInternalId: 'cat_hsr_distance',
        customTitle: 'Distancia HSR (>19.8 km/h)',
        visualization: 'area',
        size: 'large',
        aggregation: 'sum',
      },
      {
        id: 'w_cat_2',
        metricInternalId: 'cat_player_load',
        customTitle: 'Player Load Neuromuscular',
        visualization: 'bar',
        size: 'medium',
        aggregation: 'avg',
      },
      {
        id: 'w_cat_3',
        metricInternalId: 'cat_accelerations_gen3',
        customTitle: 'Aceleraciones de Alta Intensidad',
        visualization: 'kpi',
        size: 'medium',
        aggregation: 'sum',
      },
      {
        id: 'w_cat_4',
        metricInternalId: 'cat_decelerations_gen3',
        customTitle: 'Desaceleraciones Intensas',
        visualization: 'kpi',
        size: 'medium',
        aggregation: 'sum',
      },
    ],
  },
  {
    id: 'dash_vald_strength',
    name: 'Evaluaciones de Fuerza (VALD)',
    description: 'Fuerza explosiva, reactiva e isométrica medida en ForceDecks, NordBord, ForceFrame y SmartSpeed.',
    category: 'Fuerza',
    createdAt: '2026-01-20T00:00:00Z',
    updatedAt: '2026-07-29T00:00:00Z',
    widgets: [
      {
        id: 'w_vald_1',
        metricInternalId: 'vald_fd_imtp_peak_force',
        customTitle: 'Fuerza Pico Isométrica IMTP (N)',
        visualization: 'bar',
        size: 'large',
        aggregation: 'max',
      },
      {
        id: 'w_vald_2',
        metricInternalId: 'vald_fd_rsi_modified',
        customTitle: 'RSI-mod (ForceDecks)',
        visualization: 'trend',
        size: 'medium',
        aggregation: 'avg',
      },
      {
        id: 'w_vald_3',
        metricInternalId: 'vald_ff_adductor_squeeze_n',
        customTitle: 'Fuerza de Adductores (ForceFrame)',
        visualization: 'radar',
        size: 'medium',
        aggregation: 'latest',
      },
    ],
  },
];

class DashboardService {
  private dashboards: AMStatsDashboard[];

  constructor() {
    this.dashboards = this.loadDashboards();
  }

  private loadDashboards(): AMStatsDashboard[] {
    try {
      const raw = localStorage.getItem(STORAGE_DASHBOARDS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.error('Error loading dashboards:', e);
    }
    return INITIAL_DASHBOARDS;
  }

  private saveDashboards(): void {
    try {
      localStorage.setItem(STORAGE_DASHBOARDS_KEY, JSON.stringify(this.dashboards));
    } catch (e) {
      console.error('Error saving dashboards:', e);
    }
  }

  // GET /api/dashboard
  public getDashboards(): AMStatsDashboard[] {
    return [...this.dashboards];
  }

  public getDashboardById(id: string): AMStatsDashboard | undefined {
    return this.dashboards.find(d => d.id === id);
  }

  // POST /api/dashboard
  public createDashboard(dashboard: Omit<AMStatsDashboard, 'id' | 'createdAt' | 'updatedAt'>): AMStatsDashboard {
    const now = new Date().toISOString();
    const newDash: AMStatsDashboard = {
      ...dashboard,
      id: `dash_custom_${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    };
    this.dashboards.push(newDash);
    this.saveDashboards();
    return newDash;
  }

  // PUT /api/dashboard/{id}
  public updateDashboard(id: string, updates: Partial<AMStatsDashboard>): AMStatsDashboard | null {
    const idx = this.dashboards.findIndex(d => d.id === id);
    if (idx === -1) return null;

    this.dashboards[idx] = {
      ...this.dashboards[idx],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    this.saveDashboards();
    return this.dashboards[idx];
  }

  // DELETE /api/dashboard/{id}
  public deleteDashboard(id: string): boolean {
    const count = this.dashboards.length;
    this.dashboards = this.dashboards.filter(d => d.id !== id);
    if (this.dashboards.length !== count) {
      this.saveDashboards();
      return true;
    }
    return false;
  }
}

export const dashboardService = new DashboardService();
