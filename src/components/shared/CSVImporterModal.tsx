import React, { useState, useEffect, useMemo } from 'react';
import { authStore } from '@/legacy/store/authStore';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { X, FileSpreadsheet, ChevronRight, Check, Upload, AlertCircle, Download } from 'lucide-react';
import { toast } from 'sonner';

interface CSVField {
  key: string;
  label: string;
  type: 'number' | 'text' | 'date';
  required?: boolean;
}

interface CSVImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  fields: CSVField[];
  title: string;
  onImport: (mappedRows: any[]) => Promise<void>;
  skipAthleteMapping?: boolean;
}

interface Player {
  id: string;
  full_name: string;
  sport: 'rugby' | 'hockey';
  position: string;
}

const MOCK_PLAYERS: Player[] = [
  { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura' },
  { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera' },
  { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar' },
  { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante' },
  { id: '99999999-1111-1111-1111-111111111111', full_name: 'Mateo Rossi', sport: 'rugby', position: 'Medio Scrum' },
  { id: 'aaaaaaaa-1111-1111-1111-111111111111', full_name: 'Sofía Bianchi', sport: 'hockey', position: 'Arquera' },
];

export function CSVImporterModal({ isOpen, onClose, fields, title, onImport, skipAthleteMapping = false }: CSVImporterModalProps) {
  const { user } = authStore();

  const [step, setStep] = useState<number>(1);
  const [players, setPlayers] = useState<Player[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Array<Record<string, string>>>([]);
  
  // Mappings
  const [athleteColumn, setAthleteColumn] = useState<string>('');
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({}); // fieldKey -> csvHeader
  const [userMapping, setUserMapping] = useState<Record<string, string>>({}); // uniqueCsvName -> dbPlayerId
  const [defaultDate, setDefaultDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Load roster
  useEffect(() => {
    if (!isOpen || !user || skipAthleteMapping) return;

    const loadRoster = async () => {
      if (!isSupabaseConfigured) {
        setPlayers(MOCK_PLAYERS);
        return;
      }
      try {
        const { data, error } = await supabase
          .from('players')
          .select('id, full_name, sport, position')
          .eq('organization_id', user.organizationId);

        if (error) throw error;
        setPlayers(data || MOCK_PLAYERS);
      } catch (err) {
        console.error('Error loading roster in importer:', err);
        setPlayers(MOCK_PLAYERS);
      }
    };

    loadRoster();
    setStep(1);
    setCsvHeaders([]);
    setCsvRows([]);
    setAthleteColumn('');
    setColumnMapping({});
    setUserMapping({});
    setDefaultDate(new Date().toISOString().split('T')[0]);
  }, [isOpen, user, skipAthleteMapping]);

  // Reset steps and parsing when opening user importer
  useEffect(() => {
    if (isOpen && skipAthleteMapping) {
      setStep(1);
      setCsvHeaders([]);
      setCsvRows([]);
      setColumnMapping({});
    }
  }, [isOpen, skipAthleteMapping]);

  if (!isOpen) return null;

  // Custom client-side CSV parser with dynamic delimiter detection
  const parseCSV = (text: string) => {
    const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length === 0) return { headers: [], rows: [] };

    // Auto-detect delimiter
    const headerLine = lines[0];
    const commaCount = (headerLine.match(/,/g) || []).length;
    const semicolonCount = (headerLine.match(/;/g) || []).length;
    const tabCount = (headerLine.match(/\t/g) || []).length;

    let delimiter = ',';
    if (semicolonCount > commaCount) delimiter = ';';
    else if (tabCount > commaCount) delimiter = '\t';

    const parseRow = (rowStr: string) => {
      const result = [];
      let start = 0;
      let inQuotes = false;
      for (let i = 0; i < rowStr.length; i++) {
        if (rowStr[i] === '"') {
          inQuotes = !inQuotes;
        } else if (rowStr[i] === delimiter && !inQuotes) {
          let cell = rowStr.slice(start, i).trim();
          if (cell.startsWith('"') && cell.endsWith('"')) {
            cell = cell.slice(1, -1);
          }
          result.push(cell);
          start = i + 1;
        }
      }
      let lastCell = rowStr.slice(start).trim();
      if (lastCell.startsWith('"') && lastCell.endsWith('"')) {
        lastCell = lastCell.slice(1, -1);
      }
      result.push(lastCell);
      return result;
    };

    const headers = parseRow(lines[0]);
    const rows = lines.slice(1).map(line => {
      const values = parseRow(line);
      const rowObj: Record<string, string> = {};
      headers.forEach((h, index) => {
        rowObj[h] = values[index] || '';
      });
      return rowObj;
    });

    return { headers, rows };
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const { headers, rows } = parseCSV(text);
      if (headers.length === 0) {
        toast.error('The selected CSV file is empty');
        return;
      }
      setCsvHeaders(headers);
      setCsvRows(rows);

      // Auto-matching columns
      const initialMap: Record<string, string> = {};
      
      // Auto-match athlete name column (only if mapping athletes)
      if (!skipAthleteMapping) {
        const foundAthleteCol = headers.find(h => 
          ['athlete', 'jugador', 'nombre', 'name', 'atleta', 'player'].includes(h.toLowerCase())
        );
        if (foundAthleteCol) setAthleteColumn(foundAthleteCol);
      }

      // Auto-match values fields
      fields.forEach(f => {
        const matchedHeader = headers.find(h => {
          const lH = h.toLowerCase();
          const lF = f.key.toLowerCase();
          const lL = f.label.toLowerCase();
          return lH === lF || lH.includes(lF) || lH.includes(lL) || lL.includes(lH);
        });
        if (matchedHeader) {
          initialMap[f.key] = matchedHeader;
        }
      });
      setColumnMapping(initialMap);
      toast.success(`Successfully parsed ${rows.length} rows from CSV`);
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    let headers: string[] = [];
    let sampleRow: string[] = [];

    if (skipAthleteMapping) {
      // User mapping headers
      headers = fields.map(f => f.label);
      sampleRow = fields.map(f => {
        if (f.key === 'name') return 'John';
        if (f.key === 'lastName') return 'Doe';
        if (f.key === 'email') return 'john.doe@example.com';
        if (f.key === 'dob') return '1995-03-24';
        if (f.key === 'dni') return '38444555';
        if (f.key === 'group') return 'Grupo 1';
        if (f.key === 'role') return 'coach';
        if (f.key === 'division') return 'Rugby Plantel Superior';
        return '';
      });
    } else {
      // Athlete logs headers
      headers = ['Athlete Name'];
      sampleRow = ['John Doe'];

      fields.forEach(f => {
        headers.push(f.label);
        if (f.key === 'date') sampleRow.push(new Date().toISOString().split('T')[0]);
        else if (f.key === 'sleepHours') sampleRow.push('8');
        else if (f.key === 'sleepQuality') sampleRow.push('4');
        else if (f.key === 'soreness') sampleRow.push('3');
        else if (f.key === 'stress') sampleRow.push('2');
        else if (f.key === 'notes') sampleRow.push('Feeling good');
        else if (f.key === 'injuryType') sampleRow.push('Muscular');
        else if (f.key === 'severity') sampleRow.push('2');
        else if (f.key === 'status') sampleRow.push(title.includes('Attendance') ? 'Presente' : 'Reposo');
        else if (f.key === 'weight') sampleRow.push('82.5');
        else if (f.key === 'height') sampleRow.push('180');
        else if (f.key === 'benchPress') sampleRow.push('100');
        else if (f.key === 'squat') sampleRow.push('120');
        else if (f.key === 'deadlift') sampleRow.push('140');
        else if (f.key === 'pullups') sampleRow.push('12');
        else if (f.key === 'cooperTest') sampleRow.push('2800');
        else if (f.key === 'verticalJump') sampleRow.push('45');
        else if (f.key === 'sprint10m') sampleRow.push('1.65');
        else if (f.key === 'sprint40m') sampleRow.push('5.12');
        else sampleRow.push('');
      });
    }

    const csvContent = [
      headers.join(','),
      sampleRow.join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${title.toLowerCase().replace(/\s+/g, '_')}_template.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV template downloaded successfully');
  };

  // Step 1 check -> Advance to Step 2 (or Step 3 if skipping athlete mapping)
  const handleNextStep1 = () => {
    if (!skipAthleteMapping && !athleteColumn) {
      toast.error('Please map the Athlete Name / Identifier column');
      return;
    }
    
    // Validate required fields mapping (skip date if not mapped, since we have defaultDate fallback)
    const missingRequired = fields.filter(f => f.required && f.key !== 'date' && !columnMapping[f.key]);
    if (missingRequired.length > 0) {
      toast.error(`Please map required fields: ${missingRequired.map(f => f.label).join(', ')}`);
      return;
    }

    if (skipAthleteMapping) {
      setStep(3); // Skip athlete mapping directly to review
      return;
    }

    // Extract unique athletes from CSV
    const uniqueNames = Array.from(new Set(csvRows.map(row => row[athleteColumn]))).filter(Boolean);
    
    // Automatically match unique CSV names with database players using basic fuzzy match
    const initialUserMap: Record<string, string> = {};
    uniqueNames.forEach(rawName => {
      const match = players.find(p => {
        const pName = p.full_name.toLowerCase();
        const rName = rawName.toLowerCase();
        return pName === rName || pName.includes(rName) || rName.includes(pName);
      });
      if (match) {
        initialUserMap[rawName] = match.id;
      } else if (players.length > 0) {
        // Default to first player if no match
        initialUserMap[rawName] = players[0].id;
      }
    });

    setUserMapping(initialUserMap);
    setStep(2);
  };

  // Step 2 check -> Advance to Step 3
  const handleNextStep2 = () => {
    // Ensure all unique athletes are mapped
    const unmapped = Object.keys(userMapping).filter(k => !userMapping[k]);
    if (unmapped.length > 0) {
      toast.error('Please assign a database profile for all imported athlete names');
      return;
    }
    setStep(3);
  };

  // Generate mapped final rows
  const mappedFinalRows = useMemo(() => {
    return csvRows.map((row, idx) => {
      if (skipAthleteMapping) {
        const parsedValues: Record<string, any> = {};
        fields.forEach(f => {
          const rawVal = row[columnMapping[f.key]];
          if (f.type === 'number') {
            parsedValues[f.key] = parseFloat(rawVal) || 0;
          } else {
            parsedValues[f.key] = rawVal || '';
          }
        });
        return {
          id: `row-${idx}`,
          ...parsedValues
        };
      }

      // Normal athlete mapping flow
      const rawAthleteName = row[athleteColumn];
      const mappedPlayerId = userMapping[rawAthleteName] || '';
      const matchedPlayer = players.find(p => p.id === mappedPlayerId);

      const parsedValues: Record<string, any> = {
        athleteId: mappedPlayerId,
        athlete_name: matchedPlayer?.full_name || rawAthleteName || 'Unknown',
        date: row[columnMapping['date']] || defaultDate
      };

      fields.forEach(f => {
        if (f.key === 'date') return;
        const rawVal = row[columnMapping[f.key]];
        if (f.type === 'number') {
          parsedValues[f.key] = parseFloat(rawVal) || 0;
        } else {
          parsedValues[f.key] = rawVal || '';
        }
      });

      return {
        id: `row-${idx}`,
        ...parsedValues
      };
    });
  }, [csvRows, athleteColumn, userMapping, columnMapping, fields, players, defaultDate, skipAthleteMapping]);

  // Submit final results
  const handleConfirmImport = async () => {
    setIsSubmitting(true);
    try {
      await onImport(mappedFinalRows);
      toast.success(`Successfully imported ${mappedFinalRows.length} records!`);
      onClose();
    } catch (e: any) {
      toast.error('Import failed: ' + e.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: '1.5rem'
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '750px', maxHeight: '90vh', display: 'flex', flexDirection: 'column', padding: '1.75rem', gap: '1.5rem' }}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.75rem' }}>
          <h3 style={{ margin: 0, display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <FileSpreadsheet size={20} color="#10b981" /> {title} (CSV Import)
          </h3>
          <button onClick={onClose} className="btn-secondary" style={{ padding: '0.25rem', border: 'none', background: 'transparent' }}>
            <X size={20} />
          </button>
        </div>

        {/* Steps indicator */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: 'rgba(15,23,42,0.4)', padding: '0.5rem 1rem', borderRadius: '8px' }}>
          {[
            { nr: 1, label: 'Upload & Map Fields' },
            ...(skipAthleteMapping ? [] : [{ nr: 2, label: 'Link Athletes' }]),
            { nr: skipAthleteMapping ? 2 : 3, label: 'Review & Confirm' }
          ].map(s => (
            <div key={s.nr} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: step === s.nr ? 1 : 0.4 }}>
              <div style={{
                width: '24px', height: '24px', borderRadius: '50%', backgroundColor: step >= s.nr ? '#10b981' : '#475569',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 600
              }}>
                {step > s.nr ? <Check size={14} /> : s.nr}
              </div>
              <span style={{ fontSize: '0.8rem', fontWeight: 500 }}>{s.label}</span>
              {s.nr < (skipAthleteMapping ? 2 : 3) && <ChevronRight size={14} style={{ opacity: 0.5 }} />}
            </div>
          ))}
        </div>

        {/* Content Body based on step */}
        <div style={{ flex: 1, overflowY: 'auto', minHeight: '300px', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* STEP 1: Upload and Map Column Fields */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* File Upload Drop Area */}
              {csvRows.length === 0 ? (
                <div style={{
                  border: '2px dashed rgba(255,255,255,0.15)', borderRadius: '12px', padding: '2.5rem 1.5rem',
                  textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem',
                  backgroundColor: 'rgba(255,255,255,0.01)', transition: 'border 0.2s', cursor: 'pointer', position: 'relative'
                }}>
                  <Upload size={36} style={{ opacity: 0.4 }} />
                  <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>Upload or drop your CSV file here</span>
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Supports standard comma-separated or semicolon-separated text files (.csv)</span>
                  
                  {/* Download Template Button */}
                  <button 
                    type="button" 
                    onClick={handleDownloadTemplate} 
                    className="btn-secondary"
                    style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', display: 'flex', gap: '0.4rem', alignItems: 'center', zIndex: 10, marginTop: '0.5rem' }}
                  >
                    <Download size={14} /> Download Template CSV
                  </button>

                  <input 
                    type="file" 
                    accept=".csv" 
                    onChange={handleFileUpload} 
                    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0, cursor: 'pointer' }}
                  />
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', backgroundColor: 'rgba(16,185,129,0.05)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '0.85rem' }}>File parsed successfully: <strong>{csvRows.length} records</strong> loaded.</span>
                  <button onClick={() => { setCsvRows([]); setCsvHeaders([]); }} className="btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}>Change File</button>
                </div>
              )}

              {csvRows.length > 0 && (
                <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <h4 style={{ margin: 0, fontSize: '0.9rem', color: '#60a5fa' }}>Column Mapping Configuration</h4>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    {!skipAthleteMapping && (
                      <div className="field">
                        <label style={{ color: '#fca5a5' }}>Athlete Name / Identifier *</label>
                        <select value={athleteColumn} onChange={e => setAthleteColumn(e.target.value)}>
                          <option value="">-- Select CSV Column --</option>
                          {csvHeaders.map(h => (
                            <option key={h} value={h}>{h}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {fields.map(f => (
                      <div key={f.key} className="field">
                        <label>{f.label} {f.required && f.key !== 'date' ? '*' : '(Optional)'}</label>
                        <select 
                          value={columnMapping[f.key] || ''} 
                          onChange={e => setColumnMapping({ ...columnMapping, [f.key]: e.target.value })}
                        >
                          <option value="">-- Do not import / Default --</option>
                          {csvHeaders.map(h => (
                            <option key={h} value={h}>{h}</option>
                          ))}
                        </select>
                      </div>
                    ))}

                    {fields.some(f => f.key === 'date') && !columnMapping['date'] && (
                      <div className="field">
                        <label style={{ color: '#f59e0b' }}>Default Date (if not mapped in CSV)</label>
                        <input 
                          type="date" 
                          value={defaultDate} 
                          onChange={e => setDefaultDate(e.target.value)} 
                          required
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* STEP 2: Link Unique CSV Names to Database Profiles (Only when not skipAthleteMapping) */}
          {step === 2 && !skipAthleteMapping && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.4rem', backgroundColor: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.15)', padding: '0.75rem', borderRadius: '8px', fontSize: '0.8rem', color: '#94a3b8' }}>
                <AlertCircle size={16} color="#60a5fa" style={{ flexShrink: 0 }} />
                <span>We found the following unique athlete names in the CSV. Link each to a registered athlete profile in the club database.</span>
              </div>

              <div style={{ maxHeight: '350px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#94a3b8', textAlign: 'left' }}>
                      <th style={{ padding: '0.5rem' }}>CSV Raw Name</th>
                      <th style={{ padding: '0.5rem' }}>Link to Database Athlete Profile</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(userMapping).map(rawName => (
                      <tr key={rawName} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                        <td style={{ padding: '0.6rem 0.5rem', fontWeight: 600 }}>{rawName}</td>
                        <td style={{ padding: '0.6rem 0.5rem' }}>
                          <select 
                            value={userMapping[rawName] || ''} 
                            onChange={e => setUserMapping({ ...userMapping, [rawName]: e.target.value })}
                            style={{ padding: '0.35rem', backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)' }}
                          >
                            <option value="">-- Choose Athlete --</option>
                            {players.map(p => (
                              <option key={p.id} value={p.id}>{p.full_name} ({p.position})</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 3: Grid Review before importing */}
          {step === (skipAthleteMapping ? 2 : 3) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <span style={{ fontSize: '0.85rem' }}>Review the final mapped rows before performing the bulk import:</span>
              
              <div style={{ maxHeight: '350px', overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#94a3b8', textAlign: 'left' }}>
                      <th style={{ padding: '0.5rem' }}>#</th>
                      {!skipAthleteMapping && <th style={{ padding: '0.5rem' }}>Athlete</th>}
                      {fields.map(f => (
                        <th key={f.key} style={{ padding: '0.5rem' }}>{f.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {mappedFinalRows.map((r: any, index) => (
                      <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                        <td style={{ padding: '0.5rem', color: '#94a3b8' }}>{index + 1}</td>
                        {!skipAthleteMapping && <td style={{ padding: '0.5rem', fontWeight: 600 }}>{r.athlete_name}</td>}
                        {fields.map(f => (
                          <td key={f.key} style={{ padding: '0.5rem' }}>{r[f.key]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

        {/* Footer controls */}
        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem', marginTop: 'auto' }}>
          <button 
            onClick={() => {
              if (step === 1) onClose();
              else setStep(step - 1);
            }} 
            className="btn-secondary"
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>

          <div>
            {step === 1 && csvRows.length > 0 && (
              <button onClick={handleNextStep1} className="btn-primary" style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                Next <ChevronRight size={16} />
              </button>
            )}
            {step === 2 && !skipAthleteMapping && (
              <button onClick={handleNextStep2} className="btn-primary" style={{ display: 'flex', gap: '0.3rem', alignItems: 'center' }}>
                Next <ChevronRight size={16} />
              </button>
            )}
            {step === (skipAthleteMapping ? 2 : 3) && (
              <button 
                onClick={handleConfirmImport} 
                className="btn-primary" 
                disabled={isSubmitting}
                style={{ backgroundColor: '#10b981', boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)' }}
              >
                {isSubmitting ? 'Importing...' : `Import ${mappedFinalRows.length} Records`}
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
