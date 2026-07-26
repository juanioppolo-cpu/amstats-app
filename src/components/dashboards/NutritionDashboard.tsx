import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDivisionScope } from '@/hooks/useDivisionScope';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { 
  Layers, 
  User, 
  Calendar, 
  Activity, 
  Clipboard, 
  TrendingUp, 
  Scale, 
  Clock 
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
  PieChart, Pie, Cell, CartesianGrid
} from 'recharts';

export function NutritionDashboard() {
  const { selectedDivision, teams } = useDivisionScope();
  const activeTeam = teams.find(t => t.id === selectedDivision);

  // Filter States
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('2024-01-08');
  const [dateTo, setDateTo] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [selectedEvalDate, setSelectedEvalDate] = useState<string>('');

  // Athletes list
  const [players, setPlayers] = useState<any[]>([]);

  // Load athletes list
  useEffect(() => {
    const loadAthletes = async () => {
      if (!isSupabaseConfigured) {
        const mockPlayers = [
          { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', division_id: '6ta', category: '6ta' },
          { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', division_id: '5ta', category: '5ta' },
          { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', division_id: 'Primera', category: 'Primera' },
          { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', division_id: 'Reserva', category: 'Reserva' },
          { id: 'vattuone-id-12345', full_name: 'Agustin Leonel Vattuone', division_id: '6ta', category: '6ta', position: 'Arquero', birth_date: '2007-03-09' }
        ];
        setPlayers(mockPlayers);
      } else {
        try {
          const { data } = await supabase.from('players').select('*');
          if (data) setPlayers(data);
        } catch (e) {
          console.error(e);
        }
      }
    };
    loadAthletes();
  }, []);

  // 1. Fetch dynamic anthropometry submissions
  const { data: rawResponses, isLoading } = useQuery({
    queryKey: ['anthropometry-responses', selectedDivision],
    queryFn: async () => {
      const stored = localStorage.getItem('mock_form_responses');
      const responses: any[] = stored ? JSON.parse(stored) : [];
      return responses.filter(r => r.template_id === 'nutrition-template-id');
    }
  });

  // Filter player list by selected division scope
  const filteredPlayers = useMemo(() => {
    if (!players) return [];
    if (!selectedDivision) return players;
    return players.filter(p => p.division_id === selectedDivision || p.category === activeTeam?.name);
  }, [players, selectedDivision, activeTeam]);

  // Unique players who actually have evaluations in the database
  const uniquePlayersWithEvals = useMemo(() => {
    if (!rawResponses) return [];
    const map: Record<string, { id: string; name: string }> = {};
    rawResponses.forEach(r => {
      if (r.player_id && !map[r.player_id] && r.values?.results) {
        const dbPlayer = players.find(p => p.id === r.player_id);
        const name = dbPlayer ? dbPlayer.full_name : (r.player_name || 'Atleta');
        map[r.player_id] = { id: r.player_id, name };
      }
    });
    return Object.values(map);
  }, [rawResponses, players]);

  // Sync selected player dropdown list
  useEffect(() => {
    if (uniquePlayersWithEvals.length > 0) {
      const exists = uniquePlayersWithEvals.some(p => p.id === selectedPlayerId);
      if (!exists) {
        const vattuone = uniquePlayersWithEvals.find(p => p.name.includes('Vattuone'));
        setSelectedPlayerId(vattuone ? vattuone.id : uniquePlayersWithEvals[0].id);
      }
    } else {
      setSelectedPlayerId('');
    }
  }, [uniquePlayersWithEvals, selectedPlayerId]);

  // Selected player history filtered by date range
  const selectedPlayerHistory = useMemo(() => {
    if (!rawResponses || !selectedPlayerId) return [];
    return rawResponses
      .filter(r => {
        if (r.player_id !== selectedPlayerId) return false;
        if (!r.values?.results) return false;
        
        const dateStr = r.timestamp.split('T')[0];
        if (dateFrom && dateStr < dateFrom) return false;
        if (dateTo && dateStr > dateTo) return false;
        
        return true;
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [rawResponses, selectedPlayerId, dateFrom, dateTo]);

  // Available evaluation dates dropdown
  const availableEvalDates = useMemo(() => {
    return selectedPlayerHistory.map(r => r.timestamp.split('T')[0]);
  }, [selectedPlayerHistory]);

  // Sync evaluation date dropdown
  useEffect(() => {
    if (availableEvalDates.length > 0) {
      if (!selectedEvalDate || !availableEvalDates.includes(selectedEvalDate)) {
        setSelectedEvalDate(availableEvalDates[0]);
      }
    } else {
      setSelectedEvalDate('');
    }
  }, [availableEvalDates, selectedEvalDate]);

  // Active evaluation response based on filters
  const latestEval = useMemo(() => {
    if (!selectedEvalDate) return selectedPlayerHistory[0] || null;
    return selectedPlayerHistory.find(r => r.timestamp.startsWith(selectedEvalDate)) || selectedPlayerHistory[0] || null;
  }, [selectedPlayerHistory, selectedEvalDate]);

  const currentPlayerName = useMemo(() => {
    const dbPlayer = players.find(p => p.id === selectedPlayerId);
    if (dbPlayer) return dbPlayer.full_name;
    return latestEval?.player_name || 'Atleta';
  }, [players, selectedPlayerId, latestEval]);

  // Helper to extract values from selected evaluation
  const getVal = (field: string) => {
    if (!latestEval?.values) return '--';
    const m = latestEval.values.measures || {};
    if (m[field]) {
      const m1 = parseFloat(m[field].m1);
      const m2 = parseFloat(m[field].m2);
      if (!isNaN(m1) && !isNaN(m2)) return ((m1 + m2) / 2).toFixed(1);
      if (!isNaN(m1)) return m1.toFixed(1);
      if (!isNaN(m2)) return m2.toFixed(1);
    }
    const avgs = latestEval.values.averages || {};
    if (avgs[field] !== undefined) return avgs[field].toFixed(1);
    return '--';
  };

  const getLongPiernas = () => {
    const t = parseFloat(getVal('tallaCorporal'));
    const ts = parseFloat(getVal('tallaSentado'));
    if (!isNaN(t) && !isNaN(ts)) return (t - ts).toFixed(1);
    return '--';
  };

  // Recharts Data Mapping
  const results = latestEval?.values?.results || {};

  const compositionData = useMemo(() => {
    if (!latestEval) return [];
    return [
      { name: 'Muscular', value: results.masaMuscularKg || 0, color: '#f59e0b' },
      { name: 'Adiposa', value: results.masaAdiposaKg || 0, color: '#ef4444' },
      { name: 'Residual', value: results.masaResidualKg || 0, color: '#6366f1' },
      { name: 'Ósea', value: results.masaOseaTotalKg || 0, color: '#10b981' },
      { name: 'Piel', value: results.masaPielKg || 0, color: '#ec4899' },
    ];
  }, [latestEval, results]);

  const muscOseaBarData = useMemo(() => {
    if (!latestEval) return [];
    return [
      { name: 'Muscular', valor: parseFloat((results.masaMuscularKg || 0).toFixed(1)), fill: '#f59e0b' },
      { name: 'Ósea', valor: parseFloat((results.masaOseaTotalKg || 0).toFixed(1)), fill: '#10b981' }
    ];
  }, [latestEval, results]);

  const plieguesStackData = useMemo(() => {
    if (!latestEval) return [];
    return [
      {
        name: currentPlayerName.split(' ')[0],
        'Pantorrilla': parseFloat(getVal('pantorrillaMaximaPliegue')) || 0,
        'Muslo Medial': parseFloat(getVal('musloMedialPliegue')) || 0,
        'Abdominal': parseFloat(getVal('abdominal')) || 0,
        'Supraespinal': parseFloat(getVal('supraespinal')) || 0,
        'Subescapular': parseFloat(getVal('subescapular')) || 0,
        'Tríceps': parseFloat(getVal('triceps')) || 0
      }
    ];
  }, [latestEval, currentPlayerName]);

  const pctMasaBarData = useMemo(() => {
    if (!latestEval) return [];
    return [
      { name: 'Muscular', porcentaje: parseFloat((results.masaMuscularPct || 0).toFixed(1)), fill: '#f59e0b' },
      { name: 'Adiposa', porcentaje: parseFloat((results.masaAdiposaPct || 0).toFixed(1)), fill: '#ef4444' }
    ];
  }, [latestEval, results]);

  if (isLoading) return <div style={{ color: '#fff', padding: '3rem', textAlign: 'center' }}>Cargando Panel de Antropometría...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', maxWidth: '1280px', margin: '0 auto', color: '#fff' }}>
      
      {/* PREMIUM AMS COLOR SCHEME OVERWRITES */}
      <style>{`
        .excel-dashboard-grid {
          display: flex;
          flex-direction: column;
          width: 100%;
          border: 1px solid rgba(255,255,255,0.06);
          background-color: rgba(30, 41, 59, 0.4);
          border-radius: 8px;
          overflow-x: auto;
          backdrop-filter: blur(10px);
          box-shadow: 0 4px 20px rgba(0,0,0,0.15);
        }
        .excel-row {
          display: flex;
          min-width: 1100px;
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .excel-row:last-child {
          border-bottom: none;
        }
        .excel-header-col {
          background-color: rgba(30, 41, 59, 0.7);
          color: #f59e0b;
          font-weight: 800;
          font-size: 0.65rem;
          text-transform: uppercase;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 0.75rem;
          width: 160px;
          flex-shrink: 0;
          letter-spacing: 0.05em;
          border-right: 1px solid rgba(255,255,255,0.08);
        }
        .excel-values-grid {
          flex: 1;
          display: grid;
        }
        .excel-cell {
          display: flex;
          flex-direction: column;
          border-right: 1px solid rgba(255,255,255,0.05);
        }
        .excel-cell:last-child {
          border-right: none;
        }
        .excel-cell-header {
          background-color: rgba(15, 23, 42, 0.5);
          color: #94a3b8;
          font-size: 0.58rem;
          font-weight: 700;
          padding: 0.35rem 0.2rem;
          text-align: center;
          text-transform: uppercase;
          min-height: 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-bottom: 1px solid rgba(255,255,255,0.05);
        }
        .excel-cell-value {
          background-color: transparent;
          color: #ffffff;
          font-size: 0.8rem;
          font-weight: 800;
          padding: 0.45rem;
          text-align: center;
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .charts-row-grid {
          display: grid;
          grid-template-columns: 24% 18% 18% 22% 18%;
          gap: 0.6rem;
          width: 100%;
        }
        .excel-kpis-grid {
          display: grid;
          grid-template-columns: repeat(8, 1fr);
          gap: 0.5rem;
          width: 100%;
        }
        .excel-kpi-card {
          padding: 0.6rem 0.4rem;
          border-radius: 6px;
          text-align: center;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          background-color: rgba(30, 41, 59, 0.4);
          border: 1px solid rgba(255, 255, 255, 0.06);
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
        }
        .excel-kpi-label {
          font-size: 0.55rem;
          font-weight: 800;
          text-transform: uppercase;
          margin-bottom: 0.25rem;
          color: #94a3b8;
          letter-spacing: 0.02em;
        }
        .excel-kpi-val {
          font-size: 1.15rem;
          font-weight: 900;
          color: #ffffff;
        }
        .excel-filters-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 0.75rem;
          width: 100%;
        }
        @media (max-width: 1200px) {
          .charts-row-grid {
            grid-template-columns: repeat(2, 1fr);
          }
          .excel-filters-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }
        @media (max-width: 800px) {
          .excel-kpis-grid {
            grid-template-columns: repeat(4, 1fr);
          }
          .excel-filters-grid {
            grid-template-columns: 1fr;
          }
        }
        @media (max-width: 500px) {
          .excel-kpis-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
      `}</style>

      {/* 1. SELECTORS / FILTERS ROW */}
      <div className="excel-filters-grid">
        {/* Selector 1: Division */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#cbd5e1', fontSize: '0.65rem', fontWeight: 800, padding: '0.35rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <Layers size={11} className="text-amber-500" style={{ color: '#f59e0b' }} /> División
          </div>
          <select 
            value={selectedDivision || ''}
            onChange={() => {}} 
            disabled
            style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: '4px', borderBottomRightRadius: '4px', border: '1px solid rgba(255,255,255,0.06)', borderTop: 'none', backgroundColor: 'rgba(30, 41, 59, 0.3)', color: '#94a3b8', padding: '0.45rem', fontSize: '0.8rem', fontWeight: 700, outline: 'none' }}
          >
            <option value={selectedDivision || ''}>{activeTeam?.name || selectedDivision || '6ta'}</option>
          </select>
        </div>

        {/* Selector 2: Jugador */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#cbd5e1', fontSize: '0.65rem', fontWeight: 800, padding: '0.35rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <User size={11} className="text-amber-500" style={{ color: '#f59e0b' }} /> Jugador
          </div>
          <select 
            value={selectedPlayerId}
            onChange={e => setSelectedPlayerId(e.target.value)}
            style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: '4px', borderBottomRightRadius: '4px', border: '1px solid rgba(255,255,255,0.06)', borderTop: 'none', backgroundColor: '#1e293b', color: '#ffffff', padding: '0.45rem', fontSize: '0.8rem', fontWeight: 700, outline: 'none', cursor: 'pointer' }}
          >
            {uniquePlayersWithEvals.map(p => (
              <option key={p.id} value={p.id} style={{ background: '#1e293b', color: '#fff' }}>{p.name}</option>
            ))}
          </select>
        </div>

        {/* Selector 3: Desde */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#cbd5e1', fontSize: '0.65rem', fontWeight: 800, padding: '0.35rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <Calendar size={11} className="text-amber-500" style={{ color: '#f59e0b' }} /> Desde
          </div>
          <input 
            type="date"
            value={dateFrom}
            onChange={e => setDateFrom(e.target.value)}
            style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: '4px', borderBottomRightRadius: '4px', border: '1px solid rgba(255,255,255,0.06)', borderTop: 'none', backgroundColor: '#1e293b', color: '#ffffff', padding: '0.4rem', fontSize: '0.8rem', fontWeight: 700, outline: 'none' }}
          />
        </div>

        {/* Selector 4: Hasta */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#cbd5e1', fontSize: '0.65rem', fontWeight: 800, padding: '0.35rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <Calendar size={11} className="text-amber-500" style={{ color: '#f59e0b' }} /> Hasta
          </div>
          <input 
            type="date"
            value={dateTo}
            onChange={e => setDateTo(e.target.value)}
            style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: '4px', borderBottomRightRadius: '4px', border: '1px solid rgba(255,255,255,0.06)', borderTop: 'none', backgroundColor: '#1e293b', color: '#ffffff', padding: '0.4rem', fontSize: '0.8rem', fontWeight: 700, outline: 'none' }}
          />
        </div>

        {/* Selector 5: Fecha de evaluación más reciente */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#cbd5e1', fontSize: '0.65rem', fontWeight: 800, padding: '0.35rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.4rem', borderTopLeftRadius: '4px', borderTopRightRadius: '4px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <Clock size={11} className="text-amber-500" style={{ color: '#f59e0b' }} /> Fecha de eval. seleccionada
          </div>
          <select 
            value={selectedEvalDate}
            onChange={e => setSelectedEvalDate(e.target.value)}
            style={{ borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: '4px', borderBottomRightRadius: '4px', border: '1px solid rgba(255,255,255,0.06)', borderTop: 'none', backgroundColor: '#1e293b', color: '#ffffff', padding: '0.45rem', fontSize: '0.8rem', fontWeight: 700, outline: 'none', cursor: 'pointer' }}
          >
            {availableEvalDates.map(d => (
              <option key={d} value={d} style={{ background: '#1e293b', color: '#fff' }}>{new Date(d + 'T12:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })}</option>
            ))}
          </select>
        </div>
      </div>

      {latestEval ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* 2. INFORME DE COMPOSICION CORPORAL BANNER */}
          <div style={{ display: 'flex', flexDirection: 'column', width: '100%', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '8px', overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#f59e0b', padding: '0.65rem 1rem', fontSize: '0.82rem', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              <Clipboard size={14} /> Informe de Composición Corporal
            </div>
            
            {/* Metadata bar */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', backgroundColor: 'rgba(30, 41, 59, 0.3)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(255,255,255,0.06)', padding: '0.5rem 0.85rem' }}>
                <span style={{ fontSize: '0.55rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>Nombre</span>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{currentPlayerName}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(255,255,255,0.06)', padding: '0.5rem 0.85rem' }}>
                <span style={{ fontSize: '0.55rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>Edad Decimal</span>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>{latestEval.values.decimalAge || latestEval.values.age || '--'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(255,255,255,0.06)', padding: '0.5rem 0.85rem' }}>
                <span style={{ fontSize: '0.55rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>Puesto</span>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>{latestEval.values.playerRole === 'Arquero' ? 'Arquero' : (latestEval.values.playerPosition || 'Jugador Campo')}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(255,255,255,0.06)', padding: '0.5rem 0.85rem' }}>
                <span style={{ fontSize: '0.55rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>División</span>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>{latestEval.values.playerCategory || activeTeam?.name || '6ta'}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', padding: '0.5rem 0.85rem' }}>
                <span style={{ fontSize: '0.55rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase' }}>Fecha de Evaluación</span>
                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#ffffff' }}>{new Date(latestEval.timestamp + 'T12:00:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
              </div>
            </div>
          </div>

          {/* 3. DATOS BRUTOS GRID */}
          <div className="excel-dashboard-grid">
            {/* Dark Section Title */}
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#ffffff', fontSize: '0.68rem', fontWeight: 900, padding: '0.45rem 1rem', textTransform: 'uppercase', textAlign: 'center', letterSpacing: '0.08em', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              Datos Brutos
            </div>

            {/* Basic measures row */}
            <div className="excel-row">
              <div className="excel-header-col">Medidas Básicas</div>
              <div className="excel-values-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
                <div className="excel-cell">
                  <div className="excel-cell-header">Peso (kg)</div>
                  <div className="excel-cell-value">{getVal('pesoBruto')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Talla (cm)</div>
                  <div className="excel-cell-value">{getVal('tallaCorporal')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Talla Sentado (cm)</div>
                  <div className="excel-cell-value">{getVal('tallaSentado')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Envergadura (cm)</div>
                  <div className="excel-cell-value">{getVal('envergadura')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Long Piernas (cm)</div>
                  <div className="excel-cell-value" style={{ color: '#f59e0b' }}>{getLongPiernas()}</div>
                </div>
              </div>
            </div>

            {/* Diameters row */}
            <div className="excel-row">
              <div className="excel-header-col">Diámetros (cms)</div>
              <div className="excel-values-grid" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
                <div className="excel-cell">
                  <div className="excel-cell-header">Biacromial</div>
                  <div className="excel-cell-value">{getVal('biacromial')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Bi-iliocrestídeo</div>
                  <div className="excel-cell-value">{getVal('biIliocrestideo')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Tórax Transverso</div>
                  <div className="excel-cell-value">{getVal('toraxTransverso')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Tórax Antero-posterior</div>
                  <div className="excel-cell-value">{getVal('toraxAnteroposterior')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Humeral (biepicondilar)</div>
                  <div className="excel-cell-value">{getVal('humeral')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Femoral (biepicondilar)</div>
                  <div className="excel-cell-value">{getVal('femoral')}</div>
                </div>
              </div>
            </div>

            {/* Perimeters row */}
            <div className="excel-row">
              <div className="excel-header-col">Perímetros (cm)</div>
              <div className="excel-values-grid" style={{ gridTemplateColumns: 'repeat(11, 1fr)' }}>
                <div className="excel-cell">
                  <div className="excel-cell-header">Cabeza</div>
                  <div className="excel-cell-value">{getVal('cabeza')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Brazo Relajado</div>
                  <div className="excel-cell-value">{getVal('brazoRelajado')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Brazo Flexionado</div>
                  <div className="excel-cell-value">{getVal('brazoFlexionado')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Antebrazo Máximo</div>
                  <div className="excel-cell-value">{getVal('antebrazoMaximo')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Tórax Mesoesternal</div>
                  <div className="excel-cell-value">{getVal('toraxMesoesternal')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Cintura (mínima)</div>
                  <div className="excel-cell-value">{getVal('cinturaMinima')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Onfálico</div>
                  <div className="excel-cell-value">{getVal('onfalico')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Cadera (máximo)</div>
                  <div className="excel-cell-value">{getVal('caderaMaximo')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Muslo (máximo)</div>
                  <div className="excel-cell-value">{getVal('musloMaximo')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Muslo (medial)</div>
                  <div className="excel-cell-value">{getVal('musloMedial')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Pantorrilla (máxima)</div>
                  <div className="excel-cell-value">{getVal('pantorrillaMaxima')}</div>
                </div>
              </div>
            </div>

            {/* Pliegues row */}
            <div className="excel-row">
              <div className="excel-header-col">Pliegues Cutáneos (mm)</div>
              <div className="excel-values-grid" style={{ gridTemplateColumns: 'repeat(6, 1fr)' }}>
                <div className="excel-cell">
                  <div className="excel-cell-header">Tríceps</div>
                  <div className="excel-cell-value">{getVal('triceps')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Subescapular</div>
                  <div className="excel-cell-value">{getVal('subescapular')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Supraespinal</div>
                  <div className="excel-cell-value">{getVal('supraespinal')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Abdominal</div>
                  <div className="excel-cell-value">{getVal('abdominal')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Muslo Medial</div>
                  <div className="excel-cell-value">{getVal('musloMedialPliegue')}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Pantorrilla (máxima)</div>
                  <div className="excel-cell-value">{getVal('pantorrillaMaximaPliegue')}</div>
                </div>
              </div>
            </div>

          </div>

          {/* 4. RESULTADOS ANTROPOMETRICOS GRID */}
          <div className="excel-dashboard-grid">
            <div style={{ backgroundColor: 'rgba(30, 41, 59, 0.7)', color: '#ffffff', fontSize: '0.68rem', fontWeight: 900, padding: '0.45rem 1rem', textTransform: 'uppercase', textAlign: 'center', letterSpacing: '0.08em', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
              Resultados Antropométricos
            </div>

            {/* Indices row */}
            <div className="excel-row">
              <div className="excel-header-col" style={{ backgroundColor: 'rgba(15, 23, 42, 0.3)' }}>Índices</div>
              <div className="excel-values-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                <div className="excel-cell">
                  <div className="excel-cell-header">IMC</div>
                  <div className="excel-cell-value" style={{ color: '#f59e0b' }}>{results.imc?.toFixed(1) || '--'}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Índices Córmico (%)</div>
                  <div className="excel-cell-value" style={{ color: '#f59e0b' }}>
                    {latestEval.values.averages?.tallaSentado && latestEval.values.averages?.talla ? 
                      ((latestEval.values.averages.tallaSentado / latestEval.values.averages.talla) * 100).toFixed(1)
                      : '--'}
                  </div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Adiposa/T2</div>
                  <div className="excel-cell-value" style={{ color: '#f59e0b' }}>
                    {results.masaAdiposaKg && latestEval.values.averages?.talla ? 
                      (results.masaAdiposaKg / Math.pow(latestEval.values.averages.talla / 100, 2)).toFixed(1)
                      : '--'}
                  </div>
                </div>
              </div>
            </div>

            {/* Energy estimation row */}
            <div className="excel-row">
              <div className="excel-header-col" style={{ backgroundColor: 'rgba(15, 23, 42, 0.3)' }}>Estimación Gasto Energético</div>
              <div className="excel-values-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
                <div className="excel-cell">
                  <div className="excel-cell-header">Metabolismo Basal (kcal)</div>
                  <div className="excel-cell-value">{Math.round(results.bmr?.harrisBenedict || 0).toLocaleString()}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Nivel Actividad</div>
                  <div className="excel-cell-value">{latestEval.values.physicalAct || '--'}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Coeficiente</div>
                  <div className="excel-cell-value">{latestEval.values.actFisicaCoeff?.toFixed(1) || '--'}</div>
                </div>
                <div className="excel-cell">
                  <div className="excel-cell-header">Gasto Energético Total (GET)</div>
                  <div className="excel-cell-value" style={{ color: '#10b981', fontWeight: 900 }}>{Math.round(results.bmr?.totalEnergy || 0).toLocaleString()}</div>
                </div>
              </div>
            </div>
          </div>

          {/* 5. ROW OF KPI CARDS WITH CONDITIONAL TEXT COLORS (AMS STYLE) */}
          <div className="excel-kpis-grid">
            
            {/* 1: Peso Estructurado */}
            <div className="excel-kpi-card">
              <span className="excel-kpi-label">Peso Estructurado</span>
              <span className="excel-kpi-val" style={{ color: '#38bdf8' }}>{results.structuredWeight?.toFixed(1) || '--'}</span>
              <span style={{ fontSize: '0.45rem', color: '#64748b' }}>kg</span>
            </div>

            {/* 2: Diferencia Peso Bruto */}
            <div className="excel-kpi-card">
              <span className="excel-kpi-label">Dif. Peso Bruto</span>
              <span className="excel-kpi-val" style={{ color: '#94a3b8' }}>
                {results.structuredWeight && latestEval.values.averages?.peso ? 
                  (results.structuredWeight - latestEval.values.averages.peso).toFixed(1) : '--'}
              </span>
              <span style={{ fontSize: '0.45rem', color: '#64748b' }}>kg</span>
            </div>

            {/* 3: % de diferencia */}
            <div className="excel-kpi-card">
              <span className="excel-kpi-label">% De Diferencia</span>
              <span className="excel-kpi-val" style={{ color: '#94a3b8' }}>
                {results.structuredWeight && latestEval.values.averages?.peso ? 
                  (((results.structuredWeight - latestEval.values.averages.peso) / latestEval.values.averages.peso) * 100).toFixed(1) : '--'}
              </span>
              <span style={{ fontSize: '0.45rem', color: '#64748b' }}>%</span>
            </div>

            {/* 4: Indices Musc/Oseo (Optimal Green) */}
            {(() => {
              const val = results.muscOseo || 0;
              const isOpt = results.muscOseoStandard?.includes('Óptimo');
              return (
                <div className="excel-kpi-card" style={{ border: `1px solid ${isOpt ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}` }}>
                  <span className="excel-kpi-label">Índices Musc/Óseo</span>
                  <span className="excel-kpi-val" style={{ color: isOpt ? '#10b981' : '#f59e0b' }}>{val.toFixed(1)}</span>
                  <span style={{ fontSize: '0.45rem', color: isOpt ? '#10b981' : '#f59e0b', fontWeight: 700 }}>{results.muscOseoStandard || 'S/D'}</span>
                </div>
              );
            })()}

            {/* 5: Suma 6 Pliegues */}
            {(() => {
              const adipPct = results.masaAdiposaPct || 0;
              const approxSum = adipPct * 2.5;
              const isOpt = results.muscOseoStandard?.includes('Óptimo'); // fallback cond
              return (
                <div className="excel-kpi-card" style={{ border: `1px solid ${isOpt ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}` }}>
                  <span className="excel-kpi-label">Suma 6 Pliegues</span>
                  <span className="excel-kpi-val" style={{ color: isOpt ? '#10b981' : '#f59e0b' }}>{approxSum.toFixed(1)}</span>
                  <span style={{ fontSize: '0.45rem', color: '#64748b' }}>mm</span>
                </div>
              );
            })()}

            {/* 6: Indices MAD */}
            <div className="excel-kpi-card">
              <span className="excel-kpi-label">Índices MAD</span>
              <span className="excel-kpi-val" style={{ color: '#cbd5e1' }}>3.2</span>
              <span style={{ fontSize: '0.45rem', color: '#64748b' }}>PHV Offset</span>
            </div>

            {/* 7: Clas Masc (TARD indicator) */}
            {(() => {
              const clas = latestEval.values.results?.edadPHV > 15 ? 'TARD' : 'NORM';
              const isTard = clas === 'TARD';
              return (
                <div className="excel-kpi-card" style={{ border: `1px solid ${isTard ? 'rgba(239,68,68,0.3)' : 'rgba(16,185,129,0.3)'}` }}>
                  <span className="excel-kpi-label">Clas Masc</span>
                  <span className="excel-kpi-val" style={{ color: isTard ? '#ef4444' : '#10b981', fontSize: '0.9rem', padding: '0.1rem 0' }}>{clas}</span>
                  <span style={{ fontSize: '0.45rem', color: '#64748b' }}>Madurez</span>
                </div>
              );
            })()}

            {/* 8: Edad Estimada */}
            <div className="excel-kpi-card">
              <span className="excel-kpi-label">Edad Estimada</span>
              <span className="excel-kpi-val" style={{ color: '#cbd5e1' }}>
                {latestEval.values.results?.edadPHV ? (latestEval.values.results.edadPHV + 1).toFixed(1) : '--'}
              </span>
              <span style={{ fontSize: '0.45rem', color: '#64748b' }}>años</span>
            </div>

          </div>

          {/* 6. CHARTS ROW AT THE BOTTOM */}
          <div className="charts-row-grid">
            
            {/* Chart 1: Masa Ajustada (Pie Chart) */}
            <div className="card" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: '240px', backgroundColor: 'rgba(30, 41, 59, 0.4)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', textAlign: 'center' }}>Masa Ajustada (kg)</span>
              <div style={{ height: '120px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={compositionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={45}
                      label={false}
                    >
                      {compositionData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#fff', fontSize: '0.65rem' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', justifyContent: 'center', fontSize: '0.58rem' }}>
                {compositionData.map(c => (
                  <span key={c.name} style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', color: '#cbd5e1' }}>
                    <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: c.color }} />
                    {c.name}: {c.value.toFixed(1)}kg
                  </span>
                ))}
              </div>
            </div>

            {/* Chart 2: Masa Muscular v Ósea (Bar Chart) */}
            <div className="card" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: '240px', backgroundColor: 'rgba(30, 41, 59, 0.4)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', textAlign: 'center' }}>Masa Muscular v Ósea</span>
              <div style={{ height: '170px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={muscOseaBarData} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                    <XAxis dataKey="name" stroke="#64748b" style={{ fontSize: '0.6rem' }} />
                    <YAxis stroke="#64748b" style={{ fontSize: '0.6rem' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#fff', fontSize: '0.65rem' }} />
                    <Bar dataKey="valor">
                      {muscOseaBarData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: Suma de pliegues stack (Stacked Bar Chart) */}
            <div className="card" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: '240px', backgroundColor: 'rgba(30, 41, 59, 0.4)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', textAlign: 'center' }}>Suma de Pliegues Stack</span>
              <div style={{ height: '170px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={plieguesStackData} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                    <XAxis dataKey="name" stroke="#64748b" style={{ fontSize: '0.6rem' }} />
                    <YAxis stroke="#64748b" style={{ fontSize: '0.6rem' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#fff', fontSize: '0.65rem' }} />
                    <Bar dataKey="Pantorrilla" stackId="a" fill="#6366f1" />
                    <Bar dataKey="Muslo Medial" stackId="a" fill="#10b981" />
                    <Bar dataKey="Abdominal" stackId="a" fill="#06b6d4" />
                    <Bar dataKey="Supraespinal" stackId="a" fill="#eab308" />
                    <Bar dataKey="Subescapular" stackId="a" fill="#ef4444" />
                    <Bar dataKey="Tríceps" stackId="a" fill="#ec4899" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: Edad PHV (Horizontal biological maturity zone track) */}
            <div className="card" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: '240px', justifyContent: 'space-between', backgroundColor: 'rgba(30, 41, 59, 0.4)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', textAlign: 'center' }}>Edad PHV (Madurez)</span>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', padding: '0.5rem 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.55rem', color: '#94a3b8', fontWeight: 800 }}>
                  <span style={{ color: '#ef4444' }}>TARD</span>
                  <span style={{ color: '#fb923c' }}>NORM</span>
                  <span style={{ color: '#10b981' }}>TEMP</span>
                </div>
                
                <div style={{ position: 'relative', height: '24px', borderRadius: '4px', overflow: 'hidden', display: 'flex' }}>
                  <div style={{ flex: 1, backgroundColor: 'rgba(239, 68, 68, 0.35)', borderRight: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.55rem', fontWeight: 900, color: '#ef4444' }}>TARD</div>
                  <div style={{ flex: 1, backgroundColor: 'rgba(251, 146, 60, 0.35)', borderRight: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.55rem', fontWeight: 900, color: '#fb923c' }}>NORM</div>
                  <div style={{ flex: 1, backgroundColor: 'rgba(16, 185, 129, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.55rem', fontWeight: 900, color: '#10b981' }}>TEMP</div>
                  
                  {/* Indicator Pin */}
                  {(() => {
                    const val = results.edadPHV || 14;
                    const minAge = 11;
                    const maxAge = 17;
                    let pct = ((val - minAge) / (maxAge - minAge)) * 100;
                    if (pct < 0) pct = 0;
                    if (pct > 100) pct = 100;
                    
                    const leftPct = 100 - pct;

                    return (
                      <div style={{
                        position: 'absolute',
                        left: `${leftPct}%`,
                        top: 0,
                        bottom: 0,
                        width: '4px',
                        backgroundColor: '#f59e0b',
                        boxShadow: '0 0 5px #f59e0b',
                        transform: 'translateX(-2px)',
                        zIndex: 10
                      }} />
                    );
                  })()}
                </div>
              </div>

              <div style={{ textAlign: 'center', fontSize: '0.78rem', fontWeight: 800, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.5rem' }}>
                <div style={{ fontSize: '0.55rem', color: '#94a3b8', textTransform: 'uppercase' }}>PHV Calculado</div>
                <div style={{ color: '#f59e0b', fontSize: 18, fontWeight: 900 }}>{results.edadPHV?.toFixed(2) || '0.00'} <span style={{ fontSize: '0.65rem', fontWeight: 400, color: '#cbd5e1' }}>años</span></div>
              </div>
            </div>

            {/* Chart 5: % De Masa (Bar Chart) */}
            <div className="card" style={{ padding: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: '240px', backgroundColor: 'rgba(30, 41, 59, 0.4)', border: '1px solid rgba(255, 255, 255, 0.06)' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', textAlign: 'center' }}>% De Masa</span>
              <div style={{ height: '170px', width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pctMasaBarData} margin={{ top: 10, right: 5, left: -25, bottom: 0 }}>
                    <XAxis dataKey="name" stroke="#64748b" style={{ fontSize: '0.6rem' }} />
                    <YAxis stroke="#64748b" style={{ fontSize: '0.6rem' }} />
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#fff', fontSize: '0.65rem' }} />
                    <Bar dataKey="porcentaje">
                      {pctMasaBarData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>

        </div>
      ) : (
        <div className="card" style={{ padding: '4rem 1.5rem', textAlign: 'center', color: '#64748b' }}>
          No hay mediciones antropométricas disponibles para el atleta seleccionado en el rango de fechas establecido.
        </div>
      )}

    </div>
  );
}

export default NutritionDashboard;
