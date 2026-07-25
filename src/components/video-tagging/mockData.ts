import type { Player, Match, TagButtonGroup, TagButton } from './types';

export const MOCK_PLAYERS: Player[] = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
  { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar' },
  { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante' },
  { id: '99999999-1111-1111-1111-111111111111', full_name: 'Mateo Rossi', sport: 'rugby', position: 'Medio Scrum' },
  { id: 'aaaaaaaa-1111-1111-1111-111111111111', full_name: 'Sofía Bianchi', sport: 'hockey', position: 'Arquera' },
];

export const DEFAULT_RUGBY_TEMPLATE_ID = 'rugby-default-template-id';
export const DEFAULT_HOCKEY_TEMPLATE_ID = 'hockey-default-template-id';

export const INITIAL_MOCK_MATCHES: Match[] = [
  {
    id: 'match-rugby-1',
    organization_id: '11111111-1111-1111-1111-111111111111',
    team_id: '33333333-3333-3333-3333-333333333333', // Plantel Superior Rugby
    opponent: 'Club Newman',
    date: '2026-06-15',
    competition: 'URBA Top 12',
    youtube_video_url: 'https://www.youtube.com/watch?v=vVj2S481308',
    youtube_video_id: 'vVj2S481308'
  },
  {
    id: 'match-hockey-1',
    organization_id: '11111111-1111-1111-1111-111111111111',
    team_id: '55555555-5555-5555-5555-555555555555', // Primera Damas Hockey
    opponent: 'San Fernando',
    date: '2026-06-20',
    competition: 'Torneo Metropolitano',
    youtube_video_url: 'https://www.youtube.com/watch?v=kYJvGk_V7iY',
    youtube_video_id: 'kYJvGk_V7iY'
  }
];

export const PRESETS_COLORS = [
  { name: 'Red', hex: '#ef4444' },
  { name: 'Green', hex: '#10b981' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Purple', hex: '#8b5cf6' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Rose', hex: '#f43f5e' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Slate', hex: '#64748b' }
];

export const getMockButtonGroups = (): TagButtonGroup[] => [
  // Rugby Default Groups
  { id: 'rbg-setpieces', template_id: DEFAULT_RUGBY_TEMPLATE_ID, name: 'Formaciones Fijas', order_index: 0 },
  { id: 'rbg-attack', template_id: DEFAULT_RUGBY_TEMPLATE_ID, name: 'Ataque', order_index: 1 },
  { id: 'rbg-defense', template_id: DEFAULT_RUGBY_TEMPLATE_ID, name: 'Defensa', order_index: 2 },
  { id: 'rbg-discipline', template_id: DEFAULT_RUGBY_TEMPLATE_ID, name: 'Disciplina & Tarjetas', order_index: 3 },
  { id: 'rbg-labels', template_id: DEFAULT_RUGBY_TEMPLATE_ID, name: 'Etiquetas & Metadatos', order_index: 4 },
  { id: 'rbg-players', template_id: DEFAULT_RUGBY_TEMPLATE_ID, name: 'Jugadores (Rápido)', order_index: 5 },
  { id: 'rbg-zones', template_id: DEFAULT_RUGBY_TEMPLATE_ID, name: 'Zonas & Equipos', order_index: 6 },
  // Hockey Default Groups
  { id: 'hkg-setpieces', template_id: DEFAULT_HOCKEY_TEMPLATE_ID, name: 'Jugadas Fijas', order_index: 0 },
  { id: 'hkg-attack', template_id: DEFAULT_HOCKEY_TEMPLATE_ID, name: 'Entradas al Círculo', order_index: 1 },
  { id: 'hkg-defense', template_id: DEFAULT_HOCKEY_TEMPLATE_ID, name: 'Defensa', order_index: 2 }
];

export const getMockButtons = (): TagButton[] => [
  // Rugby Default Buttons
  {
    id: 'rbb-scrum', group_id: 'rbg-setpieces', name: 'Scrum Ganado', action_type: 'setpiece',
    stat_category: 'scrum', stat_value: 'positive', result_type: 'success', requires_player: false,
    requires_team: true, keyboard_shortcut: 's', color: '#8b5cf6', clip_start_offset: 10, clip_end_offset: 15, order_index: 0,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Scrums', timeline_lane_order: 1, timeline_marker_style: 'standard'
  },
  {
    id: 'rbb-lineout', group_id: 'rbg-setpieces', name: 'Lineout Ganado', action_type: 'setpiece',
    stat_category: 'lineout', stat_value: 'positive', result_type: 'success', requires_player: true,
    requires_team: true, keyboard_shortcut: 'l', color: '#a78bfa', clip_start_offset: 8, clip_end_offset: 12, order_index: 1,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Lineouts', timeline_lane_order: 2, timeline_marker_style: 'circle'
  },
  {
    id: 'rbb-tacklep', group_id: 'rbg-defense', name: 'Tackle Dominante', action_type: 'defense',
    stat_category: 'tackle', stat_value: 'positive', result_type: 'success', requires_player: true,
    requires_team: false, keyboard_shortcut: 't', color: '#10b981', clip_start_offset: 5, clip_end_offset: 5, order_index: 0,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Tackles', timeline_lane_order: 3, timeline_marker_style: 'square'
  },
  {
    id: 'rbb-tacklen', group_id: 'rbg-defense', name: 'Tackle Errado', action_type: 'defense',
    stat_category: 'tackle', stat_value: 'negative', result_type: 'fail', requires_player: true,
    requires_team: false, keyboard_shortcut: 'y', color: '#ef4444', clip_start_offset: 5, clip_end_offset: 5, order_index: 1,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Tackles', timeline_lane_order: 3, timeline_marker_style: 'square'
  },
  {
    id: 'rbb-carry', group_id: 'rbg-attack', name: 'Portador al Contacto', action_type: 'attack',
    stat_category: 'carry', stat_value: 'neutral', result_type: 'success', requires_player: true,
    requires_team: false, keyboard_shortcut: 'c', color: '#3b82f6', clip_start_offset: 5, clip_end_offset: 5, order_index: 0,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Portadores', timeline_lane_order: 4, timeline_marker_style: 'standard'
  },
  {
    id: 'rbb-ballinplay', group_id: 'rbg-attack', name: 'Ball in Play', action_type: 'state',
    stat_category: 'playtime', stat_value: 'neutral', result_type: 'neutral', requires_player: false,
    requires_team: false, keyboard_shortcut: 'b', color: '#10b981', clip_start_offset: 0, clip_end_offset: 0, order_index: 2,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Pelota en Juego', timeline_lane_order: 6, timeline_marker_style: 'standard'
  },
  {
    id: 'rbb-kick', group_id: 'rbg-attack', name: 'Patada en Juego', action_type: 'attack',
    stat_category: 'kick', stat_value: 'neutral', result_type: 'neutral', requires_player: true,
    requires_team: false, keyboard_shortcut: 'k', color: '#f59e0b', clip_start_offset: 6, clip_end_offset: 8, order_index: 3,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Patadas', timeline_lane_order: 5, timeline_marker_style: 'dashed'
  },
  {
    id: 'rbb-penalty', group_id: 'rbg-discipline', name: 'Penal Cometido', action_type: 'discipline',
    stat_category: 'penalty', stat_value: 'negative', result_type: 'fail', requires_player: true,
    requires_team: true, keyboard_shortcut: 'p', color: '#dc2626', clip_start_offset: 7, clip_end_offset: 10, order_index: 0,
    button_type: 'event', show_as_timeline_lane: true, timeline_lane_name: 'Penales', timeline_lane_order: 6, timeline_marker_style: 'dashed'
  },
  // Sportscode Additions: Label buttons
  {
    id: 'rbb-lbl-kick-touch', group_id: 'rbg-labels', name: 'Al Touch', action_type: 'label',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: '1', color: '#3b82f6', clip_start_offset: 0, clip_end_offset: 0, order_index: 0,
    button_type: 'label', label_group: 'Tipo de Patada', label_value: 'Al Touch', label_behavior: 'apply_to_selected_event'
  },
  {
    id: 'rbb-lbl-kick-garry', group_id: 'rbg-labels', name: 'Up & Under', action_type: 'label',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: '2', color: '#3b82f6', clip_start_offset: 0, clip_end_offset: 0, order_index: 1,
    button_type: 'label', label_group: 'Tipo de Patada', label_value: 'Garryowen', label_behavior: 'apply_to_selected_event'
  },
  {
    id: 'rbb-lbl-scrum-reset', group_id: 'rbg-labels', name: 'Reset', action_type: 'label',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: '3', color: '#8b5cf6', clip_start_offset: 0, clip_end_offset: 0, order_index: 2,
    button_type: 'label', label_group: 'Scrum Info', label_value: 'Reset', label_behavior: 'apply_to_selected_event'
  },
  {
    id: 'rbb-lbl-scrum-penalty', group_id: 'rbg-labels', name: 'Penal Scrum', action_type: 'label',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: '4', color: '#8b5cf6', clip_start_offset: 0, clip_end_offset: 0, order_index: 3,
    button_type: 'label', label_group: 'Scrum Info', label_value: 'Penal Obtenido', label_behavior: 'apply_to_selected_event'
  },
  // Athlete tagging shortcuts
  {
    id: 'rbb-ath-doe', group_id: 'rbg-players', name: 'John Doe (Atleta)', action_type: 'player',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: 'q', color: '#ec4899', clip_start_offset: 0, clip_end_offset: 0, order_index: 0,
    button_type: 'player'
  },
  {
    id: 'rbb-ath-gomez', group_id: 'rbg-players', name: 'Santiago Gomez (Atleta)', action_type: 'player',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: 'w', color: '#ec4899', clip_start_offset: 0, clip_end_offset: 0, order_index: 1,
    button_type: 'player'
  },
  // Field Zones shortcuts
  {
    id: 'rbb-zone-22us', group_id: 'rbg-zones', name: 'Propias 22m', action_type: 'zone',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: 'u', color: '#f97316', clip_start_offset: 0, clip_end_offset: 0, order_index: 0,
    button_type: 'zone'
  },
  {
    id: 'rbb-zone-mid', group_id: 'rbg-zones', name: 'Mitad de Cancha', action_type: 'zone',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: 'm', color: '#f97316', clip_start_offset: 0, clip_end_offset: 0, order_index: 1,
    button_type: 'zone'
  },
  {
    id: 'rbb-zone-22them', group_id: 'rbg-zones', name: '22m Rivales', action_type: 'zone',
    stat_category: '', stat_value: '', result_type: '', requires_player: false,
    requires_team: false, keyboard_shortcut: 'x', color: '#f97316', clip_start_offset: 0, clip_end_offset: 0, order_index: 2,
    button_type: 'zone'
  },

  // Hockey Default Buttons
  {
    id: 'hkb-pc', group_id: 'hkg-setpieces', name: 'Córner Corto', action_type: 'setpiece',
    stat_category: 'pc', stat_value: 'neutral', result_type: 'neutral', requires_player: false,
    requires_team: true, keyboard_shortcut: 'c', color: '#8b5cf6', clip_start_offset: 15, clip_end_offset: 20, order_index: 0
  },
  {
    id: 'hkb-shotp', group_id: 'hkg-attack', name: 'Gol a Favor', action_type: 'attack',
    stat_category: 'shot', stat_value: 'positive', result_type: 'success', requires_player: true,
    requires_team: true, keyboard_shortcut: 'g', color: '#10b981', clip_start_offset: 8, clip_end_offset: 7, order_index: 0
  },
  {
    id: 'hkb-shotn', group_id: 'hkg-attack', name: 'Tiro Atajado/Afuera', action_type: 'attack',
    stat_category: 'shot', stat_value: 'negative', result_type: 'fail', requires_player: true,
    requires_team: true, keyboard_shortcut: 's', color: '#f87171', clip_start_offset: 6, clip_end_offset: 6, order_index: 1
  },
  {
    id: 'hkb-pass', group_id: 'hkg-attack', name: 'Entrada al Círculo', action_type: 'attack',
    stat_category: 'entry', stat_value: 'positive', result_type: 'success', requires_player: true,
    requires_team: false, keyboard_shortcut: 'e', color: '#3b82f6', clip_start_offset: 5, clip_end_offset: 5, order_index: 2
  },
  {
    id: 'hkb-tackle', group_id: 'hkg-defense', name: 'Tackle Positivo', action_type: 'defense',
    stat_category: 'tackle', stat_value: 'positive', result_type: 'success', requires_player: true,
    requires_team: false, keyboard_shortcut: 't', color: '#34d399', clip_start_offset: 4, clip_end_offset: 4, order_index: 0
  },
  {
    id: 'hkb-intercept', group_id: 'hkg-defense', name: 'Intercepción', action_type: 'defense',
    stat_category: 'turnover', stat_value: 'positive', result_type: 'success', requires_player: true,
    requires_team: false, keyboard_shortcut: 'i', color: '#06b6d4', clip_start_offset: 5, clip_end_offset: 5, order_index: 1
  }
];
