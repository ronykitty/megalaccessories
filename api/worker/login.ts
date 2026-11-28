import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

function verifyPasscodeHash(passcode: string, salt: string, hash: string): boolean {
  const derived = crypto.scryptSync(passcode, salt, 64);
  const target = Buffer.from(hash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function signWorkerToken(payload: Record<string, unknown>, secret: string): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const secret = (process.env.SESSION_SECRET || process.env.SUPABASE_JWT_SECRET || '').trim();
  const supaUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  if (!secret || !supaUrl || !serviceKey) {
    const missing = [
      !secret ? 'SESSION_SECRET' : '',
      !supaUrl ? 'SUPABASE_URL' : '',
      !serviceKey ? 'SUPABASE_SECRET_KEY' : '',
    ].filter(Boolean);
    res.status(503).json({
      error: `ভার্চেল সার্ভারে ${missing.join(', ')} এনভায়রনমেন্ট ভেরিয়েবল পাওয়া যায়নি।`,
    });
    return;
  }

  let body: Record<string, unknown> = {};
  if (typeof req.body === 'string') {
    try {
      body = JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  } else if (req.body && typeof req.body === 'object') {
    body = req.body as Record<string, unknown>;
  }

  const userId = typeof body.userId === 'string' ? body.userId.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password.trim() : '';

  if (!userId) {
    res.status(400).json({ error: 'ইউজার আইডি দিন।' });
    return;
  }
  if (!password) {
    res.status(400).json({ error: 'পাসওয়ার্ড দিন।' });
    return;
  }

  const supabase = createClient(supaUrl, serviceKey, { auth: { persistSession: false } });
  const { data: row, error } = await supabase
    .from('worker_accounts')
    .select('user_id, worker_type, worker_id, display_name, pass_salt, pass_hash, active')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: `ডাটাবেজ ত্রুটি: ${error.message}` });
    return;
  }

  if (!row || !row.active || !verifyPasscodeHash(password, row.pass_salt, row.pass_hash)) {
    res.status(401).json({ error: 'ভুল ইউজার আইডি অথবা পাসওয়ার্ড।' });
    return;
  }

  const payload = {
    tokenKind: 'worker',
    userId: row.user_id,
    workerType: row.worker_type,
    workerId: row.worker_id,
    displayName: row.display_name,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };

  res.status(200).json({
    token: signWorkerToken(payload, secret),
    worker: {
      userId: row.user_id,
      workerType: row.worker_type,
      workerId: row.worker_id,
      name: row.display_name,
      displayName: row.display_name,
    },
  });
}
