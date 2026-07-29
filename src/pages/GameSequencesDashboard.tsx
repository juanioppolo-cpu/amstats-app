import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams, useOutletContext } from 'react-router';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
  PieChart,
  Pie
} from 'recharts';
import {
  Trophy,
  Activity,
  Clock,
  Plus,
  TrendingUp,
  FileSpreadsheet,
  AlertCircle,
  Sparkles,
  RotateCw
} from 'lucide-react';
import { toast } from 'sonner';
import type { Match, GameSequence } from '@/components/video-tagging/types';

const BUCKETS = [
  { name: '0-30s', color: '#34d399', test: (s: number) => s <= 30 },
  { name: '30-45s', color: '#60a5fa', test: (s: number) => s > 30 && s <= 45 },
  { name: '45-60s', color: '#f59e0b', test: (s: number) => s > 45 && s <= 60 },
  { name: '60-90s', color: '#a78bfa', test: (s: number) => s > 60 && s <= 90 },
  { name: '+90s', color: '#f87171', test: (s: number) => s > 90 }
];

export default function GameSequencesDashboard() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeDivision } = useOutletContext<any>();

  const [matches, setMatches] = useState<Match[]>([]);
  const [sequences, setSequences] = useState<GameSequence[]>([]);
  const [loading, setLoading] = useState(true);

  // Active filter params
  const activeMatchIdParam = searchParams.get('matchId') || '';
  const activeRivalParam = searchParams.get('rival') || '';
  const activeRondaParam = searchParams.get('ronda') || '';

  const loadData = async () => {
    setLoading(true);

    if (!isSupabaseConfigured) {
      // Offline LocalStorage loader
      const storedMatches = localStorage.getItem('mock_matches');
      const storedSeqs = localStorage.getItem('mock_game_sequences');

      const matchesList: Match[] = storedMatches ? JSON.parse(storedMatches) : [];
      const seqsList: GameSequence[] = storedSeqs ? JSON.parse(storedSeqs) : [];

      setMatches(matchesList);
      setSequences(seqsList);
    } else {
      // Supabase loader
      try {
        const { data: mList } = await supabase.from('matches').select('*').order('date', { ascending: false });
        const { data: sList } = await supabase.from('game_sequences').select('*');
        if (mList) setMatches(mList);
        if (sList) setSequences(sList);
      } catch (err) {
        console.error(err);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filter matches matching activeDivision
  const divisionMatches = useMemo(() => {
    const teamId = activeDivision === 'Plantel Superior' ? '22222222-1111-1111-1111-111111111111' : '33333333-1111-1111-1111-111111111111';
    return matches.filter(m => m.team_id === teamId);
  }, [matches, activeDivision]);

  // Seeding mockup data triggers
  const handleSeedMockData = () => {
    const orgId = '11111111-1111-1111-1111-111111111111';
    const teamId = activeDivision === 'Plantel Superior' ? '22222222-1111-1111-1111-111111111111' : '33333333-1111-1111-1111-111111111111';

    const mockMatches: Match[] = [
      { id: 'match-mock-1', organization_id: orgId, team_id: teamId, opponent: 'San Cirano', date: '2026-07-04', competition: 'Torneo Local', ronda: 'Ida', resultado: 'Perdido', youtube_video_url: '', youtube_video_id: '' },
      { id: 'match-mock-2', organization_id: orgId, team_id: teamId, opponent: 'Olivos', date: '2026-07-07', competition: 'Torneo Local', ronda: 'Ida', resultado: 'Ganado', youtube_video_url: '', youtube_video_id: '' },
      { id: 'match-mock-3', organization_id: orgId, team_id: teamId, opponent: 'Belgrano Athletic', date: '2026-07-11', competition: 'Torneo Local', ronda: 'Ida', resultado: 'Ganado', youtube_video_url: '', youtube_video_id: '' },
      { id: 'match-mock-4', organization_id: orgId, team_id: teamId, opponent: 'San Cirano', date: '2026-07-25', competition: 'Torneo Local', ronda: 'Vuelta', resultado: 'Ganado', youtube_video_url: '', youtube_video_id: '' }
    ];

    const mockSeqs: GameSequence[] = [];
    // San Cirano Ida sequences
    const ciranoDurations = [25, 42, 65, 12, 58, 82, 31, 98, 14, 47, 52, 110, 28, 41, 60];
    ciranoDurations.forEach((d, idx) => {
      mockSeqs.push({ id: `seq-mock-1-${idx}`, match_id: 'match-mock-1', seq_number: idx + 1, duration_seconds: d });
    });

    // Olivos sequences
    const olivosDurations = [18, 32, 45, 15, 29, 61, 74, 23, 38, 51, 12, 68, 20, 35, 41, 14, 30, 55];
    olivosDurations.forEach((d, idx) => {
      mockSeqs.push({ id: `seq-mock-2-${idx}`, match_id: 'match-mock-2', seq_number: idx + 1, duration_seconds: d });
    });

    // Belgrano sequences
    const belgranoDurations = [30, 55, 12, 44, 76, 21, 65, 88, 19, 39, 48, 92, 24, 35, 50, 11, 28, 40, 62, 17, 33, 45];
    belgranoDurations.forEach((d, idx) => {
      mockSeqs.push({ id: `seq-mock-3-${idx}`, match_id: 'match-mock-3', seq_number: idx + 1, duration_seconds: d });
    });

    // San Cirano Vuelta sequences
    const ciranoVueltaDurations = [45, 62, 28, 77, 33, 50, 95, 21, 38];
    ciranoVueltaDurations.forEach((d, idx) => {
      mockSeqs.push({ id: `seq-mock-4-${idx}`, match_id: 'match-mock-4', seq_number: idx + 1, duration_seconds: d });
    });

    if (!isSupabaseConfigured) {
      localStorage.setItem('mock_matches', JSON.stringify([...matches, ...mockMatches]));
      localStorage.setItem('mock_game_sequences', JSON.stringify([...sequences, ...mockSeqs]));
      toast.success('Se han cargado partidos de prueba (Ida y Vuelta).');
      loadData();
      setSearchParams({ matchId: 'match-mock-4', rival: 'San Cirano', ronda: 'Vuelta' });
    } else {
      toast.info('Para Supabase, por favor subí el archivo de prueba desde la pestaña Importar.');
    }
  };

  // Determine active match with exact ID & Ronda support
  const selectedMatch = useMemo(() => {
    if (activeMatchIdParam) {
      const found = divisionMatches.find(m => m.id === activeMatchIdParam);
      if (found) return found;
    }
    if (!activeRivalParam || activeRivalParam === 'todos') return null;

    if (activeRondaParam) {
      const foundByRonda = divisionMatches.find(
        m => m.opponent.toLowerCase() === activeRivalParam.toLowerCase() &&
             m.ronda?.toLowerCase() === activeRondaParam.toLowerCase()
      );
      if (foundByRonda) return foundByRonda;
    }

    return divisionMatches.find(m => m.opponent.toLowerCase() === activeRivalParam.toLowerCase()) || null;
  }, [divisionMatches, activeMatchIdParam, activeRivalParam, activeRondaParam]);

  // Selected sequences
  const selectedSequences = useMemo(() => {
    if (selectedMatch) {
      return sequences.filter(s => s.match_id === selectedMatch.id).sort((a, b) => a.seq_number - b.seq_number);
    }
    const matchIds = divisionMatches.map(m => m.id);
    return sequences
      .filter(s => matchIds.includes(s.match_id))
      .sort((a, b) => {
        const matchA = divisionMatches.find(m => m.id === a.match_id);
        const matchB = divisionMatches.find(m => m.id === b.match_id);
        const dateA = matchA?.date || '';
        const dateB = matchB?.date || '';
        if (dateA !== dateB) return dateA.localeCompare(dateB);
        return a.seq_number - b.seq_number;
      });
  }, [sequences, selectedMatch, divisionMatches]);

  // KPIs
  const totalMatchesCount = divisionMatches.length;
  const winsCount = divisionMatches.filter(m => m.resultado === 'Ganado').length;
  const effectivenessPct = totalMatchesCount > 0 ? Math.round((winsCount / totalMatchesCount) * 100) : 0;
  
  const averageDuration = useMemo(() => {
    if (selectedSequences.length === 0) return 0;
    const sum = selectedSequences.reduce((acc, curr) => acc + curr.duration_seconds, 0);
    return Math.round(sum / selectedSequences.length);
  }, [selectedSequences]);

  const bipSumSeconds = useMemo(() => {
    return selectedSequences.reduce((acc, s) => acc + s.duration_seconds, 0);
  }, [selectedSequences]);

  const bipFormatted = useMemo(() => {
    const mins = Math.floor(bipSumSeconds / 60);
    const secs = bipSumSeconds % 60;
    return `${mins}m ${secs}s`;
  }, [bipSumSeconds]);

  const minDuration = useMemo(() => {
    if (selectedSequences.length === 0) return 0;
    return Math.min(...selectedSequences.map(s => s.duration_seconds));
  }, [selectedSequences]);

  const maxDuration = useMemo(() => {
    if (selectedSequences.length === 0) return 0;
    return Math.max(...selectedSequences.map(s => s.duration_seconds));
  }, [selectedSequences]);

  // Recharts Bar colors mapper
  const barChartData = useMemo(() => {
    return selectedSequences.map(s => {
      // Find matching bucket color
      const bucket = BUCKETS.find(b => b.test(s.duration_seconds)) || BUCKETS[0];
      const match = divisionMatches.find(m => m.id === s.match_id);
      const oppLabel = match ? match.opponent.substring(0, 4) : '';
      return {
        name: selectedMatch ? `Sec. ${s.seq_number}` : `${oppLabel} S${s.seq_number}`,
        seconds: s.duration_seconds,
        color: bucket.color
      };
    });
  }, [selectedSequences, selectedMatch, divisionMatches]);

  // Recharts Pie buckets distribution
  const pieChartData = useMemo(() => {
    const counts = BUCKETS.map(b => ({ name: b.name, value: 0, color: b.color }));
    selectedSequences.forEach(s => {
      BUCKETS.forEach((b, idx) => {
        if (b.test(s.duration_seconds)) {
          counts[idx].value++;
        }
      });
    });
    // Filter out buckets with 0 count to render cleanly
    return counts.filter(c => c.value > 0);
  }, [selectedSequences]);

  if (loading) return <div style={{ color: '#fff', padding: '3rem', textAlign: 'center' }}>Cargando análisis de secuencias...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 950, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity color="#f59e0b" /> Secuencias de Juego
          </h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>Análisis táctico de fases de juego y control de tiempo de pelota viva.</p>
        </div>

        <button
          onClick={() => navigate('/secuencias/importar')}
          className="btn-primary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.55rem 1.25rem', backgroundColor: '#f59e0b', borderColor: '#f59e0b' }}
        >
          <Plus size={16} /> Importar Datos
        </button>
      </div>

      {divisionMatches.length === 0 ? (
        // Empty State
        <div style={{
          padding: '6rem 2rem', textAlign: 'center', display: 'flex', flexDirection: 'column',
          alignItems: 'center', gap: '1.25rem', border: '1px dashed rgba(255,255,255,0.05)',
          borderRadius: '16px', backgroundColor: 'rgba(15,23,42,0.1)'
        }}>
          <AlertCircle size={48} color="#f59e0b" style={{ opacity: 0.8 }} />
          <div>
            <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>No hay secuencias cargadas</h3>
            <p style={{ margin: '0.25rem 0 0', color: '#64748b', fontSize: '0.85rem', maxWidth: '420px' }}>
              Todavía no importaste secuencias de juego para el equipo de **{activeDivision}** en esta temporada.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '1rem' }}>
            <button
              onClick={() => navigate('/secuencias/importar')}
              className="btn-primary"
              style={{ padding: '0.55rem 1.5rem', backgroundColor: '#f59e0b', borderColor: '#f59e0b' }}
            >
              <FileSpreadsheet size={15} style={{ marginRight: '0.25rem' }} /> Importar Excel / CSV
            </button>
            
            <button
              onClick={handleSeedMockData}
              className="btn-secondary"
              style={{ padding: '0.55rem 1.5rem' }}
            >
              Cargar Partidos de Prueba (Mock)
            </button>
          </div>
        </div>
      ) : (
        // Active Dashboard Grid
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          {/* Rival Pill Selectors */}
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '1rem' }}>
            <button
              onClick={() => setSearchParams({ rival: 'todos' })}
              style={{
                fontSize: '0.75rem', padding: '0.35rem 0.85rem', borderRadius: '8px', cursor: 'pointer',
                backgroundColor: (!activeRivalParam || activeRivalParam === 'todos') ? 'rgba(245,158,11,0.2)' : 'rgba(255,255,255,0.01)',
                border: (!activeRivalParam || activeRivalParam === 'todos') ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.05)',
                color: (!activeRivalParam || activeRivalParam === 'todos') ? '#f59e0b' : '#cbd5e1', fontWeight: 800,
                transition: 'all 0.15s ease'
              }}
            >
              Todos los Partidos
            </button>
            {divisionMatches.map(m => {
              const isSel = selectedMatch?.id === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setSearchParams({ matchId: m.id, rival: m.opponent, ronda: m.ronda || 'Ida' })}
                  style={{
                    fontSize: '0.75rem', padding: '0.35rem 0.85rem', borderRadius: '8px', cursor: 'pointer',
                    backgroundColor: isSel ? 'rgba(245,158,11,0.2)' : 'rgba(255,255,255,0.01)',
                    border: isSel ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.05)',
                    color: isSel ? '#f59e0b' : '#cbd5e1', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span>{m.opponent} ({m.ronda})</span>
                  <span style={{
                    fontSize: '0.6rem', padding: '0.05rem 0.25rem', borderRadius: '4px',
                    backgroundColor: m.resultado === 'Ganado' ? 'rgba(52,211,153,0.15)' : 'rgba(239,68,68,0.15)',
                    color: m.resultado === 'Ganado' ? '#34d399' : '#f87171'
                  }}>{m.resultado === 'Ganado' ? 'G' : 'P'}</span>
                </button>
              );
            })}
          </div>

          {/* KPIs Header Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1.25rem' }} className="responsive-editor-grid">
            
            <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'rgba(245,158,11,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#f59e0b' }}>
                <Trophy size={20} />
              </div>
              <div>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Partidos Totales</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 900 }}>{totalMatchesCount} <span style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 500 }}>({winsCount} G - {totalMatchesCount - winsCount} P)</span></span>
              </div>
            </div>

            <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'rgba(52,211,153,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34d399' }}>
                <TrendingUp size={20} />
              </div>
              <div>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Efectividad</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#34d399' }}>{effectivenessPct}%</span>
              </div>
            </div>

            <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'rgba(167,139,250,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#a78bfa' }}>
                <Activity size={20} />
              </div>
              <div>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Secuencias ({selectedMatch ? selectedMatch.opponent : 'Todos'})</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 900 }}>{selectedSequences.length} fases</span>
              </div>
            </div>

            <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'rgba(52,211,153,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34d399' }}>
                <Activity size={20} fill="#34d399" style={{ opacity: 0.8 }} />
              </div>
              <div>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Tiempo BIP (Total)</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#34d399' }}>
                  {bipFormatted}
                  <span style={{ fontSize: '0.72rem', color: '#64748b', display: 'block', marginTop: '0.15rem', fontWeight: 500 }}>Mín: {minDuration}s | Máx: {maxDuration}s</span>
                </span>
              </div>
            </div>

            <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '40px', height: '40px', borderRadius: '10px', backgroundColor: 'rgba(96,165,250,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#60a5fa' }}>
                <Clock size={20} />
              </div>
              <div>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Duración Promedio</span>
                <span style={{ fontSize: '1.25rem', fontWeight: 900, color: '#60a5fa' }}>{averageDuration} segundos</span>
              </div>
            </div>

          </div>

          {/* Charts Row */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', alignItems: 'stretch' }} className="responsive-editor-grid">
            
            {/* Bar Chart card */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '380px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>Duración por Secuencia</h4>
                <p style={{ margin: 0, color: '#64748b', fontSize: '0.75rem' }}>Evolución cronológica de la duración de cada fase (segundos).</p>
              </div>

              {selectedSequences.length > 0 ? (
                <div style={{ flex: 1, minHeight: '280px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barChartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                      <XAxis dataKey="name" stroke="#64748b" fontSize={9} />
                      <YAxis stroke="#64748b" fontSize={10} unit="s" />
                      <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
                      <ReferenceLine y={averageDuration} stroke="#ef4444" strokeDasharray="3 3" label={{ value: `Promedio: ${averageDuration}s`, fill: '#ef4444', fontSize: 10, position: 'top' }} />
                      <Bar dataKey="seconds" radius={[4, 4, 0, 0]}>
                        {barChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#64748b', fontSize: '0.8rem' }}>
                  Sin secuencias para este partido.
                </div>
              )}
            </div>

            {/* Pie Chart card */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: '380px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800 }}>Distribución por Buckets</h4>
                <p style={{ margin: 0, color: '#64748b', fontSize: '0.75rem' }}>Proporción de secuencias clasificadas según duración.</p>
              </div>

              {selectedSequences.length > 0 ? (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyItems: 'center', justifySelf: 'center', justifyContent: 'center', gap: '1rem' }}>
                  <div style={{ height: '180px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', color: '#fff' }} />
                        <Pie
                          data={pieChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={52}
                          labelLine={true}
                          label={({ percent }) => `${((percent || 0) * 100).toFixed(0)}%`}
                        >
                          {pieChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Legend listing */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem 1rem', justifyContent: 'center', fontSize: '0.72rem' }}>
                    {pieChartData.map((c, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: c.color }} />
                        <span style={{ color: '#94a3b8' }}>{c.name}:</span>
                        <span style={{ fontWeight: 700, color: '#fff' }}>{c.value} ({Math.round((c.value / selectedSequences.length) * 100)}%)</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1, color: '#64748b', fontSize: '0.8rem' }}>
                  Sin datos.
                </div>
              )}
            </div>

          </div>



          {/* AI Tactical Insights Panel */}
          <TacticalAITrends matches={divisionMatches} sequences={sequences} />

        </div>
      )}

    </div>
  );
}

interface TacticalAITrendsProps {
  matches: Match[];
  sequences: GameSequence[];
}

function TacticalAITrends({ matches, sequences }: TacticalAITrendsProps) {
  const [analyzing, setAnalyzing] = useState(false);
  const [insights, setInsights] = useState<string[]>([]);
  const [recommendation, setRecommendation] = useState('');

  const runAnalysis = () => {
    setAnalyzing(true);
    setTimeout(() => {
      const winMatches = matches.filter(m => m.resultado === 'Ganado');
      const lossMatches = matches.filter(m => m.resultado === 'Perdido');

      const winSeqs = sequences.filter(s => winMatches.some(m => m.id === s.match_id));
      const lossSeqs = sequences.filter(s => lossMatches.some(m => m.id === s.match_id));

      const winAvg = winSeqs.length > 0 ? Math.round(winSeqs.reduce((acc, s) => acc + s.duration_seconds, 0) / winSeqs.length) : 0;
      const lossAvg = lossSeqs.length > 0 ? Math.round(lossSeqs.reduce((acc, s) => acc + s.duration_seconds, 0) / lossSeqs.length) : 0;

      const newInsights: string[] = [];

      // Pattern 1: Long sequences correlation (>= 3 sequences > 90s)
      const matchLongSeqStats = matches.map(m => {
        const matchSeqs = sequences.filter(s => s.match_id === m.id);
        const longCount = matchSeqs.filter(s => s.duration_seconds > 90).length;
        return { matchId: m.id, opponent: m.opponent, resultado: m.resultado, longCount };
      });

      const matchesWith3PlusLongSeqs = matchLongSeqStats.filter(m => m.longCount >= 3);
      if (matchesWith3PlusLongSeqs.length > 0) {
        const winsWith3Plus = matchesWith3PlusLongSeqs.filter(m => m.resultado === 'Ganado').length;
        const winRate = Math.round((winsWith3Plus / matchesWith3PlusLongSeqs.length) * 100);
        
        if (winRate >= 66) {
          newInsights.push(`🔥 Factor de definición: El ${winRate}% de los partidos donde logramos 3 o más secuencias de +90s terminaron en victoria (ej. ${matchesWith3PlusLongSeqs.filter(m => m.resultado === 'Ganado').map(m => m.opponent).slice(0, 2).join(', ')}). Sostener posesiones extensas fatiga decisivamente al rival.`);
        } else if (winRate <= 33) {
          newInsights.push(`⚠️ Ineficiencia en fases largas: El ${100 - winRate}% de los partidos con 3 o más secuencias de +90s terminaron en derrota. Esto indica que el equipo fatiga su ataque sin lograr quebrar la línea defensiva, regalando posesiones cansados.`);
        } else {
          newInsights.push(`ℹ️ Posesiones extensas: Se registraron fases de más de 90 segundos en ${matchesWith3PlusLongSeqs.length} partidos, con efectividad equilibrada (${winRate}% ganados).`);
        }
      } else {
        const totalLongSeqs = sequences.filter(s => s.duration_seconds > 90).length;
        if (totalLongSeqs > 0) {
          const winLongCount = winSeqs.filter(s => s.duration_seconds > 90).length;
          const lossLongCount = lossSeqs.filter(s => s.duration_seconds > 90).length;
          newInsights.push(`📊 Posesiones límite: Se registraron ${totalLongSeqs} secuencias largas (+90s) esta temporada. ${winLongCount} ocurrieron en victorias y ${lossLongCount} en derrotas.`);
        }
      }

      // Pattern 2: Average duration comparison
      if (winAvg > 0 && lossAvg > 0) {
        if (winAvg > lossAvg * 1.08) {
          newInsights.push(`⚡ Posesión controlada: En partidos ganados, el promedio por secuencia fue de ${winAvg}s, un ${Math.round(((winAvg - lossAvg) / lossAvg) * 100)}% superior al de derrotas (${lossAvg}s). El control de pelota favorece nuestro resultado.`);
        } else if (lossAvg > winAvg * 1.08) {
          newInsights.push(`⚠️ Alerta de juego lento: Las secuencias en partidos perdidos son más largas en promedio (${lossAvg}s vs ${winAvg}s en ganados). Esto suele sugerir falta de profundidad en el ataque y posesiones improductivas.`);
        } else {
          newInsights.push(`🎯 Estabilidad temporal: El promedio de duración por fase se mantiene consistente tanto en victorias (${winAvg}s) como en derrotas (${lossAvg}s).`);
        }
      }

      // Pattern 3: Short sequences (0-30s) ratio
      if (winSeqs.length > 0 && lossSeqs.length > 0) {
        const winShortPct = Math.round((winSeqs.filter(s => s.duration_seconds <= 30).length / winSeqs.length) * 100);
        const lossShortPct = Math.round((lossSeqs.filter(s => s.duration_seconds <= 30).length / lossSeqs.length) * 100);
        if (winShortPct > lossShortPct + 5) {
          newInsights.push(`⚡ Transiciones rápidas: En partidos ganados, las secuencias cortas (0-30s) representan el ${winShortPct}% de las fases (vs ${lossShortPct}% en derrotas), indicando contragolpes letales y rápidos.`);
        }
      }

      // Dynamic AI Recommendation
      let rec = 'Continuar monitoreando las secuencias de juego para refinar el patrón táctico.';
      if (winAvg > lossAvg * 1.05) {
        rec = 'Asegurar la conservación y control del balón. Desgastar al rival con fases largas de más de 45 segundos es estadísticamente el catalizador clave de nuestras victorias.';
      } else if (lossAvg > winAvg * 1.05) {
        rec = 'Acelerar el plan de juego: evitar fases lentas y estáticas. Trabajar en pases de liberación rápida en los primeros 30 segundos, donde el equipo registra su mayor tasa de efectividad.';
      } else {
        rec = 'Mantener la adaptabilidad táctica: alternar posesiones estructuradas con transiciones veloces según el bloque defensivo del oponente.';
      }

      setInsights(newInsights);
      setRecommendation(rec);
      setAnalyzing(false);
    }, 800);
  };

  useEffect(() => {
    if (matches.length > 0) {
      runAnalysis();
    }
  }, [matches, sequences]);

  return (
    <div
      className="card"
      style={{
        padding: '1.75rem',
        border: '1px solid rgba(167,139,250,0.18)',
        background: 'linear-gradient(135deg, rgba(30,41,59,0.3) 0%, rgba(15,23,42,0.5) 100%)',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem',
        borderRadius: '16px'
      }}
    >
      {/* Background glow decorator */}
      <div
        style={{
          position: 'absolute',
          top: '-20%',
          right: '-10%',
          width: '240px',
          height: '240px',
          background: 'radial-gradient(circle, rgba(167,139,250,0.06) 0%, transparent 70%)',
          pointerEvents: 'none'
        }}
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#a78bfa' }}>
          <Sparkles size={20} className={analyzing ? 'animate-spin' : ''} />
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, letterSpacing: '0.3px' }}>
            Tactical AI Insights & Tendencias
          </h3>
        </div>

        <button
          onClick={runAnalysis}
          disabled={analyzing}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontSize: '0.72rem',
            padding: '0.3rem 0.75rem',
            borderRadius: '6px',
            backgroundColor: 'rgba(255,255,255,0.02)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: '#94a3b8',
            cursor: 'pointer',
            fontWeight: 700
          }}
          className="hover-card-premium"
        >
          <RotateCw size={12} className={analyzing ? 'animate-spin' : ''} />
          {analyzing ? 'Analizando...' : 'Recalcular'}
        </button>
      </div>

      {analyzing ? (
        // Skeleton state
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', padding: '0.5rem 0' }}>
          <div style={{ height: '14px', width: '85%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '4px', animation: 'pulse 1.5s infinite' }} />
          <div style={{ height: '14px', width: '70%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '4px', animation: 'pulse 1.5s infinite' }} />
          <div style={{ height: '14px', width: '90%', backgroundColor: 'rgba(255,255,255,0.03)', borderRadius: '4px', animation: 'pulse 1.5s infinite' }} />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {insights.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {insights.map((insight, idx) => (
                <div
                  key={idx}
                  style={{
                    fontSize: '0.82rem',
                    color: '#cbd5e1',
                    lineHeight: '1.4rem',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.5rem',
                    backgroundColor: 'rgba(255,255,255,0.01)',
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    borderLeft: '3px solid rgba(167,139,250,0.5)'
                  }}
                >
                  <span style={{ fontSize: '0.85rem', lineHeight: '1.4rem' }}>{insight}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: '0.8rem', color: '#64748b', fontStyle: 'italic', padding: '0.5rem 0' }}>
              Insuficiente historial de partidos o secuencias cargadas para calcular patrones de correlación de juego.
            </div>
          )}

          {recommendation && (
            <div
              style={{
                marginTop: '0.5rem',
                padding: '0.85rem 1.15rem',
                backgroundColor: 'rgba(245,158,11,0.03)',
                border: '1px solid rgba(245,158,11,0.1)',
                borderRadius: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.25rem'
              }}
            >
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 900,
                  color: '#f59e0b',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px'
                }}
              >
                Recomendación Táctica Sugerida por IA
              </span>
              <span style={{ fontSize: '0.8rem', color: '#cbd5e1', lineHeight: '1.35rem' }}>
                {recommendation}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
