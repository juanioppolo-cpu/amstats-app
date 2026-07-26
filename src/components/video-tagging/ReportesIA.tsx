import { useMemo, useState } from 'react';
import {
  FileText, TrendingUp, ShieldCheck, AlertTriangle,
  Video, User, Users, Lightbulb, Sparkles,
  Clock, Target, Activity, BarChart2, ChevronRight,
  Download, RefreshCw
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  LineChart, Line, CartesianGrid, PieChart, Pie, Cell
} from 'recharts';
import { getGenerativeModel } from 'firebase/ai';
import { aiInstance, isFirebaseConfigured } from '@/legacy/lib/firebaseClient';
import { toast } from 'sonner';

// ─── Types ───────────────────────────────────────────────────────────────────

interface VideoEvent {
  id: string;
  match_id: string;
  youtube_video_id: string;
  timestamp_seconds: number;
  clip_start_seconds: number;
  clip_end_seconds: number;
  player_id: string | null;
  team_id: string | null;
  button_id: string | null;
  action_type: string;
  stat_category: string;
  stat_value: string;
  result: string;
  notes: string;
  created_by: string | null;
  created_at: string;
  zone?: string;
  zone_coords?: string;
  labels?: Array<{ label_group: string; label_value: string }>;
  player_name?: string;
  team_name?: string;
}

interface TagButton {
  id: string;
  group_id: string;
  name: string;
  action_type: string;
  stat_category: string;
  stat_value: string;
  result_type: string;
  requires_player: boolean;
  requires_team: boolean;
  keyboard_shortcut: string;
  color: string;
  clip_start_offset: number;
  clip_end_offset: number;
  order_index: number;
  button_type?: string;
  timeline_lane_name?: string;
}

interface Player {
  id: string;
  full_name: string;
  sport: string;
  position: string;
}

interface Match {
  id: string;
  opponent: string;
  date: string;
  competition: string;
  youtube_video_url: string;
  youtube_video_id: string;
  video_start_offset?: number;
}

export interface AIReportContent {
  narrativa: string;
  fortalezas: Array<{ titulo: string; detalle: string }>;
  debilidades: Array<{ titulo: string; detalle: string }>;
  recomendacionesStaff: Array<{ tipo: 'mejora' | 'refuerzo' | 'atencion'; titulo: string; detalle: string }>;
}

interface ReportesIAProps {
  events: VideoEvent[];
  buttons: TagButton[];
  players: Player[];
  activeMatch: Match | undefined;
  teamLabel?: string;
  activeSport?: 'rugby' | 'hockey';
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

const CHART_COLORS = ['#3b82f6','#10b981','#f59e0b','#ef4444','#a78bfa','#06b6d4','#fb7185','#34d399'];

// ─── Sub-panel: Resumen ───────────────────────────────────────────────────────

function PanelResumen({ events, buttons, activeMatch, teamLabel, aiReport }: {
  events: VideoEvent[]; buttons: TagButton[]; activeMatch?: Match; teamLabel?: string; aiReport?: AIReportContent | null;
}) {
  const totalEvents = events.length;
  const positiveEvents = events.filter(e => e.stat_value === 'positive').length;
  const negativeEvents = events.filter(e => e.stat_value === 'negative').length;
  const effectivity = totalEvents > 0 ? Math.round((positiveEvents / totalEvents) * 100) : 0;

  const byCategory = useMemo(() => {
    const map: Record<string, number> = {};
    events.forEach(e => { map[e.stat_category] = (map[e.stat_category] || 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [events]);

  const firstHalf = events.filter(e => e.timestamp_seconds < 2400).length;
  const secondHalf = events.filter(e => e.timestamp_seconds >= 2400).length;

  const statBox = (label: string, value: string | number, color: string, sub?: string) => (
    <div style={{
      background: `linear-gradient(135deg, ${color}15, rgba(30,41,59,0.6))`,
      border: `1px solid ${color}30`,
      borderRadius: '16px', padding: '1.25rem 1.5rem',
      display: 'flex', flexDirection: 'column', gap: '0.25rem',
    }}>
      <div style={{ fontSize: '2rem', fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: '0.8rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</div>
      {sub && <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{sub}</div>}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* AI Narrative */}
      {aiReport && (
        <div style={{
          background: 'linear-gradient(135deg, rgba(167,139,250,0.12), rgba(56,189,248,0.06))',
          border: '1px solid rgba(167,139,250,0.25)', borderRadius: '16px', padding: '1.5rem',
          boxShadow: '0 8px 32px rgba(167,139,250,0.05)', position: 'relative', overflow: 'hidden'
        }}>
          <div style={{
            position: 'absolute', top: '-50px', right: '-50px', width: '150px', height: '150px',
            background: 'radial-gradient(circle, rgba(167,139,250,0.25) 0%, transparent 70%)',
            pointerEvents: 'none'
          }} />
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <Sparkles size={16} color="#a78bfa" />
            <span style={{ fontWeight: 800, color: '#a78bfa', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
              Análisis Táctico de IA
            </span>
          </div>
          <p style={{ margin: 0, color: '#e2e8f0', lineHeight: 1.7, fontSize: '0.95rem', fontWeight: 500 }}>
            {aiReport.narrativa}
          </p>
        </div>
      )}

      {/* Narrative */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(59,130,246,0.08), rgba(139,92,246,0.05))',
        border: '1px solid rgba(59,130,246,0.2)', borderRadius: '16px', padding: '1.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
          <FileText size={16} color="#3b82f6" />
          <span style={{ fontWeight: 700, color: '#3b82f6', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Resumen Narrativo
          </span>
        </div>
        <p style={{ margin: 0, color: '#cbd5e1', lineHeight: 1.7, fontSize: '0.95rem' }}>
          {totalEvents === 0
            ? 'No hay eventos registrados en este partido. Comenzá a etiquetar acciones con la botonera para generar el análisis automático.'
            : `El partido ${activeMatch ? `vs ${activeMatch.opponent}` : ''} registró un total de ${totalEvents} acciones etiquetadas${activeMatch ? ` en ${activeMatch.competition}` : ''}. 
               ${teamLabel || 'El equipo'} mostró una efectividad del ${effectivity}% (${positiveEvents} acciones positivas vs ${negativeEvents} negativas). 
               La acción más frecuente fue "${byCategory[0]?.[0] || 'N/A'}" con ${byCategory[0]?.[1] || 0} registros. 
               La distribución temporal indicó ${firstHalf} acciones en el primer tiempo y ${secondHalf} en el segundo.`
          }
        </p>
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '1rem' }}>
        {statBox('Total Acciones', totalEvents, '#3b82f6')}
        {statBox('Acciones Positivas', positiveEvents, '#10b981', `${effectivity}% efectividad`)}
        {statBox('Acciones Negativas', negativeEvents, '#ef4444')}
        {statBox('1er Tiempo', firstHalf, '#a78bfa', `${totalEvents > 0 ? Math.round(firstHalf / totalEvents * 100) : 0}% del total`)}
        {statBox('2do Tiempo', secondHalf, '#f59e0b', `${totalEvents > 0 ? Math.round(secondHalf / totalEvents * 100) : 0}% del total`)}
      </div>

      {/* Top categories */}
      {byCategory.length > 0 && (
        <div>
          <h4 style={{ margin: '0 0 0.75rem', fontSize: '0.85rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Categorías Más Frecuentes
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {byCategory.map(([cat, count], i) => (
              <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <span style={{ width: '20px', fontSize: '0.75rem', color: '#475569', textAlign: 'right' }}>#{i + 1}</span>
                <div style={{ flex: 1, background: 'rgba(255,255,255,0.04)', borderRadius: '6px', overflow: 'hidden', height: '28px', position: 'relative' }}>
                  <div style={{
                    height: '100%', width: `${Math.round((count / (byCategory[0]?.[1] || 1)) * 100)}%`,
                    background: `linear-gradient(90deg, ${CHART_COLORS[i]}30, ${CHART_COLORS[i]}15)`,
                    borderRight: `2px solid ${CHART_COLORS[i]}`,
                    transition: 'width 0.6s ease',
                  }} />
                  <span style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', fontSize: '0.82rem', fontWeight: 600, color: '#f1f5f9' }}>
                    {cat}
                  </span>
                </div>
                <span style={{ width: '30px', textAlign: 'right', fontWeight: 700, color: CHART_COLORS[i], fontSize: '0.9rem' }}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-panel: Tendencias ────────────────────────────────────────────────────

function PanelTendencias({ events }: { events: VideoEvent[] }) {
  const timelineData = useMemo(() => {
    const buckets: Record<number, number> = {};
    events.forEach(e => {
      const bucket = Math.floor(e.timestamp_seconds / 300) * 5; // 5-min buckets
      buckets[bucket] = (buckets[bucket] || 0) + 1;
    });
    return Object.entries(buckets)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([min, count]) => ({ min: `${min}′`, count }));
  }, [events]);

  const byActionType = useMemo(() => {
    const map: Record<string, { pos: number; neg: number; neu: number }> = {};
    events.forEach(e => {
      if (!map[e.action_type]) map[e.action_type] = { pos: 0, neg: 0, neu: 0 };
      if (e.stat_value === 'positive') map[e.action_type].pos++;
      else if (e.stat_value === 'negative') map[e.action_type].neg++;
      else map[e.action_type].neu++;
    });
    return Object.entries(map).map(([action, v]) => ({
      action,
      Positivo: v.pos,
      Negativo: v.neg,
      Neutral: v.neu,
    }));
  }, [events]);

  if (events.length === 0) return <EmptyState text="Etiquetá acciones en el partido para ver tendencias temporales." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      <div>
        <h4 style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Densidad de Acciones por Minuto
        </h4>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={timelineData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="min" tick={{ fill: '#64748b', fontSize: 11 }} />
            <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
            <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#f1f5f9' }} />
            <Bar dataKey="count" name="Acciones" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {byActionType.length > 0 && (
        <div>
          <h4 style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Distribución por Tipo de Acción
          </h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byActionType} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="action" tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#f1f5f9' }} />
              <Bar dataKey="Positivo" stackId="a" fill="#10b981" />
              <Bar dataKey="Negativo" stackId="a" fill="#ef4444" />
              <Bar dataKey="Neutral" stackId="a" fill="#64748b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

// ─── Sub-panel: Fortalezas ────────────────────────────────────────────────────

function PanelFortalezas({ events, buttons, aiReport }: { events: VideoEvent[]; buttons: TagButton[]; aiReport?: AIReportContent | null; }) {
  const fortalezas = useMemo(() => {
    const map: Record<string, { total: number; pos: number; btn?: TagButton }> = {};
    events.forEach(e => {
      const btn = buttons.find(b => b.id === e.button_id);
      const key = e.stat_category || e.action_type;
      if (!map[key]) map[key] = { total: 0, pos: 0, btn };
      map[key].total++;
      if (e.stat_value === 'positive') map[key].pos++;
    });
    return Object.entries(map)
      .map(([k, v]) => ({ category: k, ...v, rate: v.total > 0 ? Math.round((v.pos / v.total) * 100) : 0 }))
      .filter(f => f.rate >= 50 && f.total >= 2)
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 5);
  }, [events, buttons]);

  const hasAiStrengths = aiReport && aiReport.fortalezas && aiReport.fortalezas.length > 0;

  if (!hasAiStrengths && fortalezas.length === 0) return <EmptyState text="No hay suficientes datos positivos para identificar fortalezas. Etiquetá más acciones." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {hasAiStrengths ? (
        <>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>
            Fortalezas tácticas principales detectadas por la Inteligencia Artificial:
          </p>
          {aiReport.fortalezas.map((f, i) => (
            <div key={i} style={{
              background: 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(30,41,59,0.6))',
              border: '1px solid rgba(16,185,129,0.2)', borderRadius: '14px', padding: '1.25rem 1.5rem',
            }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: '#f1f5f9' }}>{f.titulo}</div>
              <div style={{ fontSize: '0.88rem', color: '#94a3b8', marginTop: '0.4rem', lineHeight: 1.6 }}>
                {f.detalle}
              </div>
            </div>
          ))}
        </>
      ) : (
        <>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>
            Categorías con mayor efectividad (≥50% de acciones positivas, mínimo 2 registros).
          </p>
          {fortalezas.map((f, i) => (
            <div key={f.category} style={{
              background: 'linear-gradient(135deg, rgba(16,185,129,0.08), rgba(30,41,59,0.6))',
              border: '1px solid rgba(16,185,129,0.2)', borderRadius: '14px', padding: '1.25rem 1.5rem',
              display: 'flex', alignItems: 'center', gap: '1.25rem',
            }}>
              <div style={{
                width: '40px', height: '40px', borderRadius: '12px',
                background: `linear-gradient(135deg, ${CHART_COLORS[i]}30, ${CHART_COLORS[i]}10)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 800, fontSize: '1.1rem', color: CHART_COLORS[i], flexShrink: 0,
              }}>
                {i + 1}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: '#f1f5f9', textTransform: 'capitalize' }}>{f.category}</div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                  {f.pos} positivas de {f.total} totales
                </div>
                <div style={{ marginTop: '0.5rem', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${f.rate}%`, background: 'linear-gradient(90deg, #10b981, #34d399)', borderRadius: '3px', transition: 'width 0.8s ease' }} />
                </div>
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981', minWidth: '52px', textAlign: 'right' }}>
                {f.rate}%
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ─── Sub-panel: Debilidades ───────────────────────────────────────────────────

function PanelDebilidades({ events, aiReport }: { events: VideoEvent[]; aiReport?: AIReportContent | null; }) {
  const debilidades = useMemo(() => {
    const map: Record<string, { total: number; neg: number }> = {};
    events.forEach(e => {
      const key = e.stat_category || e.action_type;
      if (!map[key]) map[key] = { total: 0, neg: 0 };
      map[key].total++;
      if (e.stat_value === 'negative') map[key].neg++;
    });
    return Object.entries(map)
      .map(([k, v]) => ({ category: k, ...v, rate: v.total > 0 ? Math.round((v.neg / v.total) * 100) : 0 }))
      .filter(f => f.rate >= 30 && f.neg >= 1)
      .sort((a, b) => b.rate - a.rate)
      .slice(0, 5);
  }, [events]);

  const hasAiWeaknesses = aiReport && aiReport.debilidades && aiReport.debilidades.length > 0;

  if (!hasAiWeaknesses && debilidades.length === 0) return <EmptyState text="No se detectaron debilidades significativas. ¡Buen trabajo o faltan datos!" />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {hasAiWeaknesses ? (
        <>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>
            Debilidades tácticas principales detectadas por la Inteligencia Artificial:
          </p>
          {aiReport.debilidades.map((d, i) => (
            <div key={i} style={{
              background: 'linear-gradient(135deg, rgba(239,68,68,0.08), rgba(30,41,59,0.6))',
              border: '1px solid rgba(239,68,68,0.2)', borderRadius: '14px', padding: '1.25rem 1.5rem',
            }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: '#f1f5f9' }}>{d.titulo}</div>
              <div style={{ fontSize: '0.88rem', color: '#94a3b8', marginTop: '0.4rem', lineHeight: 1.6 }}>
                {d.detalle}
              </div>
            </div>
          ))}
        </>
      ) : (
        <>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>
            Categorías con mayor proporción de acciones negativas (≥30%, mínimo 1 registro negativo).
          </p>
          {debilidades.map((d, i) => (
            <div key={d.category} style={{
              background: 'linear-gradient(135deg, rgba(248,113,113,0.08), rgba(30,41,59,0.6))',
              border: '1px solid rgba(248,113,113,0.2)', borderRadius: '14px', padding: '1.25rem 1.5rem',
              display: 'flex', alignItems: 'center', gap: '1.25rem',
            }}>
              <AlertTriangle size={20} color="#ef4444" style={{ flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: '#f1f5f9', textTransform: 'capitalize' }}>{d.category}</div>
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                  {d.neg} negativas de {d.total} totales
                </div>
                <div style={{ marginTop: '0.5rem', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${d.rate}%`, background: 'linear-gradient(90deg, #ef4444, #f87171)', borderRadius: '3px', transition: 'width 0.8s ease' }} />
                </div>
              </div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#ef4444', minWidth: '52px', textAlign: 'right' }}>
                {d.rate}%
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

// ─── Sub-panel: Clips Destacados ─────────────────────────────────────────────

function PanelClips({ events, buttons, onSeek }: { events: VideoEvent[]; buttons: TagButton[]; onSeek?: (t: number) => void }) {
  const clips = useMemo(() => {
    return [...events]
      .sort((a, b) => {
        // Prioritize: has notes > positive result > first occurrence
        const aScore = (a.notes ? 2 : 0) + (a.stat_value === 'positive' ? 1 : 0);
        const bScore = (b.notes ? 2 : 0) + (b.stat_value === 'positive' ? 1 : 0);
        return bScore - aScore;
      })
      .slice(0, 10);
  }, [events]);

  if (clips.length === 0) return <EmptyState text="Etiquetá acciones en el partido para ver los clips destacados." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {clips.map((ev, i) => {
        const btn = buttons.find(b => b.id === ev.button_id);
        const color = btn?.color || '#3b82f6';
        return (
          <div key={ev.id} style={{
            background: 'rgba(30,41,59,0.6)', border: '1px solid rgba(255,255,255,0.06)',
            borderLeft: `3px solid ${color}`, borderRadius: '12px',
            padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', gap: '1rem',
            cursor: onSeek ? 'pointer' : 'default', transition: 'background 0.15s',
          }}
          onClick={() => onSeek?.(ev.timestamp_seconds)}
          onMouseEnter={e => { if (onSeek) (e.currentTarget as HTMLElement).style.background = 'rgba(30,41,59,0.9)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(30,41,59,0.6)'; }}
          >
            <div style={{
              width: '36px', height: '36px', borderRadius: '10px',
              background: `${color}20`, border: `1px solid ${color}40`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontWeight: 800, fontSize: '0.85rem', color, flexShrink: 0,
            }}>
              {i + 1}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#f1f5f9', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>{btn?.name || ev.action_type}</span>
                {ev.player_name && (
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 400 }}>— {ev.player_name}</span>
                )}
              </div>
              {ev.notes && <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ev.notes}</div>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
              <Clock size={12} color="#64748b" />
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#94a3b8' }}>{formatTime(ev.timestamp_seconds)}</span>
              {onSeek && <ChevronRight size={14} color="#475569" />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Sub-panel: Por Jugador ───────────────────────────────────────────────────

function PanelPorJugador({ events, players, buttons }: { events: VideoEvent[]; players: Player[]; buttons: TagButton[] }) {
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);

  const playerStats = useMemo(() => {
    const map: Record<string, { total: number; pos: number; neg: number; categories: Record<string, number>; name: string }> = {};
    events.forEach(e => {
      if (!e.player_id) return;
      if (!map[e.player_id]) {
        const p = players.find(pl => pl.id === e.player_id);
        map[e.player_id] = { total: 0, pos: 0, neg: 0, categories: {}, name: p?.full_name || e.player_name || 'Jugador' };
      }
      map[e.player_id].total++;
      if (e.stat_value === 'positive') map[e.player_id].pos++;
      if (e.stat_value === 'negative') map[e.player_id].neg++;
      const cat = e.stat_category || e.action_type;
      map[e.player_id].categories[cat] = (map[e.player_id].categories[cat] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1].total - a[1].total);
  }, [events, players]);

  if (playerStats.length === 0) return <EmptyState text="No hay eventos con jugadores asignados. Etiquetá acciones con jugador para ver el informe individual." />;

  const selected = selectedPlayer ? playerStats.find(([id]) => id === selectedPlayer) : null;

  return (
    <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
      {/* Player list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', minWidth: '200px', flex: '0 0 auto' }}>
        {playerStats.map(([id, stats]) => {
          const rate = stats.total > 0 ? Math.round((stats.pos / stats.total) * 100) : 0;
          const isSelected = selectedPlayer === id;
          return (
            <button key={id} onClick={() => setSelectedPlayer(isSelected ? null : id)}
              style={{
                background: isSelected ? 'rgba(59,130,246,0.15)' : 'rgba(30,41,59,0.5)',
                border: `1px solid ${isSelected ? '#3b82f6' : 'rgba(255,255,255,0.06)'}`,
                borderRadius: '12px', padding: '0.75rem 1rem', textAlign: 'left', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '0.75rem', transition: 'all 0.15s',
              }}>
              <div style={{
                width: '34px', height: '34px', borderRadius: '10px', background: 'linear-gradient(135deg, #3b82f620, #3b82f608)',
                border: '1px solid #3b82f630', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>
                <User size={16} color="#3b82f6" />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#f1f5f9' }}>{stats.name}</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{stats.total} acciones · {rate}% efec.</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Player detail */}
      {selected && (() => {
        const [id, stats] = selected;
        const rate = stats.total > 0 ? Math.round((stats.pos / stats.total) * 100) : 0;
        const topCats = Object.entries(stats.categories).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const p = players.find(pl => pl.id === id);
        return (
          <div style={{
            flex: 1, background: 'rgba(30,41,59,0.5)', border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '16px', padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '14px', background: 'linear-gradient(135deg, #3b82f6, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <User size={24} color="white" />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#f1f5f9' }}>{stats.name}</div>
                {p?.position && <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>{p.position}</div>}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
              {[
                { label: 'Total', value: stats.total, color: '#3b82f6' },
                { label: 'Positivas', value: stats.pos, color: '#10b981' },
                { label: 'Negativas', value: stats.neg, color: '#ef4444' },
              ].map(s => (
                <div key={s.label} style={{ background: `${s.color}10`, border: `1px solid ${s.color}20`, borderRadius: '10px', padding: '0.75rem', textAlign: 'center' }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: s.color }}>{s.value}</div>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase' }}>{s.label}</div>
                </div>
              ))}
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.35rem' }}>Efectividad</div>
              <div style={{ height: '8px', background: 'rgba(255,255,255,0.06)', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${rate}%`, background: `linear-gradient(90deg, #10b981, #34d399)`, borderRadius: '4px' }} />
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#10b981', marginTop: '0.35rem' }}>{rate}%</div>
            </div>
            <div>
              <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Acciones por categoría</div>
              {topCats.map(([cat, count]) => (
                <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.35rem 0', borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                  <span style={{ fontSize: '0.85rem', color: '#cbd5e1', textTransform: 'capitalize' }}>{cat}</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#3b82f6' }}>{count}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ─── Sub-panel: Por Equipo ────────────────────────────────────────────────────

function PanelPorEquipo({ events, activeMatch, teamLabel }: { events: VideoEvent[]; activeMatch?: Match; teamLabel?: string }) {
  const nosotros = events.filter(e => e.team_name === 'Our Team' || !e.team_id);
  const rival = events.filter(e => e.team_id && e.team_name !== 'Our Team');

  const buildStats = (evs: VideoEvent[]) => ({
    total: evs.length,
    pos: evs.filter(e => e.stat_value === 'positive').length,
    neg: evs.filter(e => e.stat_value === 'negative').length,
  });

  const ns = buildStats(nosotros);
  const rv = buildStats(rival);

  const pieData = [
    { name: teamLabel || 'Nosotros', value: ns.total, color: '#3b82f6' },
    { name: activeMatch?.opponent || 'Rival', value: rv.total, color: '#ef4444' },
  ].filter(d => d.value > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Comparison bars */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
        {[
          { label: teamLabel || 'Nosotros', stats: ns, color: '#3b82f6' },
          { label: activeMatch?.opponent || 'Rival', stats: rv, color: '#ef4444' },
        ].map(side => {
          const rate = side.stats.total > 0 ? Math.round((side.stats.pos / side.stats.total) * 100) : 0;
          return (
            <div key={side.label} style={{
              background: `linear-gradient(135deg, ${side.color}10, rgba(30,41,59,0.6))`,
              border: `1px solid ${side.color}25`, borderRadius: '16px', padding: '1.5rem',
            }}>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: side.color, marginBottom: '1rem' }}>{side.label}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>Total acciones</span>
                  <span style={{ fontWeight: 700, color: '#f1f5f9' }}>{side.stats.total}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.8rem', color: '#10b981' }}>✓ Positivas</span>
                  <span style={{ fontWeight: 700, color: '#10b981' }}>{side.stats.pos}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.8rem', color: '#ef4444' }}>✗ Negativas</span>
                  <span style={{ fontWeight: 700, color: '#ef4444' }}>{side.stats.neg}</span>
                </div>
                <div style={{ marginTop: '0.5rem', height: '8px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${rate}%`, background: `linear-gradient(90deg, ${side.color}, ${side.color}80)`, borderRadius: '4px' }} />
                </div>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: side.color }}>{rate}% efectividad</div>
              </div>
            </div>
          );
        })}
      </div>

      {pieData.length > 0 && (
        <div>
          <h4 style={{ margin: '0 0 1rem', fontSize: '0.85rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Distribución de Acciones por Equipo
          </h4>
          <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
            <PieChart width={180} height={180}>
              <Pie data={pieData} cx={90} cy={90} innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#f1f5f9' }} />
            </PieChart>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {pieData.map(d => (
                <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: d.color, flexShrink: 0 }} />
                  <span style={{ fontSize: '0.85rem', color: '#cbd5e1' }}>{d.name}</span>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: d.color }}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Sub-panel: Para el Staff ─────────────────────────────────────────────────

function PanelParaElStaff({ events, buttons, aiReport }: { events: VideoEvent[]; buttons: TagButton[]; aiReport?: AIReportContent | null; }) {
  const recomendaciones = useMemo(() => {
    const recs: Array<{ tipo: 'mejora' | 'refuerzo' | 'atencion'; titulo: string; detalle: string }> = [];

    if (events.length === 0) return recs;

    // Check negative patterns
    const negRate = events.length > 0 ? events.filter(e => e.stat_value === 'negative').length / events.length : 0;
    if (negRate > 0.4) {
      recs.push({ tipo: 'atencion', titulo: 'Alta tasa de acciones negativas', detalle: `El ${Math.round(negRate * 100)}% de las acciones registradas son negativas. Revisar los aspectos técnicos y tácticos de las jugadas etiquetadas.` });
    }

    // Second half drop
    const firstHalf = events.filter(e => e.timestamp_seconds < 2400);
    const secondHalf = events.filter(e => e.timestamp_seconds >= 2400);
    const firstNeg = firstHalf.length > 0 ? firstHalf.filter(e => e.stat_value === 'negative').length / firstHalf.length : 0;
    const secondNeg = secondHalf.length > 0 ? secondHalf.filter(e => e.stat_value === 'negative').length / secondHalf.length : 0;
    if (secondNeg - firstNeg > 0.2) {
      recs.push({ tipo: 'atencion', titulo: 'Caída de rendimiento en el 2do tiempo', detalle: 'Se detectó un aumento significativo de acciones negativas en la segunda mitad. Evaluar preparación física y gestión de energía.' });
    }

    // Strength to reinforce
    const posCategories: Record<string, number> = {};
    events.filter(e => e.stat_value === 'positive').forEach(e => {
      posCategories[e.stat_category] = (posCategories[e.stat_category] || 0) + 1;
    });
    const topPos = Object.entries(posCategories).sort((a, b) => b[1] - a[1])[0];
    if (topPos) {
      recs.push({ tipo: 'refuerzo', titulo: `Fortalecer "${topPos[0]}"`, detalle: `Esta es la categoría con más acciones positivas (${topPos[1]}). Continuar trabajando estos patrones en el entrenamiento.` });
    }

    // Players without assignments
    const eventsWithPlayer = events.filter(e => e.player_id);
    if (events.length > 5 && eventsWithPlayer.length / events.length < 0.5) {
      recs.push({ tipo: 'mejora', titulo: 'Mejorar asignación de jugadores', detalle: 'Más del 50% de los eventos no tienen jugador asignado. Configurar botones de jugador y usarlos durante el etiquetado para análisis individuales más precisos.' });
    }

    // Generic if nothing
    if (recs.length === 0 && events.length > 0) {
      recs.push({ tipo: 'refuerzo', titulo: 'Datos registrados correctamente', detalle: `Se registraron ${events.length} acciones en este partido. Los datos están disponibles para análisis detallado en las otras secciones.` });
    }

    return recs;
  }, [events, buttons]);

  const iconColor = { mejora: '#3b82f6', refuerzo: '#10b981', atencion: '#f59e0b' };
  const bgColor = { mejora: 'rgba(59,130,246,0.08)', refuerzo: 'rgba(16,185,129,0.08)', atencion: 'rgba(245,158,11,0.08)' };
  const borderColor = { mejora: 'rgba(59,130,246,0.25)', refuerzo: 'rgba(16,185,129,0.25)', atencion: 'rgba(245,158,11,0.25)' };
  const labelText = { mejora: 'Área de Mejora', refuerzo: 'Reforzar', atencion: '⚠ Atención' };

  const hasAiRecommendations = aiReport && aiReport.recomendacionesStaff && aiReport.recomendacionesStaff.length > 0;

  if (!hasAiRecommendations && recomendaciones.length === 0) return <EmptyState text="Etiquetá más acciones para generar recomendaciones automáticas para el cuerpo técnico." />;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {hasAiRecommendations ? (
        <>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>
            Recomendaciones de entrenamiento generadas por la Inteligencia Artificial:
          </p>
          {aiReport.recomendacionesStaff.map((rec, i) => (
            <div key={i} style={{
              background: bgColor[rec.tipo] || 'rgba(30,41,59,0.4)',
              border: `1px solid ${borderColor[rec.tipo] || 'rgba(255,255,255,0.06)'}`,
              borderRadius: '14px', padding: '1.25rem 1.5rem', display: 'flex', gap: '1rem',
            }}>
              <Lightbulb size={20} color={iconColor[rec.tipo]} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#f1f5f9' }}>{rec.titulo}</span>
                  <span style={{
                    fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px',
                    color: iconColor[rec.tipo], background: `${iconColor[rec.tipo]}15`,
                    border: `1px solid ${iconColor[rec.tipo]}30`, borderRadius: '20px', padding: '0.1rem 0.45rem',
                  }}>
                    {labelText[rec.tipo]}
                  </span>
                </div>
                <div style={{ fontSize: '0.88rem', color: '#94a3b8', lineHeight: 1.6 }}>{rec.detalle}</div>
              </div>
            </div>
          ))}
        </>
      ) : (
        recomendaciones.map((rec, i) => (
          <div key={i} style={{
            background: bgColor[rec.tipo], border: `1px solid ${borderColor[rec.tipo]}`,
            borderRadius: '14px', padding: '1.25rem 1.5rem', display: 'flex', gap: '1rem',
          }}>
            <Lightbulb size={20} color={iconColor[rec.tipo]} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#f1f5f9' }}>{rec.titulo}</span>
                <span style={{
                  fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px',
                  color: iconColor[rec.tipo], background: `${iconColor[rec.tipo]}15`,
                  border: `1px solid ${iconColor[rec.tipo]}30`, borderRadius: '20px', padding: '0.1rem 0.45rem',
                }}>
                  {labelText[rec.tipo]}
                </span>
              </div>
              <div style={{ fontSize: '0.88rem', color: '#94a3b8', lineHeight: 1.6 }}>{rec.detalle}</div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({ text }: { text: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '3rem 2rem', color: '#475569' }}>
      <BarChart2 size={36} style={{ opacity: 0.3, margin: '0 auto 1rem' }} />
      <p style={{ margin: 0, fontSize: '0.9rem', maxWidth: '380px', marginInline: 'auto', lineHeight: 1.6 }}>{text}</p>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

const TABS = [
  { id: 'resumen',    label: 'Resumen',       icon: FileText    },
  { id: 'tendencias', label: 'Tendencias',    icon: TrendingUp  },
  { id: 'fortalezas', label: 'Fortalezas',    icon: ShieldCheck },
  { id: 'debilidades',label: 'Debilidades',   icon: AlertTriangle },
  { id: 'clips',      label: 'Clips',         icon: Video       },
  { id: 'jugador',    label: 'Por Jugador',   icon: User        },
  { id: 'equipo',     label: 'Por Equipo',    icon: Users       },
  { id: 'staff',      label: 'Para el Staff', icon: Lightbulb   },
] as const;

type TabId = typeof TABS[number]['id'];

export function ReportesIA({ events, buttons, players, activeMatch, teamLabel, activeSport }: ReportesIAProps) {
  const [activeSubTab, setActiveSubTab] = useState<TabId>('resumen');
  const [generating, setGenerating] = useState(false);

  const cacheKey = activeMatch ? `gemini_report_${activeMatch.id}` : 'gemini_report_default';
  const [aiReport, setAiReport] = useState<AIReportContent | null>(() => {
    const cached = localStorage.getItem(cacheKey);
    return cached ? JSON.parse(cached) : null;
  });

  const handleGenerateAI = async () => {
    if (events.length === 0) return;
    setGenerating(true);
    try {
      if (isFirebaseConfigured && aiInstance) {
        const model = getGenerativeModel(aiInstance, {
          model: 'gemini-flash-latest',
          generationConfig: {
            responseMimeType: 'application/json',
          },
        });

        const condensedEvents = events.map(e => ({
          tiempo: formatTime(e.timestamp_seconds),
          accion: e.action_type,
          categoria: e.stat_category,
          resultado: e.stat_value === 'positive' ? 'exito' : e.stat_value === 'negative' ? 'fallo' : 'neutral',
          atleta: e.player_name || 'Sin vincular',
          equipo: e.team_name,
          zona: e.zone || 'Sin zona',
          notas: e.notes || '',
          etiquetas: e.labels?.map(l => `${l.label_group}: ${l.label_value}`) || []
        }));

        const promptText = `
Actúa como un analista táctico deportivo de alto rendimiento y preparador físico principal.
Analizá el siguiente registro de eventos de un partido en formato JSON. El deporte es ${activeSport || 'Rugby'}.
El equipo bajo análisis se llama "${teamLabel || 'Nuestro Equipo'}".

Partido: vs ${activeMatch?.opponent || 'el rival'}
Fecha: ${activeMatch?.date || 'sin fecha'}
Competencia: ${activeMatch?.competition || 'Amistoso'}

Eventos del partido:
${JSON.stringify(condensedEvents, null, 2)}

Generá un informe táctico profesional en español argentino. La respuesta DEBE ser un objeto JSON con el siguiente esquema estricto:
{
  "narrativa": "Un análisis narrativo profundo y fluido del partido, destacando la efectividad general, el control temporal del juego y las tendencias clave observadas en el video.",
  "fortalezas": [
    { "titulo": "Nombre de la fortaleza", "detalle": "Explicación táctica detallada basándote en los datos del evento." }
  ],
  "debilidades": [
    { "titulo": "Nombre de la debilidad", "detalle": "Explicación táctica y errores observados con mayor frecuencia." }
  ],
  "recomendacionesStaff": [
    { "tipo": "mejora" | "refuerzo" | "atencion", "titulo": "Recomendación táctica para el entrenamiento", "detalle": "Acción concreta a tomar en la semana de entrenamiento." }
  ]
}

Asegurate de usar terminología táctica argentina de alto rendimiento (ej: "scrum", "lineout", "tackle dominante", "fase de ataque", "córner corto", "área de 22 metros") y un tono formal y analítico de entrenador principal.
`;

        const result = await model.generateContent(promptText);
        const responseText = result.response.text();
        const parsedReport: AIReportContent = JSON.parse(responseText);

        setAiReport(parsedReport);
        localStorage.setItem(cacheKey, JSON.stringify(parsedReport));
        toast.success('Informe táctico de IA generado con éxito');
      } else {
        // Resilient offline fallback simulation
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        const totalEvents = events.length;
        const positiveEvents = events.filter(e => e.stat_value === 'positive').length;
        const negativeEvents = events.filter(e => e.stat_value === 'negative').length;
        const effectivity = totalEvents > 0 ? Math.round((positiveEvents / totalEvents) * 100) : 0;
        
        const mockAIReport: AIReportContent = {
          narrativa: `[MODO OFFLINE - INFORME IA SIMULADO] El análisis táctico del partido contra ${activeMatch?.opponent || 'el rival'} indica un desempeño general del ${effectivity}% de efectividad táctica sobre un total de ${totalEvents} acciones etiquetadas. Se observa una consistencia sólida en las transiciones defensivas, logrando neutralizar los ataques del rival en zonas críticas, aunque persisten desacoples en las fases de obtención estática. Las combinaciones ofensivas mostraron fluidez en el primer período, perdiendo precisión en el tramo final del partido.`,
          fortalezas: [
            {
              titulo: "Eficacia en Lanzamientos Tácticos",
              detalle: `Con ${positiveEvents} acciones positivas registradas, el equipo demostró un alto porcentaje de efectividad en las situaciones planificadas, controlando el ritmo y la posesión en el campo rival.`
            },
            {
              titulo: "Organización Defensiva en Canales Internos",
              detalle: "El reposicionamiento de la primera línea de defensa tras cada fase de contacto fue sumamente rápido, impidiendo rupturas limpias del rival por el centro de la cancha."
            }
          ],
          debilidades: [
            {
              titulo: "Gestión de Posesión en la Zona de 22m Propios",
              detalle: `Se registraron fallos críticos por presión o mala toma de decisiones al intentar salir jugando desde el fondo, resultando en ${negativeEvents} pelotas perdidas o infracciones defensivas.`
            },
            {
              titulo: "Desgaste Físico en los Minutos Finales",
              detalle: "Los datos de distribución temporal muestran un incremento en la frecuencia de imprecisiones técnicas en el último cuarto del partido, correlacionado con una baja en la intensidad del reposicionamiento."
            }
          ],
          recomendacionesStaff: [
            {
              tipo: "mejora",
              titulo: "Limpieza y Soporte en Zonas de Contacto",
              detalle: "Dedicar bloques de 15 minutos en el próximo entrenamiento a simular situaciones de tackle bajo presión con énfasis en la velocidad de llegada del primer y segundo apoyo táctico."
            },
            {
              tipo: "atencion",
              titulo: "Gestión del Kick y Salidas del Fondo",
              detalle: "Repasar las secuencias y responsabilidades de salida del fondo (territorial kick chase) para evitar infracciones y asegurar una correcta cobertura del ancho del campo."
            },
            {
              tipo: "refuerzo",
              titulo: "Transición Rápida post-Recuperación",
              detalle: "Mantener los ejercicios de contraataque rápido aprovechando la velocidad de los de afuera tras recuperar el balón."
            }
          ]
        };

        setAiReport(mockAIReport);
        localStorage.setItem(cacheKey, JSON.stringify(mockAIReport));
        toast.info('Modo offline: se inyectó un reporte táctico simulado de IA');
      }
    } catch (error) {
      console.error('Error generating AI Report:', error);
      toast.error('Error al generar el informe táctico con IA');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}} />

      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sparkles size={20} color="#a78bfa" />
            <span style={{ background: 'linear-gradient(to right, #a78bfa, #38bdf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              Informes IA
            </span>
          </h2>
          <p style={{ margin: '0.25rem 0 0', color: '#64748b', fontSize: '0.85rem' }}>
            {events.length > 0
              ? `Análisis automático basado en ${events.length} eventos etiquetados`
              : 'Etiquetá acciones en el partido para generar el análisis'
            }
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={handleGenerateAI}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: 'linear-gradient(135deg, #a78bfa, #38bdf8)',
              border: 'none', borderRadius: '8px',
              padding: '0.5rem 1rem', color: '#000', fontWeight: 700, fontSize: '0.82rem',
              cursor: events.length > 0 ? (generating ? 'wait' : 'pointer') : 'not-allowed',
              opacity: events.length > 0 ? (generating ? 0.8 : 1) : 0.5,
              transition: 'all 0.2s',
              boxShadow: events.length > 0 && !generating ? '0 4px 12px rgba(167,139,250,0.3)' : 'none'
            }}
            disabled={events.length === 0 || generating}
            title={events.length === 0 ? "Etiquetá al menos 1 acción para activar el análisis" : "Generar análisis con Gemini"}
          >
            {generating ? (
              <>
                <RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} />
                Analizando...
              </>
            ) : (
              <>
                <Sparkles size={14} />
                {aiReport ? 'Regenerar con IA' : 'Generar con IA'}
              </>
            )}
          </button>
          <button
            onClick={() => {
              if (events.length === 0) return;
              const csv = ['Timestamp,Accion,Categoria,Resultado,Jugador,Notas']
                .concat(events.map(e => [
                  formatTime(e.timestamp_seconds),
                  e.action_type, e.stat_category, e.stat_value,
                  e.player_name || '', `"${(e.notes || '').replace(/"/g, '""')}"`
                ].join(',')))
                .join('\n');
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a'); a.href = url;
              a.download = `informe_partido_${activeMatch?.date || 'sin-fecha'}.csv`;
              a.click(); URL.revokeObjectURL(url);
            }}
            style={{
              display: 'flex', alignItems: 'center', gap: '0.4rem',
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '8px', padding: '0.5rem 1rem', color: '#94a3b8',
              fontWeight: 600, fontSize: '0.82rem', cursor: events.length > 0 ? 'pointer' : 'not-allowed',
              opacity: events.length > 0 ? 1 : 0.5,
            }}
            disabled={events.length === 0}
          >
            <Download size={14} />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Sub-tab navigation */}
      <div style={{
        display: 'flex', gap: '0.25rem', flexWrap: 'wrap',
        background: 'rgba(15,23,42,0.5)', borderRadius: '12px',
        padding: '0.35rem', border: '1px solid rgba(255,255,255,0.05)',
      }}>
        {TABS.map(tab => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button key={tab.id} onClick={() => setActiveSubTab(tab.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: '0.35rem',
                padding: '0.45rem 0.85rem', borderRadius: '8px', border: 'none',
                background: isActive ? 'linear-gradient(135deg, rgba(167,139,250,0.2), rgba(56,189,248,0.1))' : 'transparent',
                color: isActive ? '#a78bfa' : '#64748b',
                fontWeight: isActive ? 700 : 500, fontSize: '0.82rem',
                cursor: 'pointer', transition: 'all 0.15s',
                boxShadow: isActive ? '0 2px 8px rgba(167,139,250,0.15)' : 'none',
              }}>
              <Icon size={13} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Sub-panel content */}
      <div style={{
        background: 'rgba(15,23,42,0.3)', border: '1px solid rgba(255,255,255,0.05)',
        borderRadius: '16px', padding: '1.5rem',
      }}>
        {activeSubTab === 'resumen'     && <PanelResumen events={events} buttons={buttons} activeMatch={activeMatch} teamLabel={teamLabel} aiReport={aiReport} />}
        {activeSubTab === 'tendencias'  && <PanelTendencias events={events} />}
        {activeSubTab === 'fortalezas'  && <PanelFortalezas events={events} buttons={buttons} aiReport={aiReport} />}
        {activeSubTab === 'debilidades' && <PanelDebilidades events={events} aiReport={aiReport} />}
        {activeSubTab === 'clips'       && <PanelClips events={events} buttons={buttons} />}
        {activeSubTab === 'jugador'     && <PanelPorJugador events={events} players={players} buttons={buttons} />}
        {activeSubTab === 'equipo'      && <PanelPorEquipo events={events} activeMatch={activeMatch} teamLabel={teamLabel} />}
        {activeSubTab === 'staff'       && <PanelParaElStaff events={events} buttons={buttons} aiReport={aiReport} />}
      </div>
    </div>
  );
}

export default ReportesIA;

