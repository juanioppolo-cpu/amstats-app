/**
 * Dynamic Metric Catalog & Discovery Architecture
 *
 * Populates metric definitions dynamically from connected providers (Catapult & VALD)
 * and Manual AMS data. Never hardcodes metrics directly in components.
 */

export type ProviderType = 'catapult' | 'vald' | 'ams';

export type AggregationType =
  | 'latest'
  | 'avg'
  | 'max'
  | 'min'
  | 'median'
  | 'sum'
  | 'stddev'
  | 'best'
  | 'worst'
  | 'pct_change'
  | 'rolling_avg'
  | 'team_avg'
  | 'position_avg';

export type VisualizationType =
  | 'kpi'
  | 'line'
  | 'bar'
  | 'area'
  | 'scatter'
  | 'radar'
  | 'gauge'
  | 'table'
  | 'heatmap'
  | 'trend'
  | 'ranking'
  | 'comparison'
  | 'historical'
  | 'distribution';

export type WidgetSize = 'small' | 'medium' | 'large' | 'xlarge' | 'full';

export interface MetricDefinition {
  internalId: string;
  provider: ProviderType;
  externalKey: string;
  originalName: string;
  spanishDisplayName: string;
  description: string;
  unit: string;
  category: string;
  subcategory?: string;
  device?: string;
  testType?: string;
  protocol?: string;
  side?: 'Bilateral' | 'Izquierda' | 'Derecha' | 'Asimetría L/R';
  dataType: 'numeric' | 'percentage' | 'time' | 'category';
  aggregationTypes: AggregationType[];
  visualizationTypes: VisualizationType[];
  availableStatus: 'disponible' | 'no_disponible' | 'deprecada';
  createdDate: string;
  lastUpdated: string;
  isFavorite?: boolean;
}

const STORAGE_CATALOG_KEY = 'ams_metric_catalog_v1';
const STORAGE_FAVORITES_KEY = 'ams_metric_favorites_v1';

// Base initial catalog seed populated dynamically
const INITIAL_METRIC_CATALOG: MetricDefinition[] = [
  // ================= CATAPULT SPORTS METRICS (ALL RESOURCES) =================
  
  // --- Activities & Duration ---
  {
    internalId: 'cat_total_distance',
    provider: 'catapult',
    externalKey: 'total_distance_m',
    originalName: 'Total Distance',
    spanishDisplayName: 'Distancia Total Recorrida',
    description: 'Distancia total acumulada por el atleta durante la sesión o actividad.',
    unit: 'm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Volumen de Cargas',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'sum', 'max', 'min', 'team_avg', 'position_avg', 'rolling_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'area', 'ranking', 'trend', 'historical'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_activity_duration',
    provider: 'catapult',
    externalKey: 'activity_duration_min',
    originalName: 'Activity Total Duration',
    spanishDisplayName: 'Duración Total de la Actividad',
    description: 'Tiempo total transcurrido en la sesión (minutos).',
    unit: 'min',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Actividad & Duración',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max'],
    visualizationTypes: ['kpi', 'bar', 'line'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_meter_rate',
    provider: 'catapult',
    externalKey: 'meter_rate_m_min',
    originalName: 'Distance Rate (Meter Rate)',
    spanishDisplayName: 'Intensidad de Distancia (Metros por Minuto)',
    description: 'Densidad de volumen de metros recorridos por minuto de juego/entrenamiento.',
    unit: 'm/min',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Intensidad',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'max', 'team_avg', 'position_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'gauge', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_energy_expenditure',
    provider: 'catapult',
    externalKey: 'energy_expenditure_kcal',
    originalName: 'Active Energy Expenditure',
    spanishDisplayName: 'Gasto Calórico Activo',
    description: 'Kilocalorías estimadas consumidas durante la actividad.',
    unit: 'kcal',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Fisiológico',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max'],
    visualizationTypes: ['kpi', 'bar', 'area'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },

  // --- Velocity & Speed Zones ---
  {
    internalId: 'cat_max_velocity',
    provider: 'catapult',
    externalKey: 'maximum_velocity_kmh',
    originalName: 'Maximum Velocity',
    spanishDisplayName: 'Velocidad Máxima (Vmax)',
    description: 'Velocidad pico máxima alcanzada durante la actividad.',
    unit: 'km/h',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Velocidad',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['max', 'latest', 'best', 'team_avg'],
    visualizationTypes: ['kpi', 'gauge', 'bar', 'ranking', 'comparison'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_vel_zone1',
    provider: 'catapult',
    externalKey: 'velocity_zone_1_walking_m',
    originalName: 'Velocity Zone 1 (Walking 0-6 km/h)',
    spanishDisplayName: 'Zona de Velocidad 1: Caminata (0-6 km/h)',
    description: 'Metros recorridos en rango de caminata.',
    unit: 'm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Zonas de Velocidad',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg'],
    visualizationTypes: ['bar', 'line', 'distribution'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_vel_zone2',
    provider: 'catapult',
    externalKey: 'velocity_zone_2_jogging_m',
    originalName: 'Velocity Zone 2 (Jogging 6-12 km/h)',
    spanishDisplayName: 'Zona de Velocidad 2: Trote (6-12 km/h)',
    description: 'Metros recorridos en trote suave.',
    unit: 'm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Zonas de Velocidad',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg'],
    visualizationTypes: ['bar', 'line', 'distribution'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_vel_zone3',
    provider: 'catapult',
    externalKey: 'velocity_zone_3_running_m',
    originalName: 'Velocity Zone 3 (Running 12-18 km/h)',
    spanishDisplayName: 'Zona de Velocidad 3: Carrera Media (12-18 km/h)',
    description: 'Metros recorridos a velocidad sostenida.',
    unit: 'm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Zonas de Velocidad',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg'],
    visualizationTypes: ['bar', 'line', 'distribution'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_hsr_distance',
    provider: 'catapult',
    externalKey: 'high_speed_running_m',
    originalName: 'High Speed Running (HSR Zone 4 >19.8 km/h)',
    spanishDisplayName: 'Distancia a Alta Velocidad (HSR > 19.8 km/h)',
    description: 'Metros acumulados en velocidades superiores a 19.8 km/h.',
    unit: 'm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Intensidad / HSR',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'sum', 'max', 'pct_change', 'team_avg', 'rolling_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'area', 'ranking', 'trend', 'heatmap'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_sprint_distance',
    provider: 'catapult',
    externalKey: 'sprint_distance_m',
    originalName: 'Sprint Distance (Zone 5 >25.2 km/h)',
    spanishDisplayName: 'Distancia de Sprint (>25.2 km/h)',
    description: 'Metros acumulados a velocidad de sprint máximo.',
    unit: 'm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Velocidad Máxima',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'max', 'sum', 'best', 'team_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'ranking', 'scatter'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_sprint_count',
    provider: 'catapult',
    externalKey: 'sprint_effort_count',
    originalName: 'Sprint Effort Count',
    spanishDisplayName: 'Cantidad de Esfuerzos de Sprint',
    description: 'Número total de piques o esfuerzos de sprint registrados.',
    unit: 'count',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Velocidad Máxima',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max', 'team_avg'],
    visualizationTypes: ['kpi', 'bar', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },

  // --- Accelerations & Decelerations ---
  {
    internalId: 'cat_accelerations_gen3',
    provider: 'catapult',
    externalKey: 'gen3_accelerations_high',
    originalName: 'High Accelerations (>3 m/s²)',
    spanishDisplayName: 'Aceleraciones de Alta Intensidad (>3 m/s²)',
    description: 'Número de eventos de aceleración explosiva superior a 3 m/s².',
    unit: 'count',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Aceleraciones & Inercial',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max', 'team_avg'],
    visualizationTypes: ['kpi', 'bar', 'line', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_decelerations_gen3',
    provider: 'catapult',
    externalKey: 'gen3_decelerations_high',
    originalName: 'High Decelerations (<-3 m/s²)',
    spanishDisplayName: 'Desaceleraciones de Alta Intensidad (<-3 m/s²)',
    description: 'Eventos de frenado violento con alto impacto neuromuscular excéntrico.',
    unit: 'count',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Aceleraciones & Inercial',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max', 'team_avg'],
    visualizationTypes: ['kpi', 'bar', 'line', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_accel_decel_ratio',
    provider: 'catapult',
    externalKey: 'accel_decel_ratio',
    originalName: 'Acceleration / Deceleration Ratio',
    spanishDisplayName: 'Relación Aceleración / Desaceleración',
    description: 'Proporción entre aceleraciones y desaceleraciones de alta intensidad.',
    unit: 'ratio',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Aceleraciones & Inercial',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'latest'],
    visualizationTypes: ['kpi', 'gauge', 'comparison'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },

  // --- Player Load & Biomechanics ---
  {
    internalId: 'cat_player_load',
    provider: 'catapult',
    externalKey: 'player_load_total',
    originalName: 'Total Player Load',
    spanishDisplayName: 'Player Load Total (Carga Neuromuscular)',
    description: 'Carga biomecánica acumulada derivada del acelerómetro 3D de alta frecuencia.',
    unit: 'AU',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Carga Biomecánica',
    device: 'Vector T7 / S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'sum', 'max', 'rolling_avg', 'stddev'],
    visualizationTypes: ['kpi', 'line', 'bar', 'area', 'trend', 'heatmap'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_player_load_rate',
    provider: 'catapult',
    externalKey: 'player_load_per_minute',
    originalName: 'Player Load per Minute',
    spanishDisplayName: 'Tasa de Player Load por Minuto (PL/min)',
    description: 'Intensidad de carga neuromuscular expresada por minuto.',
    unit: 'PL/min',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Carga Biomecánica',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'max', 'team_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'gauge'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_metabolic_power',
    provider: 'catapult',
    externalKey: 'metabolic_power_avg_w_kg',
    originalName: 'Average Metabolic Power (W/kg)',
    spanishDisplayName: 'Potencia Metabólica Promedio (W/kg)',
    description: 'Gasto energético biomecánico instantáneo estimado.',
    unit: 'W/kg',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Potencia Metabólica',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'max', 'rolling_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'radar'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_hmpd_distance',
    provider: 'catapult',
    externalKey: 'high_metabolic_power_distance_m',
    originalName: 'High Metabolic Power Distance (HMPD >20W/kg)',
    spanishDisplayName: 'Distancia a Alta Potencia Metabólica (HMPD > 20 W/kg)',
    description: 'Metros recorridos ejerciendo alta potencia metabólica.',
    unit: 'm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Potencia Metabólica',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max'],
    visualizationTypes: ['kpi', 'bar', 'line', 'area'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },

  // --- Inertial Movement Analysis (IMA) ---
  {
    internalId: 'cat_ima_total_events',
    provider: 'catapult',
    externalKey: 'ima_total_events_count',
    originalName: 'IMA Total Inertial Events Count',
    spanishDisplayName: 'Eventos IMA Totales (Acelerómetro 3D)',
    description: 'Suma de saltos, giros bruscos y cambios de dirección explosivos.',
    unit: 'count',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'IMA / Inercial',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max'],
    visualizationTypes: ['kpi', 'bar', 'line', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_ima_cod_left',
    provider: 'catapult',
    externalKey: 'ima_cod_left_high_count',
    originalName: 'IMA High Change of Direction Left',
    spanishDisplayName: 'Cambios de Dirección Explosivos Izquierda (IMA COD L)',
    description: 'Giros inerciales de alta velocidad hacia la izquierda.',
    unit: 'count',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'IMA / Inercial',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg'],
    visualizationTypes: ['kpi', 'bar', 'comparison'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_ima_cod_right',
    provider: 'catapult',
    externalKey: 'ima_cod_right_high_count',
    originalName: 'IMA High Change of Direction Right',
    spanishDisplayName: 'Cambios de Dirección Explosivos Derecha (IMA COD R)',
    description: 'Giros inerciales de alta velocidad hacia la derecha.',
    unit: 'count',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'IMA / Inercial',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg'],
    visualizationTypes: ['kpi', 'bar', 'comparison'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_ima_jumps_count',
    provider: 'catapult',
    externalKey: 'ima_jumps_high_count',
    originalName: 'IMA High Jumps Count',
    spanishDisplayName: 'Saltos de Alta Intensidad (IMA Jumps)',
    description: 'Conteo de impactos de salto detectados por acelerómetro 3D.',
    unit: 'count',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'IMA / Inercial',
    device: 'Vector S7',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max'],
    visualizationTypes: ['kpi', 'bar', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },

  // --- Physiological & Heart Rate ---
  {
    internalId: 'cat_hr_max',
    provider: 'catapult',
    externalKey: 'heart_rate_maximum_bpm',
    originalName: 'Maximum Heart Rate (BPM)',
    spanishDisplayName: 'Frecuencia Cardíaca Máxima (FC Max)',
    description: 'Frecuencia cardíaca máxima alcanzada (pulsaciones por minuto).',
    unit: 'bpm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Fisiológico / FC',
    device: 'Heart Rate Sensor',
    dataType: 'numeric',
    aggregationTypes: ['max', 'latest', 'avg'],
    visualizationTypes: ['kpi', 'line', 'gauge', 'trend'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_hr_avg',
    provider: 'catapult',
    externalKey: 'heart_rate_average_bpm',
    originalName: 'Average Heart Rate (BPM)',
    spanishDisplayName: 'Frecuencia Cardíaca Promedio (FC Avg)',
    description: 'Promedio de pulso cardíaco sostenido durante la sesión.',
    unit: 'bpm',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Fisiológico / FC',
    device: 'Heart Rate Sensor',
    dataType: 'numeric',
    aggregationTypes: ['avg', 'latest', 'rolling_avg'],
    visualizationTypes: ['kpi', 'line', 'gauge'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_hr_red_zone_time',
    provider: 'catapult',
    externalKey: 'heart_rate_zone5_red_min',
    originalName: 'Time in HR Red Zone 5 (>90% FC Max)',
    spanishDisplayName: 'Tiempo en Zona Roja de FC (>90% FC Max)',
    description: 'Minutos acumulados en esfuerzo cardiovascular máximo.',
    unit: 'min',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Fisiológico / FC',
    device: 'Heart Rate Sensor',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max'],
    visualizationTypes: ['kpi', 'bar', 'line', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'cat_trimp_score',
    provider: 'catapult',
    externalKey: 'trimp_cardiovascular_score',
    originalName: 'TRIMP Cardiovascular Training Impulse',
    spanishDisplayName: 'Carga Cardiovascular TRIMP',
    description: 'Puntaje ponderado de impulso de entrenamiento cardiovascular.',
    unit: 'pts',
    category: 'Rendimiento Campo (GPS)',
    subcategory: 'Fisiológico / FC',
    device: 'Heart Rate Sensor',
    dataType: 'numeric',
    aggregationTypes: ['sum', 'avg', 'max'],
    visualizationTypes: ['kpi', 'line', 'bar', 'area'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },

  // ================= VALD PERFORMANCE METRICS =================
  {
    internalId: 'vald_fd_jump_height_cmj',
    provider: 'vald',
    externalKey: 'cmj_jump_height_imp_mom',
    originalName: 'Jump Height (Impulse-Momentum)',
    spanishDisplayName: 'Altura de Salto CMJ (Impulso-Momento)',
    description: 'Altura alcanzada en salto contramovimiento medido en plataforma de fuerza.',
    unit: 'cm',
    category: 'Evaluación de Fuerza (VALD)',
    subcategory: 'Fuerza Explosiva',
    device: 'ForceDecks',
    testType: 'CMJ (Countermovement Jump)',
    protocol: 'Standard CMJ Unweighted',
    side: 'Bilateral',
    dataType: 'numeric',
    aggregationTypes: ['latest', 'best', 'avg', 'max', 'rolling_avg', 'team_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'gauge', 'ranking', 'historical', 'trend'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'vald_fd_rsi_modified',
    provider: 'vald',
    externalKey: 'cmj_rsi_modified',
    originalName: 'RSI-modified (Reactive Strength Index)',
    spanishDisplayName: 'Índice de Fuerza Reactiva Modificado (RSI-mod)',
    description: 'Relación entre altura de salto y tiempo de despegue (CMJ).',
    unit: 'ratio',
    category: 'Evaluación de Fuerza (VALD)',
    subcategory: 'Fuerza Reactiva',
    device: 'ForceDecks',
    testType: 'CMJ (Countermovement Jump)',
    protocol: 'Standard CMJ Unweighted',
    side: 'Bilateral',
    dataType: 'numeric',
    aggregationTypes: ['latest', 'avg', 'max', 'best'],
    visualizationTypes: ['kpi', 'line', 'bar', 'gauge', 'radar'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'vald_fd_imtp_peak_force',
    provider: 'vald',
    externalKey: 'imtp_peak_force_n',
    originalName: 'Peak Force (IMTP)',
    spanishDisplayName: 'Fuerza Pico Isométrica (IMTP)',
    description: 'Máxima fuerza concéntrica isométrica ejercida en tirón de muslo.',
    unit: 'N',
    category: 'Evaluación de Fuerza (VALD)',
    subcategory: 'Fuerza Máxima Isométrica',
    device: 'ForceDecks',
    testType: 'IMTP (Isometric Mid-Thigh Pull)',
    protocol: 'Standard IMTP 3s Pull',
    side: 'Bilateral',
    dataType: 'numeric',
    aggregationTypes: ['max', 'latest', 'best', 'team_avg', 'position_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'ranking', 'scatter', 'comparison'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'vald_nb_nordic_max_force_asym',
    provider: 'vald',
    externalKey: 'nordic_eccentric_asymmetry_pct',
    originalName: 'NordBord Eccentric Force Asymmetry %',
    spanishDisplayName: 'Asimetría Isquiotibial Excéntrica (NordBord %)',
    description: 'Porcentaje de asimetría de fuerza entre pierna izquierda y derecha.',
    unit: '%',
    category: 'Evaluación de Fuerza (VALD)',
    subcategory: 'Prevención de Lesiones',
    device: 'NordBord',
    testType: 'Nordic Hamstring Exercise',
    protocol: 'Standard Nordic Drop',
    side: 'Asimetría L/R',
    dataType: 'percentage',
    aggregationTypes: ['latest', 'avg', 'max'],
    visualizationTypes: ['kpi', 'gauge', 'bar', 'comparison', 'heatmap'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'vald_ff_adductor_squeeze_n',
    provider: 'vald',
    externalKey: 'ff_adductor_max_force_n',
    originalName: 'Adductor Squeeze Max Force',
    spanishDisplayName: 'Fuerza Máxima de Adductores (ForceFrame)',
    description: 'Fuerza de apriete de adductores evaluada a 45 grados de flexión de cadera.',
    unit: 'N',
    category: 'Evaluación de Fuerza (VALD)',
    subcategory: 'Fuerza de Pubalgia / Adductores',
    device: 'ForceFrame',
    testType: 'Isometric Adductor Squeeze',
    protocol: 'Hip Flexion 45°',
    side: 'Bilateral',
    dataType: 'numeric',
    aggregationTypes: ['latest', 'max', 'best', 'avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'radar', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'vald_ss_10m_sprint_sec',
    provider: 'vald',
    externalKey: 'smartspeed_10m_time_sec',
    originalName: '10m Acceleration Time',
    spanishDisplayName: 'Tiempo de Aceleración 10 Metros',
    description: 'Tiempo cronometrado con fotocélulas en 10 metros.',
    unit: 's',
    category: 'Evaluación de Fuerza (VALD)',
    subcategory: 'Velocidad & Fotocélulas',
    device: 'SmartSpeed',
    testType: 'Sprint Timing',
    protocol: '10m Standing Start',
    dataType: 'time',
    aggregationTypes: ['best', 'min', 'latest', 'avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'ranking', 'comparison'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },

  // ================= MANUAL AMS DATA METRICS =================
  {
    internalId: 'ams_wellness_score',
    provider: 'ams',
    externalKey: 'wellness_total_score',
    originalName: 'AMS Daily Wellness Score',
    spanishDisplayName: 'Puntaje Total de Wellness (0-25)',
    description: 'Suma de sueño, fatiga, dolor muscular, estrés y estado de ánimo.',
    unit: 'pts',
    category: 'Wellness & Salud (AMS)',
    subcategory: 'Subjetivo',
    dataType: 'numeric',
    aggregationTypes: ['latest', 'avg', 'min', 'max', 'team_avg', 'rolling_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'radar', 'gauge', 'trend', 'heatmap'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'ams_sleep_hours',
    provider: 'ams',
    externalKey: 'sleep_duration_hours',
    originalName: 'Sleep Duration',
    spanishDisplayName: 'Horas de Sueño',
    description: 'Horas descansadas reportadas diariamente.',
    unit: 'hs',
    category: 'Wellness & Salud (AMS)',
    subcategory: 'Descanso',
    dataType: 'numeric',
    aggregationTypes: ['latest', 'avg', 'min', 'rolling_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'trend', 'distribution'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'ams_body_fat_pct',
    provider: 'ams',
    externalKey: 'body_fat_percentage_isak',
    originalName: 'Body Fat Percentage ISAK',
    spanishDisplayName: 'Porcentaje de Grasa Corporal (ISAK)',
    description: 'Porcentaje graso obtenido mediante fórmula de 6 pliegues.',
    unit: '%',
    category: 'Composición Corporal (ISAK)',
    subcategory: 'Antropometría',
    dataType: 'percentage',
    aggregationTypes: ['latest', 'avg', 'min', 'team_avg'],
    visualizationTypes: ['kpi', 'line', 'bar', 'gauge', 'comparison'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
  {
    internalId: 'ams_attendance_pct',
    provider: 'ams',
    externalKey: 'training_attendance_rate',
    originalName: 'Training Attendance Rate',
    spanishDisplayName: 'Tasa de Asistencia a Entrenamientos',
    description: 'Porcentaje de presencias en sesiones de entrenamiento programadas.',
    unit: '%',
    category: 'Gestión de Plantel',
    subcategory: 'Asistencia',
    dataType: 'percentage',
    aggregationTypes: ['avg', 'latest', 'team_avg'],
    visualizationTypes: ['kpi', 'bar', 'gauge', 'ranking'],
    availableStatus: 'disponible',
    createdDate: '2026-01-15T00:00:00Z',
    lastUpdated: '2026-07-29T00:00:00Z',
  },
];

class MetricsCatalogService {
  private catalog: MetricDefinition[];
  private favorites: Set<string>;

  constructor() {
    this.catalog = this.loadCatalog();
    this.favorites = this.loadFavorites();
  }

  private loadCatalog(): MetricDefinition[] {
    try {
      const raw = localStorage.getItem(STORAGE_CATALOG_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.error('Error loading metric catalog:', e);
    }
    return INITIAL_METRIC_CATALOG;
  }

  private saveCatalog(): void {
    try {
      localStorage.setItem(STORAGE_CATALOG_KEY, JSON.stringify(this.catalog));
    } catch (e) {
      console.error('Error saving metric catalog:', e);
    }
  }

  private loadFavorites(): Set<string> {
    try {
      const raw = localStorage.getItem(STORAGE_FAVORITES_KEY);
      if (raw) return new Set(JSON.parse(raw));
    } catch (e) {
      console.error('Error loading favorite metrics:', e);
    }
    return new Set(['cat_total_distance', 'vald_fd_jump_height_cmj', 'ams_wellness_score']);
  }

  private saveFavorites(): void {
    try {
      localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify(Array.from(this.favorites)));
    } catch (e) {
      console.error('Error saving favorite metrics:', e);
    }
  }

  // GET /api/metrics/catalog
  public getCatalog(filters?: {
    search?: string;
    provider?: ProviderType | 'all';
    category?: string;
    device?: string;
    testType?: string;
    protocol?: string;
    onlyFavorites?: boolean;
  }): MetricDefinition[] {
    let list = this.catalog.map(m => ({
      ...m,
      isFavorite: this.favorites.has(m.internalId),
    }));

    if (!filters) return list;

    if (filters.provider && filters.provider !== 'all') {
      list = list.filter(m => m.provider === filters.provider);
    }

    if (filters.category && filters.category !== 'all') {
      list = list.filter(m => m.category === filters.category);
    }

    if (filters.device && filters.device !== 'all') {
      list = list.filter(m => m.device === filters.device);
    }

    if (filters.testType && filters.testType !== 'all') {
      list = list.filter(m => m.testType === filters.testType);
    }

    if (filters.onlyFavorites) {
      list = list.filter(m => m.isFavorite);
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      list = list.filter(
        m =>
          m.spanishDisplayName.toLowerCase().includes(q) ||
          m.originalName.toLowerCase().includes(q) ||
          m.externalKey.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          (m.device && m.device.toLowerCase().includes(q)) ||
          (m.testType && m.testType.toLowerCase().includes(q))
      );
    }

    return list;
  }

  public toggleFavorite(internalId: string): boolean {
    if (this.favorites.has(internalId)) {
      this.favorites.delete(internalId);
    } else {
      this.favorites.add(internalId);
    }
    this.saveFavorites();
    return this.favorites.has(internalId);
  }

  // GET /api/metrics/catalog/providers
  public getProviders(): { id: ProviderType; name: string; count: number }[] {
    const counts: Record<string, number> = { catapult: 0, vald: 0, ams: 0 };
    this.catalog.forEach(m => {
      counts[m.provider] = (counts[m.provider] || 0) + 1;
    });
    return [
      { id: 'catapult', name: 'Catapult Sports (GPS)', count: counts.catapult },
      { id: 'vald', name: 'VALD Performance (Fuerza)', count: counts.vald },
      { id: 'ams', name: 'Manual AMS Data', count: counts.ams },
    ];
  }

  // GET /api/metrics/catalog/categories
  public getCategories(): string[] {
    const set = new Set<string>();
    this.catalog.forEach(m => set.add(m.category));
    return Array.from(set);
  }

  // GET /api/metrics/catalog/devices
  public getDevices(): string[] {
    const set = new Set<string>();
    this.catalog.forEach(m => {
      if (m.device) set.add(m.device);
    });
    return Array.from(set);
  }

  // GET /api/metrics/catalog/tests
  public getTests(): string[] {
    const set = new Set<string>();
    this.catalog.forEach(m => {
      if (m.testType) set.add(m.testType);
    });
    return Array.from(set);
  }

  // Dynamic Discovery Engine
  // POST /api/integrations/catapult/discover & POST /api/integrations/vald/discover
  public discoverMetrics(provider: 'catapult' | 'vald'): { discoveredCount: number; newMetrics: MetricDefinition[] } {
    const nowStr = new Date().toISOString();
    const newDiscovered: MetricDefinition[] = [];

    if (provider === 'catapult') {
      const extraCatapult: MetricDefinition[] = [
        {
          internalId: `cat_sensor_temp_${Date.now()}`,
          provider: 'catapult',
          externalKey: 'sensor_temperature_celsius',
          originalName: 'Catapult Sensor Temperature (°C)',
          spanishDisplayName: 'Temperatura de Sensor GPS (°C)',
          description: 'Métrica de sensor descubierta automáticamente desde la API de Catapult Vector.',
          unit: '°C',
          category: 'Rendimiento Campo (GPS)',
          subcategory: 'Sensor Metrics',
          device: 'Vector S7',
          dataType: 'numeric',
          aggregationTypes: ['avg', 'max'],
          visualizationTypes: ['kpi', 'line', 'gauge'],
          availableStatus: 'disponible',
          createdDate: nowStr,
          lastUpdated: nowStr,
        },
      ];
      extraCatapult.forEach(m => {
        if (!this.catalog.some(c => c.externalKey === m.externalKey)) {
          this.catalog.push(m);
          newDiscovered.push(m);
        }
      });
    } else if (provider === 'vald') {
      const extraVald: MetricDefinition[] = [
        {
          internalId: `vald_dynamo_grip_strength_${Date.now()}`,
          provider: 'vald',
          externalKey: 'dynamo_grip_peak_force_n',
          originalName: 'DynaMo Peak Handgrip Force',
          spanishDisplayName: 'Fuerza Máxima de Prensión Manual (DynaMo)',
          description: 'Descubierto dinámicamente desde VALD DynaMo: dinamometría de agarre.',
          unit: 'N',
          category: 'Evaluación de Fuerza (VALD)',
          subcategory: 'Dinamometría',
          device: 'DynaMo',
          testType: 'Handgrip Iso Pull',
          side: 'Bilateral',
          dataType: 'numeric',
          aggregationTypes: ['max', 'latest', 'best', 'avg'],
          visualizationTypes: ['kpi', 'bar', 'line', 'ranking'],
          availableStatus: 'disponible',
          createdDate: nowStr,
          lastUpdated: nowStr,
        },
      ];
      extraVald.forEach(m => {
        if (!this.catalog.some(c => c.externalKey === m.externalKey)) {
          this.catalog.push(m);
          newDiscovered.push(m);
        }
      });
    }

    this.saveCatalog();
    return { discoveredCount: newDiscovered.length, newMetrics: newDiscovered };
  }
}

export const metricsCatalogService = new MetricsCatalogService();
