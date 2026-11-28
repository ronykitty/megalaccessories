import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const SUPER_ADMIN_EMAIL = 'burhanuddinrony@gmail.com';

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

function defaultPermissionsForRole(role: 'super_admin' | 'manager' | 'staff'): UserPermissions {
  if (role === 'super_admin') {
    return {
      canDelete: true,
      canViewReports: true,
      canManageSettings: true,
      canRestoreDeleted: true,
      canManageUsers: true,
    };
  }
  if (role === 'manager') {
    return {
      canDelete: true,
      canViewReports: true,
      canManageSettings: false,
      canRestoreDeleted: false,
      canManageUsers: false,
    };
  }
  return {
    canDelete: false,
    canViewReports: false,
    canManageSettings: false,
    canRestoreDeleted: false,
    canManageUsers: false,
  };
}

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
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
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

  const user = verifyBearer(req.headers?.authorization, secret);
  if (!user) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }
  if (user.role !== 'super_admin' && !user.permissions?.canManageUsers) {
    res.status(403).json({
      error: 'শুধুমাত্র মূল অ্যাডমিন (burhanuddinrony@gmail.com) ইউজার এক্সেস পরিবর্তন করতে পারবেন।',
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

  const { action, email, name, role, passcode, active, permissions } = body;
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (cleanEmail.length < 2 || /\s/.test(cleanEmail)) {
    res.status(400).json({ error: 'সঠিক ইউজার নাম বা ইমেইল দিন (স্পেস ছাড়া কমপক্ষে ২ অক্ষর)।' });
    return;
  }

  const supabase = createClient(supaUrl, serviceKey, { auth: { persistSession: false } });

  // Ensure default seed rows exist on first write so deleting/revoking manager/boss works cleanly
  const { count } = await supabase
    .from('erp_accounts')
    .select('email', { count: 'exact', head: true });
  if ((count ?? 0) === 0) {
    await supabase.from('erp_accounts').upsert(DEFAULT_SEED_ROWS, { onConflict: 'email' });
  }

  if (action === 'delete') {
    if (cleanEmail === SUPER_ADMIN_EMAIL) {
      res.status(400).json({ error: 'মূল সুপার অ্যাডমিন অ্যাকাউন্ট মুছে ফেলা যাবে না।' });
      return;
    }
    const { error: delErr } = await supabase
      .from('erp_accounts')
      .delete()
      .eq('email', cleanEmail);
    if (delErr) {
      res.status(500).json({ error: `ডাটাবেজ ত্রুটি: ${delErr.message}` });
      return;
    }
    await supabase.from('audit_logs').insert({
      actor_role: user.role,
      actor_name: user.email,
      action: 'DELETE_ERP_USER',
      detail: cleanEmail,
    });
  } else {
    const { data: existing, error: findErr } = await supabase
      .from('erp_accounts')
      .select('email, name, role, pass_salt, pass_hash, active, permissions')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (findErr) {
      res.status(500).json({ error: `ডাটাবেজ ত্রুটি (নতুন SQL রান করুন): ${findErr.message}` });
      return;
    }

    const validRole: 'super_admin' | 'manager' | 'staff' =
      role === 'super_admin' || role === 'manager' || role === 'staff' ? role : 'staff';

    let passSalt = existing?.pass_salt ?? '';
    let passHash = existing?.pass_hash ?? '';
    const cleanPass = typeof passcode === 'string' ? passcode.trim() : '';
    if (cleanPass) {
      if (cleanPass.length < 4) {
        res.status(400).json({ error: 'পাসকোড কমপক্ষে ৪ অক্ষরের হতে হবে।' });
        return;
      }
      passSalt = crypto.randomBytes(16).toString('hex');
      passHash = crypto.scryptSync(cleanPass, passSalt, 64).toString('hex');
    }

    if (!passSalt || !passHash) {
      res.status(400).json({ error: 'নতুন ইউজারের জন্য কমপক্ষে ৪ অক্ষরের পাসকোড দিন।' });
      return;
    }

    const nextPermissions: UserPermissions =
      cleanEmail === SUPER_ADMIN_EMAIL
        ? defaultPermissionsForRole('super_admin')
        : permissions && typeof permissions === 'object'
          ? {
              canDelete: Boolean((permissions as UserPermissions).canDelete),
              canViewReports: Boolean((permissions as UserPermissions).canViewReports),
              canManageSettings: Boolean((permissions as UserPermissions).canManageSettings),
              canRestoreDeleted: Boolean((permissions as UserPermissions).canRestoreDeleted),
              canManageUsers: Boolean((permissions as UserPermissions).canManageUsers),
            }
          : ((existing?.permissions as UserPermissions) ?? defaultPermissionsForRole(validRole));

    const { error: upsertErr } = await supabase.from('erp_accounts').upsert(
      {
        email: cleanEmail,
        name:
          typeof name === 'string' && name.trim()
            ? name.trim()
            : existing?.name ?? cleanEmail.split('@')[0],
        role: cleanEmail === SUPER_ADMIN_EMAIL ? 'super_admin' : validRole,
        pass_salt: passSalt,
        pass_hash: passHash,
        active:
          cleanEmail === SUPER_ADMIN_EMAIL
            ? true
            : typeof active === 'boolean'
              ? active
              : (existing?.active ?? true),
        permissions: nextPermissions,
        updated_at: new Date().toISOString(),
        updated_by: user.email,
      },
      { onConflict: 'email' }
    );

    if (upsertErr) {
      res.status(500).json({ error: `ডাটাবেজ ত্রুটি: ${upsertErr.message}` });
      return;
    }
  }

  const { data: rows, error: listErr } = await supabase
    .from('erp_accounts')
    .select('email, name, role, active, permissions, pass_hash')
    .order('updated_at', { ascending: true });

  if (listErr) {
    res.status(500).json({ error: `ডাটাবেজ ত্রুটি: ${listErr.message}` });
    return;
  }

  res.status(200).json({
    ok: true,
    accounts: (rows ?? []).map((a) => ({
      email: a.email,
      name: a.name,
      role: a.role,
      active: a.active,
      permissions: a.permissions,
      hasPasscode: Boolean(a.pass_hash),
    })),
  });
}
