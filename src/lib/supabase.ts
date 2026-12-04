import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const extra = (Constants.expoConfig?.extra ?? {}) as {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

/**
 * Proyecto de Supabase de Rondex (planta PL-01).
 *
 * La llave publishable esta disenada para vivir en el cliente: no da permisos
 * fuera de las politicas RLS. Las variables de entorno la pueden sobreescribir
 * si algun dia hay un proyecto de pruebas aparte.
 */
const DEFAULT_SUPABASE_URL = 'https://ucncwndczujthcooamxl.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_SpZIpl3MRuNWMGm133RLbg_42NqJwta';

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || DEFAULT_SUPABASE_URL;
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || DEFAULT_SUPABASE_ANON_KEY;

export const isBackendConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  if (!isBackendConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage: Platform.OS === 'web' ? undefined : undefined,
      },
    });
  }
  return client;
}

export const TABLES = {
  checkpoints: 'checkpoints',
  rounds: 'rounds',
  scans: 'scans',
  incidents: 'incidents',
  findings: 'findings',
  logEntries: 'log_entries',
  visits: 'visits',
  keys: 'key_loans',
  sos: 'sos_events',
};
