import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import {
  accountsStore,
  authenticateCredentials,
  authenticateWorkerCredentials,
  extractBearerUser,
  extractBearerWorker,
  hashPasscode,
  listWorkerAccounts,
  saveAccountsStore,
  SUPER_ADMIN_EMAIL,
  upsertWorkerAccount,
  type SessionPayload,
} from './lib/authServer.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface AuthenticatedRequest extends Request {
  user?: SessionPayload;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const payload = extractBearerUser(req.headers.authorization);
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

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/public-config', (_req: Request, res: Response) => {
    const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const supabaseAnonKey = (
      process.env.VITE_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      ''
    ).trim();
    res.json({ supabaseUrl, supabaseAnonKey });
  });

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    res.json({ configured: true });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, passcode } = req.body ?? {};
    const result = authenticateCredentials(email, passcode);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, user: result.user });
  });

  app.get('/api/auth/session', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ valid: true, user: req.user });
  });

  app.get('/api/auth/accounts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.role !== 'super_admin' && !req.user?.permissions?.canManageUsers) {
      res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন ইউজার তালিকা দেখতে পারবেন।' });
      return;
    }
    res.json({
      accounts: Array.from(accountsStore.values()).map((a) => ({
        email: a.email,
        name: a.name,
        role: a.role,
        active: a.active,
        permissions: a.permissions,
        hasPasscode: Boolean(a.passHash),
      })),
    });
  });

  app.post('/api/auth/manage-account', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.user?.role !== 'super_admin' && !req.user?.permissions?.canManageUsers) {
      res.status(403).json({ error: 'শুধুমাত্র মূল অ্যাডমিন (burhanuddinrony@gmail.com) ইউজার এক্সেস পরিবর্তন করতে পারবেন।' });
      return;
    }
    const { action, email, name, role, passcode, active, permissions } = req.body ?? {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (cleanEmail.length < 2 || /\s/.test(cleanEmail)) {
      res.status(400).json({ error: 'সঠিক ইউজার নাম বা ইমেইল দিন (স্পেস ছাড়া কমপক্ষে ২ অক্ষর)।' });
      return;
    }

    if (action === 'delete') {
      if (cleanEmail === SUPER_ADMIN_EMAIL) {
        res.status(400).json({ error: 'মূল সুপার অ্যাডমিন অ্যাকাউন্ট মুছে ফেলা যাবে না।' });
        return;
      }
      accountsStore.delete(cleanEmail);
      saveAccountsStore();
      res.json({
        ok: true,
        accounts: Array.from(accountsStore.values()).map((a) => ({
          email: a.email,
          name: a.name,
          role: a.role,
          active: a.active,
          permissions: a.permissions,
          hasPasscode: Boolean(a.passHash),
        })),
      });
      return;
    }

    const existing = accountsStore.get(cleanEmail);
    const validRole = role === 'super_admin' || role === 'manager' || role === 'staff' ? role : 'staff';

    let nextHash = existing?.passHash ?? null;
    if (typeof passcode === 'string' && passcode.trim().length > 0) {
      if (passcode.trim().length < 4) {
        res.status(400).json({ error: 'পাসকোড কমপক্ষে ৪ অক্ষরের হতে হবে।' });
        return;
      }
      nextHash = hashPasscode(passcode.trim());
    }

    if (!nextHash && cleanEmail !== SUPER_ADMIN_EMAIL) {
      res.status(400).json({ error: 'নতুন ইউজারের জন্য কমপক্ষে ৪ অক্ষরের পাসকোড দিন।' });
      return;
    }

    const basePerms = existing?.permissions ?? {
      canDelete: validRole !== 'staff',
      canViewReports: validRole !== 'staff',
      canManageSettings: validRole === 'super_admin',
      canRestoreDeleted: validRole === 'super_admin',
      canManageUsers: validRole === 'super_admin',
    };
    const nextPermissions =
      cleanEmail === SUPER_ADMIN_EMAIL
        ? {
            canDelete: true,
            canViewReports: true,
            canManageSettings: true,
            canRestoreDeleted: true,
            canManageUsers: true,
          }
        : permissions && typeof permissions === 'object'
          ? {
              canDelete: Boolean(permissions.canDelete),
              canViewReports: Boolean(permissions.canViewReports),
              canManageSettings: Boolean(permissions.canManageSettings),
              canRestoreDeleted: Boolean(permissions.canRestoreDeleted),
              canManageUsers: Boolean(permissions.canManageUsers),
            }
          : basePerms;

    accountsStore.set(cleanEmail, {
      email: cleanEmail,
      name: typeof name === 'string' && name.trim() ? name.trim() : existing?.name ?? cleanEmail.split('@')[0],
      role: cleanEmail === SUPER_ADMIN_EMAIL ? 'super_admin' : validRole,
      passHash: nextHash,
      active: cleanEmail === SUPER_ADMIN_EMAIL ? true : (typeof active === 'boolean' ? active : (existing?.active ?? true)),
      permissions: nextPermissions,
    });
    saveAccountsStore();

    res.json({
      ok: true,
      accounts: Array.from(accountsStore.values()).map((a) => ({
        email: a.email,
        name: a.name,
        role: a.role,
        active: a.active,
        permissions: a.permissions,
        hasPasscode: Boolean(a.passHash),
      })),
    });
  });

  // ---------- Staff & Van Driver Portal Auth Routes ----------
  app.post('/api/worker/login', (req: Request, res: Response) => {
    const { userId, password } = req.body ?? {};
    const result = authenticateWorkerCredentials(userId, password);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, worker: result.worker });
  });

  app.get('/api/worker/session', (req: Request, res: Response) => {
    const worker = extractBearerWorker(req.headers.authorization);
    if (!worker) {
      res.status(401).json({ error: 'সেশন মেয়াদোত্তীর্ণ। অনুগ্রহ করে পুনরায় লগইন করুন।' });
      return;
    }
    res.json({
      valid: true,
      worker: {
        userId: worker.userId,
        workerType: worker.workerType,
        workerId: worker.workerId,
        name: worker.displayName,
        displayName: worker.displayName,
      },
    });
  });

  app.get('/api/worker/accounts', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const canManage =
      req.user?.role === 'super_admin' ||
      req.user?.role === 'manager' ||
      req.user?.permissions?.canManageUsers;
    if (!canManage) {
      res.status(403).json({ error: 'শুধুমাত্র সুপার অ্যাডমিন বা ম্যানেজার স্টাফ ও ভ্যান ড্রাইভারের লগইন আইডি দেখতে পারবেন।' });
      return;
    }
    res.json({ accounts: listWorkerAccounts() });
  });

  app.post('/api/worker/manage-account', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const canManage =
      req.user?.role === 'super_admin' ||
      req.user?.role === 'manager' ||
      req.user?.permissions?.canManageUsers;
    if (!canManage) {
      res.status(403).json({ error: 'শুধুমাত্র সুপার অ্যাডমিন বা ম্যানেজার স্টাফ/ড্রাইভারের লগইন আইডি ও পাসওয়ার্ড সেট করতে পারবেন।' });
      return;
    }
    const { workerType, workerId, name, displayName, userId, password, active } = req.body ?? {};
    if (workerType !== 'staff' && workerType !== 'van_driver') {
      res.status(400).json({ error: 'workerType অবশ্যই staff অথবা van_driver হতে হবে।' });
      return;
    }
    if (typeof workerId !== 'string' || !workerId.trim()) {
      res.status(400).json({ error: 'স্টাফ বা ড্রাইভার নির্বাচন করুন।' });
      return;
    }
    if (typeof userId !== 'string' || !userId.trim()) {
      res.status(400).json({ error: 'ইউজার আইডি দিন।' });
      return;
    }

    const resolvedName =
      typeof name === 'string' && name.trim()
        ? name
        : typeof displayName === 'string'
          ? displayName
          : '';

    const result = upsertWorkerAccount({
      workerType,
      workerId: workerId.trim(),
      displayName: resolvedName,
      userId,
      password: typeof password === 'string' ? password : undefined,
      active: typeof active === 'boolean' ? active : undefined,
      updatedBy: req.user?.email ?? 'admin',
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json({ ok: true, account: result.account, accounts: result.accounts });
  });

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
