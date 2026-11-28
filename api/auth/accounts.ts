import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

interface UserPermissions {
  canDelete: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canRestoreDeleted: boolean;
  canManageUsers: boolean;
}

interface SessionPayload {
  email: string;
  role: 'super_admin' | 'manager' | 'staff';
  name: string;
  permissions?: UserPermissions;
  tokenKind?: string;
  exp: number;
}

const DEFAULT_SEED_ROWS = [
  {
    email: 'burhanuddinrony@gmail.com',
    name: 'Burhan Uddin Rony (Owner)',
    role: 'super_admin',
    pass_salt: 'mgl_owner_2026_salt_9f3a',
    pass_hash:
      'c3439bf38276f05e3f3b9bd8f9f52856257c510c25da053753cc434c59e310640c09827e7c17433d9acc9310bd4cc99ba48b5f683aaf169264b438e96f458a30',
    active: true,
    permissions: {
      canDelete: true,
      canViewReports: true,
      canManageSettings: true,
      canRestoreDeleted: true,
      canManageUsers: true,
    },
    updated_by: 'system',
  },
  {
    email: 'atiqurrahman1913@gmail.com',
    name: 'Atiqur Rahman (Manager)',
    role: 'manager',
    pass_salt: 'mgl_mgr_2026_salt_4c8b',
    pass_hash:
      'ab2eb1be4644ae2b879a31c3e34f5c7d214350831e33ee310d555f50ba9f66680d4db9ec7107992f137a37fcd6e02afecbae38c6f59b3ef50f69d22c0717d726',
    active: true,
    permissions: {
      canDelete: true,
      canViewReports: true,
      canManageSettings: false,
      canRestoreDeleted: false,
      canManageUsers: false,
    },
    updated_by: 'system',
  },
  {
    email: 'boss',
    name: 'Boss (বস)',
    role: 'manager',
    pass_salt: 'mgl_boss_2026_salt_7e2d',
    pass_hash:
      'bbb85d540aefa01a46f7b16a08603a7403c3918c74c9daa3c8ed221cd8ec82ffedf312c766bf21dc11e19e75710f8bd035077ff707945f244ade36c080ec1cda',
    active: true,
    permissions: {
      canDelete: true,
      canViewReports: true,
      canManageSettings: false,
      canRestoreDeleted: false,
      canManageUsers: false,
    },
    updated_by: 'system',
  },
];

function verifyBearer(
  authHeader: string | string[] | undefined,
  secret: string
): SessionPayload | null {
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
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (parsed.tokenKind === 'worker') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface VercelReq {
  headers: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  const secret =
    (process.env.SESSION_SECRET || process.env.SUPABASE_JWT_SECRET || '').trim() ||
    crypto.randomBytes(32).toString('hex');
  const user = verifyBearer(req.headers?.authorization, secret);
  if (!user) {
    res.status(401).json({ error: 'লগইন প্রয়োজন।' });
    return;
  }
  if (user.role !== 'super_admin' && !user.permissions?.canManageUsers) {
    res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন ইউজার তালিকা দেখতে পারবেন।' });
    return;
  }

  const supaUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  if (supaUrl && serviceKey) {
    const supabase = createClient(supaUrl, serviceKey, { auth: { persistSession: false } });
    const { data, error } = await supabase
      .from('erp_accounts')
      .select('email, name, role, active, permissions, pass_hash')
      .order('updated_at', { ascending: true });

    if (!error) {
      let rows = data ?? [];
      if (rows.length === 0) {
        await supabase.from('erp_accounts').upsert(DEFAULT_SEED_ROWS, { onConflict: 'email' });
        rows = DEFAULT_SEED_ROWS;
      } else if (!rows.some((r) => r.email === 'boss')) {
        const { count: delCount } = await supabase
          .from('audit_logs')
          .select('id', { count: 'exact', head: true })
          .eq('action', 'DELETE_ERP_USER')
          .eq('detail', 'boss');
        if ((delCount ?? 0) === 0) {
          const bossSeed = DEFAULT_SEED_ROWS.find((r) => r.email === 'boss');
          if (bossSeed) {
            await supabase.from('erp_accounts').upsert(bossSeed, { onConflict: 'email' });
            rows = [...rows, bossSeed];
          }
        }
      }
      res.status(200).json({
        accounts: rows.map((a) => ({
          email: a.email,
          name: a.name,
          role: a.role,
          active: a.active,
          permissions: a.permissions,
          hasPasscode: Boolean(a.pass_hash),
        })),
      });
      return;
    }
  }

  res.status(200).json({
    accounts: DEFAULT_SEED_ROWS.map((a) => ({
      email: a.email,
      name: a.name,
      role: a.role,
      active: a.active,
      permissions: a.permissions,
      hasPasscode: true,
    })),
  });
}
