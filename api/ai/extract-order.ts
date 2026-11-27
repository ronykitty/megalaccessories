import { GoogleGenAI, Type } from '@google/genai';
import { extractBearerUser } from '../../lib/authServer';

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: {
    messageText?: unknown;
    catalogSummary?: unknown;
  };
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

  const user = extractBearerUser(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: 'লগইন প্রয়োজন।' });
    return;
  }

  try {
    const { messageText, catalogSummary } = req.body ?? {};
    if (typeof messageText !== 'string' || !messageText.trim()) {
      res.status(400).json({ error: 'Customer message text is required.' });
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
    res.status(200).json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to extract order.';
    res.status(500).json({ error: message });
  }
}
