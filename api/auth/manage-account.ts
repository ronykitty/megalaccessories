import crypto from 'node:crypto';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface SessionPayload {
  email: string;
  role: 'super_admin' | 'manager' | 'staff';
  name: string;
  exp: number;
}

function verifyBearer(authHeader: string | string[] | undefined): SessionPayload | null {
  const header = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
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

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const user = verifyBearer(req.headers?.authorization);
  if (!user) {
    res.status(401).json({ error: 'লগইন প্রয়োজন।' });
    return;
  }
  if (user.role !== 'super_admin') {
    res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন ইউজার এক্সেস পরিবর্তন করতে পারবেন।' });
    return;
  }

  res.status(200).json({
    ok: true,
    accounts: [
      {
        email: 'burhanuddinrony@gmail.com',
        name: 'Burhan Uddin Rony (Owner)',
        role: 'super_admin',
        active: true,
        permissions: {
          canDelete: true,
          canViewReports: true,
          canManageSettings: true,
          canRestoreDeleted: true,
          canManageUsers: true,
        },
        hasPasscode: true,
      },
      {
        email: 'atiqurrahman1913@gmail.com',
        name: 'Atiqur Rahman (Manager)',
        role: 'manager',
        active: true,
        permissions: {
          canDelete: true,
          canViewReports: true,
          canManageSettings: false,
          canRestoreDeleted: false,
          canManageUsers: false,
        },
        hasPasscode: true,
      },
    ],
  });
}
