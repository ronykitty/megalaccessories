import { authenticateCredentials } from '../../lib/authServer';

interface VercelReq {
  method?: string;
  body?: { email?: unknown; passcode?: unknown };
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

  const { email, passcode } = req.body ?? {};
  const result = authenticateCredentials(email, passcode);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }

  res.status(200).json({ token: result.token, user: result.user });
}
