import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedUrl = '';
let cachedKey = '';

export function getSupabaseClient(customUrl?: string, customKey?: string): SupabaseClient | null {
  const url = (customUrl ?? import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const key = (customKey ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

  if (!url || !key) {
    return null;
  }

  if (cachedClient && cachedUrl === url && cachedKey === key) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    cachedUrl = url;
    cachedKey = key;
    return cachedClient;
  } catch {
    return null;
  }
}

export interface TableHealthResult {
  table: string;
  ok: boolean;
  count: number | null;
  error?: string;
}

const REQUIRED_TABLES = [
  'products',
  'orders',
  'order_items',
  'suppliers',
  'stock_movements',
  'expenses',
  'customers',
  'coupons',
  'reviews',
  'audit_logs',
  'app_settings',
];

export async function runSupabaseDiagnostics(
  url: string,
  anonKey: string
): Promise<{ connected: boolean; tables: TableHealthResult[]; error?: string }> {
  const client = getSupabaseClient(url, anonKey);
  if (!client) {
    return {
      connected: false,
      tables: REQUIRED_TABLES.map((table) => ({
        table,
        ok: false,
        count: null,
        error: 'Supabase URL or Anon Key not configured',
      })),
      error: 'Enter valid Supabase Project URL and Anon Key.',
    };
  }

  const results: TableHealthResult[] = [];
  for (const table of REQUIRED_TABLES) {
    try {
      const { count, error } = await client
        .from(table)
        .select('*', { count: 'exact', head: true });
      if (error) {
        results.push({ table, ok: false, count: null, error: error.message });
      } else {
        results.push({ table, ok: true, count: count ?? 0 });
      }
    } catch (err) {
      results.push({
        table,
        ok: false,
        count: null,
        error: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  return {
    connected: results.some((r) => r.ok),
    tables: results,
  };
}
