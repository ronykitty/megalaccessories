import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

interface VercelReq {
  headers: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

interface AdminSessionPayload {
  email: string;
  role: 'super_admin' | 'manager' | 'staff';
  name: string;
  permissions?: {
    canManageUsers?: boolean;
  };
  tokenKind?: string;
  exp: number;
}

function verifyAdminBearer(
  authHeader: string | string[] | undefined,
  secret: string
): AdminSessionPayload | null {
  const header = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (parsed.tokenKind === 'worker') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default async function handler(req: VercelReq, res: VercelRes) {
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

  const user = verifyAdminBearer(req.headers?.authorization, secret);
  if (!user) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }

  const canManage =
    user.role === 'super_admin' ||
    user.role === 'manager' ||
    Boolean(user.permissions?.canManageUsers);
  if (!canManage) {
    res.status(403).json({
      error: 'শুধুমাত্র সুপার অ্যাডমিন বা ম্যানেজার স্টাফ ও ভ্যান ড্রাইভারের লগইন আইডি দেখতে পারবেন।',
    });
    return;
  }

  const supabase = createClient(supaUrl, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await supabase
    .from('worker_accounts')
    .select('user_id, worker_type, worker_id, display_name, active, updated_at, updated_by')
    .order('updated_at', { ascending: false });

  if (error) {
    res.status(500).json({ error: `ডাটাবেজ ত্রুটি: ${error.message}` });
    return;
  }

  const accounts = (data ?? []).map((a) => ({
    userId: a.user_id,
    workerType: a.worker_type,
    workerId: a.worker_id,
    name: a.display_name,
    displayName: a.display_name,
    active: a.active,
    updatedAt: a.updated_at,
    updatedBy: a.updated_by,
    hasPassword: true,
  }));

  res.status(200).json({ accounts });
}
