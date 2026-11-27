import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;
let cachedUrl = '';
let cachedKey = '';

export function hasEnvSupabaseConfig(): boolean {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  return Boolean(url && key);
}

export function getSupabaseClient(customUrl?: string, customKey?: string): SupabaseClient | null {
  const url = (customUrl?.trim() || (import.meta.env.VITE_SUPABASE_URL ?? '').trim());
  const key = (customKey?.trim() || (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim());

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
  'customers',
  'baki_transactions',
  'staff_members',
  'staff_ledger',
  'raw_materials',
  'van_drivers',
  'van_delivery_logs',
  'bank_loans',
  'suppliers',
  'stock_movements',
  'expenses',
  'coupons',
  'reviews',
  'audit_logs',
  'app_settings',
  'load_unload_logs',
  'production_logs',
  'return_damages',
  'making_orders',
  'deleted_records',
];

export async function runSupabaseDiagnostics(
  url?: string,
  anonKey?: string
): Promise<{
  connected: boolean;
  projectReachable: boolean;
  usingEnv: boolean;
  tables: TableHealthResult[];
  error?: string;
}> {
  const effectiveUrl = url?.trim() || (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const effectiveKey = anonKey?.trim() || (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const usingEnv = Boolean(!url?.trim() && hasEnvSupabaseConfig());

  const client = getSupabaseClient(effectiveUrl, effectiveKey);
  if (!client) {
    return {
      connected: false,
      projectReachable: false,
      usingEnv,
      tables: REQUIRED_TABLES.map((table) => ({
        table,
        ok: false,
        count: null,
        error: 'Supabase URL বা Anon Key কনফিগার করা নেই',
      })),
      error: 'সঠিক Supabase Project URL এবং Anon Key দিন।',
    };
  }

  const results: TableHealthResult[] = [];
  let projectReachable = false;

  for (const table of REQUIRED_TABLES) {
    try {
      const { count, error } = await client
        .from(table)
        .select('id', { count: 'exact' })
        .limit(1);
      if (error) {
        if (error.code === 'PGRST205' || error.message.includes('schema cache')) {
          projectReachable = true;
          results.push({
            table,
            ok: false,
            count: null,
            error: 'টেবিল তৈরি হয়নি (SQL রান করুন)',
          });
        } else {
          results.push({ table, ok: false, count: null, error: error.message });
        }
      } else {
        projectReachable = true;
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

  const anyOk = results.some((r) => r.ok);
  return {
    connected: anyOk,
    projectReachable,
    usingEnv,
    tables: results,
    error: !anyOk && projectReachable
      ? 'Supabase প্রজেক্টে সংযোগ হয়েছে, তবে ডাটাবেজ টেবিল তৈরি করা হয়নি। নিচের SQL কপি করে Supabase SQL Editor-এ Run করুন।'
      : undefined,
  };
}
