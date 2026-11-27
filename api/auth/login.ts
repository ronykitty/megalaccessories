import crypto from 'node:crypto';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SUPER_ADMIN_EMAIL = 'burhanuddinrony@gmail.com';
const DEFAULT_MANAGER_EMAIL = 'atiqurrahman1913@gmail.com';

interface StoredHash {
  salt: string;
  hash: string;
}

interface AccountSeed {
  email: string;
  name: string;
  role: 'super_admin' | 'manager' | 'staff';
  passHash: StoredHash;
}

const ACCOUNTS: Record<string, AccountSeed> = {
  [SUPER_ADMIN_EMAIL]: {
    email: SUPER_ADMIN_EMAIL,
    name: 'Burhan Uddin Rony (Owner)',
    role: 'super_admin',
    passHash: {
      salt: 'mgl_owner_2026_salt_9f3a',
      hash: 'c3439bf38276f05e3f3b9bd8f9f52856257c510c25da053753cc434c59e310640c09827e7c17433d9acc9310bd4cc99ba48b5f683aaf169264b438e96f458a30',
    },
  },
  [DEFAULT_MANAGER_EMAIL]: {
    email: DEFAULT_MANAGER_EMAIL,
    name: 'Atiqur Rahman (Manager)',
    role: 'manager',
    passHash: {
      salt: 'mgl_mgr_2026_salt_4c8b',
      hash: 'ab2eb1be4644ae2b879a31c3e34f5c7d214350831e33ee310d555f50ba9f66680d4db9ec7107992f137a37fcd6e02afecbae38c6f59b3ef50f69d22c0717d726',
    },
  },
};

function verifyPasscodeHash(passcode: string, stored: StoredHash): boolean {
  const derived = crypto.scryptSync(passcode, stored.salt, 64);
  const target = Buffer.from(stored.hash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function signToken(payload: {
  email: string;
  role: 'super_admin' | 'manager' | 'staff';
  name: string;
  exp: number;
}): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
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

export default function handler(req: VercelReq, res: VercelRes) {
  try {
    if (req.method !== 'POST') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }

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
      res.status(400).json({ error: 'ইমেইল ঠিকানা দিন।' });
      return;
    }
    if (typeof passcode !== 'string' || !passcode.trim()) {
      res.status(400).json({ error: 'পাসওয়ার্ড দিন।' });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const input = passcode.trim();
    const record = ACCOUNTS[cleanEmail];

    if (!record || !verifyPasscodeHash(input, record.passHash)) {
      res.status(401).json({ error: 'ভুল ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' });
      return;
    }

    const permissions =
      record.role === 'super_admin'
        ? {
            canDelete: true,
            canViewReports: true,
            canManageSettings: true,
            canRestoreDeleted: true,
            canManageUsers: true,
          }
        : record.role === 'manager'
          ? {
              canDelete: true,
              canViewReports: true,
              canManageSettings: false,
              canRestoreDeleted: false,
              canManageUsers: false,
            }
          : {
              canDelete: false,
              canViewReports: false,
              canManageSettings: false,
              canRestoreDeleted: false,
              canManageUsers: false,
            };

    const user = {
      email: record.email,
      role: record.role,
      name: record.name,
      permissions,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    };

    res.status(200).json({
      token: signToken(user),
      user: { email: user.email, role: user.role, name: user.name, permissions },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Login error';
    res.status(500).json({ error: `লগইন ত্রুটি: ${msg}` });
  }
}
