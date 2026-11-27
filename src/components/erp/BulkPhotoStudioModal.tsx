import React, { useState } from 'react';
import { Copy, Download, ImagePlus, Sparkles, Upload, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../types';
import { formatBDT } from '../../utils/format';

interface BulkPhotoStudioModalProps {
  open: boolean;
  onClose: () => void;
}

interface BatchDraft {
  id: string;
  sku: string;
  name: string;
  retailPrice: number;
  wholesalePrice: number;
  stockQty: number;
  imageUrl: string;
}

export const BulkPhotoStudioModal: React.FC<BulkPhotoStudioModalProps> = ({ open, onClose }) => {
  const { products, updateProduct, settings } = useStore();
  const [cleanupBg, setCleanupBg] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [processedImages, setProcessedImages] = useState<Array<{ name: string; dataUrl: string }>>([]);
  const [drafts, setDrafts] = useState<BatchDraft[]>(() =>
    products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      retailPrice: p.retailPrice,
      wholesalePrice: p.wholesalePrice,
      stockQty: p.stockQty,
      imageUrl: p.imageUrl,
    }))
  );
  const [promoProductId, setPromoProductId] = useState<string>(products[0]?.id ?? '');
  const [promoUrl, setPromoUrl] = useState('');
  const [captionCopied, setCaptionCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  if (!open) return null;

  const compressAndCleanImage = (file: File, applyCleanup: boolean): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 800;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas unavailable'));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          if (applyCleanup) {
            ctx.filter = 'brightness(1.06) contrast(1.08) saturate(1.05)';
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleBulkFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setProcessing(true);
    const out: Array<{ name: string; dataUrl: string }> = [];
    for (const file of files) {
      try {
        const dataUrl = await compressAndCleanImage(file, cleanupBg);
        out.push({ name: file.name, dataUrl });
      } catch {
        // skip unreadable file
      }
    }
    setProcessedImages((prev) => [...out, ...prev]);
    setProcessing(false);
  };

  const handleApplyBatch = () => {
    drafts.forEach((d) => {
      updateProduct(d.id, {
        name: d.name,
        retailPrice: Number(d.retailPrice) || 0,
        wholesalePrice: Number(d.wholesalePrice) || 0,
        stockQty: Math.max(0, Number(d.stockQty) || 0),
        imageUrl: d.imageUrl,
      });
    });
    setSavedNotice('Batch product updates & compressed studio photos saved.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const promoProduct: Product | undefined = products.find((p) => p.id === promoProductId);

  const generatePromoCard = () => {
    if (!promoProduct) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clean light SaaS studio card
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 1080, 1080);

    // Header band
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1080, 140);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(settings.shopName, 56, 72);
    ctx.fillStyle = '#5eead4';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(settings.motto || 'All Kinds of Auto Parts Manufacturing', 56, 112);

    const drawDetails = () => {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 42px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(promoProduct.name.slice(0, 38), 56, 760);

      ctx.fillStyle = '#475569';
      ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${promoProduct.grade} · ${promoProduct.capacitySize}`, 56, 810);

      // Price boxes
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(56, 845, 450, 140);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(56, 845, 450, 140);

      ctx.fillStyle = '#64748b';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`RETAIL / ${promoProduct.unitType.toUpperCase()}`, 84, 892);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 48px "JetBrains Mono", monospace';
      ctx.fillText(formatBDT(promoProduct.retailPrice), 84, 954);

      ctx.fillStyle = '#0f766e';
      ctx.fillRect(534, 845, 490, 140);
      ctx.fillStyle = '#ccfbf1';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`WHOLESALE (${promoProduct.minWholesaleQty}+ ${promoProduct.unitType.toUpperCase()})`, 562, 892);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 48px "JetBrains Mono", monospace';
      ctx.fillText(formatBDT(promoProduct.wholesalePrice), 562, 954);

      ctx.fillStyle = '#334155';
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText(`Order Hotline / WhatsApp: ${settings.phone} · Nationwide Delivery`, 56, 1040);

      setPromoUrl(canvas.toDataURL('image/png'));
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(56, 175, 968, 520);
      const ratio = Math.min(968 / img.width, 520 / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      ctx.drawImage(img, 56 + (968 - w) / 2, 175 + (520 - h) / 2, w, h);
      drawDetails();
    };
    img.onerror = drawDetails;
    img.src = promoProduct.imageUrl;
  };

  const socialCaption = promoProduct
    ? `${settings.shopName} — ${promoProduct.name}\nগ্রেড: ${promoProduct.grade} | সাইজ: ${promoProduct.capacitySize}\nমূল্য: ${formatBDT(promoProduct.retailPrice)} / ${promoProduct.unitType}\nহোলসেল (${promoProduct.minWholesaleQty}+ পিস): ${formatBDT(promoProduct.wholesalePrice)}\nঅর্ডার ও বিস্তারিত WhatsApp: ${settings.phone} · সারাদেশে ডেলিভারি!`
    : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Bulk Photo Studio & Social Promo Generator</h2>
            <p className="text-xs text-slate-500">
              Compress & brighten product photos, batch-edit catalog rows, and generate Facebook/WhatsApp PNG cards.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto space-y-6">
          {/* Bulk Upload + Cleanup Preset */}
          <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <label className="text-sm font-semibold text-slate-900 block">
                1. Bulk Photo Upload & Compression
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cleanupBg}
                  onChange={(e) => setCleanupBg(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700"
                />
                Apply studio white-balance & brightness cleanup preset
              </label>
            </div>

            <label className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              {processing ? 'Compressing...' : 'Select Photos'}
              <input
                type="file"
                multiple
                accept="image/*"
                onChange={handleBulkFiles}
                className="hidden"
              />
            </label>
          </div>

          {processedImages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {processedImages.map((img, idx) => (
                <div key={idx} className="border border-slate-200 rounded-lg p-1.5 bg-white">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="w-full h-20 object-cover rounded"
                  />
                  <p className="text-[10px] text-slate-500 truncate mt-1">{img.name}</p>
                </div>
              ))}
            </div>
          )}

          {/* Batch Row Editor */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">2. Batch Product Row Editor</h3>
              <button
                type="button"
                onClick={handleApplyBatch}
                className="h-9 px-4 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg"
              >
                Save All Batch Changes
              </button>
            </div>
            {savedNotice && (
              <div className="p-2.5 bg-teal-50 border border-teal-200 rounded-lg text-xs text-teal-800 font-medium">
                {savedNotice}
              </div>
            )}
            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">SKU</th>
                    <th className="py-2.5 px-3">Product Name</th>
                    <th className="py-2.5 px-3">Retail (৳)</th>
                    <th className="py-2.5 px-3">Wholesale (৳)</th>
                    <th className="py-2.5 px-3">Stock</th>
                    <th className="py-2.5 px-3">Photo Assign</th>
                  </tr>
                </thead>
                <tbody>
                  {drafts.map((row, idx) => (
                    <tr key={row.id} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">{row.sku}</td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => {
                            const next = [...drafts];
                            next[idx] = { ...next[idx], name: e.target.value };
                            setDrafts(next);
                          }}
                          className="w-52 px-2 py-1 border border-slate-200 rounded"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          value={row.retailPrice}
                          onChange={(e) => {
                            const next = [...drafts];
                            next[idx] = { ...next[idx], retailPrice: Number(e.target.value) };
                            setDrafts(next);
                          }}
                          className="w-20 px-2 py-1 border border-slate-200 rounded font-mono tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          value={row.wholesalePrice}
                          onChange={(e) => {
                            const next = [...drafts];
                            next[idx] = { ...next[idx], wholesalePrice: Number(e.target.value) };
                            setDrafts(next);
                          }}
                          className="w-20 px-2 py-1 border border-slate-200 rounded font-mono tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          value={row.stockQty}
                          onChange={(e) => {
                            const next = [...drafts];
                            next[idx] = { ...next[idx], stockQty: Number(e.target.value) };
                            setDrafts(next);
                          }}
                          className="w-16 px-2 py-1 border border-slate-200 rounded font-mono tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={row.imageUrl}
                          onChange={(e) => {
                            const next = [...drafts];
                            next[idx] = { ...next[idx], imageUrl: e.target.value };
                            setDrafts(next);
                          }}
                          className="w-36 px-2 py-1 border border-slate-200 rounded"
                        >
                          <option value={row.imageUrl}>Current Photo</option>
                          {processedImages.map((img, i) => (
                            <option key={i} value={img.dataUrl}>
                              Upload: {img.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 1-Click Social Media Promo Card PNG + Caption Generator */}
          <div className="p-4 border border-slate-200 rounded-xl bg-slate-50 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  3. 1-Click Social Media Promo Card PNG & Caption
                </h3>
                <p className="text-xs text-slate-500">
                  Generate a 1080×1080 branded PNG card for Facebook Pages & WhatsApp Broadcasts.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={promoProductId}
                  onChange={(e) => {
                    setPromoProductId(e.target.value);
                    setPromoUrl('');
                  }}
                  className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={generatePromoCard}
                  className="h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate Card
                </button>
              </div>
            </div>

            {promoUrl && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <img
                    src={promoUrl}
                    alt="Social Promo Card"
                    className="w-full max-w-xs rounded-lg border border-slate-200"
                  />
                  <a
                    href={promoUrl}
                    download={`${promoProduct?.sku ?? 'promo'}-card.png`}
                    className="inline-flex items-center gap-1.5 h-9 px-4 bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold rounded-lg"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Promo PNG
                  </a>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-700 block">
                    Ready-to-Post Sales Caption
                  </label>
                  <textarea
                    readOnly
                    rows={6}
                    value={socialCaption}
                    className="w-full p-3 text-xs bg-white border border-slate-200 rounded-lg font-sans"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(socialCaption);
                      setCaptionCopied(true);
                      setTimeout(() => setCaptionCopied(false), 2000);
                    }}
                    className="h-9 px-3.5 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 hover:bg-slate-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {captionCopied ? 'Copied Caption' : 'Copy Caption'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
