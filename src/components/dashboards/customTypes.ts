export type WidgetType = 'timeseries' | 'categorical' | 'radar' | 'table' | 'scatter' | 'slicer';

export interface GridLayout {
  x: number; // 0 to 11 (in 12 column layout)
  y: number;
  w: number; // width in columns
  h: number; // height in rows
}

export interface AdhocMeasure {
  name: string; // e.g. "Horas de Sueño Normalizadas"
  formula: string; // e.g. "sleepHours * 1.5"
}

export interface WidgetConfig {
  template_id: string;
  // Field Wells (Power BI style)
  xAxis?: string; // Dimension key (e.g. 'player_name', 'date', 'month')
  yAxis?: string[]; // Measure keys (e.g. ['sleepHours', 'soreness'])
  colorSeries?: string; // Optional dimension to segment data by color (e.g. 'sport', 'player_name')
  
  // Slicers specific config
  slicerDimension?: string; // The dimension to filter on (e.g. 'sport', 'player_name')
  
  // Adhoc calculations
  adhocMeasures?: AdhocMeasure[];

  // Legacy fallback configs
  fields: string[]; 
  player_id?: string; 
  date_range?: '7days' | '4weeks' | '8weeks' | 'all';
  aggregation?: 'avg' | 'sum' | 'last' | 'count';
  x_field?: string; 
  y_field?: string; 
}

export interface DashboardWidget {
  id: string;
  dashboard_id: string;
  title: string;
  type: WidgetType;
  grid_layout: GridLayout;
  config: WidgetConfig;
  created_at?: string;
}

export interface CustomDashboard {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}
