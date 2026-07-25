import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { runtimeConfig } from '@/config/runtime';

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient {
  if (runtimeConfig.mode !== 'production') {
    throw new Error('Supabase is unavailable in demo mode');
  }

  browserClient ??= createClient(
    runtimeConfig.supabase.url,
    runtimeConfig.supabase.publishableKey,
  );

  return browserClient;
}
