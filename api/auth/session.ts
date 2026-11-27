import { extractBearerUser } from '../../lib/authServer';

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
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }
  res.status(200).json({ valid: true, user });
}
