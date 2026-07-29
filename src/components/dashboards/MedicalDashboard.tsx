import { useMemo, useState, useEffect, useRef } from 'react';
import { useOutletContext } from 'react-router';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import {
  ShieldAlert,
  Activity,
  MapPin,
  RefreshCw,
  Search,
  Filter,
  Calendar,
  User,
  Users,
  Info,
  Save,
  CheckCircle
} from 'lucide-react';
import { AthleteAvatar } from '@/components/shared/AthleteAvatar';
import { medicalService } from '@/services/medicalService';
import { toast } from 'sonner';

// Import the React Web body highlighter library
import Body from '@mjcdev/react-body-highlighter';
import type { Slug, ExtendedBodyPart } from '@mjcdev/react-body-highlighter';

// Recharts colors
const COLORS_TYPE = ['#f59e0b', '#3b82f6', '#10b981', '#ec4899', '#8b5cf6'];
const COLORS_BINARY = ['#ef4444', '#10b981'];
const COLORS_MOMENT = ['#38bdf8', '#fb7185', '#a78bfa'];

// SaaS statuses & exact colors requested by the user
type SaaSStatus = 'available' | 'discomfort' | 'modified training' | 'injured' | 'no data';

const STATE_COLORS: Record<SaaSStatus, string> = {
  'available': '#10B981',         // Green
  'discomfort': '#FACC15',        // Yellow
  'modified training': '#F97316',  // Orange
  'injured': '#EF4444',           // Red
  'no data': '#E2E8F0'            // Light Gray base
};

const STATE_LABELS: Record<SaaSStatus, string> = {
  'available': 'Disponible (Green)',
  'discomfort': 'Molestia (Yellow)',
  'modified training': 'Entrenamiento Modificado (Orange)',
  'injured': 'Lesionado (Red)',
  'no data': 'Sin Datos (Gray)'
};

// Muscle mapping helper for friendly Spanish labels
const SLUG_LABELS: Record<string, string> = {
  'abs': 'Abdomen',
  'adductors': 'Aductores',
  'ankles': 'Tobillos',
  'biceps': 'Bíceps',
  'calves': 'Gemelos',
  'chest': 'Pectorales',
  'deltoids': 'Deltoides',
  'feet': 'Pies',
  'forearm': 'Antebrazo',
  'gluteal': 'Glúteos',
  'hamstring': 'Isquiotibiales',
  'hands': 'Manos',
  'head': 'Cabeza',
  'knees': 'Rodillas',
  'lower-back': 'Lumbar',
  'neck': 'Cuello',
  'obliques': 'Oblicuos',
  'quadriceps': 'Cuádriceps',
  'tibialis': 'Tibial Anterior',
  'trapezius': 'Trapecio',
  'triceps': 'Tríceps',
  'upper-back': 'Dorsales'
};

const ALL_SLUGS: Slug[] = [
  "abs", "adductors", "ankles", "biceps", "calves", "chest", "deltoids", 
  "feet", "forearm", "gluteal", "hamstring", "hands", "head", "knees", 
  "lower-back", "neck", "obliques", "quadriceps", "tibialis", "trapezius", 
  "triceps", "upper-back"
];

interface SavedMuscleStatus {
  status: SaaSStatus;
  painLevel: number;
  diagnosis: string;
  availability: 'Disponible' | 'Restringido' | 'Kinesiología' | 'Reposo';
  comments: string;
  updatedAt: string;
}

interface SelectedRegion {
  slug: Slug;
  side: 'left' | 'right' | 'both';
}

export function MedicalDashboard() {
  const { responses = [], athletes = [], activeDivision } = useOutletContext<any>();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedInjuryType, setSelectedInjuryType] = useState<string | null>(null);

  // Advanced Filters State
  const [selectedSport, setSelectedSport] = useState<string>(activeDivision || 'all');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Interactive Highlighting Selection States
  const [selectedRegion, setSelectedRegion] = useState<SelectedRegion | null>(null);
  const [localStatuses, setLocalStatuses] = useState<Record<string, Record<string, SavedMuscleStatus>>>({});

  // Form Fields for editing
  const [editStatus, setEditStatus] = useState<SaaSStatus>('no data');
  const [editPainLevel, setEditPainLevel] = useState<number>(0);
  const [editDiagnosis, setEditDiagnosis] = useState<string>('');
  const [editAvailability, setEditAvailability] = useState<'Disponible' | 'Restringido' | 'Kinesiología' | 'Reposo'>('Disponible');
  const [editComments, setEditComments] = useState<string>('');

  // Hover Injury details state & ref
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredInjury, setHoveredInjury] = useState<{
    x: number;
    y: number;
    text: string;
    visible: boolean;
  }>({ x: 0, y: 0, text: '', visible: false });

  // Sync selectedSport when activeDivision changes
  useEffect(() => {
    if (activeDivision) {
      setSelectedSport(activeDivision);
    }
  }, [activeDivision]);

  // Load custom overrides from localStorage
  useEffect(() => {
    const storedStatus = localStorage.getItem('saas_athlete_muscle_status');
    if (storedStatus) {
      setLocalStatuses(JSON.parse(storedStatus));
    }
  }, []);

  // Filter athletes list based on selected sport
  const filteredAthletesOptions = useMemo(() => {
    if (selectedSport === 'all') return athletes;
    return athletes.filter((a: any) => a.sport === selectedSport);
  }, [athletes, selectedSport]);

  // Filter medical responses
  const medicalResponses = useMemo(() => {
    let list = responses.filter((r: any) => r.template_id === 'medical-template-id');

    const sportFilter = selectedSport !== 'all' ? selectedSport : activeDivision;
    if (sportFilter && sportFilter !== 'all') {
      const divisionAthleteIds = athletes
        .filter((a: any) => a.sport === sportFilter)
        .map((a: any) => a.id);
      list = list.filter((r: any) => divisionAthleteIds.includes(r.player_id));
    }

    if (selectedPlayerId !== 'all') {
      list = list.filter((r: any) => r.player_id === selectedPlayerId);
    }

    list = list.filter((r: any) => {
      const vals = r.values || {};
      const injuryDateStr = vals.injuryDate || r.timestamp.split('T')[0];
      if (startDate && injuryDateStr < startDate) return false;
      if (endDate && injuryDateStr > endDate) return false;
      return true;
    });

    return list.map((r: any) => {
      const athlete = athletes.find((a: any) => a.id === r.player_id);
      return {
        ...r,
        player_name: athlete ? athlete.full_name : 'Atleta Desconocido'
      };
    });
  }, [responses, athletes, activeDivision, selectedSport, selectedPlayerId, startDate, endDate]);

  // Symmetrical Highlight data arrays computed for the <Body /> component
  const computedHighlightData = useMemo(() => {
    const getStatusForSlug = (slug: Slug, side: 'left' | 'right'): SaaSStatus => {
      if (selectedPlayerId === 'all') {
        // Team heatmap mode: return 'injured' if there is any active medical case matching this slug/side
        const hasInjury = medicalResponses.some((r: any) => {
          const vals = r.values || {};
          const diag = (vals.diagnosis || '').toLowerCase();
          const hemi = (vals.hemisphere || 'Derecho').toLowerCase();
          
          // 1. Explicit slug match
          if (vals.selectedSlug) {
            const matchesExplicitSlug = vals.selectedSlug === slug;
            const matchesExplicitSide = !vals.selectedSide || vals.selectedSide === 'both' || vals.selectedSide === side;
            if (matchesExplicitSlug && matchesExplicitSide) return true;
          }

          // 2. Fallback text mapping match (handles singular/plural and legacy/seeded logs)
          const label = SLUG_LABELS[slug]?.toLowerCase() || '';
          const matchesSlug = label && (
            diag.includes(label) || 
            (slug === 'hamstring' && diag.includes('isquio')) ||
            (slug === 'calves' && (diag.includes('gemelo') || diag.includes('pantorrilla'))) ||
            (slug === 'knees' && (diag.includes('rodilla') || diag.includes('menis') || diag.includes('rotuliana'))) ||
            (slug === 'ankles' && diag.includes('tobillo')) ||
            (slug === 'adductors' && diag.includes('aductor')) ||
            (slug === 'gluteal' && diag.includes('gluteo')) ||
            (slug === 'trapezius' && diag.includes('trapecio')) ||
            (slug === 'deltoids' && diag.includes('deltoide')) ||
            (slug === 'chest' && diag.includes('pecho'))
          );
          const matchesSide = hemi === 'bilateral' || 
                              (side === 'left' && hemi === 'izquierdo') ||
                              (side === 'right' && hemi === 'derecho');
          return matchesSlug && matchesSide;
        });
        return hasInjury ? 'injured' : 'available';
      }

      // Individual mode: Check manual overrides
      const overrideKey = `${slug}_${side}`;
      const override = localStatuses[selectedPlayerId]?.[overrideKey];
      if (override) return override.status;

      // Check database entries fallback
      const hasDbInjury = medicalResponses.some((r: any) => {
        const vals = r.values || {};
        const diag = (vals.diagnosis || '').toLowerCase();
        const hemi = (vals.hemisphere || 'Derecho').toLowerCase();
        
        // 1. Explicit slug match
        if (vals.selectedSlug) {
          const matchesExplicitSlug = vals.selectedSlug === slug;
          const matchesExplicitSide = !vals.selectedSide || vals.selectedSide === 'both' || vals.selectedSide === side;
          if (matchesExplicitSlug && matchesExplicitSide) return true;
        }

        // 2. Fallback text mapping match (handles singular/plural and legacy/seeded logs)
        const label = SLUG_LABELS[slug]?.toLowerCase() || '';
        const matchesSlug = label && (
          diag.includes(label) || 
          (slug === 'hamstring' && diag.includes('isquio')) ||
          (slug === 'calves' && (diag.includes('gemelo') || diag.includes('pantorrilla'))) ||
          (slug === 'knees' && (diag.includes('rodilla') || diag.includes('menis') || diag.includes('rotuliana'))) ||
          (slug === 'ankles' && diag.includes('tobillo')) ||
          (slug === 'adductors' && diag.includes('aductor')) ||
          (slug === 'gluteal' && diag.includes('gluteo')) ||
          (slug === 'trapezius' && diag.includes('trapecio')) ||
          (slug === 'deltoids' && diag.includes('deltoide')) ||
          (slug === 'chest' && diag.includes('pecho'))
        );
        const matchesSide = hemi === 'bilateral' || 
                            (side === 'left' && hemi === 'izquierdo') ||
                            (side === 'right' && hemi === 'derecho');
        return matchesSlug && matchesSide;
      });

      return hasDbInjury ? 'injured' : 'no data';
    };

    const statusToIntensity = (status: SaaSStatus): number => {
      switch (status) {
        case 'discomfort': return 1;          // Yellow
        case 'modified training': return 2;   // Orange
        case 'injured': return 3;             // Red
        case 'available':
        case 'no data':
        default: return 4;                     // Body base gray
      }
    };

    return ALL_SLUGS.map(slug => {
      const leftStatus = getStatusForSlug(slug, 'left');
      const rightStatus = getStatusForSlug(slug, 'right');

      return {
        slug,
        intensity: statusToIntensity(leftStatus),
        leftSideIntensity: statusToIntensity(leftStatus),
        rightSideIntensity: statusToIntensity(rightStatus)
      };
    });
  }, [medicalResponses, selectedPlayerId, localStatuses]);

  // Get injury details tooltip helper
  const getInjuryDetails = (slug: string): string => {
    const details: string[] = [];

    if (selectedPlayerId === 'all') {
      // Team heatmap mode: get active cases from database matching this slug
      medicalResponses.forEach((r: any) => {
        const vals = r.values || {};
        const diag = (vals.diagnosis || '').toLowerCase();
        const hemi = (vals.hemisphere || 'Derecho');
        
        // 1. Explicit slug match
        let isMatch = false;
        if (vals.selectedSlug && vals.selectedSlug === slug) {
          isMatch = true;
        } else {
          // 2. Fallback text mapping match
          const label = SLUG_LABELS[slug]?.toLowerCase() || '';
          if (label && (
            diag.includes(label) || 
            (slug === 'hamstring' && diag.includes('isquio')) ||
            (slug === 'calves' && (diag.includes('gemelo') || diag.includes('pantorrilla'))) ||
            (slug === 'knees' && (diag.includes('rodilla') || diag.includes('menis') || diag.includes('rotuliana'))) ||
            (slug === 'ankles' && diag.includes('tobillo')) ||
            (slug === 'adductors' && diag.includes('aductor')) ||
            (slug === 'gluteal' && diag.includes('gluteo')) ||
            (slug === 'trapezius' && diag.includes('trapecio')) ||
            (slug === 'deltoids' && diag.includes('deltoide')) ||
            (slug === 'chest' && diag.includes('pecho'))
          )) {
            isMatch = true;
          }
        }

        if (isMatch) {
          details.push(`${r.player_name} (${hemi}): ${vals.diagnosis || 'Lesión'}`);
        }
      });
    } else {
      // Individual player mode
      const playerOverrides = localStatuses[selectedPlayerId] || {};
      
      // Check left
      const leftOverride = playerOverrides[`${slug}_left`];
      if (leftOverride && leftOverride.status !== 'available' && leftOverride.status !== 'no data') {
        details.push(`Izquierdo: ${leftOverride.diagnosis || 'Molestia'} (${leftOverride.availability || 'Sin datos'})`);
      }

      // Check right
      const rightOverride = playerOverrides[`${slug}_right`];
      if (rightOverride && rightOverride.status !== 'available' && rightOverride.status !== 'no data') {
        details.push(`Derecho: ${rightOverride.diagnosis || 'Molestia'} (${rightOverride.availability || 'Sin datos'})`);
      }

      // Check database fallback
      medicalResponses.forEach((r: any) => {
        const vals = r.values || {};
        const diag = (vals.diagnosis || '').toLowerCase();
        const hemi = (vals.hemisphere || 'Derecho');
        
        // 1. Explicit slug match
        let isMatch = false;
        if (vals.selectedSlug && vals.selectedSlug === slug) {
          isMatch = true;
        } else {
          // 2. Fallback text mapping match
          const label = SLUG_LABELS[slug]?.toLowerCase() || '';
          if (label && (
            diag.includes(label) || 
            (slug === 'hamstring' && diag.includes('isquio')) ||
            (slug === 'calves' && (diag.includes('gemelo') || diag.includes('pantorrilla'))) ||
            (slug === 'knees' && (diag.includes('rodilla') || diag.includes('menis') || diag.includes('rotuliana'))) ||
            (slug === 'ankles' && diag.includes('tobillo')) ||
            (slug === 'adductors' && diag.includes('aductor')) ||
            (slug === 'gluteal' && diag.includes('gluteo')) ||
            (slug === 'trapezius' && diag.includes('trapecio')) ||
            (slug === 'deltoids' && diag.includes('deltoide')) ||
            (slug === 'chest' && diag.includes('pecho'))
          )) {
            isMatch = true;
          }
        }

        if (isMatch) {
          details.push(`${hemi}: ${vals.diagnosis || 'Lesión'}`);
        }
      });
    }

    const uniqueDetails = Array.from(new Set(details));
    return uniqueDetails.join(' | ');
  };

  // Hover effect listener attachment
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!containerRef.current) return;

      const paths = containerRef.current.querySelectorAll('path');
      
      const handleMouseEnter = (e: MouseEvent) => {
        const path = e.currentTarget as SVGPathElement;
        const slug = path.getAttribute('id');
        if (!slug) return;

        const info = getInjuryDetails(slug);
        if (info) {
          setHoveredInjury({
            x: e.clientX,
            y: e.clientY,
            text: `${SLUG_LABELS[slug] || slug}: ${info}`,
            visible: true
          });
        }
      };

      const handleMouseMove = (e: MouseEvent) => {
        setHoveredInjury(prev => ({
          ...prev,
          x: e.clientX,
          y: e.clientY
        }));
      };

      const handleMouseLeave = () => {
        setHoveredInjury(prev => ({
          ...prev,
          visible: false
        }));
      };

      paths.forEach((path: SVGPathElement) => {
        path.addEventListener('mouseenter', handleMouseEnter);
        path.addEventListener('mousemove', handleMouseMove);
        path.addEventListener('mouseleave', handleMouseLeave);
      });

      // Cleanup
      return () => {
        paths.forEach((path: SVGPathElement) => {
          path.removeEventListener('mouseenter', handleMouseEnter);
          path.removeEventListener('mousemove', handleMouseMove);
          path.removeEventListener('mouseleave', handleMouseLeave);
        });
      };
    }, 200);

    return () => clearTimeout(timer);
  }, [computedHighlightData, selectedPlayerId, localStatuses, medicalResponses]);

  // Load selected region details to editor inputs
  useEffect(() => {
    if (selectedRegion && selectedPlayerId !== 'all') {
      const key = `${selectedRegion.slug}_${selectedRegion.side === 'both' ? 'left' : selectedRegion.side}`;
      const statusData = localStatuses[selectedPlayerId]?.[key];
      
      if (statusData) {
        setEditStatus(statusData.status);
        setEditPainLevel(statusData.painLevel);
        setEditDiagnosis(statusData.diagnosis || '');
        setEditAvailability(statusData.availability || 'Disponible');
        setEditComments(statusData.comments || '');
      } else {
        // Fallback defaults
        setEditStatus('no data');
        setEditPainLevel(0);
        setEditDiagnosis('');
        setEditAvailability('Disponible');
        setEditComments('');
      }
    }
  }, [selectedRegion, selectedPlayerId, localStatuses]);

  // Handle Save clinic overrides
  const handleSaveClinicOverride = () => {
    if (selectedPlayerId === 'all') {
      toast.error('Debe seleccionar un atleta específico para registrar estados clínicos.');
      return;
    }
    if (!selectedRegion) return;

    // Save for the specific side clicked
    const sideKey = selectedRegion.side === 'both' ? 'left' : selectedRegion.side;
    const storageKey = `${selectedRegion.slug}_${sideKey}`;

    const newStatus: SavedMuscleStatus = {
      status: editStatus,
      painLevel: editPainLevel,
      diagnosis: editDiagnosis,
      availability: editAvailability,
      comments: editComments,
      updatedAt: new Date().toISOString()
    };

    const updatedStatuses = {
      ...localStatuses,
      [selectedPlayerId]: {
        ...(localStatuses[selectedPlayerId] || {}),
        [storageKey]: newStatus
      }
    };

    // If the muscle is bilateral and was clicked as 'both', mirror it to the other side
    if (selectedRegion.side === 'both') {
      const alternateKey = `${selectedRegion.slug}_right`;
      updatedStatuses[selectedPlayerId][alternateKey] = newStatus;
    }

    setLocalStatuses(updatedStatuses);
    localStorage.setItem('saas_athlete_muscle_status', JSON.stringify(updatedStatuses));
    toast.success(`Estado clínico de ${SLUG_LABELS[selectedRegion.slug]} guardado.`);
  };

  // Compute KPI statistics
  const kpis = useMemo(() => {
    const total = medicalResponses.length;
    const recurrentCount = medicalResponses.filter((r: any) => r.values.recurrence === 'Sí').length;
    const contactCount = medicalResponses.filter((r: any) => r.values.mechanism === 'Contacto').length;
    
    // Most common zone
    const zoneCounts: Record<string, number> = {};
    medicalResponses.forEach((r: any) => {
      const z = r.values.zone || 'No especificada';
      zoneCounts[z] = (zoneCounts[z] || 0) + 1;
    });
    let topZone = 'N/A';
    let maxZoneCount = 0;
    Object.entries(zoneCounts).forEach(([zone, count]) => {
      if (count > maxZoneCount) {
        maxZoneCount = count;
        topZone = zone;
      }
    });

    return {
      total,
      recurrencyRate: total > 0 ? Math.round((recurrentCount / total) * 100) : 0,
      contactRate: total > 0 ? Math.round((contactCount / total) * 100) : 0,
      topZone
    };
  }, [medicalResponses]);

  // Generate Recharts stats
  const chartsData = useMemo(() => {
    const typeMap: Record<string, number> = {};
    const mechanismMap: Record<string, number> = {};
    const recurrenceMap: Record<string, number> = {};
    const diagnosisMap: Record<string, number> = {};
    const momentMap: Record<string, number> = {};

    medicalResponses.forEach((r: any) => {
      const vals = r.values || {};
      
      const type = vals.injuryType || 'No especificado';
      typeMap[type] = (typeMap[type] || 0) + 1;

      const mech = vals.mechanism || 'No especificado';
      mechanismMap[mech] = (mechanismMap[mech] || 0) + 1;

      const rec = vals.recurrence || 'No';
      recurrenceMap[rec] = (recurrenceMap[rec] || 0) + 1;

      const diag = vals.diagnosis || 'No especificado';
      diagnosisMap[diag] = (diagnosisMap[diag] || 0) + 1;

      const mom = vals.moment || 'No especificado';
      momentMap[mom] = (momentMap[mom] || 0) + 1;
    });

    const totalType = Object.values(typeMap).reduce((a, b) => a + b, 0);

    const typeData = Object.entries(typeMap).map(([name, value]) => ({
      name,
      value,
      percentage: totalType > 0 ? Math.round((value / totalType) * 100) : 0
    }));

    const mechanismData = Object.entries(mechanismMap).map(([name, value]) => ({
      name,
      value
    }));

    const recurrenceData = Object.entries(recurrenceMap).map(([name, value]) => ({
      name,
      value
    }));

    const diagnosisData = Object.entries(diagnosisMap)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    const momentData = Object.entries(momentMap).map(([name, value]) => ({
      name,
      value
    }));

    return {
      typeData,
      mechanismData,
      recurrenceData,
      diagnosisData,
      momentData
    };
  }, [medicalResponses]);

  const filteredList = useMemo(() => {
    return medicalResponses.filter((r: any) => {
      const vals = r.values || {};
      const matchesSearch = 
        r.player_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (vals.diagnosis || '').toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesType = selectedInjuryType ? vals.injuryType === selectedInjuryType : true;
      return matchesSearch && matchesType;
    });
  }, [medicalResponses, searchTerm, selectedInjuryType]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', color: '#fff' }}>
      
      {/* Filters Control Panel */}
      <div className="card" style={{
        padding: '1.25rem 1.5rem',
        backgroundColor: 'rgba(30, 41, 59, 0.25)',
        backdropFilter: 'blur(8px)',
        border: '1px solid rgba(255, 255, 255, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        borderRadius: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.65rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter size={16} style={{ color: '#f59e0b' }} />
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#fff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Filtros de Análisis Clínico
            </span>
          </div>

          <button
            onClick={() => {
              const name = prompt('Nombre del Atleta:');
              if (!name) return;
              const type = prompt('Tipo / Diagnóstico de Lesión (ej. Esguince de Tobillo Grado II):') || 'Lesión Muscular';
              const bodyPart = prompt('Zona Corporal (ej. Tobillo, Isquiotibiales, Rodilla):') || 'Muscular';
              
              medicalService.registerInjury({
                athleteId: selectedPlayerId !== 'all' ? selectedPlayerId : `ath-${Date.now()}`,
                athleteName: name,
                injuryType: type,
                bodyPart: bodyPart,
                side: 'Derecha',
                severity: 3,
                status: 'Tratamiento',
                diagnosisDate: new Date().toISOString().split('T')[0],
                expectedReturnDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
                doctorNotes: 'Registrado desde el Panel Médico BI',
                rtpStage: 1,
              });
            }}
            className="btn-primary"
            style={{ fontSize: '12px', padding: '0.4rem 0.85rem', backgroundColor: '#ef4444', borderColor: '#ef4444', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <ShieldAlert size={14} /> Registrar Lesión en Base de Datos
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1.25rem', alignItems: 'flex-end' }}>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Users size={12} /> DEPORTE / EQUIPO
            </span>
            <select
              value={selectedSport}
              onChange={e => setSelectedSport(e.target.value)}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                borderRadius: '6px',
                backgroundColor: 'rgba(0,0,0,0.25)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: '0.8rem',
                outline: 'none',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <option value="all" style={{ backgroundColor: '#111827' }}>Todos los Deportes</option>
              <option value="rugby" style={{ backgroundColor: '#111827' }}>Rugby</option>
              <option value="hockey" style={{ backgroundColor: '#111827' }}>Hockey</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <User size={12} /> ATLETA
            </span>
            <select
              value={selectedPlayerId}
              onChange={e => {
                setSelectedPlayerId(e.target.value);
                setSelectedRegion(null); 
              }}
              style={{
                width: '100%',
                padding: '0.5rem 0.75rem',
                borderRadius: '6px',
                backgroundColor: 'rgba(0,0,0,0.25)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: '0.8rem',
                outline: 'none',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <option value="all" style={{ backgroundColor: '#111827' }}>Todos los Atletas (Modo Resumen)</option>
              {filteredAthletesOptions.map((a: any) => (
                <option key={a.id} value={a.id} style={{ backgroundColor: '#111827' }}>
                  {a.full_name} ({a.sport.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Calendar size={12} /> FECHA DESDE
            </span>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              style={{
                width: '100%',
                padding: '0.42rem 0.75rem',
                borderRadius: '6px',
                backgroundColor: 'rgba(0,0,0,0.25)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: '0.8rem',
                outline: 'none',
                fontWeight: 600,
                cursor: 'text'
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Calendar size={12} /> FECHA HASTA
            </span>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              style={{
                width: '100%',
                padding: '0.42rem 0.75rem',
                borderRadius: '6px',
                backgroundColor: 'rgba(0,0,0,0.25)',
                border: '1px solid rgba(255,255,255,0.08)',
                color: '#fff',
                fontSize: '0.8rem',
                outline: 'none',
                fontWeight: 600,
                cursor: 'text'
              }}
            />
          </div>

          <div style={{ display: 'flex' }}>
            <button
              onClick={() => {
                setSelectedSport(activeDivision || 'all');
                setSelectedPlayerId('all');
                setStartDate('');
                setEndDate('');
                setSelectedInjuryType(null);
                setSearchTerm('');
                setSelectedRegion(null);
              }}
              style={{
                width: '100%',
                padding: '0.5rem 1rem',
                borderRadius: '6px',
                backgroundColor: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#cbd5e1',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                textAlign: 'center'
              }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'}
            >
              Restablecer Filtros
            </button>
          </div>

        </div>
      </div>

      {/* KPI Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        
        <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: 'rgba(239,68,68,0.1)', color: '#ef4444' }}>
            <ShieldAlert size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Lesiones Totales</span>
            <span style={{ fontSize: '1.75rem', fontWeight: 900 }}>{kpis.total}</span>
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: 'rgba(245,158,11,0.1)', color: '#f59e0b' }}>
            <RefreshCw size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Tasa Recurrencia</span>
            <span style={{ fontSize: '1.75rem', fontWeight: 900 }}>{kpis.recurrencyRate}%</span>
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: 'rgba(59,130,246,0.1)', color: '#3b82f6' }}>
            <Activity size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Por Contacto</span>
            <span style={{ fontSize: '1.75rem', fontWeight: 900 }}>{kpis.contactRate}%</span>
          </div>
        </div>

        <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ padding: '0.75rem', borderRadius: '10px', backgroundColor: 'rgba(16,185,129,0.1)', color: '#10b981' }}>
            <MapPin size={24} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, display: 'block', textTransform: 'uppercase' }}>Zona Crítica</span>
            <span style={{ fontSize: '1.1rem', fontWeight: 800, textTransform: 'capitalize', color: '#10b981', marginTop: '0.2rem', display: 'block' }}>{kpis.topZone}</span>
          </div>
        </div>

      </div>

       {/* ANATOMICAL BODY MAP CARD IN GLOBAL DARK THEME */}
      <div ref={containerRef} className="card" style={{
        padding: '2rem',
        backgroundColor: 'rgba(30, 41, 59, 0.3)',
        border: '1px solid rgba(255, 255, 255, 0.06)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.5rem',
        borderRadius: '16px',
        position: 'relative'
      }}>
        
        {/* Title & Mode */}
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              📍 Mapa Anatómico Interactivo
            </span>
          </div>
          {selectedPlayerId === 'all' && (
            <span style={{ fontSize: '0.65rem', padding: '0.2rem 0.5rem', borderRadius: '4px', backgroundColor: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', border: '1px solid rgba(59, 130, 246, 0.2)', fontWeight: 700 }}>
              Modo Heatmap de Equipo
            </span>
          )}
        </div>

        {/* Central Workspace: Centered Front & Back Body Views side-by-side */}
        <div style={{
          display: 'flex',
          gap: '3rem',
          justifyContent: 'center',
          alignItems: 'center',
          width: '100%',
          maxWidth: '420px',
          padding: '1rem 0'
        }}>
          
          {/* Front View */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
            <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 800, letterSpacing: '0.5px', marginBottom: '0.65rem', textTransform: 'uppercase' }}>Anterior</span>
            <div style={{ width: '100%', backgroundColor: 'rgba(0,0,0,0.2)', padding: '0.5rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <Body
                data={computedHighlightData}
                colors={['#FACC15', '#F97316', '#EF4444', '#cbd5e1']}
                side="front"
                gender="male"
                scale={0.9}
                border="#cbd5e1"
              />
            </div>
          </div>

          {/* Back View */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
            <span style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 800, letterSpacing: '0.5px', marginBottom: '0.65rem', textTransform: 'uppercase' }}>Posterior</span>
            <div style={{ width: '100%', backgroundColor: 'rgba(0,0,0,0.2)', padding: '0.5rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <Body
                data={computedHighlightData}
                colors={['#FACC15', '#F97316', '#EF4444', '#cbd5e1']}
                side="back"
                gender="male"
                scale={0.9}
                border="#cbd5e1"
              />
            </div>
          </div>

        </div>

      </div>

      {/* Clinical Roster Table */}
      <div className="card" style={{ padding: '1.5rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase' }}>
            📋 Registro General de Casos Clínicos
          </span>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: '0.65rem', color: '#64748b' }} />
              <input
                type="text"
                placeholder="Buscar diagnóstico o atleta..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                style={{
                  padding: '0.35rem 0.5rem 0.35rem 1.75rem',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  backgroundColor: 'rgba(0,0,0,0.2)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  color: '#fff',
                  outline: 'none',
                  width: '180px'
                }}
              />
            </div>
            
            {selectedInjuryType && (
              <button 
                onClick={() => setSelectedInjuryType(null)} 
                style={{ fontSize: '0.65rem', padding: '0.3rem 0.5rem', borderRadius: '4px', backgroundColor: 'rgba(239,68,68,0.15)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)', cursor: 'pointer' }}
              >
                Limpiar Filtro
              </button>
            )}
          </div>
        </div>

        <div style={{ overflowY: 'auto', maxHeight: '240px', paddingRight: '0.25rem' }}>
          {filteredList.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b', fontSize: '0.8rem' }}>
              No se encontraron registros clínicos cargados.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {filteredList.map((item: any, idx: number) => {
                const vals = item.values || {};
                return (
                  <div
                    key={item.id || idx}
                    style={{
                      padding: '0.75rem 1rem',
                      borderRadius: '8px',
                      backgroundColor: 'rgba(255,255,255,0.02)',
                      border: '1px solid rgba(255,255,255,0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <AthleteAvatar name={item.player_name} />
                      <div>
                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#fff', display: 'block' }}>{item.player_name}</span>
                        <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{vals.diagnosis || 'Lesión general'}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.65rem', padding: '0.2rem 0.4rem', borderRadius: '4px', backgroundColor: 'rgba(245,158,11,0.08)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.15)' }}>
                        {vals.injuryType || 'S/D'}
                      </span>
                      <span style={{ fontSize: '0.65rem', padding: '0.2rem 0.4rem', borderRadius: '4px', backgroundColor: 'rgba(59,130,246,0.08)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.15)' }}>
                        {vals.mechanism || 'S/D'}
                      </span>
                      {vals.recurrence === 'Sí' && (
                        <span style={{ fontSize: '0.65rem', padding: '0.2rem 0.4rem', borderRadius: '4px', backgroundColor: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.15)', fontWeight: 700 }}>
                          Recurrente
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.7rem', color: '#64748b', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <span style={{ fontWeight: 600 }}>{vals.injuryDate || item.timestamp.split('T')[0]}</span>
                      <span>{vals.moment || 'S/D'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Row of Charts (Type & Mechanism & Recurrence) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
        
        {/* Tipo de Lesión Chart */}
        <div className="card" style={{ padding: '1.25rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', height: '240px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            🏷️ Tipo de Lesión
          </span>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            {chartsData.typeData.length === 0 ? (
              <div style={{ width: '100%', textAlign: 'center', color: '#64748b', fontSize: '0.75rem' }}>No hay datos</div>
            ) : (
              <div style={{ display: 'flex', width: '100%', alignItems: 'center', height: '100%' }}>
                <div style={{ width: '55%', height: '100%' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartsData.typeData}
                        cx="50%"
                        cy="50%"
                        innerRadius={35}
                        outerRadius={55}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {chartsData.typeData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={COLORS_TYPE[index % COLORS_TYPE.length]} 
                            style={{ cursor: 'pointer' }}
                            onClick={() => setSelectedInjuryType(entry.name)}
                          />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#090d16', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} 
                        itemStyle={{ color: '#fff', fontSize: '0.75rem' }} 
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ width: '45%', display: 'flex', flexDirection: 'column', gap: '0.35rem', overflowY: 'auto', maxHeight: '100%' }}>
                  {chartsData.typeData.map((item, idx) => (
                    <div 
                      key={idx} 
                      style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}
                      onClick={() => setSelectedInjuryType(item.name === selectedInjuryType ? null : item.name)}
                    >
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: COLORS_TYPE[idx % COLORS_TYPE.length] }} />
                      <span style={{ fontSize: '0.68rem', fontWeight: selectedInjuryType === item.name ? 800 : 500, color: selectedInjuryType === item.name ? '#f59e0b' : '#cbd5e1', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.name} ({item.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Mechanism Chart */}
        <div className="card" style={{ padding: '1.25rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', height: '240px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            ⚙️ Mecanismo de Lesión
          </span>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            {chartsData.mechanismData.length === 0 ? (
              <div style={{ width: '100%', textAlign: 'center', color: '#64748b', fontSize: '0.75rem' }}>No hay datos</div>
            ) : (
              <div style={{ display: 'flex', width: '100%', alignItems: 'center', height: '100%' }}>
                <div style={{ width: '55%', height: '100%' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartsData.mechanismData}
                        cx="50%"
                        cy="50%"
                        innerRadius={35}
                        outerRadius={55}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {chartsData.mechanismData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS_BINARY[index % COLORS_BINARY.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#090d16', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} 
                        itemStyle={{ color: '#fff', fontSize: '0.75rem' }} 
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ width: '45%', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {chartsData.mechanismData.map((item, idx) => {
                    const totalVal = chartsData.mechanismData.reduce((a, b) => a + b.value, 0);
                    const pct = totalVal > 0 ? Math.round((item.value / totalVal) * 100) : 0;
                    return (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: COLORS_BINARY[idx % COLORS_BINARY.length] }} />
                        <span style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: 500 }}>
                          {item.name}: {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Recurrencia Chart */}
        <div className="card" style={{ padding: '1.25rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', height: '240px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            🔄 Tasa de Recurrencia
          </span>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            {chartsData.recurrenceData.length === 0 ? (
              <div style={{ width: '100%', textAlign: 'center', color: '#64748b', fontSize: '0.75rem' }}>No hay datos</div>
            ) : (
              <div style={{ display: 'flex', width: '100%', alignItems: 'center', height: '100%' }}>
                <div style={{ width: '55%', height: '100%' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartsData.recurrenceData}
                        cx="50%"
                        cy="50%"
                        innerRadius={35}
                        outerRadius={55}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {chartsData.recurrenceData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS_BINARY[index % COLORS_BINARY.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#090d16', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} 
                        itemStyle={{ color: '#fff', fontSize: '0.75rem' }} 
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ width: '45%', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {chartsData.recurrenceData.map((item, idx) => {
                    const totalVal = chartsData.recurrenceData.reduce((a, b) => a + b.value, 0);
                    const pct = totalVal > 0 ? Math.round((item.value / totalVal) * 100) : 0;
                    return (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: COLORS_BINARY[idx % COLORS_BINARY.length] }} />
                        <span style={{ fontSize: '0.68rem', color: '#cbd5e1', fontWeight: 500 }}>
                          Recurrencia {item.name}: {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Row of Charts (OSICS Diagnostics & Moment) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', flexWrap: 'wrap' }}>
        
        {/* OSICS Diagnósticos Frecuentes Bar Chart */}
        <div className="card" style={{ padding: '1.25rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', height: '260px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '1rem' }}>
            📊 Diagnósticos más Frecuentes (OSICS)
          </span>
          <div style={{ flex: 1 }}>
            {chartsData.diagnosisData.length === 0 ? (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.75rem' }}>No hay datos</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartsData.diagnosisData}
                  layout="vertical"
                  margin={{ top: 0, right: 10, left: 10, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={10} tickLine={false} />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    stroke="#64748b" 
                    fontSize={8} 
                    width={110} 
                    tickLine={false} 
                    axisLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#090d16', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} 
                    itemStyle={{ color: '#fff', fontSize: '0.75rem' }} 
                  />
                  <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Momento de la Lesión Bar Chart */}
        <div className="card" style={{ padding: '1.25rem', backgroundColor: 'rgba(30,41,59,0.3)', border: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', height: '260px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', marginBottom: '1rem' }}>
            ⏱️ Incidencia según Momento
          </span>
          <div style={{ flex: 1 }}>
            {chartsData.momentData.length === 0 ? (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontSize: '0.75rem' }}>No hay datos</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartsData.momentData}
                  margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} allowDecimals={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#090d16', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px' }} 
                    itemStyle={{ color: '#fff', fontSize: '0.75rem' }} 
                  />
                  <Bar dataKey="value" fill="#ec4899" radius={[4, 4, 0, 0]} barSize={30}>
                    {chartsData.momentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS_MOMENT[index % COLORS_MOMENT.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

      {/* Floating Injury Info Tooltip */}
      {hoveredInjury.visible && (
        <div style={{
          position: 'fixed',
          left: hoveredInjury.x + 12,
          top: hoveredInjury.y + 12,
          backgroundColor: 'rgba(15, 23, 42, 0.95)',
          backdropFilter: 'blur(6px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '8px',
          padding: '0.65rem 0.85rem',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.3)',
          color: '#cbd5e1',
          fontSize: '0.78rem',
          fontWeight: 700,
          pointerEvents: 'none',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.25rem',
          maxWidth: '280px',
          lineHeight: '1.25'
        }}>
          {hoveredInjury.text.split(' | ').map((part, idx) => (
            <div key={idx} style={{ 
              borderBottom: idx < hoveredInjury.text.split(' | ').length - 1 ? '1px solid rgba(255,255,255,0.06)' : 'none',
              paddingBottom: idx < hoveredInjury.text.split(' | ').length - 1 ? '0.35rem' : '0',
              paddingTop: idx > 0 ? '0.35rem' : '0'
            }}>
              {part}
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
export default MedicalDashboard;
