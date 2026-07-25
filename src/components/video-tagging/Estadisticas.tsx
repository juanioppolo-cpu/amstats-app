import { useState, useMemo } from 'react';
import { BarChart2, Users, User, Tag, MapPin, PieChart as PieIcon, Trophy, TrendingUp, Clock, Filter, Shield, Zap, Target, Award, ArrowUpRight, CheckCircle2, XCircle } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
  PieChart, Pie, Cell, CartesianGrid
} from 'recharts';
import type { VideoEvent, TagButton, Player } from './types';

const BUCKETS = [
  { name: 'Corto (0-30s)', test: (s: number) => s <= 30, color: '#f87171' }, // Red
  { name: 'Medio (31-60s)', test: (s: number) => s > 30 && s <= 60, color: '#f59e0b' }, // Amber
  { name: 'Largo (61-90s)', test: (s: number) => s > 60 && s <= 90, color: '#10b981' }, // Emerald
  { name: 'Muy Largo (>90s)', test: (s: number) => s > 90, color: '#818cf8' }, // Indigo
];

interface EstadisticasProps {
  events: VideoEvent[];
  filteredEvents: VideoEvent[];
  buttons: TagButton[];
  players: Player[];
  activeSport: 'rugby' | 'hockey';
  selectedDivision: string;
  onJumpTo: (time: number, buffer: number) => void;
}

function formatTime(s: number) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export function Estadisticas({
  events,
  filteredEvents,
  buttons,
  players,
  activeSport,
  selectedDivision,
  onJumpTo
}: EstadisticasProps) {
  const [activeSectionFilter, setActiveSectionFilter] = useState<'all' | 'bip' | 'grupales' | 'individuales'>('all');
  const [selectedGroupDetail, setSelectedGroupDetail] = useState<string | null>(null);

  const ballInPlaySeconds = useMemo(() => {
    return events
      .filter(e => {
        const name = e.action_type.toLowerCase();
        const cat = (e.stat_category || '').toLowerCase();
        return name === 'ball in play' || name === 'pelota en juego' || name === 'pelota viva' || cat === 'playtime';
      })
      .reduce((sum, e) => sum + (e.clip_end_seconds - e.clip_start_seconds), 0);
  }, [events]);

  const bipEvents = useMemo(() => {
    return events
      .filter(e => {
        const name = e.action_type.toLowerCase();
        const cat = (e.stat_category || '').toLowerCase();
        return name === 'ball in play' || name === 'pelota en juego' || name === 'pelota viva' || cat === 'playtime';
      })
      .sort((a, b) => a.clip_start_seconds - b.clip_start_seconds);
  }, [events]);

  const bipStats = useMemo(() => {
    if (bipEvents.length === 0) return null;

    const totalSecs = bipEvents.reduce((sum, e) => sum + (e.clip_end_seconds - e.clip_start_seconds), 0);
    const avgSecs = Math.round(totalSecs / bipEvents.length);
    const durations = bipEvents.map(e => e.clip_end_seconds - e.clip_start_seconds);
    const minSecs = Math.min(...durations);
    const maxSecs = Math.max(...durations);

    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const totalFormatted = `${mins}m ${secs}s`;

    // Bar chart data
    const barData = bipEvents.map((e, idx) => {
      const dur = e.clip_end_seconds - e.clip_start_seconds;
      const bucket = BUCKETS.find(b => b.test(dur)) || BUCKETS[0];
      return {
        name: `Fase ${idx + 1}`,
        seconds: dur,
        color: bucket.color,
        timestamp: e.clip_start_seconds
      };
    });

    // Pie chart data
    const counts = BUCKETS.map(b => ({ name: b.name, value: 0, color: b.color }));
    durations.forEach(dur => {
      BUCKETS.forEach((b, idx) => {
        if (b.test(dur)) {
          counts[idx].value++;
        }
      });
    });
    const pieData = counts.filter(c => c.value > 0);

    // AI Tactical Insights Heuristic
    const longPhases = durations.filter(d => d >= 60).length;
    const shortPhases = durations.filter(d => d <= 30).length;
    const shortPct = Math.round((shortPhases / bipEvents.length) * 100);

    let aiAdvice = '';
    if (longPhases >= 3) {
      aiAdvice = `Tendencia de Juego Continuo: Se registraron ${longPhases} secuencias largas (≥ 1:00 min). Esto indica un alto ritmo de juego y buena conservación del balón. Foco de entrenamiento: recuperación en transiciones rápidas post-esfuerzo.`;
    } else if (shortPct > 60) {
      aiAdvice = `Tendencia de Posesiones Cortas: El ${shortPct}% de las secuencias duró menos de 30 segundos. El juego está muy fraccionado por errores no forzados o infracciones. Foco de entrenamiento: conservación bajo presión y disciplina táctica.`;
    } else {
      aiAdvice = `Distribución Balanceada: Transiciones fluidas con duración promedio de ${avgSecs}s por secuencia de pelota viva. Foco de entrenamiento: consistencia en fases de obtención (scrum/lineout/salidas).`;
    }

    return {
      totalSecs,
      totalFormatted,
      avgSecs,
      minSecs,
      maxSecs,
      barData,
      pieData,
      aiAdvice
    };
  }, [bipEvents]);

  // Comprehensive Group & Individual Stats Matrix Engine
  const stats = useMemo(() => {
    if (events.length === 0) return null;

    const totals: Record<string, number> = {};
    const playersStats: Record<string, { total: number; positive: number; negative: number }> = {};
    const categoryStats: Record<string, { total: number; positive: number; negative: number }> = {};
    const zoneStats: Record<string, number> = {};
    const labelStats: Record<string, number> = {};
    
    const buttonStats: Record<string, {
      name: string; color: string; action_type: string;
      total: number; positive: number; negative: number;
      byPlayer: Record<string, { name: string; total: number; positive: number; negative: number }>;
    }> = {};

    const actionCategoryTotals: Record<string, { total: number; positive: number; negative: number }> = {};

    let usActionsCount = 0;
    let opponentActionsCount = 0;

    // -------------------------------------------------------------
    // ACCIONES GRUPALES CATEGORIES ENGINE (Scrum, Line, Ruck, Maul, Salidas, Ataque, Defensa)
    // -------------------------------------------------------------
    interface GroupCategoryItem {
      id: string;
      name: string;
      color: string;
      icon: string;
      total: number;
      positive: number;
      negative: number;
      neutral: number;
      events: VideoEvent[];
      subtypes: Record<string, number>;
    }

    const groupCategories: Record<string, GroupCategoryItem> = {
      scrum: { 
        id: 'scrum', name: 'Scrum', color: '#8b5cf6', icon: '🏉', 
        total: 0, positive: 0, negative: 0, neutral: 0, events: [],
        subtypes: { ganados: 0, perdidos: 0, penales: 0, resets: 0 }
      },
      line: { 
        id: 'line', name: 'Line (Lineout)', color: '#a78bfa', icon: '🖐️', 
        total: 0, positive: 0, negative: 0, neutral: 0, events: [],
        subtypes: { ganados: 0, perdidos: 0, robados: 0, limpios: 0 }
      },
      ruck: { 
        id: 'ruck', name: 'Ruck', color: '#06b6d4', icon: '💥', 
        total: 0, positive: 0, negative: 0, neutral: 0, events: [],
        subtypes: { conservados: 0, perdidos: 0, pescas: 0, veloces: 0 }
      },
      maul: { 
        id: 'maul', name: 'Maul', color: '#f59e0b', icon: '🧱', 
        total: 0, positive: 0, negative: 0, neutral: 0, events: [],
        subtypes: { avanzados: 0, detensiones: 0, penales: 0 }
      },
      salidas: { 
        id: 'salidas', name: 'Salidas (Kickoffs & Recepción)', color: '#ec4899', icon: '🚀', 
        total: 0, positive: 0, negative: 0, neutral: 0, events: [],
        subtypes: { retenidas: 0, perdidas: 0, limpias: 0 }
      },
      ataque: { 
        id: 'ataque', name: 'Ataque', color: '#3b82f6', icon: '⚔️', 
        total: 0, positive: 0, negative: 0, neutral: 0, events: [],
        subtypes: { quiebres: 0, portadores: 0, tries: 0, pases: 0 }
      },
      defensa: { 
        id: 'defensa', name: 'Defensa', color: '#10b981', icon: '🛡️', 
        total: 0, positive: 0, negative: 0, neutral: 0, events: [],
        subtypes: { tacklesDominantes: 0, errados: 0, recuperos: 0 }
      }
    };

    // -------------------------------------------------------------
    // ACCIONES INDIVIDUALES (PLAYER MATRIX ENGINE)
    // -------------------------------------------------------------
    const playerMatrix: Record<string, {
      id: string;
      name: string;
      position: string;
      total: number;
      positive: number;
      negative: number;
      tacklesPositive: number;
      tacklesNegative: number;
      carries: number;
      kicksPasses: number;
      penalties: number;
      events: VideoEvent[];
    }> = {};

    // Seed matrix with known team players
    players.forEach(p => {
      playerMatrix[p.id] = {
        id: p.id,
        name: p.full_name,
        position: p.position || 'Jugador',
        total: 0,
        positive: 0,
        negative: 0,
        tacklesPositive: 0,
        tacklesNegative: 0,
        carries: 0,
        kicksPasses: 0,
        penalties: 0,
        events: []
      };
    });

    events.forEach(e => {
      totals[e.action_type] = (totals[e.action_type] || 0) + 1;

      if (e.team_id === selectedDivision) usActionsCount++;
      else if (e.team_id === 'opponent') opponentActionsCount++;

      // Player stats accumulation
      if (e.player_id) {
        const pName = e.player_name || 'Atleta';
        if (!playersStats[pName]) {
          playersStats[pName] = { total: 0, positive: 0, negative: 0 };
        }
        playersStats[pName].total++;
        if (e.stat_value === 'positive') playersStats[pName].positive++;
        if (e.stat_value === 'negative') playersStats[pName].negative++;

        if (!playerMatrix[e.player_id]) {
          playerMatrix[e.player_id] = {
            id: e.player_id,
            name: pName,
            position: 'Jugador',
            total: 0,
            positive: 0,
            negative: 0,
            tacklesPositive: 0,
            tacklesNegative: 0,
            carries: 0,
            kicksPasses: 0,
            penalties: 0,
            events: []
          };
        }

        const pm = playerMatrix[e.player_id];
        pm.total++;
        if (e.stat_value === 'positive') pm.positive++;
        if (e.stat_value === 'negative') pm.negative++;
        pm.events.push(e);

        const catLower = (e.stat_category || '').toLowerCase();
        const actLower = (e.action_type || '').toLowerCase();

        if (catLower.includes('tackle') || actLower.includes('tackle') || actLower.includes('defense') || actLower.includes('defensa')) {
          if (e.stat_value === 'positive') pm.tacklesPositive++;
          if (e.stat_value === 'negative') pm.tacklesNegative++;
        }
        if (catLower.includes('carry') || actLower.includes('carry') || actLower.includes('portador') || actLower.includes('ataque')) {
          pm.carries++;
        }
        if (catLower.includes('kick') || catLower.includes('pass') || actLower.includes('patada') || actLower.includes('pase')) {
          pm.kicksPasses++;
        }
        if (catLower.includes('penalty') || actLower.includes('discipline') || catLower.includes('penal') || actLower.includes('infracción')) {
          pm.penalties++;
        }
      }

      if (e.stat_category) {
        if (!categoryStats[e.stat_category]) {
          categoryStats[e.stat_category] = { total: 0, positive: 0, negative: 0 };
        }
        categoryStats[e.stat_category].total++;
        if (e.stat_value === 'positive') categoryStats[e.stat_category].positive++;
        if (e.stat_value === 'negative') categoryStats[e.stat_category].negative++;
      }

      if (e.zone) {
        zoneStats[e.zone] = (zoneStats[e.zone] || 0) + 1;
      }

      if (e.labels && e.labels.length > 0) {
        e.labels.forEach(l => {
          const key = `${l.label_group}: ${l.label_value}`;
          labelStats[key] = (labelStats[key] || 0) + 1;
        });
      }

      if (e.button_id) {
        const btn = buttons.find(b => b.id === e.button_id);
        const btnKey = e.button_id;
        if (!buttonStats[btnKey]) {
          buttonStats[btnKey] = {
            name: btn?.name || e.action_type,
            color: btn?.color || '#3b82f6',
            action_type: e.action_type,
            total: 0, positive: 0, negative: 0,
            byPlayer: {}
          };
        }
        buttonStats[btnKey].total++;
        if (e.stat_value === 'positive') buttonStats[btnKey].positive++;
        if (e.stat_value === 'negative') buttonStats[btnKey].negative++;

        const playerKey = e.player_name || 'Sin Atleta';
        if (!buttonStats[btnKey].byPlayer[playerKey]) {
          buttonStats[btnKey].byPlayer[playerKey] = { name: playerKey, total: 0, positive: 0, negative: 0 };
        }
        buttonStats[btnKey].byPlayer[playerKey].total++;
        if (e.stat_value === 'positive') buttonStats[btnKey].byPlayer[playerKey].positive++;
        if (e.stat_value === 'negative') buttonStats[btnKey].byPlayer[playerKey].negative++;
      }

      const actKey = e.action_type;
      if (!actionCategoryTotals[actKey]) {
        actionCategoryTotals[actKey] = { total: 0, positive: 0, negative: 0 };
      }
      actionCategoryTotals[actKey].total++;
      if (e.stat_value === 'positive') actionCategoryTotals[actKey].positive++;
      if (e.stat_value === 'negative') actionCategoryTotals[actKey].negative++;

      // Map to Group Category
      const cat = (e.stat_category || '').toLowerCase();
      const act = (e.action_type || '').toLowerCase();
      const notes = (e.notes || '').toLowerCase();

      let targetKey: keyof typeof groupCategories | null = null;
      if (cat.includes('scrum') || act.includes('scrum') || notes.includes('scrum')) targetKey = 'scrum';
      else if (cat.includes('line') || act.includes('line') || cat.includes('lineout') || notes.includes('line')) targetKey = 'line';
      else if (cat.includes('ruck') || act.includes('ruck') || notes.includes('ruck')) targetKey = 'ruck';
      else if (cat.includes('maul') || act.includes('maul') || notes.includes('maul')) targetKey = 'maul';
      else if (cat.includes('salida') || cat.includes('kickoff') || cat.includes('reinicio') || act.includes('salida') || act.includes('kickoff') || notes.includes('salida')) targetKey = 'salidas';
      else if (act.includes('attack') || act.includes('ataque') || cat.includes('carry') || cat.includes('break') || cat.includes('shot') || cat.includes('entry') || act.includes('portador')) targetKey = 'ataque';
      else if (act.includes('defense') || act.includes('defensa') || cat.includes('tackle') || cat.includes('turnover') || act.includes('tackle')) targetKey = 'defensa';

      if (targetKey) {
        const gc = groupCategories[targetKey];
        gc.total++;
        if (e.stat_value === 'positive') gc.positive++;
        else if (e.stat_value === 'negative') gc.negative++;
        else gc.neutral++;
        gc.events.push(e);

        if (targetKey === 'scrum') {
          if (e.stat_value === 'positive') gc.subtypes.ganados++;
          if (e.stat_value === 'negative') gc.subtypes.perdidos++;
          if (notes.includes('penal')) gc.subtypes.penales++;
          if (notes.includes('reset')) gc.subtypes.resets++;
        } else if (targetKey === 'line') {
          if (e.stat_value === 'positive') gc.subtypes.ganados++;
          if (e.stat_value === 'negative') gc.subtypes.perdidos++;
          if (notes.includes('robo') || notes.includes('stea')) gc.subtypes.robados++;
          if (e.stat_value === 'positive') gc.subtypes.limpios++;
        } else if (targetKey === 'ruck') {
          if (e.stat_value === 'positive') gc.subtypes.conservados++;
          if (e.stat_value === 'negative') gc.subtypes.perdidos++;
          if (notes.includes('pesca') || e.stat_value === 'positive') gc.subtypes.pescas++;
        } else if (targetKey === 'maul') {
          if (e.stat_value === 'positive') gc.subtypes.avanzados++;
          if (e.stat_value === 'negative') gc.subtypes.detensiones++;
        } else if (targetKey === 'salidas') {
          if (e.stat_value === 'positive') gc.subtypes.retenidas++;
          if (e.stat_value === 'negative') gc.subtypes.perdidas++;
        } else if (targetKey === 'ataque') {
          if (notes.includes('quiebre') || notes.includes('break')) gc.subtypes.quiebres++;
          if (notes.includes('try') || notes.includes('gol')) gc.subtypes.tries++;
        } else if (targetKey === 'defensa') {
          if (e.stat_value === 'positive') gc.subtypes.tacklesDominantes++;
          if (e.stat_value === 'negative') gc.subtypes.errados++;
        }
      }
    });

    const categorySuccessList = Object.keys(categoryStats).map(cat => {
      const details = categoryStats[cat];
      const rate = details.total > 0 ? (details.positive / details.total) * 100 : 0;
      return {
        category: cat,
        total: details.total,
        positive: details.positive,
        negative: details.negative,
        successRate: Math.round(rate)
      };
    });

    const playersPerformanceList = Object.keys(playersStats).map(name => {
      const details = playersStats[name];
      const rate = (details.positive + details.negative) > 0 
        ? (details.positive / (details.positive + details.negative)) * 100 
        : 100;
      return {
        name,
        total: details.total,
        positive: details.positive,
        negative: details.negative,
        successRate: Math.round(rate)
      };
    }).sort((a, b) => b.total - a.total);

    const actionFrequencies = Object.keys(totals).map(act => ({
      name: act.toUpperCase(),
      count: totals[act]
    }));

    const zoneFrequencies = Object.keys(zoneStats).map(z => ({
      name: z,
      count: zoneStats[z]
    }));

    const labelFrequencies = Object.keys(labelStats).map(l => ({
      name: l,
      count: labelStats[l]
    }));

    const buttonStatsList = Object.values(buttonStats)
      .sort((a, b) => b.total - a.total)
      .map(bs => ({
        ...bs,
        successRate: bs.positive + bs.negative > 0 ? Math.round((bs.positive / (bs.positive + bs.negative)) * 100) : (bs.total > 0 ? 50 : 0),
        byPlayerList: Object.values(bs.byPlayer).sort((a, b) => b.total - a.total)
      }));

    const grandTotal = events.length;
    const actionCategoryList = Object.keys(actionCategoryTotals)
      .map(act => {
        const d = actionCategoryTotals[act];
        const btn = buttons.find(b => b.action_type.toLowerCase() === act.toLowerCase());
        return {
          name: act,
          color: btn?.color || '#3b82f6',
          total: d.total,
          positive: d.positive,
          negative: d.negative,
          pct: grandTotal > 0 ? Math.round((d.total / grandTotal) * 100) : 0,
          successRate: d.positive + d.negative > 0 ? Math.round((d.positive / (d.positive + d.negative)) * 100) : 50
        };
      })
      .sort((a, b) => b.total - a.total);

    const playerMatrixList = Object.values(playerMatrix)
      .filter(p => p.total > 0)
      .map(p => ({
        ...p,
        efficiency: p.positive + p.negative > 0 ? Math.round((p.positive / (p.positive + p.negative)) * 100) : (p.total > 0 ? 100 : 0)
      }))
      .sort((a, b) => b.total - a.total);

    const groupCategoriesList = Object.values(groupCategories).map(gc => {
      const totalPosNeg = gc.positive + gc.negative;
      const rate = totalPosNeg > 0 ? Math.round((gc.positive / totalPosNeg) * 100) : (gc.total > 0 ? 100 : 0);
      return {
        ...gc,
        successRate: rate
      };
    });

    return {
      actionFrequencies,
      categorySuccessList,
      playersPerformanceList,
      playerMatrixList,
      groupCategoriesList,
      groupCategoriesMap: groupCategories,
      zoneFrequencies,
      labelFrequencies,
      buttonStatsList,
      actionCategoryList,
      teamComparison: [
        { name: 'Nosotros', count: usActionsCount },
        { name: 'Rival', count: opponentActionsCount }
      ]
    };
  }, [events, selectedDivision, buttons, players]);

  if (!stats) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '5rem 1rem' }}>
        <BarChart2 size={48} style={{ opacity: 0.3, margin: '0 auto 1rem' }} />
        <h3>No hay Datos de Análisis Disponibles</h3>
        <p className="text-gray-400">Etiquetá algunos eventos en la pantalla para generar tableros de estadísticas.</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* ───────────────────────────────────────────────────────────── */}
      {/* TOP SUMMARY KPIS & SUB-NAVIGATION SYSTEM FOR SOPA DE STATS */}
      {/* ───────────────────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem',
        backgroundColor: 'rgba(30, 41, 59, 0.45)', backdropFilter: 'blur(16px)', padding: '1rem 1.25rem',
        borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.06)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '8px',
            backgroundColor: 'rgba(245, 158, 11, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#f59e0b'
          }}>
            <BarChart2 size={20} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#ffffff' }}>
              Sopa de Estadísticas & Rendimiento
            </h3>
            <p style={{ margin: 0, fontSize: '0.75rem', color: '#94a3b8' }}>
              Desglose estructurado de Pelota Viva (BIP), Acciones Grupales e Individuales.
            </p>
          </div>
        </div>

        {/* View Category Switcher */}
        <div style={{ display: 'flex', gap: '0.4rem', backgroundColor: 'rgba(15, 23, 42, 0.6)', padding: '0.25rem', borderRadius: '8px', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
          {[
            { id: 'all', label: '📊 Sopa Completa' },
            { id: 'bip', label: '⏱️ Ball In Play (BIP)' },
            { id: 'grupales', label: '👥 Acciones Grupales' },
            { id: 'individuales', label: '👤 Acciones Individuales' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveSectionFilter(tab.id as any)}
              style={{
                padding: '0.45rem 0.85rem',
                fontSize: '0.78rem',
                fontWeight: activeSectionFilter === tab.id ? 800 : 600,
                borderRadius: '6px',
                border: 'none',
                backgroundColor: activeSectionFilter === tab.id ? '#f59e0b' : 'transparent',
                color: activeSectionFilter === tab.id ? '#000000' : '#cbd5e1',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Global Event count summaries */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem' }}>
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span className="kpi-label">Total Jugadas</span>
          <span className="kpi-value">{events.length}</span>
          <span className="kpi-trend trend-positive" style={{ fontSize: '0.72rem' }}>Registros Totales</span>
        </div>
        
        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span className="kpi-label">Pelota Viva (BIP)</span>
          <span className="kpi-value" style={{ color: '#10b981' }}>{formatTime(ballInPlaySeconds)}</span>
          <span className="kpi-trend trend-positive" style={{ fontSize: '0.72rem', color: '#10b981', backgroundColor: 'rgba(16,185,129,0.1)' }}>Juego Continuo</span>
        </div>

        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span className="kpi-label">Acciones Grupales</span>
          <span className="kpi-value" style={{ color: '#8b5cf6' }}>
            {stats.groupCategoriesList.reduce((acc, c) => acc + c.total, 0)}
          </span>
          <span className="kpi-trend" style={{ fontSize: '0.72rem', color: '#a78bfa', backgroundColor: 'rgba(139,92,246,0.1)' }}>Formaciones & Fases</span>
        </div>

        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span className="kpi-label">Acciones Individuales</span>
          <span className="kpi-value" style={{ color: '#60a5fa' }}>{events.filter(e => e.player_id).length}</span>
          <span className="kpi-trend" style={{ fontSize: '0.72rem', color: '#60a5fa', backgroundColor: 'rgba(59,130,246,0.1)' }}>Con Atleta Asignado</span>
        </div>

        <div className="card" style={{ padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span className="kpi-label">Efectividad Global</span>
          <span className="kpi-value" style={{ color: '#f59e0b' }}>
            {events.length > 0 ? Math.round((events.filter(e => e.stat_value === 'positive').length / events.length) * 100) : 0}%
          </span>
          <span className="kpi-trend trend-positive" style={{ fontSize: '0.72rem' }}>Eficacia Colectiva</span>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 1. SECCIÓN: BALL IN PLAY (BIP)                                 */}
      {/* ───────────────────────────────────────────────────────────── */}
      {(activeSectionFilter === 'all' || activeSectionFilter === 'bip') && bipStats && (
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ⏱️ 1. Análisis Táctico de Pelota Viva (Ball In Play / BIP)
              </h4>
              <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.78rem' }}>
                Métricas de volumen de juego continuo, frecuencia y fases registradas en el video.
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '0.25rem 0.65rem', borderRadius: '20px', backgroundColor: 'rgba(16,185,129,0.12)', color: '#10b981' }}>
              BIP Total: {bipStats.totalFormatted}
            </span>
          </div>

          {/* BIP mini KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
            <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Tiempo BIP Total</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#10b981' }}>{bipStats.totalFormatted}</span>
            </div>
            <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Fases Registradas</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}>{bipEvents.length} fases</span>
            </div>
            <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Duración Promedio</span>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#60a5fa' }}>{bipStats.avgSecs}s</span>
            </div>
            <div style={{ backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Límites de Secuencia</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#cbd5e1' }}>Mín: {bipStats.minSecs}s | Máx: {bipStats.maxSecs}s</span>
            </div>
          </div>

          {/* Charts Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '1.5rem' }}>
            {/* Bar Chart */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#cbd5e1' }}>Duración por Secuencia (Cronológico)</span>
              <div style={{ height: '180px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bipStats.barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} onClick={(data: any) => {
                    if (data && data.activePayload && data.activePayload[0]) {
                      const ts = data.activePayload[0].payload.timestamp;
                      onJumpTo(ts, 0);
                    }
                  }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis dataKey="name" stroke="#64748b" style={{ fontSize: '0.65rem' }} />
                    <YAxis stroke="#64748b" style={{ fontSize: '0.65rem' }} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.02)' }} contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
                    <Bar dataKey="seconds">
                      {bipStats.barData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <span style={{ fontSize: '0.65rem', color: '#64748b', textAlign: 'center' }}>Hacé click en una barra para saltar al inicio de esa fase en el video.</span>
            </div>

            {/* Pie Chart */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#cbd5e1' }}>Distribución de Tiempos</span>
              <div style={{ height: '140px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={bipStats.pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={45}
                      labelLine={true}
                      label={({ percent }) => `${((percent || 0) * 100).toFixed(0)}%`}
                    >
                      {bipStats.pieData.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem 0.65rem', justifyContent: 'center', fontSize: '0.65rem' }}>
                {bipStats.pieData.map((c: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: c.color }} />
                    <span style={{ color: '#94a3b8' }}>{c.name}:</span>
                    <span style={{ fontWeight: 700, color: '#fff' }}>{c.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* AI Trends Box */}
          <div style={{
            display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
            backgroundColor: 'rgba(245,158,11,0.03)', border: '1px solid rgba(245,158,11,0.1)',
            padding: '0.85rem 1.15rem', borderRadius: '10px'
          }}>
            <div style={{
              fontSize: '1.25rem', padding: '0.2rem 0.4rem', borderRadius: '6px',
              backgroundColor: 'rgba(245,158,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              💡
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Tendencia Táctica IA (BIP)
              </span>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#cbd5e1', lineHeight: 1.5 }}>
                {bipStats.aiAdvice}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 2. SECCIÓN: ACCIONES GRUPALES                                  */}
      {/* ───────────────────────────────────────────────────────────── */}
      {(activeSectionFilter === 'all' || activeSectionFilter === 'grupales') && (
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#8b5cf6', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              👥 2. Acciones Grupales (Formaciones, Fases y Fases Colectivas)
            </h4>
            <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.78rem' }}>
              Desglose detallado por Scrum, Lineout, Ruck, Maul, Salidas, Ataque Colectivo y Defensa.
            </p>
          </div>

          {/* Grid of the 7 Group Action Modules requested by user */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
            {stats.groupCategoriesList.map(gc => (
              <div
                key={gc.id}
                onClick={() => setSelectedGroupDetail(selectedGroupDetail === gc.id ? null : gc.id)}
                style={{
                  padding: '1.15rem',
                  borderRadius: '10px',
                  border: `1px solid ${selectedGroupDetail === gc.id ? gc.color : `${gc.color}30`}`,
                  backgroundColor: selectedGroupDetail === gc.id ? `${gc.color}15` : `${gc.color}08`,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.65rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontSize: '1.2rem' }}>{gc.icon}</span>
                    <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#ffffff' }}>{gc.name}</span>
                  </div>
                  <span style={{
                    fontSize: '0.7rem', fontWeight: 800, padding: '0.15rem 0.5rem', borderRadius: '12px',
                    backgroundColor: gc.successRate >= 60 ? 'rgba(16,185,129,0.15)' : 'rgba(245,158,11,0.15)',
                    color: gc.successRate >= 60 ? '#10b981' : '#f59e0b'
                  }}>
                    {gc.successRate}% Éxito
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem' }}>
                  <span style={{ fontSize: '1.75rem', fontWeight: 900, color: '#ffffff' }}>{gc.total}</span>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>acciones registradas</span>
                </div>

                {/* Positives vs Negatives bar */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                    <span style={{ color: '#10b981', fontWeight: 700 }}>✓ {gc.positive} efectivas</span>
                    <span style={{ color: '#ef4444', fontWeight: 700 }}>✗ {gc.negative} fallidas</span>
                  </div>
                  <div style={{ display: 'flex', height: '6px', borderRadius: '3px', overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.3)' }}>
                    <div style={{ width: `${gc.successRate}%`, backgroundColor: '#10b981', transition: 'width 0.3s' }} />
                    <div style={{ width: `${100 - gc.successRate}%`, backgroundColor: '#ef4444', transition: 'width 0.3s' }} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Detailed Event Inspector Panel for Selected Group Action */}
          {selectedGroupDetail && (
            <div style={{
              backgroundColor: 'rgba(15, 23, 42, 0.7)', padding: '1.25rem', borderRadius: '10px',
              border: '1px solid rgba(255, 255, 255, 0.08)', display: 'flex', flexDirection: 'column', gap: '0.75rem'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase' }}>
                  📋 Eventos Etiquetados en {stats.groupCategoriesMap[selectedGroupDetail as keyof typeof stats.groupCategoriesMap]?.name}
                </span>
                <button
                  onClick={() => setSelectedGroupDetail(null)}
                  style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '0.75rem' }}
                >
                  ✕ Cerrar
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '220px', overflowY: 'auto' }}>
                {stats.groupCategoriesMap[selectedGroupDetail as keyof typeof stats.groupCategoriesMap]?.events.map((ev, idx) => (
                  <div
                    key={ev.id || idx}
                    onClick={() => onJumpTo(ev.timestamp_seconds, 2)}
                    style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '0.5rem 0.75rem', borderRadius: '6px', backgroundColor: 'rgba(255,255,255,0.02)',
                      border: '1px solid rgba(255,255,255,0.04)', cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#60a5fa' }}>{formatTime(ev.timestamp_seconds)}</span>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#ffffff' }}>{ev.action_type}</span>
                      {ev.player_name && <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>({ev.player_name})</span>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{
                        fontSize: '0.68rem', fontWeight: 700, padding: '0.1rem 0.4rem', borderRadius: '4px',
                        backgroundColor: ev.stat_value === 'positive' ? 'rgba(16,185,129,0.15)' : ev.stat_value === 'negative' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)',
                        color: ev.stat_value === 'positive' ? '#10b981' : ev.stat_value === 'negative' ? '#ef4444' : '#f59e0b'
                      }}>
                        {ev.stat_value}
                      </span>
                      <span style={{ fontSize: '0.7rem', color: '#f59e0b', fontWeight: 600 }}>Ir a video ➔</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 3. SECCIÓN: ACCIONES INDIVIDUALES (SOPA DE ESTADÍSTICAS)       */}
      {/* ───────────────────────────────────────────────────────────── */}
      {(activeSectionFilter === 'all' || activeSectionFilter === 'individuales') && (
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                👤 3. Sopa de Estadísticas Individuales (Matriz por Jugador)
              </h4>
              <p style={{ margin: '0.25rem 0 0', color: '#94a3b8', fontSize: '0.78rem' }}>
                Tabla completa de rendimiento individual con volumen de juego, tackles, pases, portadores y penales.
              </p>
            </div>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>
              {stats.playerMatrixList.length} Atletas con participación activa
            </span>
          </div>

          {/* Sopa de Estadísticas Matrix Table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', color: '#94a3b8', textAlign: 'left', textTransform: 'uppercase', fontSize: '0.68rem', letterSpacing: '0.5px' }}>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Jugador</th>
                  <th style={{ padding: '0.75rem 0.5rem' }}>Posición</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>Total Acciones</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>Tackles (✓/✗)</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>Portadores</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>Pases / Patadas</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'center' }}>Infracciones</th>
                  <th style={{ padding: '0.75rem 0.5rem', textAlign: 'right' }}>Efectividad</th>
                </tr>
              </thead>
              <tbody>
                {stats.playerMatrixList.map((ply, idx) => (
                  <tr 
                    key={ply.id || idx} 
                    style={{ 
                      borderBottom: '1px solid rgba(255,255,255,0.03)',
                      backgroundColor: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)'
                    }}
                  >
                    <td style={{ padding: '0.65rem 0.5rem', fontWeight: 700, color: '#ffffff' }}>
                      {ply.name}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', color: '#94a3b8' }}>
                      {ply.position}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 800, color: '#60a5fa' }}>
                      {ply.total}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center' }}>
                      <span style={{ color: '#10b981', fontWeight: 700 }}>{ply.tacklesPositive}</span>
                      <span style={{ color: '#64748b' }}> / </span>
                      <span style={{ color: '#ef4444', fontWeight: 700 }}>{ply.tacklesNegative}</span>
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 600, color: '#cbd5e1' }}>
                      {ply.carries}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 600, color: '#cbd5e1' }}>
                      {ply.kicksPasses}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', textAlign: 'center', fontWeight: 700, color: ply.penalties > 0 ? '#ef4444' : '#94a3b8' }}>
                      {ply.penalties}
                    </td>
                    <td style={{ padding: '0.65rem 0.5rem', textAlign: 'right' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
                        <span style={{
                          fontWeight: 800,
                          color: ply.efficiency >= 70 ? '#10b981' : ply.efficiency >= 50 ? '#f59e0b' : '#ef4444'
                        }}>
                          {ply.efficiency}%
                        </span>
                        <div style={{ width: '50px', height: '5px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '2.5px', overflow: 'hidden' }}>
                          <div style={{ width: `${ply.efficiency}%`, height: '100%', backgroundColor: ply.efficiency >= 70 ? '#10b981' : ply.efficiency >= 50 ? '#f59e0b' : '#ef4444' }} />
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ───────────────────────────────────────────────────────────── */}
      {/* 4. VISTA GENERAL DE GRÁFICOS Y BOTONES (SIEMPRE DISPONIBLE)   */}
      {/* ───────────────────────────────────────────────────────────── */}
      {activeSectionFilter === 'all' && (
        <>
          {/* Action category % summary bar */}
          {stats.actionCategoryList.length > 0 && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h4 style={{ margin: '0 0 1rem 0', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                📊 Distribución de Acciones por Tipo
              </h4>
              <div style={{ display: 'flex', height: '24px', borderRadius: '8px', overflow: 'hidden', marginBottom: '0.75rem' }}>
                {stats.actionCategoryList.map(cat => (
                  <div
                    key={cat.name}
                    title={`${cat.name}: ${cat.pct}%`}
                    style={{ width: `${cat.pct}%`, minWidth: cat.pct > 0 ? '2px' : 0, backgroundColor: cat.color, transition: 'width 0.4s ease' }}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                {stats.actionCategoryList.map(cat => (
                  <div key={cat.name} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: cat.color, flexShrink: 0 }} />
                    <span style={{ color: '#e2e8f0', fontWeight: 600, textTransform: 'capitalize' }}>{cat.name}</span>
                    <span style={{ color: '#64748b' }}>{cat.pct}% ({cat.total})</span>
                    <span style={{ color: cat.successRate >= 50 ? '#10b981' : '#f87171', fontSize: '0.72rem' }}>
                      {cat.successRate}% éxito
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PER-BUTTON STATS DASHBOARD */}
          {stats.buttonStatsList.length > 0 && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h4 style={{ margin: '0 0 1rem 0', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                🏷️ Estadísticas por Botón de Evento
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>
                  — {stats.buttonStatsList.length} botones activos
                </span>
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {stats.buttonStatsList.map(bs => {
                  const wonPct = bs.positive + bs.negative > 0 ? Math.round((bs.positive / (bs.positive + bs.negative)) * 100) : 50;
                  const lostPct = 100 - wonPct;
                  return (
                    <div
                      key={bs.name}
                      style={{
                        borderRadius: '10px',
                        border: `1px solid ${bs.color}30`,
                        backgroundColor: `${bs.color}08`,
                        padding: '1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.6rem'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <div style={{ width: '12px', height: '12px', borderRadius: '3px', backgroundColor: bs.color, flexShrink: 0 }} />
                          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#f1f5f9', textTransform: 'capitalize' }}>
                            {bs.name}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: '#64748b', backgroundColor: 'rgba(255,255,255,0.05)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                            {bs.action_type}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#f1f5f9', lineHeight: 1 }}>{bs.total}</span>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', minWidth: '80px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                              <span style={{ color: '#10b981' }}>✓ {bs.positive} gan.</span>
                              <span style={{ color: '#ef4444' }}>✗ {bs.negative} perd.</span>
                            </div>
                            <div style={{ display: 'flex', height: '6px', borderRadius: '3px', overflow: 'hidden', backgroundColor: '#1e293b' }}>
                              <div style={{ width: `${wonPct}%`, backgroundColor: '#10b981', transition: 'width 0.3s' }} />
                              <div style={{ width: `${lostPct}%`, backgroundColor: '#ef4444', transition: 'width 0.3s' }} />
                            </div>
                            <span style={{ fontSize: '0.7rem', color: wonPct >= 50 ? '#10b981' : '#f87171', fontWeight: 600, textAlign: 'right' }}>
                              {wonPct}% efectividad
                            </span>
                          </div>
                        </div>
                      </div>

                      {bs.byPlayerList.length > 0 && (
                        <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                          {bs.byPlayerList.map(ply => {
                            const plyPct = ply.positive + ply.negative > 0 ? Math.round((ply.positive / (ply.positive + ply.negative)) * 100) : 50;
                            const plyBarW = bs.total > 0 ? Math.round((ply.total / bs.total) * 100) : 0;
                            return (
                              <div key={ply.name} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto 60px', gap: '0.5rem', alignItems: 'center' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.1rem' }}>
                                  <span style={{ fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 500 }}>
                                    {ply.name === 'Sin Atleta' ? (
                                      <span style={{ color: '#475569', fontStyle: 'italic' }}>Sin atleta vinculado</span>
                                    ) : ply.name}
                                  </span>
                                  <div style={{ height: '4px', borderRadius: '2px', backgroundColor: '#1e293b', overflow: 'hidden' }}>
                                    <div style={{ width: `${plyBarW}%`, height: '100%', backgroundColor: bs.color, opacity: 0.6 }} />
                                  </div>
                                </div>
                                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f1f5f9', textAlign: 'right' }}>
                                  {ply.total}
                                </span>
                                <span style={{ fontSize: '0.72rem', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                  <span style={{ color: '#10b981' }}>{ply.positive}✓</span>
                                  {' '}<span style={{ color: '#ef4444' }}>{ply.negative}✗</span>
                                </span>
                                <span style={{
                                  fontSize: '0.72rem', fontWeight: 700,
                                  color: plyPct >= 60 ? '#10b981' : plyPct >= 40 ? '#f59e0b' : '#ef4444',
                                  textAlign: 'right'
                                }}>
                                  {plyPct}%
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Visual Charts & Comparisons */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '1.5rem', flexWrap: 'wrap' }}>
            
            {/* Left Column: Recharts */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div className="card" style={{ height: '320px' }}>
                <h4 style={{ margin: '0 0 1rem 0', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <BarChart2 size={16} /> Total de Acciones por Tipo
                </h4>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={stats.actionFrequencies}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="name" stroke="#94a3b8" />
                    <YAxis stroke="#94a3b8" />
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)' }} />
                    <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Zone Breakdown */}
              <div className="card">
                <h4 style={{ margin: '0 0 1rem 0', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <MapPin size={16} /> Distribución por Zonas de Campo
                </h4>
                {stats.zoneFrequencies.length === 0 ? (
                  <p style={{ fontStyle: 'italic', fontSize: '0.8rem', color: '#64748b', margin: 0 }}>Ninguna zona registrada en las jugadas.</p>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '0.75rem' }}>
                    {stats.zoneFrequencies.map(z => (
                      <div 
                        key={z.name} 
                        style={{ 
                          backgroundColor: 'rgba(255,255,255,0.02)', padding: '0.5rem 0.75rem', borderRadius: '6px',
                          border: '1px solid rgba(255,255,255,0.05)', display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                        }}
                      >
                        <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e2e8f0' }}>{z.name}</span>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.1)', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>{z.count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Teams & Labels */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div className="card" style={{ height: '320px' }}>
                <h4 style={{ margin: '0 0 1rem 0', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <Users size={16} /> Comparación por Equipos (Distribución)
                </h4>
                <ResponsiveContainer width="100%" height="90%">
                  <PieChart>
                    <Pie
                      data={stats.teamComparison}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="count"
                    >
                      <Cell fill="#3b82f6" />
                      <Cell fill="#ef4444" />
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)' }} />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="card">
                <h4 style={{ margin: '0 0 1rem 0', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <Tag size={16} /> Frecuencia de Etiquetas
                </h4>
                {stats.labelFrequencies.length === 0 ? (
                  <p style={{ fontStyle: 'italic', fontSize: '0.8rem', color: '#64748b', margin: 0 }}>Ninguna etiqueta registrada en las jugadas.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '200px', overflowY: 'auto' }}>
                    {stats.labelFrequencies.sort((a,b) => b.count - a.count).map(l => (
                      <div 
                        key={l.name} 
                        style={{ 
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          backgroundColor: 'rgba(245,158,11,0.03)', padding: '0.4rem 0.6rem', borderRadius: '6px',
                          border: '1px solid rgba(245,158,11,0.1)'
                        }}
                      >
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#f59e0b' }}>{l.name}</span>
                        <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f59e0b' }}>{l.count} inst.</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Heatmap Section */}
          {filteredEvents.some(e => e.zone_coords) && (
            <div className="card" style={{ padding: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.75rem 0', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                📍 Mapa de Calor de Jugadas
                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>
                  — {filteredEvents.filter(e => e.zone_coords).length} eventos con ubicación
                </span>
              </h4>
              <div style={{ position: 'relative', width: '100%', borderRadius: '8px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)' }}>
                {activeSport === 'rugby' ? (
                  <svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', display: 'block', backgroundColor: '#14532d' }}>
                    <rect x="0" y="0" width="400" height="260" fill="#166534" />
                    {[0,1,2,3,4,5,6,7,8,9].map(i => (
                      <rect key={i} x={i*40} y="0" width="20" height="260" fill="rgba(0,0,0,0.06)" />
                    ))}
                    <rect x="30" y="10" width="340" height="240" fill="none" stroke="white" strokeWidth="1.5" />
                    <rect x="30" y="10" width="40" height="240" fill="rgba(255,255,255,0.04)" stroke="white" strokeWidth="1" />
                    <rect x="330" y="10" width="40" height="240" fill="rgba(255,255,255,0.04)" stroke="white" strokeWidth="1" />
                    <line x1="110" y1="10" x2="110" y2="250" stroke="white" strokeWidth="1" strokeDasharray="4,3" />
                    <line x1="290" y1="10" x2="290" y2="250" stroke="white" strokeWidth="1" strokeDasharray="4,3" />
                    <line x1="200" y1="10" x2="200" y2="250" stroke="white" strokeWidth="1.5" />
                    {filteredEvents.filter(e => e.zone_coords).map(ev => {
                      const [cx, cy] = (ev.zone_coords || '50,50').split(',').map(Number);
                      const px = cx / 100 * 400;
                      const py = cy / 100 * 260;
                      const dotColor = ev.stat_value === 'positive' ? '#10b981' : ev.stat_value === 'negative' ? '#ef4444' : '#f59e0b';
                      const playerObj = players.find(p => p.id === ev.player_id);
                      return (
                        <g key={ev.id} style={{ cursor: 'pointer' }} onClick={() => onJumpTo(ev.timestamp_seconds, 3)}>
                          <circle cx={px} cy={py} r="8" fill={dotColor} opacity="0.75" />
                          <circle cx={px} cy={py} r="8" fill="none" stroke="white" strokeWidth="0.8" opacity="0.4" />
                          <title>{ev.action_type} — {playerObj?.full_name || 'Sin atleta'} ({formatTime(ev.timestamp_seconds)})</title>
                        </g>
                      );
                    })}
                  </svg>
                ) : (
                  <svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg" style={{ width: '100%', display: 'block', backgroundColor: '#1e3a8a' }}>
                    <rect x="0" y="0" width="400" height="260" fill="#1e40af" />
                    <rect x="20" y="10" width="360" height="240" fill="none" stroke="white" strokeWidth="1.5" />
                    <line x1="200" y1="10" x2="200" y2="250" stroke="white" strokeWidth="1.5" />
                    <circle cx="200" cy="130" r="30" fill="none" stroke="white" strokeWidth="1" />
                    <path d="M 20,70 A 60,60 0 0 1 20,190 Z" fill="none" stroke="white" strokeWidth="1" />
                    <path d="M 380,70 A 60,60 0 0 0 380,190 Z" fill="none" stroke="white" strokeWidth="1" />
                    {filteredEvents.filter(e => e.zone_coords).map(ev => {
                      const [cx, cy] = (ev.zone_coords || '50,50').split(',').map(Number);
                      const px = cx / 100 * 400;
                      const py = cy / 100 * 260;
                      const dotColor = ev.stat_value === 'positive' ? '#10b981' : ev.stat_value === 'negative' ? '#ef4444' : '#f59e0b';
                      const playerObj = players.find(p => p.id === ev.player_id);
                      return (
                        <g key={ev.id} style={{ cursor: 'pointer' }} onClick={() => onJumpTo(ev.timestamp_seconds, 3)}>
                          <circle cx={px} cy={py} r="8" fill={dotColor} opacity="0.75" />
                          <circle cx={px} cy={py} r="8" fill="none" stroke="white" strokeWidth="0.8" opacity="0.4" />
                          <title>{ev.action_type} — {playerObj?.full_name || 'Sin atleta'} ({formatTime(ev.timestamp_seconds)})</title>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>
          )}
        </>
      )}

    </div>
  );
}
export default Estadisticas;
