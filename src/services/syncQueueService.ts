/**
 * Sync Queue Reconciliation Engine
 *
 * Manages offline mutations and automatically replays them to Supabase PostgreSQL
 * when network connectivity is restored.
 */

import { supabase, isSupabaseConfigured } from '@/legacy/lib/supabaseClient';
import { toast } from 'sonner';

export interface PendingMutation {
  id: string;
  table: string;
  action: 'insert' | 'update' | 'upsert' | 'delete';
  payload: any;
  timestamp: string;
  retryCount: number;
}

const STORAGE_QUEUE_KEY = 'ams_pending_sync_queue_v1';

class SyncQueueService {
  private queue: PendingMutation[] = [];
  private isProcessing = false;

  constructor() {
    this.queue = this.loadQueue();
    this.initNetworkListener();
  }

  private loadQueue(): PendingMutation[] {
    try {
      const raw = localStorage.getItem(STORAGE_QUEUE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      console.error('Error loading sync queue:', e);
    }
    return [];
  }

  private saveQueue(): void {
    try {
      localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(this.queue));
    } catch (e) {
      console.error('Error saving sync queue:', e);
    }
  }

  private initNetworkListener(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        toast.info('Conexión a red detectada. Sincronizando registros pendientes...');
        this.processQueue();
      });
    }
  }

  /**
   * Enqueue a pending mutation when operating offline or when Supabase write fails.
   */
  public enqueue(table: string, action: 'insert' | 'update' | 'upsert' | 'delete', payload: any): void {
    const item: PendingMutation = {
      id: `sync_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      table,
      action,
      payload,
      timestamp: new Date().toISOString(),
      retryCount: 0,
    };

    this.queue.push(item);
    this.saveQueue();

    // If online, try processing immediately
    if (navigator.onLine && isSupabaseConfigured) {
      this.processQueue();
    }
  }

  /**
   * Process all queued pending mutations.
   */
  public async processQueue(): Promise<{ syncedCount: number; failedCount: number }> {
    if (this.isProcessing || !isSupabaseConfigured || !navigator.onLine || this.queue.length === 0) {
      return { syncedCount: 0, failedCount: 0 };
    }

    this.isProcessing = true;
    let syncedCount = 0;
    let failedCount = 0;
    const remainingQueue: PendingMutation[] = [];

    for (const item of this.queue) {
      try {
        let error = null;

        if (item.action === 'insert' || item.action === 'upsert') {
          const res = await supabase.from(item.table).upsert(item.payload);
          error = res.error;
        } else if (item.action === 'update') {
          const res = await supabase.from(item.table).update(item.payload).eq('id', item.payload.id);
          error = res.error;
        } else if (item.action === 'delete') {
          const res = await supabase.from(item.table).delete().eq('id', item.payload.id);
          error = res.error;
        }

        if (!error) {
          syncedCount++;
        } else {
          console.warn(`Sync failed for table ${item.table}:`, error);
          item.retryCount++;
          if (item.retryCount < 5) {
            remainingQueue.push(item);
          }
          failedCount++;
        }
      } catch (e) {
        console.error(`Exception during queue replay for ${item.table}:`, e);
        item.retryCount++;
        if (item.retryCount < 5) {
          remainingQueue.push(item);
        }
        failedCount++;
      }
    }

    this.queue = remainingQueue;
    this.saveQueue();
    this.isProcessing = false;

    if (syncedCount > 0) {
      toast.success(`Sincronización completada: ${syncedCount} registros enviados a Supabase.`);
    }

    return { syncedCount, failedCount };
  }

  public getPendingCount(): number {
    return this.queue.length;
  }

  public getQueue(): PendingMutation[] {
    return [...this.queue];
  }
}

export const syncQueueService = new SyncQueueService();
