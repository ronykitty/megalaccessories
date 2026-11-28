import crypto from 'node:crypto';

interface VercelReq {
  headers: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

interface WorkerPayload {
  tokenKind: string;
  userId: string;
  workerType: 'staff' | 'van_driver';
  workerId: string;
  displayName: string;
  exp: number;
}

function verifyWorkerToken(authHeader: string | string[] | undefined, secret: string): WorkerPayload | null {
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
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as WorkerPayload;
    if (parsed.tokenKind !== 'worker') return null;
    if (Date.now() > parsed.exp) return null;
    if (parsed.workerType !== 'staff' && parsed.workerType !== 'van_driver') return null;
    if (!parsed.workerId || !parsed.userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function handler(req: VercelReq, res: VercelRes) {
  const secret = (process.env.SESSION_SECRET || process.env.SUPABASE_JWT_SECRET || '').trim();
  if (!secret) {
    res.status(503).json({ error: 'SESSION_SECRET এনভায়রনমেন্ট ভেরিয়েবল কনফিগার করা নেই।' });
    return;
  }

  const worker = verifyWorkerToken(req.headers?.authorization, secret);
  if (!worker) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }

  res.status(200).json({
    valid: true,
    worker: {
      userId: worker.userId,
      workerType: worker.workerType,
      workerId: worker.workerId,
      name: worker.displayName,
      displayName: worker.displayName,
    },
  });
}
