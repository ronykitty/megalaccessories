import {
  accountsStore,
  extractBearerUser,
  hashPasscode,
  SUPER_ADMIN_EMAIL,
} from '../../lib/authServer';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: {
    email?: unknown;
    name?: unknown;
    role?: unknown;
    passcode?: unknown;
    active?: unknown;
  };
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

  const user = extractBearerUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: 'লগইন প্রয়োজন।' });
    return;
  }
  if (user.role !== 'super_admin') {
    res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন ইউজার এক্সেস পরিবর্তন করতে পারবেন।' });
    return;
  }

  const { email, name, role, passcode, active } = req.body ?? {};
  if (typeof email !== 'string' || !email.includes('@')) {
    res.status(400).json({ error: 'সঠিক ইমেইল দিন।' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const existing = accountsStore.get(cleanEmail);
  const validRole = role === 'super_admin' || role === 'manager' || role === 'staff' ? role : 'staff';

  let nextHash = existing?.passHash ?? null;
  if (typeof passcode === 'string' && passcode.trim().length >= 4) {
    nextHash = hashPasscode(passcode.trim());
  }

  if (!nextHash && cleanEmail !== SUPER_ADMIN_EMAIL) {
    res.status(400).json({ error: 'নতুন ইউজারের জন্য কমপক্ষে ৪ অক্ষরের পাসকোড দিন।' });
    return;
  }

  accountsStore.set(cleanEmail, {
    email: cleanEmail,
    name: typeof name === 'string' && name.trim() ? name.trim() : existing?.name ?? cleanEmail.split('@')[0],
    role: cleanEmail === SUPER_ADMIN_EMAIL ? 'super_admin' : validRole,
    passHash: nextHash,
    active: typeof active === 'boolean' ? active : true,
  });

  res.status(200).json({
    ok: true,
    accounts: Array.from(accountsStore.values()).map((a) => ({
      email: a.email,
      name: a.name,
      role: a.role,
      active: a.active,
      hasPasscode: Boolean(a.passHash),
    })),
  });
}
