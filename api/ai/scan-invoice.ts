import crypto from 'node:crypto';
import { GoogleGenAI, Type } from '@google/genai';

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function hasValidBearer(authHeader: string | string[] | undefined): boolean {
  const header = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!header || !header.startsWith('Bearer ')) return false;
  const token = header.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as { exp?: number };
    return typeof parsed.exp === 'number' && Date.now() <= parsed.exp;
  } catch {
    return false;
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

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!hasValidBearer(req.headers?.authorization)) {
    res.status(401).json({ error: 'লগইন প্রয়োজন।' });
    return;
  }

  try {
    const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body ?? {}) as {
      imageBase64?: unknown;
      mimeType?: unknown;
      catalogSummary?: unknown;
    };
    const { imageBase64, mimeType, catalogSummary } = body;
    if (typeof imageBase64 !== 'string' || !imageBase64.trim()) {
      res.status(400).json({ error: 'Invoice image data is required.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in environment variables.',
      });
      return;
    }

    const ai = new GoogleGenAI({ apiKey });
    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
    const safeMime =
      typeof mimeType === 'string' && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';

    const catalogList = Array.isArray(catalogSummary)
      ? catalogSummary
          .slice(0, 60)
          .map(
            (p: { sku?: string; name?: string; unitType?: string }) =>
              `${p.sku}: ${p.name} (${p.unitType})`
          )
          .join('\n')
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
    res.status(200).json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to scan invoice.';
    res.status(500).json({ error: message });
  }
}
