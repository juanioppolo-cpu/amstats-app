export interface Match {
  id: string;
  organization_id: string;
  team_id: string;
  opponent: string;
  date: string;
  competition: string;
  youtube_video_url: string;
  youtube_video_id: string;
  video_start_offset?: number;
  first_half_end_offset?: number;
  second_half_start_offset?: number;
  second_half_end_offset?: number;
  ronda?: string;
  resultado?: 'Ganado' | 'Perdido';
}

export interface GameSequence {
  id: string;
  match_id: string;
  seq_number: number;
  duration_seconds: number;
  created_at?: string;
}

export interface TaggingTemplate {
  id: string;
  club_id: string;
  team_id: string | null;
  name: string;
  sport: 'rugby' | 'hockey';
  is_default: boolean;
}

export interface TagButtonGroup {
  id: string;
  template_id: string;
  name: string;
  order_index: number;
}

export interface TagButton {
  id: string;
  group_id: string;
  name: string;
  action_type: string;
  stat_category: string;
  stat_value: string; // e.g. "positive", "negative", "neutral"
  result_type: string; // e.g. "success", "fail"
  requires_player: boolean;
  requires_team: boolean;
  keyboard_shortcut: string;
  color: string;
  clip_start_offset: number;
  clip_end_offset: number;
  order_index: number;
  // Sportscode additions
  button_type?: 'event' | 'label' | 'player' | 'team' | 'zone';
  requires_result?: boolean;
  label_group?: string;
  label_value?: string;
  label_behavior?: 'apply_to_selected_event' | 'apply_to_next_event';
  show_as_timeline_lane?: boolean;
  timeline_lane_name?: string;
  timeline_lane_order?: number;
  timeline_marker_style?: string;
}

export interface VideoEvent {
  id: string;
  match_id: string;
  youtube_video_id: string;
  timestamp_seconds: number;
  clip_start_seconds: number;
  clip_end_seconds: number;
  player_id: string | null;
  team_id: string | null; // references teams(id)
  button_id: string | null;
  action_type: string;
  stat_category: string;
  stat_value: string;
  result: string;
  notes: string;
  created_by: string | null;
  created_at: string;
  // Sportscode additions
  zone?: string;
  zone_coords?: string; // "x,y" percentage pair e.g. "45.2,68.1"
  labels?: Array<{ label_group: string; label_value: string }>;
  // UI Helpers
  player_name?: string;
  team_name?: string;
}

export interface Player {
  id: string;
  full_name: string;
  sport: 'rugby' | 'hockey';
  position: string;
}
