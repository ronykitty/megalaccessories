import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const SUPER_ADMIN_EMAIL = 'burhanuddinrony@gmail.com';
const DEFAULT_MANAGER_EMAIL = 'atiqurrahman1913@gmail.com';
const DEFAULT_BOSS_USERNAME = 'boss';

interface StoredHash {
  salt: string;
  hash: string;
}

interface UserPermissions {
  canDelete: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canRestoreDeleted: boolean;
  canManageUsers: boolean;
}

interface AccountSeed {
  email: string;
  name: string;
  role: 'super_admin' | 'manager' | 'staff';
  passHash: StoredHash;
  permissions: UserPermissions;
}

const DEFAULT_PERMS: Record<'super_admin' | 'manager' | 'staff', UserPermissions> = {
  super_admin: {
    canDelete: true,
    canViewReports: true,
    canManageSettings: true,
    canRestoreDeleted: true,
    canManageUsers: true,
  },
  manager: {
    canDelete: true,
    canViewReports: true,
    canManageSettings: false,
    canRestoreDeleted: false,
    canManageUsers: false,
  },
  staff: {
    canDelete: false,
    canViewReports: false,
    canManageSettings: false,
    canRestoreDeleted: false,
    canManageUsers: false,
  },
};

const SEED_ACCOUNTS: Record<string, AccountSeed> = {
  [SUPER_ADMIN_EMAIL]: {
    email: SUPER_ADMIN_EMAIL,
    name: 'Burhan Uddin Rony (Owner)',
    role: 'super_admin',
    passHash: {
      salt: 'mgl_owner_2026_salt_9f3a',
      hash: 'c3439bf38276f05e3f3b9bd8f9f52856257c510c25da053753cc434c59e310640c09827e7c17433d9acc9310bd4cc99ba48b5f683aaf169264b438e96f458a30',
    },
    permissions: DEFAULT_PERMS.super_admin,
  },
  [DEFAULT_MANAGER_EMAIL]: {
    email: DEFAULT_MANAGER_EMAIL,
    name: 'Atiqur Rahman (Manager)',
    role: 'manager',
    passHash: {
      salt: 'mgl_mgr_2026_salt_4c8b',
      hash: 'ab2eb1be4644ae2b879a31c3e34f5c7d214350831e33ee310d555f50ba9f66680d4db9ec7107992f137a37fcd6e02afecbae38c6f59b3ef50f69d22c0717d726',
    },
    permissions: DEFAULT_PERMS.manager,
  },
  [DEFAULT_BOSS_USERNAME]: {
    email: DEFAULT_BOSS_USERNAME,
    name: 'Boss (বস)',
    role: 'manager',
    passHash: {
      salt: 'mgl_boss_2026_salt_7e2d',
      hash: 'bbb85d540aefa01a46f7b16a08603a7403c3918c74c9daa3c8ed221cd8ec82ffedf312c766bf21dc11e19e75710f8bd035077ff707945f244ade36c080ec1cda',
    },
    permissions: DEFAULT_PERMS.manager,
  },
};

function verifyPasscodeHash(passcode: string, stored: StoredHash): boolean {
  const derived = crypto.scryptSync(passcode, stored.salt, 64);
  const target = Buffer.from(stored.hash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function signToken(
  payload: {
    email: string;
    role: 'super_admin' | 'manager' | 'staff';
    name: string;
    permissions: UserPermissions;
    exp: number;
  },
  secret: string
): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

interface VercelReq {
  method?: string;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default async function handler(req: VercelReq, res: VercelRes) {
  try {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

    const secret =
      (process.env.SESSION_SECRET || process.env.SUPABASE_JWT_SECRET || '').trim() ||
      crypto.randomBytes(32).toString('hex');

    let parsedBody: Record<string, unknown> = {};
    if (typeof req.body === 'string') {
      try {
        parsedBody = JSON.parse(req.body) as Record<string, unknown>;
      } catch {
        parsedBody = {};
      }
    } else if (req.body && typeof req.body === 'object') {
      parsedBody = req.body as Record<string, unknown>;
    }

    const email = parsedBody.email;
    const passcode = parsedBody.passcode;

    if (typeof email !== 'string' || !email.trim()) {
      res.status(400).json({ error: 'ইমেইল বা ইউজার নাম দিন।' });
      return;
    }
    if (typeof passcode !== 'string' || !passcode.trim()) {
      res.status(400).json({ error: 'পাসওয়ার্ড দিন।' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const input = passcode.trim();

    let resolved: {
      email: string;
      name: string;
      role: 'super_admin' | 'manager' | 'staff';
      passHash: StoredHash;
      active: boolean;
      permissions: UserPermissions;
    } | null = null;

    const supaUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
    const serviceKey = (
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      ''
    ).trim();

    let dbHasRows = false;
    if (supaUrl && serviceKey) {
      const supabase = createClient(supaUrl, serviceKey, { auth: { persistSession: false } });
      const { data: row, error: rowErr } = await supabase
        .from('erp_accounts')
        .select('email, name, role, pass_salt, pass_hash, active, permissions')
        .eq('email', cleanEmail)
        .maybeSingle();

      if (!rowErr && row) {
        dbHasRows = true;
        const r: 'super_admin' | 'manager' | 'staff' =
          row.role === 'super_admin' || row.role === 'manager' || row.role === 'staff'
            ? row.role
            : 'staff';
        resolved = {
          email: row.email,
          name: row.name || row.email,
          role: cleanEmail === SUPER_ADMIN_EMAIL ? 'super_admin' : r,
          passHash: { salt: row.pass_salt, hash: row.pass_hash },
          active: cleanEmail === SUPER_ADMIN_EMAIL ? true : Boolean(row.active),
          permissions:
            cleanEmail === SUPER_ADMIN_EMAIL
              ? DEFAULT_PERMS.super_admin
              : ((row.permissions as UserPermissions) ?? DEFAULT_PERMS[r]),
        };
      } else if (!rowErr) {
        const { count } = await supabase
          .from('erp_accounts')
          .select('email', { count: 'exact', head: true });
        dbHasRows = (count ?? 0) > 0;
      }
    }

    // Fallback to seed accounts if DB isn't seeded yet, always allow Super Admin seed,
    // and ensure 'boss' is auto-seeded once even when erp_accounts already had initial rows
    if (!resolved) {
      const seed = SEED_ACCOUNTS[cleanEmail];
      if (seed && (!dbHasRows || cleanEmail === SUPER_ADMIN_EMAIL)) {
        resolved = { ...seed, active: true };
      } else if (seed && cleanEmail === DEFAULT_BOSS_USERNAME) {
        let wasDeleted = false;
        if (supaUrl && serviceKey) {
          const supabase = createClient(supaUrl, serviceKey, { auth: { persistSession: false } });
          const { count: delCount } = await supabase
            .from('audit_logs')
            .select('id', { count: 'exact', head: true })
            .eq('action', 'DELETE_ERP_USER')
            .eq('detail', DEFAULT_BOSS_USERNAME);
          wasDeleted = (delCount ?? 0) > 0;
          if (!wasDeleted) {
            await supabase.from('erp_accounts').upsert(
              {
                email: seed.email,
                name: seed.name,
                role: seed.role,
                pass_salt: seed.passHash.salt,
                pass_hash: seed.passHash.hash,
                active: true,
                permissions: seed.permissions,
                updated_by: 'system',
              },
              { onConflict: 'email' }
            );
          }
        }
        if (!wasDeleted) {
          resolved = { ...seed, active: true };
        }
      }
    }

    if (!resolved || !resolved.active || !verifyPasscodeHash(input, resolved.passHash)) {
      res.status(401).json({ error: 'ভুল ইউজার নাম/ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' });
      return;
    }

    const user = {
      email: resolved.email,
      role: resolved.role,
      name: resolved.name,
      permissions: resolved.permissions,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    };

    res.status(200).json({
      token: signToken(user, secret),
      user: {
        email: user.email,
        role: user.role,
        name: user.name,
        permissions: user.permissions,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Login error';
    res.status(500).json({ error: `লগইন ত্রুটি: ${msg}` });
  }
}
