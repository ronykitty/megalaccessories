import { accountsStore, extractBearerUser } from '../../lib/authServer';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (body: unknown) => void;
}

export default function handler(req: VercelReq, res: VercelRes) {
  const user = extractBearerUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: 'লগইন প্রয়োজন।' });
    return;
  }
  if (user.role !== 'super_admin') {
    res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন ইউজার তালিকা দেখতে পারবেন।' });
    return;
  }

  res.status(200).json({
    accounts: Array.from(accountsStore.values()).map((a) => ({
      email: a.email,
      name: a.name,
      role: a.role,
      active: a.active,
      hasPasscode: Boolean(a.passHash),
    })),
  });
}
