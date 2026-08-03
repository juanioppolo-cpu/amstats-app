/**
 * Medical Injury Service & Repository
 *
 * Handles complete CRUD operations for athlete injury records, diagnosis,
 * severity level, return-to-play status, and medical discharges.
 */

import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { syncQueueService } from './syncQueueService';
import { toast } from 'sonner';

export type InjurySeverity = 1 | 2 | 3 | 4 | 5; // 1: Leve, 5: Muy Grave

export type InjuryStatus =
  | 'En Evaluación'
  | 'Tratamiento'
  | 'Readaptación / RTP'
  | 'Alta Deportiva'
  | 'Baja Definitiva';

export interface InjuryRecord {
  id: string;
  athleteId: string;
  athleteName: string;
  injuryType: string;
  bodyPart: string;
  side?: 'Izquierda' | 'Derecha' | 'Bilateral' | 'Axial';
  severity: InjurySeverity;
  status: InjuryStatus;
  diagnosisDate: string;
  expectedReturnDate: string;
  doctorNotes?: string;
  rtpStage?: number;
  created_at?: string;
}

const STORAGE_INJURIES_KEY = 'ams_medical_injuries_v1';

const DEFAULT_MOCK_INJURIES: InjuryRecord[] = [
  {
    id: 'inj-mock-1',
    athleteId: '55555555-1111-1111-1111-111111111111',
    athleteName: 'John Doe',
    injuryType: 'Esguince de Tobillo Grado II',
    bodyPart: 'Tobillo',
    side: 'Derecha',
    severity: 3,
    status: 'Readaptación / RTP',
    diagnosisDate: '2026-07-10',
    expectedReturnDate: '2026-08-05',
    doctorNotes: 'Evolución favorable en bicicleta y trote lineal. Iniciar fuerza lateral.',
    rtpStage: 3,
  },
  {
    id: 'inj-mock-2',
    athleteId: '77777777-1111-1111-1111-111111111111',
    athleteName: 'Santiago Gomez',
    injuryType: 'Distensión Isquiotibial Biceps Femoral',
    bodyPart: 'Muslo Posterior',
    side: 'Izquierda',
    severity: 2,
    status: 'Tratamiento',
    diagnosisDate: '2026-07-18',
    expectedReturnDate: '2026-08-12',
    doctorNotes: 'Ecografía confirma lesión miofascial de 4mm. Fisioterapia diaria.',
    rtpStage: 2,
  },
];

class MedicalService {
  private injuries: InjuryRecord[] = [];

  constructor() {
    this.injuries = this.loadInjuries();
  }

  private loadInjuries(): InjuryRecord[] {
    try {
      const raw = localStorage.getItem(STORAGE_INJURIES_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.error('Error loading injuries:', e);
    }
    return DEFAULT_MOCK_INJURIES;
  }

  private saveInjuries(): void {
    try {
      localStorage.setItem(STORAGE_INJURIES_KEY, JSON.stringify(this.injuries));
    } catch (e) {
      console.error('Error saving injuries:', e);
    }
  }

  public async getInjuries(): Promise<InjuryRecord[]> {
    if (!isSupabaseConfigured) {
      return [...this.injuries];
    }

    try {
      const { data, error } = await supabase
        .from('injuries')
        .select('*')
        .order('diagnosis_date', { ascending: false });

      if (error || !data) {
        return [...this.injuries];
      }

      return data.map((item: any) => ({
        id: item.id,
        athleteId: item.athlete_id,
        athleteName: item.athlete_name || 'Atleta Desconocido',
        injuryType: item.injury_type,
        bodyPart: item.body_part,
        side: item.side,
        severity: item.severity,
        status: item.status,
        diagnosisDate: item.diagnosis_date,
        expectedReturnDate: item.expected_return_date,
        doctorNotes: item.doctor_notes,
        rtpStage: item.rtp_stage,
      }));
    } catch (e) {
      console.error('Error fetching injuries from Supabase:', e);
      return [...this.injuries];
    }
  }

  public async registerInjury(injury: Omit<InjuryRecord, 'id'>): Promise<InjuryRecord> {
    const newRecord: InjuryRecord = {
      id: `inj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      ...injury,
    };

    this.injuries.unshift(newRecord);
    this.saveInjuries();

    // Enqueue mutation for Supabase sync
    syncQueueService.enqueue('injuries', 'insert', {
      id: newRecord.id,
      athlete_id: newRecord.athleteId,
      athlete_name: newRecord.athleteName,
      injury_type: newRecord.injuryType,
      body_part: newRecord.bodyPart,
      side: newRecord.side,
      severity: newRecord.severity,
      status: newRecord.status,
      diagnosis_date: newRecord.diagnosisDate,
      expected_return_date: newRecord.expectedReturnDate,
      doctor_notes: newRecord.doctorNotes,
      rtp_stage: newRecord.rtpStage || 1,
    });

    toast.success(`Lesión de ${newRecord.athleteName} registrada correctamente.`);
    return newRecord;
  }

  public async updateInjuryStatus(id: string, status: InjuryStatus, notes?: string): Promise<boolean> {
    const index = this.injuries.findIndex(i => i.id === id);
    if (index === -1) return false;

    this.injuries[index].status = status;
    if (notes) this.injuries[index].doctorNotes = notes;
    this.saveInjuries();

    // Enqueue mutation for Supabase sync
    syncQueueService.enqueue('injuries', 'update', {
      id,
      status,
      doctor_notes: notes || this.injuries[index].doctorNotes,
      updated_at: new Date().toISOString(),
    });

    toast.success(`Estado médico de ${this.injuries[index].athleteName} actualizado a: ${status}`);
    return true;
  }

  public async deleteInjury(id: string): Promise<boolean> {
    this.injuries = this.injuries.filter(i => i.id !== id);
    this.saveInjuries();

    syncQueueService.enqueue('injuries', 'delete', { id });
    toast.info('Registro de lesión eliminado.');
    return true;
  }
}

export const medicalService = new MedicalService();
