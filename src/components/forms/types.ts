export interface FormFieldDefinition {
  id: string;             // clave única, ej: "sleepHours"
  label: string;          // Etiqueta, ej: "Horas de Sueño"
  type: 'number' | 'likert' | 'text' | 'select' | 'boolean' | 'date' | 'signature' | 'file' | 'calculation';
  required: boolean;
  options?: string[];     // Opciones para selects y Likerts
  min?: number;
  max?: number;
  step?: number;
  thresholds?: {          // Reglas de alerta
    warning_operator?: '<' | '>' | '==' | '<=' | '>=';
    warning_value?: any;
    message?: string;
  };
  formula?: string;
  calculationType?: 'number' | 'string' | 'duration' | 'option';
}

export interface FormTemplate {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  sport: 'rugby' | 'hockey' | null;
  fields: FormFieldDefinition[];
  permissions: {
    view_roles: string[];
    write_roles: string[];
  };
  version: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface FormResponse {
  id: string;
  template_id: string;
  player_id: string;
  submitted_by: string | null;
  timestamp: string;
  values: Record<string, any>;
  template_version: number;
  created_at: string;
  // UI Helpers (decoraciones de nombres de jugadores y remitentes)
  player_name?: string;
  submitter_name?: string;
}

export interface PlayerRtpStatus {
  id: string;
  player_id: string;
  current_stage: number;
  checklist: Record<string, any>;
  approved_by: string | null;
  updated_at: string;
  player_name?: string;
}

export interface AlertLog {
  id: string;
  organization_id: string;
  player_id: string;
  response_id: string;
  message: string;
  resolved: boolean;
  created_at: string;
  player_name?: string;
}
