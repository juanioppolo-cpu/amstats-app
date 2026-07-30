/**
 * Provider-Agnostic Athlete Mapping Engine
 *
 * Manages relationships between external integration athletes (Catapult, VALD, etc.)
 * and internal AMStats athletes with automated matching, confidence scoring,
 * and persistence.
 */

import { syncQueueService } from './syncQueueService';
import { toast } from 'sonner';

export type MappingSyncStatus = 'auto_linked' | 'manual_linked' | 'pending_review' | 'unlinked';

export interface ProviderAthlete {
  id: string;
  name: string;
  email?: string;
  docId?: string;
  dob?: string;
  position?: string;
  jerseyNumber?: string;
}

export interface AthleteMappingRecord {
  id: string;
  provider: 'catapult' | 'vald' | string;
  providerAthleteId: string;
  providerAthleteName: string;
  providerAthleteEmail?: string;
  providerAthleteDocId?: string;
  amstatsAthleteId: string | null;
  amstatsAthleteName: string | null;
  syncStatus: MappingSyncStatus;
  confidenceScore: number; // 0 to 100
  matchReason?: string;
  lastSyncDate: string;
  createdAt: string;
  updatedAt: string;
}

const STORAGE_MAPPINGS_KEY = 'ams_athlete_mappings_v1';

// Seeded mock Catapult & VALD athletes from API
const MOCK_PROVIDER_ATHLETES: Record<string, ProviderAthlete[]> = {
  catapult: [
    { id: 'cat-ath-1', name: 'John Doe', email: 'john.doe@rugby.org', docId: '38492011', position: 'Apertura' },
    { id: 'cat-ath-2', name: 'Jane Smith', email: 'jane.smith@hockey.org', docId: '40192833', position: 'Delantera' },
    { id: 'cat-ath-3', name: 'Santiago Gomez', email: 'santiago.gomez@rugby.org', docId: '36281944', position: 'Pilar' },
    { id: 'cat-ath-4', name: 'Delfina Ortiz', email: 'delfina.ortiz@hockey.org', docId: '41920384', position: 'Volante' },
    { id: 'cat-ath-5', name: 'Nicolas Gonzalez', email: 'nicolas.gonzalez@rugby.org', docId: '39102938', position: 'Apertura' },
    { id: 'cat-ath-6', name: 'Julian Montoya', email: 'julian.montoya@rugby.org', docId: '35192847', position: 'Hooker' },
    { id: 'cat-ath-7', name: 'Facundo Isa', email: 'facundo.isa@rugby.org', docId: '37182930', position: 'Tercera Línea' },
    { id: 'cat-ath-8', name: 'Mateo Carreras (Catapult)', email: 'm.carreras@rugby.org', position: 'Wing' }, // Partial match candidate
    { id: 'cat-ath-9', name: 'Atleta GPS Desconocido #109', position: 'Desconocida' }, // Unlinked candidate
  ],
  vald: [
    { id: 'vald-ath-1', name: 'John Doe', email: 'john.doe@rugby.org' },
    { id: 'vald-ath-2', name: 'Jane Smith', email: 'jane.smith@hockey.org' },
    { id: 'vald-ath-3', name: 'Santiago Gomez', email: 'santiago.gomez@rugby.org' },
    { id: 'vald-ath-4', name: 'Delfina Ortiz', email: 'delfina.ortiz@hockey.org' },
    { id: 'vald-ath-5', name: 'Nicolas Gonzalez', email: 'nicolas.gonzalez@rugby.org' },
  ],
};

function normalizeString(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

class AthleteMappingService {
  private mappings: AthleteMappingRecord[] = [];

  constructor() {
    this.mappings = this.loadMappings();
  }

  private loadMappings(): AthleteMappingRecord[] {
    try {
      const raw = localStorage.getItem(STORAGE_MAPPINGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.error('Error loading athlete mappings:', e);
    }
    return [];
  }

  private saveMappings(): void {
    try {
      localStorage.setItem(STORAGE_MAPPINGS_KEY, JSON.stringify(this.mappings));
    } catch (e) {
      console.error('Error saving athlete mappings:', e);
    }
  }

  public getMappings(provider?: string): AthleteMappingRecord[] {
    if (!provider) return [...this.mappings];
    return this.mappings.filter(m => m.provider === provider);
  }

  public getProviderAthletes(provider: string): ProviderAthlete[] {
    return MOCK_PROVIDER_ATHLETES[provider] || [];
  }

  /**
   * Run automated athlete matching for a provider against AMStats internal athletes.
   */
  public async syncProviderAthletes(provider: string, amstatsAthletes: any[]): Promise<{
    autoLinkedCount: number;
    pendingReviewCount: number;
    unlinkedCount: number;
  }> {
    const providerAthletes = this.getProviderAthletes(provider);
    let autoLinkedCount = 0;
    let pendingReviewCount = 0;
    let unlinkedCount = 0;

    const nowIso = new Date().toISOString();

    for (const pAth of providerAthletes) {
      // Check if mapping record already exists
      let existing = this.mappings.find(m => m.provider === provider && m.providerAthleteId === pAth.id);

      // Evaluate match candidates against AMStats athletes
      let bestMatch: any = null;
      let highestScore = 0;
      let matchReason = '';

      const normPName = normalizeString(pAth.name);

      for (const amAth of amstatsAthletes) {
        const normAMName = normalizeString(amAth.full_name || '');

        // 1. External Provider ID Match (100%)
        if (amAth.external_ids && amAth.external_ids[provider] === pAth.id) {
          highestScore = 100;
          bestMatch = amAth;
          matchReason = `ID de ${provider.toUpperCase()} coincide exactamente`;
          break;
        }

        // 2. Email Match (98%)
        if (pAth.email && amAth.email && pAth.email.toLowerCase() === amAth.email.toLowerCase()) {
          highestScore = 98;
          bestMatch = amAth;
          matchReason = 'Email coincidente exacto';
          break;
        }

        // 3. Document ID Match (95%)
        if (pAth.docId && amAth.document_id && pAth.docId === amAth.document_id) {
          highestScore = 95;
          bestMatch = amAth;
          matchReason = 'Documento DNI/CI coincidente';
          break;
        }

        // 4. Normalized Name Exact Match (90%)
        if (normPName === normAMName) {
          highestScore = 90;
          bestMatch = amAth;
          matchReason = 'Nombre y apellido normalizados idénticos';
          break;
        }

        // 5. Partial Name Match (70%)
        if (normPName.includes(normAMName) || normAMName.includes(normPName)) {
          if (highestScore < 70) {
            highestScore = 70;
            bestMatch = amAth;
            matchReason = 'Coincidencia parcial de nombre/apellido';
          }
        }
      }

      // Determine Sync Status
      let status: MappingSyncStatus = 'unlinked';
      if (highestScore >= 85) {
        status = 'auto_linked';
        autoLinkedCount++;
      } else if (highestScore >= 50) {
        status = 'pending_review';
        pendingReviewCount++;
      } else {
        status = 'unlinked';
        unlinkedCount++;
      }

      if (existing) {
        // Don't override manual links unless unlinked
        if (existing.syncStatus !== 'manual_linked') {
          existing.amstatsAthleteId = bestMatch ? bestMatch.id : null;
          existing.amstatsAthleteName = bestMatch ? bestMatch.full_name : null;
          existing.syncStatus = status;
          existing.confidenceScore = highestScore;
          existing.matchReason = matchReason || 'Sin coincidencia detectada';
          existing.lastSyncDate = nowIso;
          existing.updatedAt = nowIso;
        }
      } else {
        const newRecord: AthleteMappingRecord = {
          id: `map_${provider}_${pAth.id}`,
          provider,
          providerAthleteId: pAth.id,
          providerAthleteName: pAth.name,
          providerAthleteEmail: pAth.email,
          providerAthleteDocId: pAth.docId,
          amstatsAthleteId: bestMatch ? bestMatch.id : null,
          amstatsAthleteName: bestMatch ? bestMatch.full_name : null,
          syncStatus: status,
          confidenceScore: highestScore,
          matchReason: matchReason || 'Sin coincidencia detectada',
          lastSyncDate: nowIso,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        this.mappings.push(newRecord);
      }
    }

    this.saveMappings();

    // Enqueue mutation for Supabase PostgreSQL
    syncQueueService.enqueue('athlete_mappings', 'upsert', {
      provider,
      mappings: this.getMappings(provider),
      updated_at: nowIso,
    });

    return { autoLinkedCount, pendingReviewCount, unlinkedCount };
  }

  public manualLink(id: string, amstatsAthleteId: string, amstatsAthleteName: string): void {
    const idx = this.mappings.findIndex(m => m.id === id);
    if (idx === -1) return;

    this.mappings[idx].amstatsAthleteId = amstatsAthleteId;
    this.mappings[idx].amstatsAthleteName = amstatsAthleteName;
    this.mappings[idx].syncStatus = 'manual_linked';
    this.mappings[idx].confidenceScore = 100;
    this.mappings[idx].matchReason = 'Vinculado manualmente por el usuario';
    this.mappings[idx].updatedAt = new Date().toISOString();

    this.saveMappings();
    syncQueueService.enqueue('athlete_mappings', 'update', this.mappings[idx]);
    toast.success(`Atleta ${this.mappings[idx].providerAthleteName} vinculado correctamente a ${amstatsAthleteName}.`);
  }

  public unlink(id: string): void {
    const idx = this.mappings.findIndex(m => m.id === id);
    if (idx === -1) return;

    const prevName = this.mappings[idx].providerAthleteName;
    this.mappings[idx].amstatsAthleteId = null;
    this.mappings[idx].amstatsAthleteName = null;
    this.mappings[idx].syncStatus = 'unlinked';
    this.mappings[idx].confidenceScore = 0;
    this.mappings[idx].matchReason = 'Desvinculado manualmente';
    this.mappings[idx].updatedAt = new Date().toISOString();

    this.saveMappings();
    syncQueueService.enqueue('athlete_mappings', 'update', this.mappings[idx]);
    toast.info(`Atleta ${prevName} desvinculado.`);
  }

  public isAthleteLinked(provider: string, providerAthleteId: string): boolean {
    const record = this.mappings.find(m => m.provider === provider && m.providerAthleteId === providerAthleteId);
    return !!record && (record.syncStatus === 'auto_linked' || record.syncStatus === 'manual_linked') && !!record.amstatsAthleteId;
  }

  public getLinkedAMStatsAthleteId(provider: string, providerAthleteId: string): string | null {
    const record = this.mappings.find(m => m.provider === provider && m.providerAthleteId === providerAthleteId);
    if (record && (record.syncStatus === 'auto_linked' || record.syncStatus === 'manual_linked')) {
      return record.amstatsAthleteId;
    }
    return null;
  }
}

export const athleteMappingService = new AthleteMappingService();
