import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router';
import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { authStore } from '@/legacy/store/authStore';
import { useDivisionScope } from '@/hooks/useDivisionScope';
import { toast } from 'sonner';
import Papa from 'papaparse';
import { useQueryClient } from '@tanstack/react-query';
import { 
  ChevronLeft, 
  Save, 
  User, 
  TrendingUp, 
  Apple, 
  Activity, 
  Calendar, 
  Clipboard, 
  Scale, 
  Gauge, 
  Clock 
} from 'lucide-react';

const MEASURE_KEYS = [
  'pesoBruto', 'tallaCorporal', 'tallaSentado', 'envergadura',
  'biacromial', 'toraxTransverso', 'toraxAnteroposterior', 'biIliocrestideo', 'humeral', 'femoral',
  'cabeza', 'brazoRelajado', 'brazoFlexionado', 'antebrazoMaximo', 'toraxMesoesternal', 'cinturaMinima', 'onfalico', 'caderaMaximo', 'musloMaximo', 'musloMedial', 'pantorrillaMaxima',
  'triceps', 'subescapular', 'supraespinal', 'abdominal', 'musloMedialPliegue', 'pantorrillaMaximaPliegue'
];

// Pure calculation engine
export function calculateAnthropometryCore(
  playerGender: 'Hombre' | 'Mujer',
  age: number,
  decimalAge: number,
  playerCategory: string,
  playerRole: string,
  physicalAct: string,
  actFisicaCoeff: number,
  averages: Record<string, number>
) {
  const getAvg = (k: string) => averages[k] || 0;

  const peso = getAvg('pesoBruto');
  const talla = getAvg('tallaCorporal');
  const tallaSentado = getAvg('tallaSentado');
  const envergadura = getAvg('envergadura');

  // Diámetros
  const biacromial = getAvg('biacromial');
  const toraxTrans = getAvg('toraxTransverso');
  const toraxAnte = getAvg('toraxAnteroposterior');
  const biIliocrestideo = getAvg('biIliocrestideo');
  const humeral = getAvg('humeral');
  const femoral = getAvg('femoral');

  // Perímetros
  const cabeza = getAvg('cabeza');
  const brazoRel = getAvg('brazoRelajado');
  const brazoFlex = getAvg('brazoFlexionado');
  const antebrazoMax = getAvg('antebrazoMaximo');
  const toraxMeso = getAvg('toraxMesoesternal');
  const cintura = getAvg('cinturaMinima');
  const onfalico = getAvg('onfalico');
  const cadera = getAvg('caderaMaximo');
  const musloMax = getAvg('musloMaximo');
  const musloMed = getAvg('musloMedial');
  const pantorrillaMax = getAvg('pantorrillaMaxima');

  // Pliegues
  const triceps = getAvg('triceps');
  const subescapular = getAvg('subescapular');
  const supraespinal = getAvg('supraespinal');
  const abdominal = getAvg('abdominal');
  const musloMedPliegue = getAvg('musloMedialPliegue');
  const pantorrillaMaxPliegue = getAvg('pantorrillaMaximaPliegue');

  if (!talla || !peso) return null;

  // 2. Score Z calculations
  const factorHeight = 170.18 / talla;
  
  // Diámetros Z
  const zBiacromial = (1 / 1.92) * (biacromial * factorHeight - 38.04);
  const zToraxTrans = (1 / 1.74) * (toraxTrans * factorHeight - 27.92);
  const zToraxAnte = (1 / 1.38) * (toraxAnte * factorHeight - 17.5);
  const zBiIliocrestideo = (1 / 1.75) * (biIliocrestideo * factorHeight - 28.84);
  const zHumeral = (1 / 0.35) * (humeral * factorHeight - 6.48);
  const zFemoral = (1 / 0.48) * (femoral * factorHeight - 9.52);

  // Perímetros Z
  const zCabeza = (cabeza - 56) / 1.44;
  const zBrazoRel = (brazoRel - 26.89) / 2.33;
  const zBrazoFlex = (brazoFlex - 29.41) / 2.37;
  const zAntebrazoMax = (antebrazoMax - 25.13) / 1.41;
  const zToraxMeso = (toraxMeso - 87.86) / 5.18;
  const zCintura = (cintura - 71.91) / 4.45;
  const zOnfalico = (onfalico - 79.06) / 6.95;
  const zCadera = (cadera - 94.67) / 5.58;
  const zMusloMax = (musloMax - 55.82) / 4.23;
  const zMusloMed = (musloMed - 53.2) / 4.56;
  const zPantorrillaMax = (pantorrillaMax - 35.25) / 2.3;

  // Pliegues Z
  const zTriceps = (1 / 4.47) * (triceps * factorHeight - 15.4);
  const zSubescapular = (1 / 5.07) * (subescapular * factorHeight - 17.2);
  const zSupraespinal = (1 / 4.47) * (supraespinal * factorHeight - 15.4);
  const zAbdominal = (1 / 7.78) * (abdominal * factorHeight - 25.4);
  const zMusloMedPliegue = (1 / 8.33) * (musloMedPliegue * factorHeight - 27);
  const zPantorrillaMaxPliegue = (1 / 4.67) * (pantorrillaMaxPliegue * factorHeight - 16);

  // 3. Composición Corporal
  // A. Masa Piel
  const constPiel = (playerGender === 'Hombre' && age > 12) ? 68.308 : 
                    ((playerGender === 'Mujer' && age > 12) ? 73.074 : 70.691);
  const areaSuperficial = constPiel * Math.pow(peso, 0.425) * Math.pow(talla, 0.725) / 10000;
  const grosorPiel = playerGender === 'Hombre' ? 2.07 : 1.96;
  const masaPielKg = areaSuperficial * grosorPiel * 1.05;

  // B. Masa Adiposa
  const suma6Pliegues = triceps + subescapular + supraespinal + abdominal + musloMedPliegue + pantorrillaMaxPliegue;
  
  // Suma 6 Pliegues Estandar
  let suma6Standard = 'Disminuir (a mejorar)';
  if (playerRole === 'Arquero') {
    if (['4ta', '5ta', 'Reserva', 'Primera'].includes(playerCategory)) {
      if (suma6Pliegues <= 50) suma6Standard = 'Óptimo (excelente)';
      else if (suma6Pliegues <= 60) suma6Standard = 'Bueno (a optimizar)';
    } else if (playerCategory === '6ta') {
      if (suma6Pliegues <= 55) suma6Standard = 'Óptimo (excelente)';
      else if (suma6Pliegues <= 65) suma6Standard = 'Bueno (a optimizar)';
    } else {
      if (suma6Pliegues <= 60) suma6Standard = 'Óptimo (excelente)';
      else if (suma6Pliegues <= 70) suma6Standard = 'Bueno (a optimizar)';
    }
  } else {
    if (['4ta', '5ta', 'Reserva', 'Primera'].includes(playerCategory)) {
      if (suma6Pliegues <= 40) suma6Standard = 'Óptimo (excelente)';
      else if (suma6Pliegues <= 50) suma6Standard = 'Bueno (a optimizar)';
    } else if (playerCategory === '6ta') {
      if (suma6Pliegues <= 45) suma6Standard = 'Óptimo (excelente)';
      else if (suma6Pliegues <= 55) suma6Standard = 'Bueno (a optimizar)';
    } else {
      if (suma6Pliegues <= 50) suma6Standard = 'Óptimo (excelente)';
      else if (suma6Pliegues <= 60) suma6Standard = 'Bueno (a optimizar)';
    }
  }

  const zAdiposa = ((suma6Pliegues * 170.18 / talla) - 116.41) / 34.79;
  const masaAdiposaKg = ((zAdiposa * 5.85) + 25.6) / Math.pow(170.18 / talla, 3);

  // C. Masa Muscular
  const perimBrazoCorr = brazoRel - (Math.PI * triceps / 10);
  const perimAntebrazo = antebrazoMax;
  const perimMusloCorr = musloMax - (Math.PI * musloMedPliegue / 10);
  const perimPantorrillaCorr = pantorrillaMax - (Math.PI * pantorrillaMaxPliegue / 10);
  const perimToraxCorr = toraxMeso - (Math.PI * subescapular / 10);
  
  const sumaPerimCorr = perimBrazoCorr + perimAntebrazo + perimMusloCorr + perimPantorrillaCorr + perimToraxCorr;
  const zMuscular = (sumaPerimCorr * (170.18 / talla) - 207.21) / 13.74;
  const masaMuscularKg = ((zMuscular * 5.4) + 24.5) / Math.pow(170.18 / talla, 3);

  // D. Masa Residual
  const perimCinturaCorr = cintura - (Math.PI * abdominal / 10);
  const sumaTorax = toraxTrans + toraxAnte + perimCinturaCorr;
  const zResidual = (sumaTorax * (89.92 / tallaSentado) - 109.35) / 7.08;
  const masaResidualKg = ((zResidual * 1.24) + 6.10) / Math.pow(89.92 / tallaSentado, 3);

  // E. Masa Osea
  const zCabezaOsea = (cabeza - 56) / 1.44;
  const sumaDiametros = biacromial + biIliocrestideo + (2 * humeral) + (2 * femoral);
  const zOseaCuerpo = (sumaDiametros * (170.18 / talla) - 98.88) / 5.33;
  const masaOseaCabezaKg = (zCabezaOsea * 0.18) + 1.2;
  const masaOseaCuerpoKg = ((zOseaCuerpo * 1.34) + 6.70) / Math.pow(170.18 / talla, 3);
  const masaOseaTotalKg = masaOseaCabezaKg + masaOseaCuerpoKg;

  // F. structured weights
  const pesoEstructuradoKg = masaPielKg + masaAdiposaKg + masaMuscularKg + masaResidualKg + masaOseaTotalKg;
  const difPePesoBruto = pesoEstructuradoKg - peso;
  const difPct = (difPePesoBruto / peso) * 100;

  // G. Adjusted masses (re-apportioned to sum exactly to gross weight)
  const pielPct = (masaPielKg / pesoEstructuradoKg) * 100;
  const adiposaPct = (masaAdiposaKg / pesoEstructuradoKg) * 100;
  const muscularPct = (masaMuscularKg / pesoEstructuradoKg) * 100;
  const residualPct = (masaResidualKg / pesoEstructuradoKg) * 100;
  const oseaTotalPct = (masaOseaTotalKg / pesoEstructuradoKg) * 100;
  const oseaCabezaPct = (masaOseaCabezaKg / pesoEstructuradoKg) * 100;
  const oseaCuerpoPct = (masaOseaCuerpoKg / pesoEstructuradoKg) * 100;

  const pielKgAjustada = masaPielKg - (difPePesoBruto * pielPct / 100);
  const adiposaKgAjustada = masaAdiposaKg - (difPePesoBruto * adiposaPct / 100);
  const muscularKgAjustada = masaMuscularKg - (difPePesoBruto * muscularPct / 100);
  const residualKgAjustada = masaResidualKg - (difPePesoBruto * residualPct / 100);
  const oseaTotalKgAjustada = masaOseaTotalKg - (difPePesoBruto * oseaTotalPct / 100);

  // H. Reference bone adjustments
  const MOR = oseaTotalKgAjustada;
  const morMoDiff = MOR - oseaTotalKgAjustada; // 0 by definition
  const suma4Masas = (pielKgAjustada + adiposaKgAjustada + muscularKgAjustada + residualKgAjustada);
  const nuevoPctAdiposo = adiposaKgAjustada / (suma4Masas || 1);
  const nuevoPctMuscular = muscularKgAjustada / (suma4Masas || 1);
  const nuevoPctResidual = residualKgAjustada / (suma4Masas || 1);
  const nuevoPctPiel = pielKgAjustada / (suma4Masas || 1);

  const adiposaReajustada = adiposaKgAjustada - (morMoDiff * nuevoPctAdiposo);
  const muscularReajustada = muscularKgAjustada - (morMoDiff * nuevoPctMuscular);
  const residualReajustada = residualKgAjustada - (morMoDiff * nuevoPctResidual);
  const oseaReajustada = MOR;
  const pielReajustada = pielKgAjustada - (morMoDiff * nuevoPctPiel);
  const suma5masasCorr = adiposaReajustada + muscularReajustada + residualReajustada + oseaReajustada + pielReajustada;

  // I. Indices
  const tallaMetros2 = Math.pow(talla / 100, 2);
  const idxAdiposa = adiposaReajustada / tallaMetros2;
  const idxMuscular = muscularReajustada / tallaMetros2;
  const idxResidual = residualReajustada / tallaMetros2;
  const idxOsea = oseaReajustada / tallaMetros2;
  const idxPiel = pielReajustada / tallaMetros2;

  const idxMuscOseo = muscularReajustada / (oseaReajustada || 1);

  // Musc/Óseo Estándar
  let muscOseoStandard = 'Aumentar (a mejorar)';
  if (['Reserva', 'Primera', '4ta'].includes(playerCategory)) {
    if (idxMuscOseo >= 4.2) muscOseoStandard = 'Óptimo (excelente)';
    else if (idxMuscOseo >= 3.9) muscOseoStandard = 'Bueno (a optimizar)';
  } else if (playerCategory === '5ta') {
    if (idxMuscOseo >= 4.1) muscOseoStandard = 'Óptimo (excelente)';
    else if (idxMuscOseo >= 3.8) muscOseoStandard = 'Bueno (a optimizar)';
  } else if (playerCategory === '6ta') {
    if (idxMuscOseo >= 4.0) muscOseoStandard = 'Óptimo (excelente)';
    else if (idxMuscOseo >= 3.7) muscOseoStandard = 'Bueno (a optimizar)';
  } else if (playerCategory === '7ma') {
    if (idxMuscOseo >= 3.9) muscOseoStandard = 'Óptimo (excelente)';
    else if (idxMuscOseo >= 3.6) muscOseoStandard = 'Bueno (a optimizar)';
  } else if (playerCategory === '8va') {
    if (idxMuscOseo >= 3.8) muscOseoStandard = 'Óptimo (excelente)';
    else if (idxMuscOseo >= 3.5) muscOseoStandard = 'Bueno (a optimizar)';
  } else {
    if (idxMuscOseo >= 3.7) muscOseoStandard = 'Óptimo (excelente)';
    else if (idxMuscOseo >= 3.4) muscOseoStandard = 'Bueno (a optimizar)';
  }

  const idxMuscLastre = muscularReajustada / ((suma5masasCorr - muscularReajustada) || 1);
  const idxLastre = (suma5masasCorr - muscularReajustada) * 1000 / tallaMetros2;

  // J. Superficies (cross-sectional area approximations)
  const circBrazoCorr = brazoRel - ((triceps + brazoRel) / 20) * Math.PI;
  const supMuscBrazo = Math.pow(circBrazoCorr, 2) / (4 * Math.PI);
  const supAdipBrazo = (Math.pow(brazoFlex, 2) / (4 * Math.PI)) - supMuscBrazo;

  const supMuscAntebrazo = Math.pow((antebrazoMax - (antebrazoMax * Math.PI / 10)), 2) / (4 * Math.PI);
  const supAdipAntebrazo = (Math.pow(antebrazoMax, 2) / (4 * Math.PI)) - supMuscAntebrazo;

  const supResidAbdom = Math.pow((cintura - ((cintura + abdominal) / 20) * Math.PI), 2) / (4 * Math.PI);
  const supAdipAbdom = (Math.pow(cintura, 2) / (4 * Math.PI)) - supResidAbdom;

  const supMuscMuslo = Math.pow((musloMax - (musloMax * 0.31415927)), 2) / (4 * Math.PI);
  const supAdipMuslo = (Math.pow(musloMax, 2) / (4 * Math.PI)) - supMuscMuslo;

  const supMuscPant = Math.pow((pantorrillaMax - (pantorrillaMax * 0.31415927)), 2) / (4 * Math.PI);
  const supAdipPant = (Math.pow(pantorrillaMax, 2) / (4 * Math.PI)) - supMuscPant;

  // K. Somatotipo Heath & Carter
  const sumSF = (triceps + subescapular + supraespinal) * (170.18 / talla);
  const endomorphy = -0.7182 + (0.1451 * sumSF) - (0.00068 * Math.pow(sumSF, 2)) + (0.0000014 * Math.pow(sumSF, 3));
  const mesomorphy = (0.858 * humeral) + (0.601 * femoral) + (0.188 * perimBrazoCorr) + (0.161 * perimPantorrillaCorr) - (talla * 0.131) + 4.5;
  const HWR = talla / Math.pow(peso, 0.33333333);
  const ectomorphy = HWR >= 40.75 ? (0.732 * HWR - 28.58) : (0.463 * HWR - 17.63);

  // Somatoplot coordinates
  const somatoX = ectomorphy - endomorphy;
  const somatoY = 2 * mesomorphy - (endomorphy + ectomorphy);

  // L. Basal Metabolic Rate
  const harrisBenedict1919 = playerGender === 'Hombre' ? 
                            (66 + (13.7 * peso) + (5 * talla) - (6.8 * decimalAge)) :
                            (655 + (9.6 * peso) + (1.7 * talla) - (4.7 * decimalAge));
  
  const kleiber1975 = 67.6 * Math.pow(peso, 0.75);
  const areaDuBois = (0.007184 * Math.pow(peso, 0.425)) * Math.pow(talla, 0.725);
  const bmrSurfaceArea = playerGender === 'Hombre' ? 38 * areaDuBois : 35 * areaDuBois;
  const ponderalIndex = Math.pow(peso, 0.3333) / talla;

  // M. Growth PHV
  const longPiernas = talla - tallaSentado;
  const idxCormico = (tallaSentado / talla) * 100;
  const imc = peso / tallaMetros2;
  const idxMAD = -9.236 + (0.0002708 * longPiernas * tallaSentado) - (0.001663 * decimalAge * longPiernas) +
                 (0.007216 * decimalAge * tallaSentado) + (0.02292 * peso / (talla / 100));
  const edadPHV = decimalAge - idxMAD;
  const clasMasculina = edadPHV < 13 ? 'TEMP' : (edadPHV < 15 ? 'NORM' : 'TARD');
  const edadEstimada = (clasMasculina === 'TEMP' || clasMasculina === 'NORM') ? (edadPHV + 4) : (edadPHV + 3);

  const totalEnergyExpenditure = harrisBenedict1919 * actFisicaCoeff;

  return {
    pesoAverage: peso,
    tallaAverage: talla,
    tallaSentadoAverage: tallaSentado,
    envergaduraAverage: envergadura,
    zBiacromial, zToraxTrans, zToraxAnte, zBiIliocrestideo, zHumeral, zFemoral,
    zCabeza, zBrazoRel, zBrazoFlex, zAntebrazoMax, zToraxMeso, zCintura, zOnfalico, zCadera, zMusloMax, zMusloMed, zPantorrillaMax,
    zTriceps, zSubescapular, zSupraespinal, zAbdominal, zMusloMedPliegue, zPantorrillaMaxPliegue,
    
    constPiel, areaSuperficial, grosorPiel, masaPielKg,
    suma6Pliegues, suma6Standard, zAdiposa, masaAdiposaKg,
    perimBrazoCorr, perimAntebrazo, perimMusloCorr, perimPantorrillaCorr, perimToraxCorr,
    sumaPerimCorr, zMuscular, masaMuscularKg,
    perimCinturaCorr, sumaTorax, zResidual, masaResidualKg,
    zCabezaOsea, sumaDiametros, zOseaCuerpo, masaOseaCabezaKg, masaOseaCuerpoKg, masaOseaTotalKg,
    
    pesoEstructuradoKg, difPePesoBruto, difPct,
    pielPct, adiposaPct, muscularPct, residualPct, oseaTotalPct, oseaCabezaPct, oseaCuerpoPct,
    pielKgAjustada, adiposaKgAjustada, muscularKgAjustada, residualKgAjustada, oseaTotalKgAjustada,
    
    adiposaReajustada, muscularReajustada, residualReajustada, oseaReajustada, pielReajustada, suma5masasCorr,
    idxAdiposa, idxMuscular, idxResidual, idxOsea, idxPiel, idxMuscOseo, muscOseoStandard, idxMuscLastre, idxLastre,
    
    supMuscBrazo, supAdipBrazo, supMuscAntebrazo, supAdipAntebrazo, supResidAbdom, supAdipAbdom, supMuscMuslo, supAdipMuslo, supMuscPant, supAdipPant,
    
    sumSF, endomorphy, mesomorphy, HWR, ectomorphy, somatoX, somatoY,
    
    harrisBenedict1919, kleiber1975, areaDuBois, bmrSurfaceArea, ponderalIndex,
    
    longPiernas, idxCormico, imc, idxMAD, edadPHV, clasMasculina, edadEstimada,
    totalEnergyExpenditure
  };
}

export function AnthropometryForm() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = authStore();
  const { selectedDivision } = useDivisionScope();

  // Active Tab
  const [activeTab, setActiveTab] = useState<'info' | 'input' | 'results' | 'history'>('info');

  // Players data
  const [players, setPlayers] = useState<any[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [historyResponses, setHistoryResponses] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Form Fields
  // Evaluation Details
  const [evalDate, setEvalDate] = useState(new Date().toISOString().split('T')[0]);
  const [anthropometrist, setAnthropometrist] = useState('');
  const [errorPct, setErrorPct] = useState('0');

  // Player Details overrides
  const [playerGender, setPlayerGender] = useState<'Hombre' | 'Mujer'>('Hombre');
  const [playerBirthDate, setPlayerBirthDate] = useState('');
  const [playerCategory, setPlayerCategory] = useState('Primera');
  const [playerPosition, setPlayerPosition] = useState('Forward');
  const [playerRole, setPlayerRole] = useState('Otros'); // Arquero vs Otros
  const [physicalAct, setPhysicalAct] = useState('C - Moderada');
  const [depoRecrea, setDepoRecrea] = useState('Deportista');

  // Measurement Inputs
  const [measures, setMeasures] = useState<Record<string, { m1: string; m2: string }>>({
    pesoBruto: { m1: '', m2: '' },
    tallaCorporal: { m1: '', m2: '' },
    tallaSentado: { m1: '', m2: '' },
    envergadura: { m1: '', m2: '' },
    biacromial: { m1: '', m2: '' },
    toraxTransverso: { m1: '', m2: '' },
    toraxAnteroposterior: { m1: '', m2: '' },
    biIliocrestideo: { m1: '', m2: '' },
    humeral: { m1: '', m2: '' },
    femoral: { m1: '', m2: '' },
    cabeza: { m1: '', m2: '' },
    brazoRelajado: { m1: '', m2: '' },
    brazoFlexionado: { m1: '', m2: '' },
    antebrazoMaximo: { m1: '', m2: '' },
    toraxMesoesternal: { m1: '', m2: '' },
    cinturaMinima: { m1: '', m2: '' },
    onfalico: { m1: '', m2: '' },
    caderaMaximo: { m1: '', m2: '' },
    musloMaximo: { m1: '', m2: '' },
    musloMedial: { m1: '', m2: '' },
    pantorrillaMaxima: { m1: '', m2: '' },
    triceps: { m1: '', m2: '' },
    subescapular: { m1: '', m2: '' },
    supraespinal: { m1: '', m2: '' },
    abdominal: { m1: '', m2: '' },
    musloMedialPliegue: { m1: '', m2: '' },
    pantorrillaMaximaPliegue: { m1: '', m2: '' },
  });

  // Load athletes list
  useEffect(() => {
    const loadAthletes = async () => {
      if (!isSupabaseConfigured) {
        const mockPlayers = [
          { id: '55555555-1111-1111-1111-111111111111', full_name: 'John Doe', sport: 'rugby', position: 'Apertura', birth_date: '1995-04-12', weight: 88, height: 182, gender: 'Hombre', category: 'Primera', role: 'Otros' },
          { id: '66666666-1111-1111-1111-111111111111', full_name: 'Jane Smith', sport: 'hockey', position: 'Delantera', birth_date: '1998-09-24', weight: 64, height: 168, gender: 'Mujer', category: 'Primera', role: 'Otros' },
          { id: '77777777-1111-1111-1111-111111111111', full_name: 'Santiago Gomez', sport: 'rugby', position: 'Pilar', birth_date: '1992-11-03', weight: 110, height: 185, gender: 'Hombre', category: 'Reserva', role: 'Otros' },
          { id: '88888888-1111-1111-1111-111111111111', full_name: 'Delfina Ortiz', sport: 'hockey', position: 'Volante', birth_date: '2001-02-14', weight: 58, height: 165, gender: 'Mujer', category: 'Reserva', role: 'Otros' }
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

  // When player changes, load details & history
  useEffect(() => {
    if (!selectedPlayerId) return;
    const selected = players.find(p => p.id === selectedPlayerId);
    if (selected) {
      if (selected.gender) setPlayerGender(selected.gender);
      if (selected.birth_date) setPlayerBirthDate(selected.birth_date);
      if (selected.category) setPlayerCategory(selected.category);
      if (selected.position) setPlayerPosition(selected.position);
      if (selected.role) setPlayerRole(selected.role);
    }

    // Load history
    const loadHistory = async () => {
      setLoadingHistory(true);
      if (!isSupabaseConfigured) {
        const stored = localStorage.getItem('mock_form_responses');
        const existing = stored ? JSON.parse(stored) : [];
        const filtered = existing
          .filter((r: any) => r.template_id === 'nutrition-template-id' && r.player_id === selectedPlayerId)
          .sort((a: any, b: any) => b.timestamp.localeCompare(a.timestamp));
        setHistoryResponses(filtered);
      } else {
        try {
          const { data } = await supabase
            .from('form_responses')
            .select('*')
            .eq('template_id', 'nutrition-template-id')
            .eq('player_id', selectedPlayerId)
            .order('timestamp', { ascending: false });
          if (data) setHistoryResponses(data);
        } catch (e) {
          console.error(e);
        }
      }
      setLoadingHistory(false);
    };
    loadHistory();
  }, [selectedPlayerId, players]);

  // Helper to compute average of measures
  const getAverage = (key: string) => {
    const val = measures[key];
    if (!val) return 0;
    const n1 = parseFloat(val.m1);
    const n2 = parseFloat(val.m2);
    if (isNaN(n1) && isNaN(n2)) return 0;
    if (isNaN(n2)) return n1;
    if (isNaN(n1)) return n2;
    return (n1 + n2) / 2;
  };

  const handleMeasureChange = (key: string, field: 'm1' | 'm2', val: string) => {
    setMeasures(prev => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: val
      }
    }));
  };

  const ageStats = useMemo(() => {
    if (!playerBirthDate) return { age: 0, decimalAge: 0 };
    const birth = new Date(playerBirthDate);
    const evalD = new Date(evalDate);
    const diffTime = evalD.getTime() - birth.getTime();
    if (diffTime < 0) return { age: 0, decimalAge: 0 };
    const decimalAge = diffTime / (1000 * 60 * 60 * 24 * 365.25);
    const age = Math.floor(decimalAge);
    return { age, decimalAge: parseFloat(decimalAge.toFixed(4)) };
  }, [playerBirthDate, evalDate]);

  const actFisicaCoeff = useMemo(() => {
    if (physicalAct === 'A - Sedentaria') return 1.3;
    if (physicalAct === 'F - Incorrecta') return 0.0;
    
    if (playerGender === 'Mujer') {
      if (physicalAct === 'B - Liviana') return 1.5;
      if (physicalAct === 'C - Moderada') return 1.6;
      if (physicalAct === 'D - Intensa') return 1.9;
      if (physicalAct === 'E - Extremada') return 2.2;
    } else {
      if (physicalAct === 'B - Liviana') return 1.6;
      if (physicalAct === 'C - Moderada') return 1.7;
      if (physicalAct === 'D - Intensa') return 2.1;
      if (physicalAct === 'E - Extremada') return 2.4;
    }
    return 1.0;
  }, [physicalAct, playerGender]);

  // Connect local state with calculation engine
  const calculations = useMemo(() => {
    const averages: Record<string, number> = {};
    MEASURE_KEYS.forEach(k => {
      averages[k] = getAverage(k);
    });

    return calculateAnthropometryCore(
      playerGender,
      ageStats.age,
      ageStats.decimalAge,
      playerCategory,
      playerRole,
      physicalAct,
      actFisicaCoeff,
      averages
    );
  }, [measures, playerGender, evalDate, playerCategory, playerRole, physicalAct, ageStats, actFisicaCoeff]);

  // CSV Template Export Handler
  const downloadCSVTemplate = () => {
    const headers = [
      'Nombre Atleta', 'Fecha Evaluacion', 'Genero', 'Nivel Actividad', 'Puesto', 'Categoria', 'Antropometrista', 'Porcentaje Error', 'Ambito Deporte',
      ...MEASURE_KEYS.flatMap(k => [`${k}_1`, `${k}_2`])
    ];

    const sampleRow1 = [
      'John Doe', '2026-07-16', 'Hombre', 'C - Moderada', 'Otros', 'Primera', 'Lic. Martin Gomez', '0', 'Deportista',
      // pesoBruto
      '85.0', '85.2',
      // tallaCorporal
      '182.0', '',
      // tallaSentado
      '92.0', '',
      // envergadura
      '183.0', '',
      // biacromial, toraxTransverso, toraxAnteroposterior, biIliocrestideo, humeral, femoral
      '38.0', '', '28.0', '', '17.5', '', '29.0', '', '6.5', '', '9.5', '',
      // cabeza, brazoRelajado, brazoFlexionado, antebrazoMaximo, toraxMesoesternal, cinturaMinima, onfalico, caderaMaximo, musloMaximo, musloMedial, pantorrillaMaxima
      '56.0', '', '32.0', '', '34.0', '', '25.0', '', '94.0', '', '78.0', '', '82.0', '', '96.0', '', '58.0', '', '54.0', '', '36.0', '',
      // triceps, subescapular, supraespinal, abdominal, musloMedialPliegue, pantorrillaMaximaPliegue
      '12.0', '', '10.0', '', '9.0', '', '18.0', '', '15.0', '', '8.0', ''
    ];

    const csvContent = [
      headers.join(','),
      sampleRow1.join(',')
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'plantilla_antropometria.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Plantilla de importación descargada.');
  };

  // CSV Import File Handler
  const handleImportCSV = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const rows = results.data as any[];
        if (rows.length === 0) {
          toast.error('El archivo CSV está vacío o no tiene el formato correcto.');
          return;
        }

        let importCount = 0;
        let skipCount = 0;
        const warningsList: string[] = [];
        const newFormResponses: any[] = [];
        const newNutritionSubmissions: any[] = [];

        // Normalize keys of row to support lowercase, spaces, dashes
        const normalizedRows = rows.map(r => {
          const norm: Record<string, any> = {};
          Object.keys(r).forEach(k => {
            const cleanKey = k.toLowerCase().trim().replace(/[\s_-]/g, '');
            norm[cleanKey] = r[k];
          });
          return norm;
        });

        for (const row of normalizedRows) {
          // Find player name key
          const rawName = row['nombreatleta'];
          if (!rawName) {
            skipCount++;
            continue;
          }

          // Look for athlete in local state list
          const athlete = players.find(p => p.full_name.toLowerCase().trim() === rawName.toLowerCase().trim());
          if (!athlete) {
            warningsList.push(`Atleta "${rawName}" no encontrado en el plantel.`);
            skipCount++;
            continue;
          }

          // Parse row details
          const evalD = row['fechaevaluacion'] || new Date().toISOString().split('T')[0];
          const gender = (row['genero'] === 'Mujer' ? 'Mujer' : 'Hombre') as 'Hombre' | 'Mujer';
          const physicalActVal = row['nivelactividad'] || 'C - Moderada';
          const role = row['puesto'] || 'Otros';
          const cat = row['categoria'] || 'Primera';
          const anthropometristName = row['antropometrista'] || '';
          const errorP = parseFloat(row['porcentajeerror']) || 0;
          const depoVal = row['ambitodeporte'] || 'Deportista';

          // Extract birthdate
          const birth = athlete.birth_date || evalD;
          const birthD = new Date(birth);
          const evalDateObj = new Date(evalD);
          const diffTime = evalDateObj.getTime() - birthD.getTime();
          const decimalAge = diffTime > 0 ? parseFloat((diffTime / (1000 * 60 * 60 * 24 * 365.25)).toFixed(4)) : 0;
          const age = Math.floor(decimalAge);

          // Calculate activity coefficient
          let actFisicaCoeffVal = 1.0;
          if (physicalActVal === 'A - Sedentaria') actFisicaCoeffVal = 1.3;
          else if (physicalActVal === 'F - Incorrecta') actFisicaCoeffVal = 0.0;
          else if (gender === 'Mujer') {
            if (physicalActVal === 'B - Liviana') actFisicaCoeffVal = 1.5;
            else if (physicalActVal === 'C - Moderada') actFisicaCoeffVal = 1.6;
            else if (physicalActVal === 'D - Intensa') actFisicaCoeffVal = 1.9;
            else if (physicalActVal === 'E - Extremada') actFisicaCoeffVal = 2.2;
          } else {
            if (physicalActVal === 'B - Liviana') actFisicaCoeffVal = 1.6;
            else if (physicalActVal === 'C - Moderada') actFisicaCoeffVal = 1.7;
            else if (physicalActVal === 'D - Intensa') actFisicaCoeffVal = 2.1;
            else if (physicalActVal === 'E - Extremada') actFisicaCoeffVal = 2.4;
          }

          // Build row measures mapping
          const rowMeasures: Record<string, { m1: string; m2: string }> = {};
          const rowAverages: Record<string, number> = {};

          MEASURE_KEYS.forEach(k => {
            const cleanKey = k.toLowerCase().trim().replace(/[\s_-]/g, '');
            // check potential column structures (e.g. pesobruto_1, pesobruto1)
            const m1Val = row[`${cleanKey}1`] || row[`${cleanKey}_1`] || '';
            const m2Val = row[`${cleanKey}2`] || row[`${cleanKey}_2`] || '';
            
            rowMeasures[k] = { m1: m1Val, m2: m2Val };

            const n1 = parseFloat(m1Val);
            const n2 = parseFloat(m2Val);
            let avg = 0;
            if (!isNaN(n1) && !isNaN(n2)) avg = (n1 + n2) / 2;
            else if (!isNaN(n1)) avg = n1;
            else if (!isNaN(n2)) avg = n2;
            rowAverages[k] = avg;
          });

          // Run math engine
          const calcs = calculateAnthropometryCore(
            gender, age, decimalAge, cat, role, physicalActVal, actFisicaCoeffVal, rowAverages
          );

          if (!calcs) {
            warningsList.push(`Faltaron datos de peso o altura para "${athlete.full_name}".`);
            skipCount++;
            continue;
          }

          const payloadValues = {
            evalDate: evalD,
            anthropometrist: anthropometristName,
            errorPct: errorP,
            playerGender: gender,
            playerBirthDate: birth,
            playerCategory: cat,
            playerPosition: athlete.position || '',
            playerRole: role,
            physicalAct: physicalActVal,
            depoRecrea: depoVal,
            age,
            decimalAge,
            actFisicaCoeff: actFisicaCoeffVal,
            measures: rowMeasures,
            averages: {
              peso: calcs.pesoAverage,
              talla: calcs.tallaAverage,
              tallaSentado: calcs.tallaSentadoAverage,
              envergadura: calcs.envergaduraAverage
            },
            results: {
              masaPielKg: calcs.pielKgAjustada,
              masaPielPct: calcs.pielPct,
              masaAdiposaKg: calcs.adiposaReajustada,
              masaAdiposaPct: calcs.adiposaPct,
              masaMuscularKg: calcs.muscularReajustada,
              masaMuscularPct: calcs.muscularPct,
              masaResidualKg: calcs.residualReajustada,
              masaResidualPct: calcs.residualPct,
              masaOseaTotalKg: calcs.oseaReajustada,
              masaOseaTotalPct: calcs.oseaTotalPct,
              structuredWeight: calcs.pesoEstructuradoKg,
              somatotype: {
                endomorphy: calcs.endomorphy,
                mesomorphy: calcs.mesomorphy,
                ectomorphy: calcs.ectomorphy,
                x: calcs.somatoX,
                y: calcs.somatoY
              },
              bmr: {
                harrisBenedict: calcs.harrisBenedict1919,
                totalEnergy: calcs.totalEnergyExpenditure
              },
              imc: calcs.imc,
              muscOseo: calcs.idxMuscOseo,
              muscOseoStandard: calcs.muscOseoStandard,
              edadPHV: calcs.edadPHV
            }
          };

          // Save list
          const responseId = `local-resp-${Date.now()}-${importCount}`;
          newFormResponses.push({
            id: responseId,
            template_id: 'nutrition-template-id',
            player_id: athlete.id,
            submitted_by: user?.id || null,
            timestamp: new Date(evalD).toISOString(),
            values: payloadValues,
            template_version: 1,
            created_at: new Date().toISOString(),
            player_name: athlete.full_name
          });

          newNutritionSubmissions.push({
            id: responseId,
            date: evalD,
            athlete: {
              id: athlete.id,
              name: athlete.full_name
            },
            weight: calcs.pesoAverage,
            height: calcs.tallaAverage,
            musclePct: parseFloat(calcs.muscularPct.toFixed(1)),
            fatPct: parseFloat(calcs.adiposaPct.toFixed(1)),
            harrisBenedict: Math.round(calcs.totalEnergyExpenditure)
          });

          importCount++;
        }

        // Save imported responses
        if (importCount > 0) {
          if (!isSupabaseConfigured) {
            const stored = localStorage.getItem('mock_form_responses');
            const existing = stored ? JSON.parse(stored) : [];
            localStorage.setItem('mock_form_responses', JSON.stringify([...newFormResponses, ...existing]));

            const storedNut = localStorage.getItem('mock_nutrition_submissions');
            const nutrition = storedNut ? JSON.parse(storedNut) : [];
            localStorage.setItem('mock_nutrition_submissions', JSON.stringify([...newNutritionSubmissions, ...nutrition]));
          } else {
            try {
              const { error } = await supabase
                .from('form_responses')
                .insert(newFormResponses.map(r => ({
                  template_id: r.template_id,
                  player_id: r.player_id,
                  submitted_by: r.submitted_by,
                  timestamp: r.timestamp,
                  values: r.values,
                  template_version: r.template_version
                })) as any);
              if (error) throw error;
            } catch (err: any) {
              toast.error('Error al guardar en Supabase: ' + err.message);
              return;
            }
          }

          // Force React Query cache invalidation
          queryClient.invalidateQueries({ queryKey: ['anthropometry-responses'] });
          queryClient.invalidateQueries({ queryKey: ['nutrition-dashboard'] });

          toast.success(`Se importaron ${importCount} evaluaciones antropométricas con éxito.`);
          navigate('/dashboards/nutrition');
        } else {
          toast.error('No se pudo importar ningún registro. Verificá los nombres de los atletas.');
        }

        if (warningsList.length > 0) {
          warningsList.forEach(w => toast.warning(w));
        }
      }
    });
  };

  // Form Save Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayerId) {
      toast.error('Por favor, seleccioná un jugador.');
      return;
    }
    if (!calculations) {
      toast.error('Cargá los datos básicos de peso y talla para habilitar el guardado.');
      return;
    }

    const payloadValues = {
      evalDate,
      anthropometrist,
      errorPct: parseFloat(errorPct) || 0,
      playerGender,
      playerBirthDate,
      playerCategory,
      playerPosition,
      playerRole,
      physicalAct,
      depoRecrea,
      age: ageStats.age,
      decimalAge: ageStats.decimalAge,
      actFisicaCoeff,
      measures,
      averages: {
        peso: calculations.pesoAverage,
        talla: calculations.tallaAverage,
        tallaSentado: calculations.tallaSentadoAverage,
        envergadura: calculations.envergaduraAverage
      },
      results: {
        masaPielKg: calculations.pielKgAjustada,
        masaPielPct: calculations.pielPct,
        masaAdiposaKg: calculations.adiposaReajustada,
        masaAdiposaPct: calculations.adiposaPct,
        masaMuscularKg: calculations.muscularReajustada,
        masaMuscularPct: calculations.muscularPct,
        masaResidualKg: calculations.residualReajustada,
        masaResidualPct: calculations.residualPct,
        masaOseaTotalKg: calculations.oseaReajustada,
        masaOseaTotalPct: calculations.oseaTotalPct,
        structuredWeight: calculations.pesoEstructuradoKg,
        somatotype: {
          endomorphy: calculations.endomorphy,
          mesomorphy: calculations.mesomorphy,
          ectomorphy: calculations.ectomorphy,
          x: calculations.somatoX,
          y: calculations.somatoY
        },
        bmr: {
          harrisBenedict: calculations.harrisBenedict1919,
          totalEnergy: calculations.totalEnergyExpenditure
        },
        imc: calculations.imc,
        muscOseo: calculations.idxMuscOseo,
        muscOseoStandard: calculations.muscOseoStandard,
        edadPHV: calculations.edadPHV
      }
    };

    if (!isSupabaseConfigured) {
      const stored = localStorage.getItem('mock_form_responses');
      const existing = stored ? JSON.parse(stored) : [];
      const newResponse = {
        id: `local-resp-${Date.now()}`,
        template_id: 'nutrition-template-id',
        player_id: selectedPlayerId,
        submitted_by: user?.id || null,
        timestamp: new Date(evalDate).toISOString(),
        values: payloadValues,
        template_version: 1,
        created_at: new Date().toISOString(),
        player_name: players.find(p => p.id === selectedPlayerId)?.full_name || 'Atleta'
      };
      localStorage.setItem('mock_form_responses', JSON.stringify([newResponse, ...existing]));

      // Dual-write sync layer to support legacy nutrition dashboards
      const storedNut = localStorage.getItem('mock_nutrition_submissions');
      const nutrition = storedNut ? JSON.parse(storedNut) : [];
      nutrition.unshift({
        id: newResponse.id,
        date: evalDate,
        athlete: {
          id: selectedPlayerId,
          name: newResponse.player_name
        },
        weight: calculations.pesoAverage,
        height: calculations.tallaAverage,
        musclePct: parseFloat(calculations.muscularPct.toFixed(1)),
        fatPct: parseFloat(calculations.adiposaPct.toFixed(1)),
        harrisBenedict: Math.round(calculations.totalEnergyExpenditure)
      });
      localStorage.setItem('mock_nutrition_submissions', JSON.stringify(nutrition));

      // Force React Query cache invalidation
      queryClient.invalidateQueries({ queryKey: ['anthropometry-responses'] });
      queryClient.invalidateQueries({ queryKey: ['nutrition-dashboard'] });

      toast.success('Evaluación antropométrica guardada en LocalStorage');
      navigate('/dashboards/nutrition');
    } else {
      try {
        const { error } = await supabase
          .from('form_responses')
          .insert({
            template_id: 'nutrition-template-id',
            player_id: selectedPlayerId,
            submitted_by: user?.id || null,
            timestamp: new Date(evalDate).toISOString(),
            values: payloadValues,
            template_version: 1
          } as any);

        if (error) throw error;

        // Force React Query cache invalidation
        queryClient.invalidateQueries({ queryKey: ['anthropometry-responses'] });
        queryClient.invalidateQueries({ queryKey: ['nutrition-dashboard'] });

        toast.success('Evaluación antropométrica registrada en Supabase');
        navigate('/dashboards/nutrition');
      } catch (err: any) {
        toast.error('Error al guardar: ' + err.message);
      }
    }
  };

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', paddingBottom: '3rem' }}>
      
      {/* Header Row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <button 
          onClick={() => navigate('/data-entry')} 
          className="btn-secondary"
          style={{ padding: '0.4rem 0.6rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <ChevronLeft size={16} />
        </button>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800 }}>Ficha Antropométrica</h1>
          <p style={{ margin: 0, color: '#64748b', fontSize: '0.85rem' }}>
            Carga de pliegues, perímetros, diámetros y análisis fraccionado de 5 componentes corporales.
          </p>
        </div>
      </div>

      {/* Tabs Row */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
        <button 
          onClick={() => setActiveTab('info')} 
          className="btn-secondary" 
          style={{ border: 'none', background: activeTab === 'info' ? 'rgba(245,158,11,0.12)' : 'none', color: activeTab === 'info' ? '#f59e0b' : '#64748b', fontSize: '0.85rem', padding: '0.4rem 1rem', fontWeight: 700 }}
        >
          1. Atleta & Eval
        </button>
        <button 
          onClick={() => setActiveTab('input')} 
          className="btn-secondary" 
          style={{ border: 'none', background: activeTab === 'input' ? 'rgba(245,158,11,0.12)' : 'none', color: activeTab === 'input' ? '#f59e0b' : '#64748b', fontSize: '0.85rem', padding: '0.4rem 1rem', fontWeight: 700 }}
          disabled={!selectedPlayerId}
        >
          2. Carga de Medidas
        </button>
        <button 
          onClick={() => setActiveTab('results')} 
          className="btn-secondary" 
          style={{ border: 'none', background: activeTab === 'results' ? 'rgba(245,158,11,0.12)' : 'none', color: activeTab === 'results' ? '#f59e0b' : '#64748b', fontSize: '0.85rem', padding: '0.4rem 1rem', fontWeight: 700 }}
          disabled={!calculations}
        >
          3. Composición & Resultados
        </button>
        <button 
          onClick={() => setActiveTab('history')} 
          className="btn-secondary" 
          style={{ border: 'none', background: activeTab === 'history' ? 'rgba(245,158,11,0.12)' : 'none', color: activeTab === 'history' ? '#f59e0b' : '#64748b', fontSize: '0.85rem', padding: '0.4rem 1rem', fontWeight: 700 }}
          disabled={!selectedPlayerId}
        >
          4. Historial Atleta
        </button>
      </div>

      <form onSubmit={handleSubmit}>
        
        {/* TAB 1: INFO Y ATLETA */}
        {activeTab === 'info' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* CSV Actions Card */}
            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem', borderLeft: '4px solid #f59e0b' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>📂 Carga Masiva de Plantel (CSV)</h3>
                <p style={{ margin: 0, color: '#64748b', fontSize: '0.75rem' }}>Descargá la plantilla, completala en Excel con los datos de tus atletas y subila acá para procesarlos.</p>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button 
                  type="button" 
                  onClick={downloadCSVTemplate} 
                  className="btn-secondary" 
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', fontSize: '0.8rem', fontWeight: 700 }}
                >
                  📥 Descargar Plantilla CSV
                </button>
                <label 
                  className="btn-secondary" 
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  📤 Importar Evaluaciones CSV
                  <input type="file" accept=".csv" onChange={handleImportCSV} style={{ display: 'none' }} />
                </label>
              </div>
            </div>

            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f59e0b' }}>
                <User size={18} /> Datos de la Evaluación
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }} className="responsive-editor-grid">
                <div className="field">
                  <label>Seleccionar Jugador *</label>
                  <select 
                    value={selectedPlayerId} 
                    onChange={e => setSelectedPlayerId(e.target.value)}
                    required
                    style={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.08)' }}
                  >
                    <option value="">-- Seleccionar Jugador --</option>
                    {players.map(p => (
                      <option key={p.id} value={p.id}>{p.full_name} ({p.position})</option>
                    ))}
                  </select>
                </div>
                
                <div className="field">
                  <label>Fecha de Evaluación *</label>
                  <input 
                    type="date" 
                    value={evalDate} 
                    onChange={e => setEvalDate(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label>Antropometrista (Nombre)</label>
                  <input 
                    type="text" 
                    placeholder="ej. Lic. Martín Gómez" 
                    value={anthropometrist} 
                    onChange={e => setAnthropometrist(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.25rem' }} className="responsive-editor-grid">
                <div className="field">
                  <label>Porcentaje de Error de Medición (%)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    placeholder="0.0" 
                    value={errorPct} 
                    onChange={e => setErrorPct(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Ámbito de Deporte</label>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.2rem' }}>
                    <button 
                      type="button" 
                      onClick={() => setDepoRecrea('Deportista')} 
                      className={`btn-secondary ${depoRecrea === 'Deportista' ? 'active' : ''}`}
                      style={{ flex: 1, backgroundColor: depoRecrea === 'Deportista' ? 'rgba(245,158,11,0.1)' : 'transparent', borderColor: depoRecrea === 'Deportista' ? '#f59e0b' : 'rgba(255,255,255,0.08)' }}
                    >
                      D - Deportista de Competición
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setDepoRecrea('Recreativo')} 
                      className={`btn-secondary ${depoRecrea === 'Recreativo' ? 'active' : ''}`}
                      style={{ flex: 1, backgroundColor: depoRecrea === 'Recreativo' ? 'rgba(245,158,11,0.1)' : 'transparent', borderColor: depoRecrea === 'Recreativo' ? '#f59e0b' : 'rgba(255,255,255,0.08)' }}
                    >
                      R - Recreativo
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f59e0b' }}>
                <Gauge size={18} /> Clasificaciones del Jugador
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }} className="responsive-editor-grid">
                <div className="field">
                  <label>Género para Fórmulas</label>
                  <select value={playerGender} onChange={e => setPlayerGender(e.target.value as any)}>
                    <option value="Hombre">Hombre (Mesa, Harris, Kleiber)</option>
                    <option value="Mujer">Mujer (Mesa, Harris, Kleiber)</option>
                  </select>
                </div>
                
                <div className="field">
                  <label>Nivel de Actividad Física</label>
                  <select value={physicalAct} onChange={e => setPhysicalAct(e.target.value)}>
                    <option value="A - Sedentaria">A - Sedentaria (coeff: 1.3)</option>
                    <option value="B - Liviana">B - Liviana (coeff: 1.5/1.6)</option>
                    <option value="C - Moderada">C - Moderada (coeff: 1.6/1.7)</option>
                    <option value="D - Intensa">D - Intensa (coeff: 1.9/2.1)</option>
                    <option value="E - Extremada">E - Extremada (coeff: 2.2/2.4)</option>
                    <option value="F - Incorrecta">F - Incorrecta (coeff: 0.0)</option>
                  </select>
                </div>

                <div className="field">
                  <label>Categoría</label>
                  <select value={playerCategory} onChange={e => setPlayerCategory(e.target.value)}>
                    <option value="Primera">Primera</option>
                    <option value="Reserva">Reserva</option>
                    <option value="4ta">4ta División</option>
                    <option value="5ta">5ta División</option>
                    <option value="6ta">6ta División</option>
                    <option value="7ma">7ma División</option>
                    <option value="8va">8va División</option>
                    <option value="9na">9na División</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }} className="responsive-editor-grid">
                <div className="field">
                  <label>Posición Táctica</label>
                  <input type="text" value={playerPosition} onChange={e => setPlayerPosition(e.target.value)} />
                </div>
                <div className="field">
                  <label>Puesto Específico (Foco)</label>
                  <select value={playerRole} onChange={e => setPlayerRole(e.target.value)}>
                    <option value="Otros">Jugador de Campo (Otros)</option>
                    <option value="Arquero">Arquero / Portero</option>
                  </select>
                </div>
                <div className="field">
                  <label>Edad Registrada</label>
                  <div style={{ padding: '0.5rem 0.85rem', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)', fontSize: '0.85rem', color: '#cbd5e1' }}>
                    {ageStats.age} años (Decimal: {ageStats.decimalAge})
                  </div>
                </div>
              </div>
            </div>

            {selectedPlayerId && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button type="button" onClick={() => setActiveTab('input')} className="btn-primary" style={{ padding: '0.6rem 2rem' }}>
                  Continuar a Carga de Medidas ➔
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CARGA DE MEDIDAS */}
        {activeTab === 'input' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            <div style={{
              display: 'flex', gap: '0.75rem', alignItems: 'center',
              backgroundColor: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.1)',
              padding: '0.85rem 1.15rem', borderRadius: '10px'
            }}>
              💡 <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                **Tip de Carga:** Ingresá Medida 1. Si no hay discrepancia en la medición, podés dejar Medida 2 vacía y el promedio tomará automáticamente el valor de la Medida 1.
              </span>
            </div>

            {/* Basic fields table */}
            <div className="card" style={{ padding: '1.25rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', display: 'block', marginBottom: '1rem' }}>📏 Datos Básicos de Estructura</span>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', textAlign: 'left', color: '#64748b' }}>
                    <th style={{ padding: '0.5rem' }}>Variable Antropométrica</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 1</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 2</th>
                    <th style={{ padding: '0.5rem', width: '120px' }}>Promedio</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { id: 'pesoBruto', label: 'Peso Bruto (Kg)' },
                    { id: 'tallaCorporal', label: 'Talla Corporal (cm)' },
                    { id: 'tallaSentado', label: 'Talla Sentado (cm)' },
                    { id: 'envergadura', label: 'Envergadura (cm)' },
                  ].map(item => (
                    <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '0.5rem', fontWeight: 700 }}>{item.label}</td>
                      <td style={{ padding: '0.5rem' }}>
                        <input type="number" step="0.01" value={measures[item.id].m1} onChange={e => handleMeasureChange(item.id, 'm1', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                      </td>
                      <td style={{ padding: '0.5rem' }}>
                        <input type="number" step="0.01" value={measures[item.id].m2} onChange={e => handleMeasureChange(item.id, 'm2', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                      </td>
                      <td style={{ padding: '0.5rem', fontWeight: 800, color: '#f59e0b' }}>
                        {getAverage(item.id).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Diámetros table */}
            <div className="card" style={{ padding: '1.25rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#a78bfa', textTransform: 'uppercase', display: 'block', marginBottom: '1rem' }}>📐 Diámetros (cm)</span>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', textAlign: 'left', color: '#64748b' }}>
                    <th style={{ padding: '0.5rem' }}>Variable</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 1</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 2</th>
                    <th style={{ padding: '0.5rem', width: '120px' }}>Promedio</th>
                    <th style={{ padding: '0.5rem', width: '120px' }}>Score Z</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { id: 'biacromial', label: 'Biacromial' },
                    { id: 'toraxTransverso', label: 'Tórax Transverso' },
                    { id: 'toraxAnteroposterior', label: 'Tórax Antero-posterior' },
                    { id: 'biIliocrestideo', label: 'Bi-iliocrestídeo' },
                    { id: 'humeral', label: 'Humeral (biepicondilar)' },
                    { id: 'femoral', label: 'Femoral (biepicondilar)' },
                  ].map(item => {
                    const avg = getAverage(item.id);
                    const zScore = calculations ? (calculations as any)[`z${item.id.charAt(0).toUpperCase() + item.id.slice(1)}`] : 0;
                    return (
                      <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem', fontWeight: 700 }}>{item.label}</td>
                        <td style={{ padding: '0.5rem' }}>
                          <input type="number" step="0.01" value={measures[item.id].m1} onChange={e => handleMeasureChange(item.id, 'm1', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                        </td>
                        <td style={{ padding: '0.5rem' }}>
                          <input type="number" step="0.01" value={measures[item.id].m2} onChange={e => handleMeasureChange(item.id, 'm2', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                        </td>
                        <td style={{ padding: '0.5rem', fontWeight: 800 }}>{avg.toFixed(2)}</td>
                        <td style={{ padding: '0.5rem', color: '#a78bfa', fontWeight: 700 }}>{isNaN(zScore) ? '0.00' : zScore.toFixed(3)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Perímetros table */}
            <div className="card" style={{ padding: '1.25rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase', display: 'block', marginBottom: '1rem' }}>⭕ Perímetros (cm)</span>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', textAlign: 'left', color: '#64748b' }}>
                    <th style={{ padding: '0.5rem' }}>Variable</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 1</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 2</th>
                    <th style={{ padding: '0.5rem', width: '120px' }}>Promedio</th>
                    <th style={{ padding: '0.5rem', width: '120px' }}>Score Z</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { id: 'cabeza', label: 'Cabeza' },
                    { id: 'brazoRelajado', label: 'Brazo Relajado' },
                    { id: 'brazoFlexionado', label: 'Brazo Flexionado en Tensión' },
                    { id: 'antebrazoMaximo', label: 'Antebrazo Máximo' },
                    { id: 'toraxMesoesternal', label: 'Tórax Mesoesternal' },
                    { id: 'cinturaMinima', label: 'Cintura (mínima)' },
                    { id: 'onfalico', label: 'Onfálico' },
                    { id: 'caderaMaximo', label: 'Cadera (máximo)' },
                    { id: 'musloMaximo', label: 'Muslo (máximo)' },
                    { id: 'musloMedial', label: 'Muslo (medial)' },
                    { id: 'pantorrillaMaxima', label: 'Pantorrilla (máxima)' },
                  ].map(item => {
                    const avg = getAverage(item.id);
                    const zScore = calculations ? (calculations as any)[`z${item.id.charAt(0).toUpperCase() + item.id.slice(1)}`] : 0;
                    return (
                      <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem', fontWeight: 700 }}>{item.label}</td>
                        <td style={{ padding: '0.5rem' }}>
                          <input type="number" step="0.01" value={measures[item.id].m1} onChange={e => handleMeasureChange(item.id, 'm1', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                        </td>
                        <td style={{ padding: '0.5rem' }}>
                          <input type="number" step="0.01" value={measures[item.id].m2} onChange={e => handleMeasureChange(item.id, 'm2', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                        </td>
                        <td style={{ padding: '0.5rem', fontWeight: 800 }}>{avg.toFixed(2)}</td>
                        <td style={{ padding: '0.5rem', color: '#38bdf8', fontWeight: 700 }}>{isNaN(zScore) ? '0.00' : zScore.toFixed(3)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pliegues table */}
            <div className="card" style={{ padding: '1.25rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#f87171', textTransform: 'uppercase', display: 'block', marginBottom: '1rem' }}>🩸 Pliegues Cutáneos (mm)</span>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', textAlign: 'left', color: '#64748b' }}>
                    <th style={{ padding: '0.5rem' }}>Pliegue</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 1</th>
                    <th style={{ padding: '0.5rem', width: '150px' }}>Medida 2</th>
                    <th style={{ padding: '0.5rem', width: '120px' }}>Promedio</th>
                    <th style={{ padding: '0.5rem', width: '120px' }}>Score Z</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    { id: 'triceps', label: 'Tríceps' },
                    { id: 'subescapular', label: 'Subescapular' },
                    { id: 'supraespinal', label: 'Supraespinal' },
                    { id: 'abdominal', label: 'Abdominal' },
                    { id: 'musloMedialPliegue', label: 'Muslo Medial' },
                    { id: 'pantorrillaMaximaPliegue', label: 'Pantorrilla (máxima)' },
                  ].map(item => {
                    const avg = getAverage(item.id);
                    const zScore = calculations ? (calculations as any)[`z${item.id.charAt(0).toUpperCase() + item.id.slice(1)}`] : 0;
                    return (
                      <tr key={item.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ padding: '0.5rem', fontWeight: 700 }}>{item.label}</td>
                        <td style={{ padding: '0.5rem' }}>
                          <input type="number" step="0.01" value={measures[item.id].m1} onChange={e => handleMeasureChange(item.id, 'm1', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                        </td>
                        <td style={{ padding: '0.5rem' }}>
                          <input type="number" step="0.01" value={measures[item.id].m2} onChange={e => handleMeasureChange(item.id, 'm2', e.target.value)} placeholder="0.0" style={{ padding: '0.35rem 0.55rem', width: '100%' }} />
                        </td>
                        <td style={{ padding: '0.5rem', fontWeight: 800 }}>{avg.toFixed(2)}</td>
                        <td style={{ padding: '0.5rem', color: '#f87171', fontWeight: 700 }}>{isNaN(zScore) ? '0.00' : zScore.toFixed(3)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem' }}>
              <button type="button" onClick={() => setActiveTab('info')} className="btn-secondary" style={{ padding: '0.6rem 1.5rem' }}>
                ✕ Volver a Atleta
              </button>
              
              <button 
                type="button" 
                onClick={() => {
                  if (calculations) {
                    setActiveTab('results');
                  } else {
                    toast.error('Cargá al menos el Peso Bruto y Talla Corporal.');
                  }
                }} 
                className="btn-primary" 
                style={{ padding: '0.6rem 2rem' }}
              >
                Ver Resultados y Composición ➔
              </button>
            </div>

          </div>
        )}

        {/* TAB 3: COMPOSICION Y RESULTADOS */}
        {activeTab === 'results' && calculations && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.25rem' }} className="responsive-editor-grid">
              <div className="card" style={{ padding: '1rem 1.25rem', borderLeft: '4px solid #f59e0b' }}>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Peso Estructurado (PE)</span>
                <span style={{ fontSize: '1.4rem', fontWeight: 900 }}>{calculations.pesoEstructuradoKg.toFixed(2)} kg</span>
              </div>
              <div className="card" style={{ padding: '1rem 1.25rem', borderLeft: '4px solid #cbd5e1' }}>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Peso Bruto del Atleta</span>
                <span style={{ fontSize: '1.4rem', fontWeight: 900 }}>{calculations.pesoAverage.toFixed(2)} kg</span>
              </div>
              <div className="card" style={{ padding: '1rem 1.25rem', borderLeft: `4px solid ${Math.abs(calculations.difPct) <= 5 ? '#10b981' : '#f87171'}` }}>
                <span style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Diferencia PE vs Bruto</span>
                <span style={{ fontSize: '1.4rem', fontWeight: 900, color: Math.abs(calculations.difPct) <= 5 ? '#10b981' : '#f87171' }}>
                  {calculations.difPePesoBruto.toFixed(2)} kg ({calculations.difPct.toFixed(2)}%)
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '1.5rem' }} className="responsive-editor-grid">
              
              <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Composición Fraccionada (5 Componentes)</h3>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.75rem' }}>Masas corregidas con el ajuste proporcional del peso total.</p>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {[
                    { label: 'Masa Muscular', kg: calculations.muscularReajustada, pct: calculations.muscularPct, color: '#a78bfa' },
                    { label: 'Masa Adiposa', kg: calculations.adiposaReajustada, pct: calculations.adiposaPct, color: '#f87171' },
                    { label: 'Masa Ósea Total', kg: calculations.oseaReajustada, pct: calculations.oseaTotalPct, color: '#cbd5e1' },
                    { label: 'Masa Residual', kg: calculations.residualReajustada, pct: calculations.residualPct, color: '#818cf8' },
                    { label: 'Masa de la Piel', kg: calculations.pielReajustada, pct: calculations.pielPct, color: '#f59e0b' },
                  ].map(mass => (
                    <div key={mass.label} style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 700 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <div style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: mass.color }} />
                          {mass.label}
                        </span>
                        <span>{mass.kg.toFixed(2)} kg ({mass.pct.toFixed(1)}%)</span>
                      </div>
                      <div style={{ height: '8px', borderRadius: '4px', backgroundColor: 'rgba(255,255,255,0.05)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${mass.pct}%`, backgroundColor: mass.color, transition: 'width 0.4s ease' }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.25rem' }}>
                  <div>
                    <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Suma 6 Pliegues</span>
                    <span style={{ fontSize: '1.1rem', fontWeight: 800 }}>{calculations.suma6Pliegues.toFixed(1)} mm</span>
                    <span style={{
                      fontSize: '0.7rem', padding: '0.05rem 0.35rem', borderRadius: '4px', marginTop: '0.2rem', display: 'inline-block',
                      backgroundColor: calculations.suma6Standard.includes('Óptimo') ? 'rgba(52,211,153,0.12)' : (calculations.suma6Standard.includes('Bueno') ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)'),
                      color: calculations.suma6Standard.includes('Óptimo') ? '#34d399' : (calculations.suma6Standard.includes('Bueno') ? '#f59e0b' : '#ef4444'),
                      fontWeight: 700
                    }}>
                      {calculations.suma6Standard}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Índice Músculo/Óseo</span>
                    <span style={{ fontSize: '1.1rem', fontWeight: 800 }}>{calculations.idxMuscOseo.toFixed(2)}</span>
                    <span style={{
                      fontSize: '0.7rem', padding: '0.05rem 0.35rem', borderRadius: '4px', marginTop: '0.2rem', display: 'inline-block',
                      backgroundColor: calculations.muscOseoStandard.includes('Óptimo') ? 'rgba(52,211,153,0.12)' : (calculations.muscOseoStandard.includes('Bueno') ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)'),
                      color: calculations.muscOseoStandard.includes('Óptimo') ? '#34d399' : (calculations.muscOseoStandard.includes('Bueno') ? '#f59e0b' : '#ef4444'),
                      fontWeight: 700
                    }}>
                      {calculations.muscOseoStandard}
                    </span>
                  </div>
                </div>
              </div>

              <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem', alignItems: 'center' }}>
                <div style={{ alignSelf: 'flex-start', width: '100%' }}>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Somatotipo de Heath & Carter</h3>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '0.75rem' }}>Ectomorfia, Mesomorfia y Endomorfia.</p>
                </div>

                <div style={{ display: 'flex', gap: '1rem', fontSize: '0.72rem', color: '#cbd5e1' }}>
                  <div>Endo: <span style={{ fontWeight: 700, color: '#f87171' }}>{calculations.endomorphy.toFixed(1)}</span></div>
                  <div>Meso: <span style={{ fontWeight: 700, color: '#a78bfa' }}>{calculations.mesomorphy.toFixed(1)}</span></div>
                  <div>Ecto: <span style={{ fontWeight: 700, color: '#60a5fa' }}>{calculations.ectomorphy.toFixed(1)}</span></div>
                  <div>X/Y: <b>({calculations.somatoX.toFixed(1)}, {calculations.somatoY.toFixed(1)})</b></div>
                </div>

                <div style={{
                  width: '200px', height: '200px', borderRadius: '10px',
                  backgroundColor: '#0f172a', border: '1px solid rgba(255,255,255,0.06)',
                  position: 'relative', overflow: 'hidden'
                }}>
                  <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: '1px', backgroundColor: 'rgba(255,255,255,0.08)' }} />
                  <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: '1px', backgroundColor: 'rgba(255,255,255,0.08)' }} />
                  <div style={{ position: 'absolute', top: '25%', left: '25%', width: '50%', height: '50%', borderRadius: '50%', border: '1px dashed rgba(255,255,255,0.03)' }} />
                  
                  <span style={{ position: 'absolute', top: '4px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.55rem', color: '#a78bfa', fontWeight: 800 }}>MESOMORFO</span>
                  <span style={{ position: 'absolute', bottom: '4px', left: '4px', fontSize: '0.55rem', color: '#f87171', fontWeight: 800 }}>ENDOMORFO</span>
                  <span style={{ position: 'absolute', bottom: '4px', right: '4px', fontSize: '0.55rem', color: '#60a5fa', fontWeight: 800 }}>ECTOMORFO</span>

                  {(() => {
                    const cx = 100 + (calculations.somatoX * 10);
                    const cy = 100 - (calculations.somatoY * 10);
                    return (
                      <div style={{
                        position: 'absolute',
                        left: `${cx - 5}px`,
                        top: `${cy - 5}px`,
                        width: '10px',
                        height: '10px',
                        borderRadius: '50%',
                        backgroundColor: '#f59e0b',
                        boxShadow: '0 0 10px #f59e0b',
                        border: '2px solid #fff',
                        zIndex: 10
                      }} />
                    );
                  })()}
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>Gasto Energético & Metabolismo</h3>
                <p style={{ margin: 0, color: '#64748b', fontSize: '0.75rem' }}>Requerimientos calóricos calculados según fórmulas de referencia.</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.25rem' }} className="responsive-editor-grid">
                <div style={{ backgroundColor: 'rgba(255,255,255,0.01)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Harris-Benedict BMR</span>
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#60a5fa' }}>{Math.round(calculations.harrisBenedict1919)} kcal</span>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginTop: '0.2rem' }}>Metabolismo Basal (1919)</span>
                </div>
                <div style={{ backgroundColor: 'rgba(255,255,255,0.01)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Total Estimado (GET)</span>
                  <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#f59e0b' }}>{Math.round(calculations.totalEnergyExpenditure)} kcal</span>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginTop: '0.2rem' }}>Ajustado por Act. Física</span>
                </div>
                <div style={{ backgroundColor: 'rgba(255,255,255,0.01)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>BMR Kleiber (1975)</span>
                  <span style={{ fontSize: '1.2rem', fontWeight: 800 }}>{Math.round(calculations.kleiber1975)} kcal</span>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginTop: '0.2rem' }}>En base al peso corporal</span>
                </div>
                <div style={{ backgroundColor: 'rgba(255,255,255,0.01)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.04)' }}>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>Edad de Maduración PHV</span>
                  <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#10b981' }}>{calculations.edadPHV.toFixed(1)} años</span>
                  <span style={{ fontSize: '0.65rem', color: '#64748b', display: 'block', marginTop: '0.2rem' }}>
                    Clasif: {calculations.clasMasculina} ({calculations.edadEstimada.toFixed(1)} est.)
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: '1.5rem' }}>
              <button type="button" onClick={() => setActiveTab('input')} className="btn-secondary" style={{ padding: '0.65rem 1.5rem' }}>
                ✕ Volver a Medidas
              </button>
              
              <button 
                type="submit" 
                className="btn-primary" 
                style={{ padding: '0.65rem 2.5rem', backgroundColor: '#f59e0b', borderColor: '#f59e0b', color: '#0f172a', fontWeight: 800, display: 'flex', gap: '0.5rem', alignItems: 'center' }}
              >
                <Save size={16} /> Guardar Evaluación Antropométrica
              </button>
            </div>

          </div>
        )}

        {/* TAB 4: HISTORIAL DE EVALUACIONES */}
        {activeTab === 'history' && (
          <div className="card" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={18} /> Historial de Composición de Comidas / Evaluación
              </h3>
              <p style={{ margin: 0, color: '#64748b', fontSize: '0.75rem' }}>Evolución antropométrica y diferencias porcentuales del jugador en el club.</p>
            </div>

            {loadingHistory ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>Cargando historial...</div>
            ) : historyResponses.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b', fontSize: '0.82rem' }}>
                No hay evaluaciones antropométricas registradas para este atleta.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', color: '#64748b' }}>
                      <th style={{ padding: '0.65rem 0.5rem' }}>Fecha</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>Peso Bruto (Prom)</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>Masa Adiposa (%)</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>Masa Muscular (%)</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>Somatotipo HC</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>Suma 6 Pliegues</th>
                      <th style={{ padding: '0.65rem 0.5rem' }}>Evaluador</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyResponses.map((r) => {
                      const vals = r.values || {};
                      const dateStr = new Date(r.timestamp).toLocaleDateString();
                      return (
                        <tr key={r.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                          <td style={{ padding: '0.65rem 0.5rem', fontWeight: 700 }}>{dateStr}</td>
                          <td style={{ padding: '0.65rem 0.5rem' }}>{vals.averages?.peso?.toFixed(1) || '--'} kg</td>
                          <td style={{ padding: '0.65rem 0.5rem', color: '#f87171', fontWeight: 600 }}>{vals.results?.masaAdiposaPct?.toFixed(1) || '--'}%</td>
                          <td style={{ padding: '0.65rem 0.5rem', color: '#a78bfa', fontWeight: 600 }}>{vals.results?.masaMuscularPct?.toFixed(1) || '--'}%</td>
                          <td style={{ padding: '0.65rem 0.5rem' }}>
                            {vals.results?.somatotype ? 
                              `(${vals.results.somatotype.endomorphy.toFixed(1)} - ${vals.results.somatotype.mesomorphy.toFixed(1)} - ${vals.results.somatotype.ectomorphy.toFixed(1)})` 
                              : '--'}
                          </td>
                          <td style={{ padding: '0.65rem 0.5rem' }}>{vals.measures?.triceps ? 'Disponible' : '--'}</td>
                          <td style={{ padding: '0.65rem 0.5rem', color: '#64748b' }}>{vals.anthropometrist || 'S/D'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </form>
    </div>
  );
}

export default AnthropometryForm;
