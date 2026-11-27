import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const SUPER_ADMIN_EMAIL = 'burhanuddinrony@gmail.com';
const DEFAULT_MANAGER_EMAIL = 'atiqurrahman1913@gmail.com';

interface StoredHash {
  salt: string;
  hash: string;
}

interface AccountRecord {
  email: string;
  name: string;
  role: 'super_admin' | 'manager' | 'staff';
  passHash: StoredHash | null;
  active: boolean;
}

const accountsStore: Map<string, AccountRecord> = new Map([
  [
    SUPER_ADMIN_EMAIL,
    {
      email: SUPER_ADMIN_EMAIL,
      name: 'Burhan Uddin Rony (Owner)',
      role: 'super_admin',
      passHash: {
        salt: 'mgl_owner_2026_salt_9f3a',
        hash: 'c3439bf38276f05e3f3b9bd8f9f52856257c510c25da053753cc434c59e310640c09827e7c17433d9acc9310bd4cc99ba48b5f683aaf169264b438e96f458a30',
      },
      active: true,
    },
  ],
  [
    DEFAULT_MANAGER_EMAIL,
    {
      email: DEFAULT_MANAGER_EMAIL,
      name: 'Atiqur Rahman (Manager)',
      role: 'manager',
      passHash: {
        salt: 'mgl_mgr_2026_salt_4c8b',
        hash: 'ab2eb1be4644ae2b879a31c3e34f5c7d214350831e33ee310d555f50ba9f66680d4db9ec7107992f137a37fcd6e02afecbae38c6f59b3ef50f69d22c0717d726',
      },
      active: true,
    },
  ],
]);

function hashPasscode(passcode: string): StoredHash {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPasscodeHash(passcode: string, stored: StoredHash): boolean {
  const derived = crypto.scryptSync(passcode, stored.salt, 64);
  const target = Buffer.from(stored.hash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function verifyEnvPasscode(input: string, envValue: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envValue, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

interface SessionPayload {
  email: string;
  role: 'super_admin' | 'manager' | 'staff';
  name: string;
  exp: number;
}

function signToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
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
    if (parsed.role !== 'super_admin' && parsed.role !== 'manager' && parsed.role !== 'staff') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'লগইন প্রয়োজন (Authentication required).' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
    return;
  }
  req.user = payload;
  next();
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Public auth status check (no account emails exposed)
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json({ configured: true });
  });

  // Email + Password Login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, passcode } = req.body ?? {};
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
    const record = accountsStore.get(cleanEmail);

    if (!record || !record.active) {
      res.status(401).json({ error: 'ভুল ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' });
      return;
    }

    let valid = false;
    if (record.passHash) {
      valid = verifyPasscodeHash(input, record.passHash);
    } else if (cleanEmail === SUPER_ADMIN_EMAIL && process.env.OWNER_PASSCODE?.trim()) {
      valid = verifyEnvPasscode(input, process.env.OWNER_PASSCODE.trim());
    } else if (cleanEmail === DEFAULT_MANAGER_EMAIL && process.env.MANAGER_PASSCODE?.trim()) {
      valid = verifyEnvPasscode(input, process.env.MANAGER_PASSCODE.trim());
    }

    if (!valid) {
      res.status(401).json({ error: 'ভুল ইমেইল অথবা পাসওয়ার্ড। অনুগ্রহ করে আবার চেষ্টা করুন।' });
      return;
    }

    const user: SessionPayload = {
      email: record.email,
      role: record.role,
      name: record.name,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    };
    res.json({ token: signToken(user), user: { email: user.email, role: user.role, name: user.name } });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ valid: true, user: req.user });
  });

  // Super Admin only: List team accounts
  app.get('/api/auth/accounts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.role !== 'super_admin') {
      res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন ইউজার তালিকা দেখতে পারবেন।' });
      return;
    }
    res.json({
      accounts: Array.from(accountsStore.values()).map((a) => ({
        email: a.email,
        name: a.name,
        role: a.role,
        active: a.active,
        hasPasscode: Boolean(a.passHash),
      })),
    });
  });

  // Super Admin only: Add/Update user access (Full Super Admin, Manager, or Staff)
  app.post('/api/auth/manage-account', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.role !== 'super_admin') {
      res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন (burhanuddinrony@gmail.com) ইউজার এক্সেস পরিবর্তন করতে পারবেন।' });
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

    res.json({
      ok: true,
      accounts: Array.from(accountsStore.values()).map((a) => ({
        email: a.email,
        name: a.name,
        role: a.role,
        active: a.active,
        hasPasscode: Boolean(a.passHash),
      })),
    });
  });

  // AI Supplier Memo / Invoice Photo Scanner
  app.post('/api/ai/scan-invoice', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { imageBase64, mimeType, catalogSummary } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
        res.status(400).json({ error: 'Invoice image data is required.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      const safeMime = typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';

      const catalogList = Array.isArray(catalogSummary)
        ? catalogSummary.slice(0, 60).map((p: { sku?: string; name?: string; unitType?: string }) => `${p.sku}: ${p.name} (${p.unitType})`).join('\n')
        : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: cleanBase64,
              },
            },
            {
              text: `Read this Bangladeshi supplier memo / chalan / raw material invoice (English or Bengali). Extract supplier name, invoice number, paid amount in BDT, and line items with quantity, unit cost in BDT, and unit type. Match to catalog SKUs if applicable:\n${catalogList}`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              supplierName: { type: Type.STRING },
              invoiceNo: { type: Type.STRING },
              paidAmount: { type: Type.NUMBER },
              notes: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    matchedSku: { type: Type.STRING },
                    itemName: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    unitCost: { type: Type.NUMBER },
                    unitType: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to scan invoice.';
      res.status(500).json({ error: message });
    }
  });

  // AI Inbox Order Extractor
  app.post('/api/ai/extract-order', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { messageText, catalogSummary } = req.body ?? {};
      if (typeof messageText !== 'string' || !messageText.trim()) {
        res.status(400).json({ error: 'Customer message text is required.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
        return;
      }

      const catalogList = Array.isArray(catalogSummary)
        ? catalogSummary
            .slice(0, 80)
            .map(
              (p: { sku?: string; name?: string; size?: string; colors?: string[]; unitType?: string }) =>
                `${p.sku} | ${p.name} | Size: ${p.size || ''} | Colors: ${(p.colors || []).join(', ')} | Unit: ${p.unitType || 'Piece'}`
            )
            .join('\n')
        : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Parse this Bangladeshi customer Facebook/WhatsApp order message for Megal Accessories (auto battery casings & plastic trays, Bangla/Banglish/English). Extract customer name, Bangladesh phone (01XXXXXXXXX), delivery address, deliveryZone ('inside_dhaka' | 'outside_dhaka' | 'transport'), notes, and items matched to catalog SKUs.\n\nCatalog:\n${catalogList}\n\nCustomer Message:\n${messageText}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              customerName: { type: Type.STRING },
              phone: { type: Type.STRING },
              address: { type: Type.STRING },
              deliveryZone: { type: Type.STRING },
              notes: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    matchedSku: { type: Type.STRING },
                    itemName: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                    unitType: { type: Type.STRING },
                  },
                },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to extract order.';
      res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Megal Accessories ERP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
