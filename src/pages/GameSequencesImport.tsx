import { useState, useRef, useMemo } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { toast } from 'sonner';
import {
  Upload,
  AlertTriangle,
  CheckCircle,
  FileText,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Database,
  ArrowRight
} from 'lucide-react';
import type { Match, GameSequence } from '@/components/video-tagging/types';

interface ParsedRow {
  seq_number: number;
  duration_seconds: number;
  opponent: string;
  ronda: string;
  resultado: 'Ganado' | 'Perdido';
}

interface ValidationWarning {
  type: 'error' | 'warning';
  message: string;
}

export default function GameSequencesImport() {
  const navigate = useNavigate();
  const { activeDivision } = useOutletContext<any>();

  const [fileName, setFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [warnings, setWarnings] = useState<ValidationWarning[]>([]);
  const [loading, setLoading] = useState(false);
  
  // Collision handling state
  const [showCollisionModal, setShowCollisionModal] = useState(false);
  const [collidingMatch, setCollidingMatch] = useState<{ opponent: string; ronda: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse columns
  const mapHeaders = (headers: string[]) => {
    const mapping: Record<string, string> = {};
    headers.forEach(h => {
      const clean = h.toLowerCase().trim();
      if (clean.includes('secuencia')) mapping[h] = 'seq_number';
      else if (clean.includes('duracion') || clean.includes('duration') || clean.includes('segundos')) mapping[h] = 'duration_seconds';
      else if (clean.includes('rival') || clean.includes('oponente') || clean.includes('opponent')) mapping[h] = 'opponent';
      else if (clean.includes('ronda') || clean.includes('round')) mapping[h] = 'ronda';
      else if (clean.includes('resultado') || clean.includes('ganado') || clean.includes('perdido')) mapping[h] = 'resultado';
    });
    return mapping;
  };

  const validateRows = (rows: ParsedRow[]): ValidationWarning[] => {
    const warns: ValidationWarning[] = [];
    
    if (rows.length === 0) {
      warns.push({ type: 'error', message: 'El archivo está vacío o no contiene filas válidas.' });
      return warns;
    }

    // Check for missing columns
    const firstRow = rows[0];
    const missing: string[] = [];
    if (firstRow.seq_number === undefined) missing.push('Secuencias');
    if (firstRow.duration_seconds === undefined) missing.push('Duración');
    if (!firstRow.opponent) missing.push('Rival');
    if (!firstRow.ronda) missing.push('Ronda');
    if (!firstRow.resultado) missing.push('Ganado/Perdido');

    if (missing.length > 0) {
      warns.push({ type: 'error', message: `Faltan las columnas requeridas: ${missing.join(', ')}` });
      return warns;
    }

    // Inconsistent outcomes grouping check
    const matchOutcomes: Record<string, Set<string>> = {};
    const durationChecks = { negative: 0, nonNumeric: 0 };

    rows.forEach((r, idx) => {
      const matchKey = `${r.opponent.trim()} - ${r.ronda.trim()}`;
      if (!matchOutcomes[matchKey]) {
        matchOutcomes[matchKey] = new Set();
      }
      matchOutcomes[matchKey].add(r.resultado);

      // Duration checks
      if (isNaN(r.duration_seconds)) {
        durationChecks.nonNumeric++;
      } else if (r.duration_seconds <= 0) {
        durationChecks.negative++;
      }
    });

    // Check inconsistent outcomes
    Object.keys(matchOutcomes).forEach(key => {
      if (matchOutcomes[key].size > 1) {
        warns.push({
          type: 'warning',
          message: `El partido "${key}" tiene resultados inconsistentes (registra Ganado y Perdido en diferentes filas).`
        });
      }
    });

    if (durationChecks.nonNumeric > 0) {
      warns.push({ type: 'error', message: `Hay ${durationChecks.nonNumeric} filas con duraciones no numéricas.` });
    }
    if (durationChecks.negative > 0) {
      warns.push({ type: 'warning', message: `Hay ${durationChecks.negative} filas con duraciones negativas o iguales a cero.` });
    }

    return warns;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setLoading(true);

    const fileExt = file.name.split('.').pop()?.toLowerCase();

    if (fileExt === 'csv' || fileExt === 'tsv') {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          processRawData(results.data);
          setLoading(false);
        },
        error: (err) => {
          toast.error('Error al leer CSV: ' + err.message);
          setLoading(false);
        }
      });
    } else if (fileExt === 'xlsx' || fileExt === 'xls') {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target?.result;
          const wb = XLSX.read(bstr, { type: 'binary' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const data = XLSX.utils.sheet_to_json(ws);
          processRawData(data);
        } catch (err: any) {
          toast.error('Error al leer Excel: ' + err.message);
        } finally {
          setLoading(false);
        }
      };
      reader.readAsBinaryString(file);
    } else {
      toast.error('Formato de archivo no soportado. Subir CSV, TSV o XLSX.');
      setLoading(false);
    }
  };

  const processRawData = (rawData: any[]) => {
    if (rawData.length === 0) {
      setParsedRows([]);
      setWarnings([{ type: 'error', message: 'El archivo está vacío.' }]);
      return;
    }

    const headers = Object.keys(rawData[0]);
    const headerMap = mapHeaders(headers);

    const rows: ParsedRow[] = rawData.map(d => {
      const row: any = {};
      headers.forEach(h => {
        const target = headerMap[h];
        if (target) {
          row[target] = d[h];
        }
      });

      return {
        seq_number: parseInt(row.seq_number),
        duration_seconds: parseInt(row.duration_seconds),
        opponent: String(row.opponent || '').trim(),
        ronda: String(row.ronda || 'Ida').trim(),
        resultado: (String(row.resultado || '').toLowerCase().includes('gan') ? 'Ganado' : 'Perdido') as 'Ganado' | 'Perdido'
      };
    }).filter(r => r.opponent); // filter out rows without opponent

    setParsedRows(rows);
    setWarnings(validateRows(rows));
  };

  const handleSaveData = async (mode: 'overwrite' | 'duplicate' | 'normal' = 'normal') => {
    setLoading(true);

    const matchesGrouped: Record<string, ParsedRow[]> = {};
    parsedRows.forEach(r => {
      const key = `${r.opponent.toLowerCase()}_${r.ronda.toLowerCase()}`;
      if (!matchesGrouped[key]) matchesGrouped[key] = [];
      matchesGrouped[key].push(r);
    });

    const orgId = '11111111-1111-1111-1111-111111111111'; // Mock org
    const teamId = activeDivision === 'Plantel Superior' ? '22222222-1111-1111-1111-111111111111' : '33333333-1111-1111-1111-111111111111'; // active teamId mapping

    // Database / Offline processing
    if (!isSupabaseConfigured) {
      // Offline LocalStorage flow
      const storedMatchesRaw = localStorage.getItem('mock_matches');
      const matchesList: Match[] = storedMatchesRaw ? JSON.parse(storedMatchesRaw) : [];
      const storedSeqsRaw = localStorage.getItem('mock_game_sequences');
      const seqsList: GameSequence[] = storedSeqsRaw ? JSON.parse(storedSeqsRaw) : [];

      let updatedMatches = [...matchesList];
      let updatedSeqs = [...seqsList];

      let isCollisionDetected = false;
      let targetOpponent = '';
      let targetRonda = '';

      // Check collision
      if (mode === 'normal') {
        for (const key of Object.keys(matchesGrouped)) {
          const group = matchesGrouped[key];
          const first = group[0];
          const exists = matchesList.find(
            m => m.opponent.toLowerCase() === first.opponent.toLowerCase() && 
                 m.ronda?.toLowerCase() === first.ronda.toLowerCase()
          );
          if (exists) {
            isCollisionDetected = true;
            targetOpponent = first.opponent;
            targetRonda = first.ronda;
            break;
          }
        }

        if (isCollisionDetected) {
          setCollidingMatch({ opponent: targetOpponent, ronda: targetRonda });
          setShowCollisionModal(true);
          setLoading(false);
          return;
        }
      }

      // Execute Save
      for (const key of Object.keys(matchesGrouped)) {
        const group = matchesGrouped[key];
        const first = group[0];

        let matchId = `match-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;

        // Handle overwrite
        if (mode === 'overwrite') {
          const existingMatchIndex = updatedMatches.findIndex(
            m => m.opponent.toLowerCase() === first.opponent.toLowerCase() && 
                 m.ronda?.toLowerCase() === first.ronda.toLowerCase()
          );

          if (existingMatchIndex !== -1) {
            matchId = updatedMatches[existingMatchIndex].id;
            // Delete sequences
            updatedSeqs = updatedSeqs.filter(s => s.match_id !== matchId);
            // Update outcome result
            updatedMatches[existingMatchIndex].resultado = first.resultado;
          } else {
            // Write normal match
            updatedMatches.push({
              id: matchId,
              organization_id: orgId,
              team_id: teamId,
              opponent: first.opponent,
              date: new Date().toISOString().split('T')[0],
              competition: 'Torneo Local',
              ronda: first.ronda,
              resultado: first.resultado,
              youtube_video_url: '',
              youtube_video_id: ''
            });
          }
        } else {
          // Normal or duplicate insertion
          updatedMatches.push({
            id: matchId,
            organization_id: orgId,
            team_id: teamId,
            opponent: first.opponent,
            date: new Date().toISOString().split('T')[0],
            competition: 'Torneo Local',
            ronda: first.ronda,
            resultado: first.resultado,
            youtube_video_url: '',
            youtube_video_id: ''
          });
        }

        // Add sequences
        group.forEach(r => {
          updatedSeqs.push({
            id: `seq-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
            match_id: matchId,
            seq_number: r.seq_number,
            duration_seconds: r.duration_seconds
          });
        });
      }

      localStorage.setItem('mock_matches', JSON.stringify(updatedMatches));
      localStorage.setItem('mock_game_sequences', JSON.stringify(updatedSeqs));

      toast.success(`${Object.keys(matchesGrouped).length} partidos importados y ${parsedRows.length} secuencias cargadas.`);
      
      const firstRival = parsedRows[0]?.opponent;
      navigate(`/dashboards/secuencias?rival=${encodeURIComponent(firstRival)}`);
    } else {
      // Supabase Online flow
      try {
        for (const key of Object.keys(matchesGrouped)) {
          const group = matchesGrouped[key];
          const first = group[0];

          // Check database match existence
          const { data: existingMatches } = await supabase
            .from('matches')
            .select('id')
            .eq('opponent', first.opponent)
            .eq('ronda', first.ronda);

          let matchId = '';

          if (existingMatches && existingMatches.length > 0 && mode === 'normal') {
            setCollidingMatch({ opponent: first.opponent, ronda: first.ronda });
            setShowCollisionModal(true);
            setLoading(false);
            return;
          }

          if (existingMatches && existingMatches.length > 0 && mode === 'overwrite') {
            matchId = existingMatches[0].id;
            await supabase.from('matches').update({ resultado: first.resultado }).eq('id', matchId);
            await supabase.from('game_sequences').delete().eq('match_id', matchId);
          } else {
            const { data: newMatch, error: matchErr } = await supabase
              .from('matches')
              .insert({
                organization_id: orgId,
                team_id: teamId,
                opponent: first.opponent,
                date: new Date().toISOString().split('T')[0],
                competition: 'Torneo Local',
                ronda: first.ronda,
                resultado: first.resultado
              })
              .select()
              .single();

            if (matchErr) throw matchErr;
            matchId = newMatch.id;
          }

          // Bulk insert sequences
          const insertSeqsPayload = group.map(r => ({
            match_id: matchId,
            seq_number: r.seq_number,
            duration_seconds: r.duration_seconds
          }));

          const { error: seqErr } = await supabase.from('game_sequences').insert(insertSeqsPayload);
          if (seqErr) throw seqErr;
        }

        toast.success(`Importación finalizada en Supabase con éxito.`);
        navigate(`/dashboards/secuencias?rival=${encodeURIComponent(parsedRows[0]?.opponent)}`);
      } catch (err: any) {
        toast.error('Error al guardar en base de datos: ' + err.message);
      }
    }

    setLoading(false);
    setShowCollisionModal(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setFileName(file.name);
      setLoading(true);
      
      const fileExt = file.name.split('.').pop()?.toLowerCase();
      if (fileExt === 'csv' || fileExt === 'tsv' || fileExt === 'xlsx') {
        const reader = new FileReader();
        reader.onload = (evt) => {
          try {
            if (fileExt === 'xlsx') {
              const bstr = evt.target?.result;
              const wb = XLSX.read(bstr, { type: 'binary' });
              const wsname = wb.SheetNames[0];
              const ws = wb.Sheets[wsname];
              const data = XLSX.utils.sheet_to_json(ws);
              processRawData(data);
            } else {
              Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => {
                  processRawData(results.data);
                }
              });
            }
          } catch (err: any) {
            toast.error('Error al leer el archivo: ' + err.message);
          } finally {
            setLoading(false);
          }
        };
        if (fileExt === 'xlsx') {
          reader.readAsBinaryString(file);
        } else {
          reader.readAsText(file);
        }
      }
    }
  };

  const matchesCount = useMemo(() => {
    const keys = new Set(parsedRows.map(r => `${r.opponent.toLowerCase()}_${r.ronda.toLowerCase()}`));
    return keys.size;
  }, [parsedRows]);

  const hasErrors = warnings.some(w => w.type === 'error');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button onClick={() => navigate('/data-entry')} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 1.05rem' }}>
            <ChevronLeft size={16} /> Volver a Carga de Datos
          </button>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 900 }}>Formulario de Secuencias de Juego</h2>
            <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>Carga manual e importación masiva de secuencias y fases desde archivos XML, CSV o Excel.</p>
          </div>
        </div>
      </div>

      {/* Main Form container */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', alignItems: 'flex-start' }} className="responsive-editor-grid">
        
        {/* Left Card: Drag area & Warnings */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          <div
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: '2px dashed rgba(245,158,11,0.25)',
              borderRadius: '16px',
              padding: '3rem 2rem',
              textAlign: 'center',
              backgroundColor: 'rgba(15,23,42,0.3)',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.75rem',
              transition: 'border-color 0.15s ease'
            }}
            className="hover-card-premium"
          >
            <Upload size={36} color="#f59e0b" />
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv,.tsv,.xlsx,.xls"
              style={{ display: 'none' }}
            />
            
            <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#cbd5e1' }}>
              {fileName ? `Archivo: ${fileName}` : 'Arrastrá tu archivo aquí o hacé click'}
            </div>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>Soporta formatos .CSV, .TSV y .XLSX (Excel)</span>
          </div>

          {/* Table Schema Reference */}
          <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase' }}>📌 Formato de Columnas Requerido</span>
            <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#64748b' }}>
                  <th style={{ padding: '0.35rem' }}>Secuencias</th>
                  <th style={{ padding: '0.35rem' }}>Duracion</th>
                  <th style={{ padding: '0.35rem' }}>Rival</th>
                  <th style={{ padding: '0.35rem' }}>Ronda</th>
                  <th style={{ padding: '0.35rem' }}>Ganado/Perdido</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ padding: '0.35rem', color: '#fff' }}>1</td>
                  <td style={{ padding: '0.35rem', color: '#fff' }}>47</td>
                  <td style={{ padding: '0.35rem', color: '#fff' }}>San Cirano</td>
                  <td style={{ padding: '0.35rem', color: '#fff' }}>Ida</td>
                  <td style={{ padding: '0.35rem', color: '#fff' }}>Perdido</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Warnings Panel */}
          {warnings.length > 0 && (
            <div className="card" style={{ padding: '1.25rem', border: '1px solid rgba(239,68,68,0.15)', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f87171', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <AlertTriangle size={14} /> Validación de Archivo
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {warnings.map((w, idx) => (
                  <div key={idx} style={{ fontSize: '0.78rem', color: w.type === 'error' ? '#fca5a5' : '#fde047', display: 'flex', gap: '0.35rem', alignItems: 'flex-start' }}>
                    <span>•</span>
                    <span>{w.message}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action buttons */}
          {parsedRows.length > 0 && (
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button
                onClick={() => handleSaveData('normal')}
                disabled={loading || hasErrors}
                className="btn-primary"
                style={{ flex: 1, padding: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', backgroundColor: '#f59e0b', borderColor: '#f59e0b' }}
              >
                <Database size={16} /> Confirmar e Importar {parsedRows.length} Secuencias
              </button>
              
              <button
                onClick={() => {
                  setFileName('');
                  setParsedRows([]);
                  setWarnings([]);
                }}
                className="btn-secondary"
                style={{ padding: '0.85rem', color: '#f87171' }}
              >
                Limpiar
              </button>
            </div>
          )}

        </div>

        {/* Right Card: Preview List Table */}
        <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', maxHeight: '72vh', overflowY: 'auto' }}>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.9rem', fontWeight: 800, color: '#f1f5f9' }}>Vista Previa de Filas</span>
            {parsedRows.length > 0 && (
              <span style={{ fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '10px', backgroundColor: 'rgba(245,158,11,0.1)', color: '#f59e0b', fontWeight: 700 }}>
                {matchesCount} Partido(s) Detectado(s)
              </span>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', fontSize: '0.78rem', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', color: '#64748b' }}>
                  <th style={{ padding: '0.5rem 0.4rem' }}>Sec. #</th>
                  <th style={{ padding: '0.5rem 0.4rem' }}>Duración (s)</th>
                  <th style={{ padding: '0.5rem 0.4rem' }}>Rival</th>
                  <th style={{ padding: '0.5rem 0.4rem' }}>Ronda</th>
                  <th style={{ padding: '0.5rem 0.4rem' }}>Resultado</th>
                </tr>
              </thead>
              <tbody>
                {parsedRows.slice(0, 20).map((r, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                    <td style={{ padding: '0.5rem 0.4rem', fontWeight: 700 }}>{r.seq_number}</td>
                    <td style={{ padding: '0.5rem 0.4rem', color: '#a78bfa' }}>{r.duration_seconds}s</td>
                    <td style={{ padding: '0.5rem 0.4rem', color: '#cbd5e1' }}>{r.opponent}</td>
                    <td style={{ padding: '0.5rem 0.4rem', color: '#94a3b8' }}>{r.ronda}</td>
                    <td style={{ padding: '0.5rem 0.4rem' }}>
                      <span style={{
                        fontSize: '0.65rem', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: 700,
                        backgroundColor: r.resultado === 'Ganado' ? 'rgba(52,211,153,0.1)' : 'rgba(239,68,68,0.1)',
                        color: r.resultado === 'Ganado' ? '#34d399' : '#f87171'
                      }}>
                        {r.resultado}
                      </span>
                    </td>
                  </tr>
                ))}
                
                {parsedRows.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: '3rem 0', textAlign: 'center', color: '#64748b', fontStyle: 'italic' }}>
                      Cargá un archivo de planilla para previsualizar los registros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {parsedRows.length > 20 && (
            <span style={{ fontSize: '0.72rem', color: '#64748b', textAlign: 'center', display: 'block', fontStyle: 'italic' }}>
              Mostrando las primeras 20 de {parsedRows.length} filas.
            </span>
          )}

        </div>

      </div>

      {/* Collision Overlay Modal Dialog */}
      {showCollisionModal && collidingMatch && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', zIndex: 1000
        }}>
          <div className="card" style={{ padding: '2rem', maxWidth: '500px', width: '90%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f59e0b' }}>
              <AlertTriangle size={24} />
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900 }}>Partido Existente Detectado</h3>
            </div>
            
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#cbd5e1', lineHeight: '1.4rem' }}>
              El partido contra **{collidingMatch.opponent}** ({collidingMatch.ronda}) ya tiene secuencias cargadas en el sistema. ¿Qué acción deseas realizar?
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <button
                onClick={() => handleSaveData('overwrite')}
                className="btn-primary"
                style={{ padding: '0.65rem 1rem', fontSize: '0.85rem', backgroundColor: '#ef4444', borderColor: '#ef4444' }}
              >
                Sobrescribir Partido (Borrar secuencias previas y reemplazarlas)
              </button>

              <button
                onClick={() => handleSaveData('duplicate')}
                className="btn-secondary"
                style={{ padding: '0.65rem 1rem', fontSize: '0.85rem' }}
              >
                Duplicar (Crear otro registro de partido separado)
              </button>

              <button
                onClick={() => setShowCollisionModal(false)}
                className="btn-secondary"
                style={{ padding: '0.65rem 1rem', fontSize: '0.85rem', color: '#94a3b8' }}
              >
                Cancelar Importación
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
