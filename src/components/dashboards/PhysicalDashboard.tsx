import { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import Body from '@mjcdev/react-body-highlighter';
import type { Slug } from '@mjcdev/react-body-highlighter';
import { 
  Dumbbell, 
  Zap, 
  Gauge, 
  Activity, 
  Calendar, 
  Download, 
  SlidersHorizontal,
  Compass,
  BrainCircuit
} from 'lucide-react';
import { toast } from 'sonner';

interface CapacityDetail {
  score: number;
  trend: string;
  type: 'positive' | 'negative' | 'neutral';
  color: string;
}

interface AthletePhysicalData {
  overallScore: number;
  status: string;
  capacities: {
    fuerza: CapacityDetail;
    potencia: CapacityDetail;
    velocidad: CapacityDetail;
    cambioDireccion: CapacityDetail;
    resistencia: CapacityDetail;
  };
  radarData: { subject: string; value: number }[];
  insights: { text: string; type: 'success' | 'warning' | 'info' }[];
  recommendation: string;
  kpis: {
    fuerza: { value: string; trend: string; percentile: string };
    potencia: { value: string; trend: string; percentile: string };
    velocidad: { value: string; trend: string; percentile: string };
    cambioDireccion: { value: string; trend: string; percentile: string };
    resistencia: { value: string; trend: string; percentile: string };
  };
  bodyMap: { slug: Slug; status: 'excellent' | 'attention' | 'weakness' | 'none' }[];
  evolution: { month: string; player: number; team: number }[];
  history: {
    fuerza: { date: string; 'Trap Bar': number; Squat: number; IMTP: number }[];
    potencia: { date: string; CMJ: number; SJ: number; DJ: number }[];
    velocidad: { date: string; '10m': number; '20m': number; '30m': number }[];
    cambioDireccion: { date: string; '505': number; 'Pro Agility': number; 'L Drill': number }[];
    resistencia: { date: string; 'YoYo IR1': number; '30-15 IFT': number; Bronco: number }[];
  };
}

// Database of Athlete Physical Profiles
const ATHLETE_PROFILES: Record<string, AthletePhysicalData> = {
  '55555555-1111-1111-1111-111111111111': {
    overallScore: 92,
    status: 'Elite',
    capacities: {
      fuerza: { score: 88, trend: '+2.4%', type: 'positive', color: '#10b981' },
      potencia: { score: 94, trend: '+4.1%', type: 'positive', color: '#10b981' },
      velocidad: { score: 95, trend: '+1.8%', type: 'positive', color: '#10b981' },
      cambioDireccion: { score: 90, trend: '+0.5%', type: 'positive', color: '#10b981' },
      resistencia: { score: 83, trend: '-0.8%', type: 'negative', color: '#f59e0b' }
    },
    radarData: [
      { subject: 'Fuerza', value: 88 },
      { subject: 'Potencia', value: 94 },
      { subject: 'Velocidad', value: 95 },
      { subject: 'Dirección', value: 90 },
      { subject: 'Resistencia', value: 83 }
    ],
    insights: [
      { text: 'CMJ mejoró un 6% tras el último bloque de saltabilidad y pliometría.', type: 'success' },
      { text: 'Aceleración en sprint de 10m incrementó un 3% en las últimas 3 semanas.', type: 'success' },
      { text: 'Asimetría de fuerza detectada en Isquiotibiales del 4.2% (bajo control).', type: 'info' },
      { text: 'Carga máxima estimada de Sentadilla aumentó +9 kg en comparación a Junio.', type: 'success' }
    ],
    recommendation: 'Continuar con el bloque actual de fuerza y añadir estímulos de resistencia intermitente corta.',
    kpis: {
      fuerza: { value: '140 kg', trend: '↑ 9 kg', percentile: 'Percentil 94' },
      potencia: { value: '62.5 cm', trend: '↑ 6.0%', percentile: 'Percentil 92' },
      velocidad: { value: '1.64 s', trend: '↓ 3.0%', percentile: 'Percentil 96' },
      cambioDireccion: { value: '2.28 s', trend: '↓ 1.2%', percentile: 'Percentil 90' },
      resistencia: { value: '1420 m', trend: '↓ 20m', percentile: 'Percentil 83' }
    },
    bodyMap: [
      { slug: 'quadriceps', status: 'excellent' },
      { slug: 'gluteal', status: 'excellent' },
      { slug: 'hamstring', status: 'excellent' },
      { slug: 'calves', status: 'excellent' },
      { slug: 'abs', status: 'attention' },
      { slug: 'obliques', status: 'attention' },
      { slug: 'lower-back', status: 'attention' },
      { slug: 'chest', status: 'weakness' }
    ],
    evolution: [
      { month: 'Jul 25', player: 88, team: 82 },
      { month: 'Sep 25', player: 89, team: 83 },
      { month: 'Nov 25', player: 90, team: 83 },
      { month: 'Ene 26', player: 91, team: 84 },
      { month: 'Mar 26', player: 90, team: 85 },
      { month: 'May 26', player: 92, team: 85 }
    ],
    history: {
      fuerza: [
        { date: 'Nov 25', 'Trap Bar': 170, Squat: 130, IMTP: 260 },
        { date: 'Ene 26', 'Trap Bar': 175, Squat: 132, IMTP: 270 },
        { date: 'Mar 26', 'Trap Bar': 172, Squat: 135, IMTP: 265 },
        { date: 'May 26', 'Trap Bar': 180, Squat: 140, IMTP: 280 }
      ],
      potencia: [
        { date: 'Nov 25', CMJ: 58.2, SJ: 52.4, DJ: 48.0 },
        { date: 'Ene 26', CMJ: 59.5, SJ: 53.0, DJ: 49.2 },
        { date: 'Mar 26', CMJ: 60.1, SJ: 54.1, DJ: 49.0 },
        { date: 'May 26', CMJ: 62.5, SJ: 55.2, DJ: 51.5 }
      ],
      velocidad: [
        { date: 'Nov 25', '10m': 1.68, '20m': 2.82, '30m': 3.92 },
        { date: 'Ene 26', '10m': 1.67, '20m': 2.80, '30m': 3.90 },
        { date: 'Mar 26', '10m': 1.65, '20m': 2.78, '30m': 3.88 },
        { date: 'May 26', '10m': 1.64, '20m': 2.75, '30m': 3.82 }
      ],
      cambioDireccion: [
        { date: 'Nov 25', '505': 2.38, 'Pro Agility': 4.45, 'L Drill': 7.35 },
        { date: 'Ene 26', '505': 2.35, 'Pro Agility': 4.42, 'L Drill': 7.30 },
        { date: 'Mar 26', '505': 2.32, 'Pro Agility': 4.38, 'L Drill': 7.22 },
        { date: 'May 26', '505': 2.28, 'Pro Agility': 4.30, 'L Drill': 7.15 }
      ],
      resistencia: [
        { date: 'Nov 25', 'YoYo IR1': 1360, '30-15 IFT': 18.5, Bronco: 275 },
        { date: 'Ene 26', 'YoYo IR1': 1400, '30-15 IFT': 19.0, Bronco: 268 },
        { date: 'Mar 26', 'YoYo IR1': 1440, '30-15 IFT': 19.0, Bronco: 262 },
        { date: 'May 26', 'YoYo IR1': 1420, '30-15 IFT': 18.5, Bronco: 265 }
      ]
    }
  },
  '66666666-1111-1111-1111-111111111111': {
    overallScore: 87,
    status: 'Elite',
    capacities: {
      fuerza: { score: 80, trend: '+1.2%', type: 'positive', color: '#10b981' },
      potencia: { score: 85, trend: '+2.0%', type: 'positive', color: '#10b981' },
      velocidad: { score: 92, trend: '+3.5%', type: 'positive', color: '#10b981' },
      cambioDireccion: { score: 94, trend: '+2.8%', type: 'positive', color: '#10b981' },
      resistencia: { score: 89, trend: '+1.5%', type: 'positive', color: '#10b981' }
    },
    radarData: [
      { subject: 'Fuerza', value: 80 },
      { subject: 'Potencia', value: 85 },
      { subject: 'Velocidad', value: 92 },
      { subject: 'Dirección', value: 94 },
      { subject: 'Resistencia', value: 89 }
    ],
    insights: [
      { text: 'Pro Agility mejoró un 2.8% gracias al entrenamiento de aceleración lateral.', type: 'success' },
      { text: 'Salto Squat Jump (SJ) incrementó en +2.4 cm este mes.', type: 'success' },
      { text: 'Bajo nivel de fatiga muscular en pantorrillas y gemelos.', type: 'success' }
    ],
    recommendation: 'Foco prioritario en desarrollo de fuerza excéntrica para optimizar la deceleración.',
    kpis: {
      fuerza: { value: '95 kg', trend: '↑ 3 kg', percentile: 'Percentil 86' },
      potencia: { value: '44.2 cm', trend: '↑ 2.0%', percentile: 'Percentil 88' },
      velocidad: { value: '1.72 s', trend: '↓ 3.5%', percentile: 'Percentil 92' },
      cambioDireccion: { value: '2.15 s', trend: '↓ 2.8%', percentile: 'Percentil 95' },
      resistencia: { value: '1860 m', trend: '↑ 80m', percentile: 'Percentil 90' }
    },
    bodyMap: [
      { slug: 'quadriceps', status: 'excellent' },
      { slug: 'calves', status: 'excellent' },
      { slug: 'abs', status: 'excellent' },
      { slug: 'obliques', status: 'excellent' },
      { slug: 'hamstring', status: 'attention' },
      { slug: 'gluteal', status: 'attention' },
      { slug: 'lower-back', status: 'weakness' }
    ],
    evolution: [
      { month: 'Jul 25', player: 83, team: 82 },
      { month: 'Sep 25', player: 85, team: 83 },
      { month: 'Nov 25', player: 84, team: 83 },
      { month: 'Ene 26', player: 86, team: 84 },
      { month: 'Mar 26', player: 86, team: 85 },
      { month: 'May 26', player: 87, team: 85 }
    ],
    history: {
      fuerza: [
        { date: 'Nov 25', 'Trap Bar': 110, Squat: 82, IMTP: 180 },
        { date: 'Ene 26', 'Trap Bar': 112, Squat: 85, IMTP: 185 },
        { date: 'Mar 26', 'Trap Bar': 115, Squat: 90, IMTP: 190 },
        { date: 'May 26', 'Trap Bar': 120, Squat: 95, IMTP: 200 }
      ],
      potencia: [
        { date: 'Nov 25', CMJ: 40.5, SJ: 36.2, DJ: 32.4 },
        { date: 'Ene 26', CMJ: 41.2, SJ: 37.0, DJ: 33.1 },
        { date: 'Mar 26', CMJ: 42.8, SJ: 38.5, DJ: 33.0 },
        { date: 'May 26', CMJ: 44.2, SJ: 40.1, DJ: 35.2 }
      ],
      velocidad: [
        { date: 'Nov 25', '10m': 1.78, '20m': 2.95, '30m': 4.12 },
        { date: 'Ene 26', '10m': 1.76, '20m': 2.92, '30m': 4.08 },
        { date: 'Mar 26', '10m': 1.74, '20m': 2.88, '30m': 4.02 },
        { date: 'May 26', '10m': 1.72, '20m': 2.84, '30m': 3.96 }
      ],
      cambioDireccion: [
        { date: 'Nov 25', '505': 2.25, 'Pro Agility': 4.30, 'L Drill': 7.15 },
        { date: 'Ene 26', '505': 2.22, 'Pro Agility': 4.25, 'L Drill': 7.10 },
        { date: 'Mar 26', '505': 2.18, 'Pro Agility': 4.20, 'L Drill': 7.02 },
        { date: 'May 26', '505': 2.15, 'Pro Agility': 4.15, 'L Drill': 6.95 }
      ],
      resistencia: [
        { date: 'Nov 25', 'YoYo IR1': 1680, '30-15 IFT': 17.5, Bronco: 250 },
        { date: 'Ene 26', 'YoYo IR1': 1720, '30-15 IFT': 18.0, Bronco: 245 },
        { date: 'Mar 26', 'YoYo IR1': 1800, '30-15 IFT': 18.5, Bronco: 238 },
        { date: 'May 26', 'YoYo IR1': 1860, '30-15 IFT': 18.5, Bronco: 240 }
      ]
    }
  },
  '77777777-1111-1111-1111-111111111111': {
    overallScore: 78,
    status: 'Bueno',
    capacities: {
      fuerza: { score: 96, trend: '+3.8%', type: 'positive', color: '#10b981' },
      potencia: { score: 70, trend: '-2.4%', type: 'negative', color: '#ef4444' },
      velocidad: { score: 65, trend: '-1.2%', type: 'negative', color: '#ef4444' },
      cambioDireccion: { score: 72, trend: '-0.5%', type: 'neutral', color: '#64748b' },
      resistencia: { score: 68, trend: '-3.0%', type: 'negative', color: '#ef4444' }
    },
    radarData: [
      { subject: 'Fuerza', value: 96 },
      { subject: 'Potencia', value: 70 },
      { subject: 'Velocidad', value: 65 },
      { subject: 'Dirección', value: 72 },
      { subject: 'Resistencia', value: 68 }
    ],
    insights: [
      { text: 'Fuerza isométrica pico (IMTP) récord de 320 kg lograda con Trap Bar.', type: 'success' },
      { text: 'Déficit de aceleración registrado por incremento de peso (+2.5 kg).', type: 'warning' },
      { text: 'Asimetría lumbo-pélvica del 11% detectada en test de fuerza rotacional.', type: 'warning' }
    ],
    recommendation: 'Prescribir bloque de fuerza reactiva y pliometría para mejorar transferencia elástica.',
    kpis: {
      fuerza: { value: '210 kg', trend: '↑ 15 kg', percentile: 'Percentil 98' },
      potencia: { value: '35.2 cm', trend: '↓ 2.4%', percentile: 'Percentil 74' },
      velocidad: { value: '1.89 s', trend: '↑ 1.2%', percentile: 'Percentil 68' },
      cambioDireccion: { value: '2.48 s', trend: '↑ 0.5%', percentile: 'Percentil 72' },
      resistencia: { value: '980 m', trend: '↓ 40m', percentile: 'Percentil 65' }
    },
    bodyMap: [
      { slug: 'chest', status: 'excellent' },
      { slug: 'deltoids', status: 'excellent' },
      { slug: 'trapezius', status: 'excellent' },
      { slug: 'upper-back', status: 'excellent' },
      { slug: 'biceps', status: 'excellent' },
      { slug: 'quadriceps', status: 'attention' },
      { slug: 'gluteal', status: 'attention' },
      { slug: 'hamstring', status: 'weakness' },
      { slug: 'lower-back', status: 'weakness' }
    ],
    evolution: [
      { month: 'Jul 25', player: 75, team: 82 },
      { month: 'Sep 25', player: 76, team: 83 },
      { month: 'Nov 25', player: 75, team: 83 },
      { month: 'Ene 26', player: 77, team: 84 },
      { month: 'Mar 26', player: 76, team: 85 },
      { month: 'May 26', player: 78, team: 85 }
    ],
    history: {
      fuerza: [
        { date: 'Nov 25', 'Trap Bar': 190, Squat: 150, IMTP: 290 },
        { date: 'Ene 26', 'Trap Bar': 195, Squat: 155, IMTP: 300 },
        { date: 'Mar 26', 'Trap Bar': 200, Squat: 160, IMTP: 310 },
        { date: 'May 26', 'Trap Bar': 210, Squat: 170, IMTP: 320 }
      ],
      potencia: [
        { date: 'Nov 25', CMJ: 37.8, SJ: 32.5, DJ: 29.5 },
        { date: 'Ene 26', CMJ: 37.0, SJ: 32.0, DJ: 29.0 },
        { date: 'Mar 26', CMJ: 36.2, SJ: 31.4, DJ: 28.5 },
        { date: 'May 26', CMJ: 35.2, SJ: 30.8, DJ: 27.2 }
      ],
      velocidad: [
        { date: 'Nov 25', '10m': 1.85, '20m': 3.12, '30m': 4.35 },
        { date: 'Ene 26', '10m': 1.86, '20m': 3.14, '30m': 4.38 },
        { date: 'Mar 26', '10m': 1.88, '20m': 3.18, '30m': 4.42 },
        { date: 'May 26', '10m': 1.89, '20m': 3.22, '30m': 4.48 }
      ],
      cambioDireccion: [
        { date: 'Nov 25', '505': 2.45, 'Pro Agility': 4.60, 'L Drill': 7.62 },
        { date: 'Ene 26', '505': 2.46, 'Pro Agility': 4.62, 'L Drill': 7.65 },
        { date: 'Mar 26', '505': 2.47, 'Pro Agility': 4.65, 'L Drill': 7.68 },
        { date: 'May 26', '505': 2.48, 'Pro Agility': 4.68, 'L Drill': 7.72 }
      ],
      resistencia: [
        { date: 'Nov 25', 'YoYo IR1': 1040, '30-15 IFT': 16.0, Bronco: 295 },
        { date: 'Ene 26', 'YoYo IR1': 1000, '30-15 IFT': 15.5, Bronco: 302 },
        { date: 'Mar 26', 'YoYo IR1': 960, '30-15 IFT': 15.0, Bronco: 310 },
        { date: 'May 26', 'YoYo IR1': 980, '30-15 IFT': 15.0, Bronco: 308 }
      ]
    }
  },
  '88888888-1111-1111-1111-111111111111': {
    overallScore: 89,
    status: 'Elite',
    capacities: {
      fuerza: { score: 82, trend: '+1.5%', type: 'positive', color: '#10b981' },
      potencia: { score: 84, trend: '+1.8%', type: 'positive', color: '#10b981' },
      velocidad: { score: 88, trend: '+2.2%', type: 'positive', color: '#10b981' },
      cambioDireccion: { score: 90, trend: '+1.1%', type: 'positive', color: '#10b981' },
      resistencia: { score: 96, trend: '+4.5%', type: 'positive', color: '#10b981' }
    },
    radarData: [
      { subject: 'Fuerza', value: 82 },
      { subject: 'Potencia', value: 84 },
      { subject: 'Velocidad', value: 88 },
      { subject: 'Dirección', value: 90 },
      { subject: 'Resistencia', value: 96 }
    ],
    insights: [
      { text: 'Capacidad aeróbica excepcional: VIFT récord de 19.5 km/h.', type: 'success' },
      { text: 'VAM estimada de 16.9 km/h (incremento de +4% este trimestre).', type: 'success' },
      { text: 'Simetría perfecta en extremidades inferiores (1.5% asimetría lateral).', type: 'success' }
    ],
    recommendation: 'Mantener el volumen aeróbico base y añadir transferencias cortas de velocidad lineal.',
    kpis: {
      fuerza: { value: '88 kg', trend: '↑ 4 kg', percentile: 'Percentil 84' },
      potencia: { value: '46.8 cm', trend: '↑ 1.8%', percentile: 'Percentil 85' },
      velocidad: { value: '1.74 s', trend: '↓ 2.2%', percentile: 'Percentil 89' },
      cambioDireccion: { value: '2.21 s', trend: '↓ 1.1%', percentile: 'Percentil 91' },
      resistencia: { value: '2140 m', trend: '↑ 120m', percentile: 'Percentil 97' }
    },
    bodyMap: [
      { slug: 'hamstring', status: 'excellent' },
      { slug: 'quadriceps', status: 'excellent' },
      { slug: 'calves', status: 'excellent' },
      { slug: 'gluteal', status: 'excellent' },
      { slug: 'abs', status: 'excellent' },
      { slug: 'trapezius', status: 'attention' },
      { slug: 'upper-back', status: 'attention' }
    ],
    evolution: [
      { month: 'Jul 25', player: 84, team: 82 },
      { month: 'Sep 25', player: 85, team: 83 },
      { month: 'Nov 25', player: 86, team: 83 },
      { month: 'Ene 26', player: 88, team: 84 },
      { month: 'Mar 26', player: 87, team: 85 },
      { month: 'May 26', player: 89, team: 85 }
    ],
    history: {
      fuerza: [
        { date: 'Nov 25', 'Trap Bar': 100, Squat: 75, IMTP: 170 },
        { date: 'Ene 26', 'Trap Bar': 102, Squat: 78, IMTP: 172 },
        { date: 'Mar 26', 'Trap Bar': 105, Squat: 80, IMTP: 175 },
        { date: 'May 26', 'Trap Bar': 110, Squat: 88, IMTP: 180 }
      ],
      potencia: [
        { date: 'Nov 25', CMJ: 42.1, SJ: 38.0, DJ: 34.2 },
        { date: 'Ene 26', CMJ: 42.8, SJ: 38.5, DJ: 34.6 },
        { date: 'Mar 26', CMJ: 44.0, SJ: 40.2, DJ: 35.0 },
        { date: 'May 26', CMJ: 46.8, SJ: 42.5, DJ: 37.8 }
      ],
      velocidad: [
        { date: 'Nov 25', '10m': 1.80, '20m': 2.98, '30m': 4.16 },
        { date: 'Ene 26', '10m': 1.78, '20m': 2.95, '30m': 4.10 },
        { date: 'Mar 26', '10m': 1.76, '20m': 2.90, '30m': 4.02 },
        { date: 'May 26', '10m': 1.74, '20m': 2.85, '30m': 3.92 }
      ],
      cambioDireccion: [
        { date: 'Nov 25', '505': 2.30, 'Pro Agility': 4.38, 'L Drill': 7.25 },
        { date: 'Ene 26', '505': 2.28, 'Pro Agility': 4.35, 'L Drill': 7.20 },
        { date: 'Mar 26', '505': 2.25, 'Pro Agility': 4.30, 'L Drill': 7.12 },
        { date: 'May 26', '505': 2.21, 'Pro Agility': 4.25, 'L Drill': 7.05 }
      ],
      resistencia: [
        { date: 'Nov 25', 'YoYo IR1': 1920, '30-15 IFT': 18.0, Bronco: 232 },
        { date: 'Ene 26', 'YoYo IR1': 1960, '30-15 IFT': 18.5, Bronco: 228 },
        { date: 'Mar 26', 'YoYo IR1': 2040, '30-15 IFT': 19.0, Bronco: 220 },
        { date: 'May 26', 'YoYo IR1': 2140, '30-15 IFT': 19.5, Bronco: 218 }
      ]
    }
  }
};

// Helper to format YYYY-MM-DD date to "MMM YY" (e.g. "Jun 26" or "May 26")
function formatDateLabel(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr + 'T00:00:00');
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const month = months[date.getMonth()];
  const year = date.getFullYear().toString().slice(-2);
  return `${month} ${year}`;
}

// Helper to compare dates in the format "MMM YY"
function compareDateLabels(a: string, b: string): number {
  const months: Record<string, number> = {
    'Ene': 0, 'Feb': 1, 'Mar': 2, 'Abr': 3, 'May': 4, 'Jun': 5,
    'Jul': 6, 'Ago': 7, 'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dic': 11
  };
  
  const parse = (label: string) => {
    const parts = label.split(' ');
    if (parts.length < 2) return 0;
    const m = months[parts[0]] || 0;
    const y = parseInt(parts[1]) || 0;
    return y * 12 + m;
  };

  return parse(a) - parse(b);
}

const DEFAULT_PROFILE = ATHLETE_PROFILES['55555555-1111-1111-1111-111111111111'];

export function PhysicalDashboard() {
  const { selectedPlayerId, setSelectedPlayerId, athletes } = useOutletContext<any>();
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [compareMode, setCompareMode] = useState<string>('none');

  // Load current athlete physical data profile or fallback
  const athleteData = useMemo<AthletePhysicalData>(() => {
    let baseProfile: AthletePhysicalData;
    if (selectedPlayerId && ATHLETE_PROFILES[selectedPlayerId]) {
      baseProfile = JSON.parse(JSON.stringify(ATHLETE_PROFILES[selectedPlayerId])); // deep copy
    } else {
      baseProfile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
    }

    try {
      // 1. Gym / Strength Submissions Sync
      const storedStr = localStorage.getItem('mock_strength_submissions');
      if (storedStr) {
        const submissions = JSON.parse(storedStr);
        const playerSubs = submissions.filter((s: any) => s.athlete && s.athlete.id === selectedPlayerId);
        
        playerSubs.forEach((sub: any) => {
          const displayDate = formatDateLabel(sub.date);
          const existingIdx = baseProfile.history.fuerza.findIndex((h: any) => h.date === displayDate);
          const forceRecord = {
            date: displayDate,
            'Trap Bar': sub.deadlift || 150,
            Squat: sub.squat || 120,
            IMTP: sub.bench || 100
          };
          
          if (existingIdx >= 0) {
            baseProfile.history.fuerza[existingIdx] = forceRecord;
          } else {
            baseProfile.history.fuerza.push(forceRecord);
          }
        });
        baseProfile.history.fuerza.sort((a, b) => compareDateLabels(a.date, b.date));
      }

      // 2. Field / Jump Submissions Sync
      const storedFld = localStorage.getItem('mock_field_submissions');
      if (storedFld) {
        const submissions = JSON.parse(storedFld);
        const playerSubs = submissions.filter((s: any) => s.athlete && s.athlete.id === selectedPlayerId);
        
        playerSubs.forEach((sub: any) => {
          const displayDate = formatDateLabel(sub.date);
          
          // Potencia (Jump height)
          if (sub.verticalJump) {
            const existingIdx = baseProfile.history.potencia.findIndex((h: any) => h.date === displayDate);
            const jumpRecord = {
              date: displayDate,
              CMJ: sub.verticalJump,
              SJ: Math.round(sub.verticalJump * 0.9),
              DJ: Math.round(sub.verticalJump * 0.8)
            };
            if (existingIdx >= 0) {
              baseProfile.history.potencia[existingIdx] = jumpRecord;
            } else {
              baseProfile.history.potencia.push(jumpRecord);
            }
          }

          // Velocidad (sprint10m)
          if (sub.sprint10m) {
            const existingIdx = baseProfile.history.velocidad.findIndex((h: any) => h.date === displayDate);
            const speedRecord = {
              date: displayDate,
              '10m': sub.sprint10m,
              '20m': parseFloat((sub.sprint10m * 1.6).toFixed(2)),
              '30m': parseFloat((sub.sprint10m * 2.3).toFixed(2))
            };
            if (existingIdx >= 0) {
              baseProfile.history.velocidad[existingIdx] = speedRecord;
            } else {
              baseProfile.history.velocidad.push(speedRecord);
            }
          }

          // Resistencia
          if (sub.cooperTest) {
            const existingIdx = baseProfile.history.resistencia.findIndex((h: any) => h.date === displayDate);
            const resRecord = {
              date: displayDate,
              'YoYo IR1': sub.cooperTest > 500 ? sub.cooperTest : 1200,
              '30-15 IFT': 18.5,
              Bronco: sub.cooperTest < 500 ? sub.cooperTest : 260
            };
            if (existingIdx >= 0) {
              baseProfile.history.resistencia[existingIdx] = resRecord;
            } else {
              baseProfile.history.resistencia.push(resRecord);
            }
          }
        });

        baseProfile.history.potencia.sort((a, b) => compareDateLabels(a.date, b.date));
        baseProfile.history.velocidad.sort((a, b) => compareDateLabels(a.date, b.date));
        baseProfile.history.resistencia.sort((a, b) => compareDateLabels(a.date, b.date));
      }

      // Update current KPI values and metrics to showcase the latest tests submitted in the forms
      const latestForce = baseProfile.history.fuerza[baseProfile.history.fuerza.length - 1];
      if (latestForce) {
        baseProfile.kpis.fuerza.value = `${latestForce['Trap Bar']} kg`;
      }

      const latestPot = baseProfile.history.potencia[baseProfile.history.potencia.length - 1];
      if (latestPot) {
        baseProfile.kpis.potencia.value = `${latestPot.CMJ} cm`;
      }

      const latestVel = baseProfile.history.velocidad[baseProfile.history.velocidad.length - 1];
      if (latestVel) {
        baseProfile.kpis.velocidad.value = `${latestVel['10m']} s`;
      }

      const latestRes = baseProfile.history.resistencia[baseProfile.history.resistencia.length - 1];
      if (latestRes) {
        baseProfile.kpis.resistencia.value = `${latestRes['YoYo IR1']} m`;
      }

    } catch (err) {
      console.error('Error syncing live submissions into physical dashboard:', err);
    }

    return baseProfile;
  }, [selectedPlayerId]);

  const activeAthleteName = useMemo(() => {
    const found = athletes.find((a: any) => a.id === selectedPlayerId);
    return found ? found.full_name : 'John Doe';
  }, [athletes, selectedPlayerId]);

  // Convert muscle status mapping to react-body-highlighter data format
  const bodyHighlightData = useMemo(() => {
    return athleteData.bodyMap.map(part => ({
      slug: part.slug,
      intensity: part.status === 'excellent' ? 1 
               : part.status === 'attention' ? 2 
               : part.status === 'weakness' ? 3 
               : 4
    }));
  }, [athleteData]);

  const handleExport = () => {
    toast.success(`Informe físico de ${activeAthleteName} exportado correctamente (PDF)`);
  };

  const cardStyle = {
    backgroundColor: 'rgba(30, 41, 59, 0.45)',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: '12px',
    padding: '1.5rem',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
    display: 'flex',
    flexDirection: 'column' as const,
    justifyContent: 'space-between' as const
  };

  const selectStyle = {
    padding: '0.5rem 1rem',
    fontSize: '0.82rem',
    fontWeight: 600,
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '8px',
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    color: '#ffffff',
    cursor: 'pointer',
    outline: 'none',
  };

  return (
    <div style={{
      backgroundColor: 'transparent',
      color: '#ffffff',
      fontFamily: 'Inter, sans-serif',
      display: 'flex',
      flexDirection: 'column',
      gap: '2rem',
      minHeight: '100%'
    }}>

      {/* HEADER SECTION */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        paddingBottom: '1.25rem'
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#ffffff', letterSpacing: '-0.5px' }}>
            Dashboard Físico
          </h1>
          <p style={{ margin: '0.2rem 0 0', color: '#94a3b8', fontSize: '0.85rem' }}>
            Evaluación integral de rendimiento y capacidades físicas de élite.
          </p>
        </div>

        {/* Controls Bar */}
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          
          {/* Athlete Selector */}
          <div style={{ position: 'relative' }}>
            <select
              value={selectedPlayerId || '55555555-1111-1111-1111-111111111111'}
              onChange={e => setSelectedPlayerId(e.target.value)}
              style={{
                ...selectStyle,
                minWidth: '160px'
              }}
            >
              {athletes.map((a: any) => (
                <option key={a.id} value={a.id} style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>
                  {a.full_name}
                </option>
              ))}
            </select>
          </div>

          {/* Date Selector */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.4rem', 
            border: '1px solid rgba(255, 255, 255, 0.08)', 
            borderRadius: '8px', 
            padding: '0.25rem 0.75rem', 
            backgroundColor: 'rgba(255, 255, 255, 0.03)' 
          }}>
            <Calendar size={14} color="#94a3b8" />
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              style={{
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#ffffff',
                outline: 'none',
                cursor: 'pointer',
                backgroundColor: 'transparent'
              }}
            />
          </div>

          {/* Compare Selector */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '0.4rem', 
            border: '1px solid rgba(255, 255, 255, 0.08)', 
            borderRadius: '8px', 
            padding: '0.25rem 0.75rem', 
            backgroundColor: 'rgba(255, 255, 255, 0.03)' 
          }}>
            <SlidersHorizontal size={14} color="#94a3b8" />
            <select
              value={compareMode}
              onChange={e => setCompareMode(e.target.value)}
              style={{
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#ffffff',
                outline: 'none',
                cursor: 'pointer',
                backgroundColor: 'transparent'
              }}
            >
              <option value="none" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Comparar con...</option>
              <option value="team" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Promedio del Equipo</option>
              <option value="historical" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Test Anterior</option>
              <option value="elite" style={{ backgroundColor: '#1e293b', color: '#ffffff' }}>Estándar Elite</option>
            </select>
          </div>

          {/* Export button */}
          <button
            onClick={handleExport}
            style={{
              padding: '0.5rem 1.25rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              border: 'none',
              borderRadius: '8px',
              backgroundColor: '#f59e0b',
              color: '#000000',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              transition: 'background-color 0.15s ease'
            }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = '#d97706'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = '#f59e0b'}
          >
            <Download size={14} />
            Exportar Reporte
          </button>

        </div>
      </div>

      {/* TOP SECTION: OVERALL SCORE, RADAR, & IA INSIGHTS */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: '1.5rem'
      }}>
        
        {/* Card 1: Overall Physical Score */}
        <div style={cardStyle}>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Puntuación Física General
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginTop: '0.75rem' }}>
              <span style={{ fontSize: '2.5rem', fontWeight: 900, color: '#ffffff' }}>
                {athleteData.overallScore}
              </span>
              <span style={{ fontSize: '1.25rem', color: '#64748b', fontWeight: 600 }}>/100</span>
              <span style={{
                marginLeft: 'auto',
                fontSize: '0.7rem',
                fontWeight: 800,
                padding: '0.25rem 0.6rem',
                borderRadius: '9999px',
                backgroundColor: 'rgba(16,185,129,0.12)',
                color: '#10b981',
                textTransform: 'uppercase'
              }}>
                {athleteData.status}
              </span>
            </div>

            {/* Progress bar */}
            <div style={{ width: '100%', height: '6px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '3px', marginTop: '1rem', overflow: 'hidden' }}>
              <div style={{ width: `${athleteData.overallScore}%`, height: '100%', backgroundColor: '#10b981', borderRadius: '3px' }} />
            </div>
          </div>

          {/* Below score capacities list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '1.5rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.25rem' }}>
            {Object.keys(athleteData.capacities).map(key => {
              const cap = athleteData.capacities[key as keyof typeof athleteData.capacities];
              const label = key === 'fuerza' ? 'Fuerza' 
                          : key === 'potencia' ? 'Potencia'
                          : key === 'velocidad' ? 'Velocidad'
                          : key === 'cambioDireccion' ? 'Cambio de Dirección'
                          : 'Resistencia';
              
              return (
                <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.8rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: cap.color }} />
                    <span style={{ color: '#cbd5e1', fontWeight: 600 }}>{label}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <span style={{ fontWeight: 800, color: '#ffffff' }}>{cap.score}%</span>
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: cap.type === 'positive' ? '#10b981' : cap.type === 'negative' ? '#ef4444' : '#94a3b8'
                    }}>{cap.trend}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Card 2: Performance Radar */}
        <div style={{
          ...cardStyle,
          alignItems: 'center'
        }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', alignSelf: 'flex-start', marginBottom: '0.5rem' }}>
            Radar de Rendimiento
          </span>
          <div style={{ width: '100%', height: '260px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="65%" data={athleteData.radarData}>
                <PolarGrid stroke="rgba(255,255,255,0.06)" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#cbd5e1', fontSize: 10, fontWeight: 700 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar name={activeAthleteName} dataKey="value" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.15} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Card 3: Insights IA */}
        <div style={cardStyle}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <BrainCircuit size={15} color="#818cf8" />
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Insights IA
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              {athleteData.insights.map((insight, idx) => (
                <div 
                  key={idx} 
                  style={{ 
                    padding: '0.6rem 0.75rem', 
                    borderRadius: '8px', 
                    backgroundColor: insight.type === 'success' ? 'rgba(16,185,129,0.06)' : insight.type === 'warning' ? 'rgba(239,68,68,0.06)' : 'rgba(59,130,246,0.06)',
                    borderLeft: `3px solid ${insight.type === 'success' ? '#10b981' : insight.type === 'warning' ? '#ef4444' : '#3b82f6'}`,
                    fontSize: '0.78rem',
                    color: '#e2e8f0',
                    fontWeight: 600,
                    lineHeight: '1.3'
                  }}
                >
                  {insight.text}
                </div>
              ))}
            </div>
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '0.75rem', marginTop: '1rem' }}>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', display: 'block', marginBottom: '0.2rem' }}>Recomendación</span>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#ffffff' }}>
              💡 {athleteData.recommendation}
            </span>
          </div>
        </div>

      </div>

      {/* SECOND ROW: FIVE KPI CARDS */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: '1rem'
      }}>
        {Object.keys(athleteData.kpis).map(key => {
          const kpi = athleteData.kpis[key as keyof typeof athleteData.kpis];
          const label = key === 'fuerza' ? 'Fuerza' 
                      : key === 'potencia' ? 'Potencia'
                      : key === 'velocidad' ? 'Velocidad'
                      : key === 'cambioDireccion' ? 'Cambio Dirección'
                      : 'Resistencia';
          const Icon = key === 'fuerza' ? Dumbbell
                     : key === 'potencia' ? Zap
                     : key === 'velocidad' ? Gauge
                     : key === 'cambioDireccion' ? Compass
                     : Activity;
          
          return (
            <div key={key} style={{
              ...cardStyle,
              gap: '0.5rem',
              position: 'relative',
              overflow: 'hidden'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#94a3b8' }}>{label}</span>
                <Icon size={14} color="#64748b" />
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem', marginTop: '0.25rem' }}>
                <span style={{ fontSize: '1.45rem', fontWeight: 800, color: '#ffffff' }}>{kpi.value}</span>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#10b981' }}>{kpi.trend}</span>
              </div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#818cf8', marginTop: '0.1rem' }}>
                {kpi.percentile}
              </div>
            </div>
          );
        })}
      </div>

      {/* THIRD ROW: FIVE DETAILED MODULES WITH CHARTS */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
        gap: '1.5rem'
      }}>
        
        {/* Module 1: FUERZA */}
        <div style={{ ...cardStyle, height: '320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>💪 Fuerza</span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>1RM Trap Bar / Sentadillas / IMTP (kg)</span>
          </div>
          
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            <span>Trap Bar: <strong style={{ color: '#ffffff' }}>{athleteData.history.fuerza[3]['Trap Bar']} kg</strong></span>
            <span>Squat: <strong style={{ color: '#ffffff' }}>{athleteData.history.fuerza[3].Squat} kg</strong></span>
            <span>IMTP: <strong style={{ color: '#ffffff' }}>{athleteData.history.fuerza[3].IMTP} kg</strong></span>
          </div>

          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={athleteData.history.fuerza} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorFuerza" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={9} tickLine={false} domain={['dataMin - 10', 'dataMax + 10']} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', fontSize: '10px', color: '#ffffff' }} />
                <Area type="monotone" dataKey="Trap Bar" stroke="#3b82f6" strokeWidth={2.5} fillOpacity={1} fill="url(#colorFuerza)" name="Trap Bar" />
                <Area type="monotone" dataKey="Squat" stroke="#10b981" strokeWidth={2.5} fillOpacity={0} name="Squat" />
                <Area type="monotone" dataKey="IMTP" stroke="#a78bfa" strokeWidth={1.5} fillOpacity={0} name="IMTP" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Module 2: POTENCIA */}
        <div style={{ ...cardStyle, height: '320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>🦘 Potencia</span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>Saltabilidad CMJ / SJ / DJ (cm)</span>
          </div>

          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            <span>CMJ: <strong style={{ color: '#ffffff' }}>{athleteData.history.potencia[3].CMJ} cm</strong></span>
            <span>SJ: <strong style={{ color: '#ffffff' }}>{athleteData.history.potencia[3].SJ} cm</strong></span>
            <span>DJ: <strong style={{ color: '#ffffff' }}>{athleteData.history.potencia[3].DJ} cm</strong></span>
          </div>

          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={athleteData.history.potencia} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorPot" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ec4899" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#ec4899" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={9} tickLine={false} domain={['dataMin - 5', 'dataMax + 5']} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', fontSize: '10px', color: '#ffffff' }} />
                <Area type="monotone" dataKey="CMJ" stroke="#ec4899" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPot)" name="CMJ" />
                <Area type="monotone" dataKey="SJ" stroke="#f59e0b" strokeWidth={2} fillOpacity={0} name="SJ" />
                <Area type="monotone" dataKey="DJ" stroke="#06b6d4" strokeWidth={1.5} fillOpacity={0} name="DJ" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Module 3: VELOCIDAD */}
        <div style={{ ...cardStyle, height: '320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>⚡ Velocidad</span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>Tiempos Parciales 10m / 20m / 30m (s)</span>
          </div>

          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            <span>10m: <strong style={{ color: '#ffffff' }}>{athleteData.history.velocidad[3]['10m']} s</strong></span>
            <span>20m: <strong style={{ color: '#ffffff' }}>{athleteData.history.velocidad[3]['20m']} s</strong></span>
            <span>30m: <strong style={{ color: '#ffffff' }}>{athleteData.history.velocidad[3]['30m']} s</strong></span>
          </div>

          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={athleteData.history.velocidad} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorVel" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={9} tickLine={false} domain={['dataMin - 0.2', 'dataMax + 0.2']} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', fontSize: '10px', color: '#ffffff' }} />
                <Area type="monotone" dataKey="10m" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorVel)" name="10m" />
                <Area type="monotone" dataKey="20m" stroke="#3b82f6" strokeWidth={2} fillOpacity={0} name="20m" />
                <Area type="monotone" dataKey="30m" stroke="#ef4444" strokeWidth={1.5} fillOpacity={0} name="30m" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Module 4: CAMBIO DE DIRECCIÓN */}
        <div style={{ ...cardStyle, height: '320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>🔄 Cambio Dirección</span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>Tiempos 505 / Pro Agility / L-Drill (s)</span>
          </div>

          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            <span>505: <strong style={{ color: '#ffffff' }}>{athleteData.history.cambioDireccion[3]['505']} s</strong></span>
            <span>Agility: <strong style={{ color: '#ffffff' }}>{athleteData.history.cambioDireccion[3]['Pro Agility']} s</strong></span>
            <span>L Drill: <strong style={{ color: '#ffffff' }}>{athleteData.history.cambioDireccion[3]['L Drill']} s</strong></span>
          </div>

          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={athleteData.history.cambioDireccion} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorCod" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={9} tickLine={false} domain={['dataMin - 0.5', 'dataMax + 0.5']} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', fontSize: '10px', color: '#ffffff' }} />
                <Area type="monotone" dataKey="505" stroke="#f59e0b" strokeWidth={2.5} fillOpacity={1} fill="url(#colorCod)" name="505" />
                <Area type="monotone" dataKey="Pro Agility" stroke="#6366f1" strokeWidth={2} fillOpacity={0} name="Pro Agility" />
                <Area type="monotone" dataKey="L Drill" stroke="#ec4899" strokeWidth={1.5} fillOpacity={0} name="L Drill" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Module 5: RESISTENCIA */}
        <div style={{ ...cardStyle, height: '320px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.5px' }}>🏃 Resistencia</span>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>YoYo IR1 (m) / 30-15 IFT (km/h) / Bronco (s)</span>
          </div>

          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: '#94a3b8', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            <span>YoYo: <strong style={{ color: '#ffffff' }}>{athleteData.history.resistencia[3]['YoYo IR1']} m</strong></span>
            <span>IFT: <strong style={{ color: '#ffffff' }}>{athleteData.history.resistencia[3]['30-15 IFT']} km/h</strong></span>
            <span>Bronco: <strong style={{ color: '#ffffff' }}>{athleteData.history.resistencia[3].Bronco} s</strong></span>
          </div>

          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={athleteData.history.resistencia} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorRes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#818cf8" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#818cf8" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={9} tickLine={false} domain={['dataMin - 100', 'dataMax + 100']} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', fontSize: '10px', color: '#ffffff' }} />
                <Area type="monotone" dataKey="YoYo IR1" stroke="#818cf8" strokeWidth={2.5} fillOpacity={1} fill="url(#colorRes)" name="YoYo" />
                <Area type="monotone" dataKey="30-15 IFT" stroke="#ec4899" strokeWidth={2} fillOpacity={0} name="30-15 IFT" />
                <Area type="monotone" dataKey="Bronco" stroke="#10b981" strokeWidth={1} fillOpacity={0} name="Bronco (s)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* BOTTOM SECTION: BODY MAP & EVOLUTION GRAPH */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
        gap: '1.5rem'
      }}>
        
        {/* Body Performance Map Card */}
        <div style={{
          ...cardStyle,
          justifyContent: 'flex-start',
          gap: '1rem'
        }}>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: '0.2rem' }}>
              🗺️ Mapa de Rendimiento Corporal
            </span>
            <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
              Distribución de las capacidades físicas por regiones del cuerpo.
            </span>
          </div>

          <div style={{ 
            display: 'flex', 
            gap: '2.5rem', 
            flexWrap: 'wrap', 
            alignItems: 'center', 
            justifyContent: 'center',
            width: '100%',
            marginTop: '0.5rem'
          }}>
            
            {/* Left: Body Highlight views side-by-side */}
            <div style={{ 
              display: 'flex', 
              gap: '2rem', 
              width: '100%',
              maxWidth: '380px',
              justifyContent: 'center'
            }}>
              {/* Front View */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                <span style={{ fontSize: '0.62rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>Anterior</span>
                <div style={{ width: '100%', border: '1px solid rgba(255,255,255,0.06)', padding: '0.5rem', borderRadius: '8px', backgroundColor: 'rgba(0,0,0,0.2)' }}>
                  <Body
                    data={bodyHighlightData}
                    colors={['#10b981', '#f59e0b', '#f97316', '#cbd5e1']}
                    side="front"
                    gender="male"
                    scale={0.85}
                    border="#475569"
                  />
                </div>
              </div>

              {/* Back View */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                <span style={{ fontSize: '0.62rem', color: '#94a3b8', fontWeight: 800, textTransform: 'uppercase', marginBottom: '0.5rem' }}>Posterior</span>
                <div style={{ width: '100%', border: '1px solid rgba(255,255,255,0.06)', padding: '0.5rem', borderRadius: '8px', backgroundColor: 'rgba(0,0,0,0.2)' }}>
                  <Body
                    data={bodyHighlightData}
                    colors={['#10b981', '#f59e0b', '#f97316', '#cbd5e1']}
                    side="back"
                    gender="male"
                    scale={0.85}
                    border="#475569"
                  />
                </div>
              </div>
            </div>

            {/* Right: Performance Bars */}
            <div style={{ flex: 1, minWidth: '220px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              
              {/* Reference color legend */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.65rem', marginBottom: '0.25rem', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.5rem' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#10b981', fontWeight: 700 }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#10b981' }} /> Excelente
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#f59e0b', fontWeight: 700 }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#f59e0b' }} /> Atención
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: '#f97316', fontWeight: 700 }}>
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#f97316' }} /> Debilidad
                </span>
              </div>

              {/* Progress bars */}
              {[
                { label: 'Piernas (Legs)', val: 92, col: '#10b981' },
                { label: 'Core', val: 78, col: '#f59e0b' },
                { label: 'Empuje (Push)', val: 65, col: '#f97316' },
                { label: 'Tracción (Pull)', val: 84, col: '#10b981' },
                { label: 'Aceleración', val: 94, col: '#10b981' },
                { label: 'Deceleración', val: 80, col: '#f59e0b' }
              ].map(bar => (
                <div key={bar.label} style={{ fontSize: '0.72rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem', fontWeight: 600 }}>
                    <span style={{ color: '#cbd5e1' }}>{bar.label}</span>
                    <span style={{ color: '#ffffff', fontWeight: 700 }}>{bar.val}%</span>
                  </div>
                  <div style={{ width: '100%', height: '5px', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: '2.5px', overflow: 'hidden' }}>
                    <div style={{ width: `${bar.val}%`, height: '100%', backgroundColor: bar.col, borderRadius: '2.5px' }} />
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>

        {/* Performance Evolution Graph Card */}
        <div style={{
          ...cardStyle,
          height: '350px',
          justifyContent: 'flex-start',
          gap: '1rem'
        }}>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'block', marginBottom: '0.2rem' }}>
              📈 Evolución del Rendimiento
            </span>
            <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
              Comparativa histórica de la puntuación física del atleta frente al promedio del equipo (Últimos 12 Meses).
            </span>
          </div>

          <div style={{ flex: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={athleteData.evolution} margin={{ top: 10, right: 5, left: -25, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorPl" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="month" stroke="#64748b" fontSize={9} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={9} tickLine={false} domain={[50, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '6px', fontSize: '10px', color: '#ffffff' }} />
                <Area type="monotone" dataKey="player" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorPl)" name={activeAthleteName} />
                <Area type="monotone" dataKey="team" stroke="#94a3b8" strokeWidth={1.5} strokeDasharray="4 4" fillOpacity={0} name="Promedio Equipo" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
}
