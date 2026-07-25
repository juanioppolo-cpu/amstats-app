export type RuntimeConfig =
  | { mode: 'demo'; supabase: null }
  | {
      mode: 'production';
      supabase: { url: string; publishableKey: string };
    };

type RuntimeEnvironment = Record<string, string | undefined>;

export function parseRuntimeConfig(
  mode: string,
  env: RuntimeEnvironment,
): RuntimeConfig {
  if (mode === 'demo') {
    return { mode: 'demo', supabase: null };
  }

  const url = env.VITE_SUPABASE_URL?.trim();
  const publishableKey = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    throw new Error(
      'Production requires VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY',
    );
  }

  return {
    mode: 'production',
    supabase: { url, publishableKey },
  };
}

export const runtimeConfig = parseRuntimeConfig(import.meta.env.MODE, import.meta.env);
