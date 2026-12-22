import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^['"]+|['"]+$/g, '').trim();
}

const rawSupabaseUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL).replace(/\/+$/, '');
const rawSupabaseAnonKey = cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

const hasValidUrl = /^https?:\/\/[^/\s]+/i.test(rawSupabaseUrl);
const supabaseUrl = hasValidUrl ? rawSupabaseUrl : '';
const supabaseAnonKey = rawSupabaseAnonKey;

let initializedClient: SupabaseClient | null = null;
if (supabaseUrl && supabaseAnonKey) {
  try {
    initializedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    initializedClient = null;
  }
} else if (rawSupabaseUrl && !hasValidUrl) {
  console.warn('VITE_SUPABASE_URL is invalid (must start with https:// or http://).');
}

export const isSupabaseConfigured = Boolean(initializedClient);
export const supabase: SupabaseClient | null = initializedClient;

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Please set valid VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment variables.'
    );
  }
  return supabase;
}

