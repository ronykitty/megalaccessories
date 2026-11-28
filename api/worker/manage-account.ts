import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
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
      error: 'শুধুমাত্র সুপার অ্যাডমিন বা ম্যানেজার স্টাফ/ড্রাইভারের লগইন আইডি ও পাসওয়ার্ড সেট করতে পারবেন।',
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

  const workerType = body.workerType;
  const workerId = typeof body.workerId === 'string' ? body.workerId.trim() : '';
  const rawName =
    typeof body.name === 'string' && body.name.trim()
      ? body.name.trim()
      : typeof body.displayName === 'string'
        ? body.displayName.trim()
        : '';
  const cleanUserId = typeof body.userId === 'string' ? body.userId.trim().toLowerCase() : '';
  const cleanPass = typeof body.password === 'string' ? body.password.trim() : '';
  const active = typeof body.active === 'boolean' ? body.active : true;

  if (workerType !== 'staff' && workerType !== 'van_driver') {
    res.status(400).json({ error: 'workerType অবশ্যই staff অথবা van_driver হতে হবে।' });
    return;
  }
  if (!workerId) {
    res.status(400).json({ error: 'স্টাফ বা ড্রাইভার নির্বাচন করুন।' });
    return;
  }
  if (!/^[a-z0-9._-]{2,40}$/.test(cleanUserId)) {
    res.status(400).json({
      error:
        'ইউজার আইডি শুধু ইংরেজি অক্ষর, সংখ্যা, ডট (.), আন্ডারস্কোর (_) বা হাইফেন (-) দিয়ে ২ থেকে ৪০ অক্ষরের হতে হবে।',
    });
    return;
  }

  const supabase = createClient(supaUrl, serviceKey, { auth: { persistSession: false } });

  const { data: conflict } = await supabase
    .from('worker_accounts')
    .select('user_id, worker_type, worker_id')
    .eq('user_id', cleanUserId)
    .maybeSingle();

  if (conflict && (conflict.worker_id !== workerId || conflict.worker_type !== workerType)) {
    res.status(409).json({
      error: `"${cleanUserId}" ইউজার আইডি অন্য একজন স্টাফ/ড্রাইভারের জন্য ব্যবহৃত হচ্ছে।`,
    });
    return;
  }

  const { data: existing } = await supabase
    .from('worker_accounts')
    .select('user_id, display_name, pass_salt, pass_hash, active')
    .eq('worker_type', workerType)
    .eq('worker_id', workerId)
    .maybeSingle();

  let passSalt = existing?.pass_salt ?? '';
  let passHash = existing?.pass_hash ?? '';
  if (cleanPass) {
    if (cleanPass.length < 4) {
      res.status(400).json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' });
      return;
    }
    passSalt = crypto.randomBytes(16).toString('hex');
    passHash = crypto.scryptSync(cleanPass, passSalt, 64).toString('hex');
  }

  if (!passSalt || !passHash) {
    res.status(400).json({ error: 'নতুন একাউন্টের জন্য কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।' });
    return;
  }

  if (existing && existing.user_id !== cleanUserId) {
    await supabase.from('worker_accounts').delete().eq('user_id', existing.user_id);
  }

  const nowIso = new Date().toISOString();
  const displayName = rawName || existing?.display_name || cleanUserId;
  const { error: upsertErr } = await supabase.from('worker_accounts').upsert(
    {
      user_id: cleanUserId,
      worker_type: workerType,
      worker_id: workerId,
      display_name: displayName,
      pass_salt: passSalt,
      pass_hash: passHash,
      active: typeof body.active === 'boolean' ? active : (existing?.active ?? true),
      updated_at: nowIso,
      updated_by: user.email,
    },
    { onConflict: 'user_id' }
  );

  if (upsertErr) {
    res.status(500).json({ error: `ডাটাবেজ ত্রুটি: ${upsertErr.message}` });
    return;
  }

  const { data: allRows } = await supabase
    .from('worker_accounts')
    .select('user_id, worker_type, worker_id, display_name, active, updated_at, updated_by')
    .order('updated_at', { ascending: false });

  const accounts = (allRows ?? []).map((a) => ({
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

  const account = accounts.find((a) => a.userId === cleanUserId) ?? {
    userId: cleanUserId,
    workerType,
    workerId,
    name: displayName,
    displayName,
    active,
    updatedAt: nowIso,
    updatedBy: user.email,
    hasPassword: true,
  };

  res.status(200).json({ ok: true, account, accounts });
}
