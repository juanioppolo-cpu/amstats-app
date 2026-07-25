import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { runtimeConfig } from '@/config/runtime';
import type { Database } from './database.types';

let browserClient: SupabaseClient<Database> | null = null;

export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  if (runtimeConfig.mode !== 'production') {
    throw new Error('Supabase is unavailable in demo mode');
  }

  browserClient ??= createClient<Database>(
    runtimeConfig.supabase.url,
    runtimeConfig.supabase.publishableKey,
  );

  return browserClient;
}
