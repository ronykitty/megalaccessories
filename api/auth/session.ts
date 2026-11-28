import crypto from 'node:crypto';

const SESSION_SECRET =
  (process.env.SESSION_SECRET || process.env.SUPABASE_JWT_SECRET || '').trim() ||
  crypto.randomBytes(32).toString('hex');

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
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload & {
      tokenKind?: string;
    };
    if (parsed.tokenKind === 'worker') return null;
    if (Date.now() > parsed.exp) return null;
    if (parsed.role !== 'super_admin' && parsed.role !== 'manager' && parsed.role !== 'staff') {
      return null;
    }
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

export default function handler(req: VercelReq, res: VercelRes) {
  const user = verifyBearer(req.headers?.authorization);
  if (!user) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }
  res.status(200).json({ valid: true, user });
}
