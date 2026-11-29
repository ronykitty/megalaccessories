import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  ImagePlus,
  PackagePlus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_ICON_512 } from '../../data/seedData';
import type {
  PlasticGrade,
  Product,
  ProductCategory,
  UnitType,
  UserRole,
} from '../../types';
import { formatBDT, formatDateTime, toEnDigits } from '../../utils/format';
import { ProductImage } from '../storefront/ProductImage';
import { BulkPhotoStudioModal } from './BulkPhotoStudioModal';
import { ConfirmModal } from './ConfirmModal';

interface InventoryTabProps {
  role: UserRole;
}

const CATEGORIES: ProductCategory[] = [
  'Auto Battery Casings',
  'Trays & Covers',
  'Industrial Plastics',
  'Custom Molded Parts',
];

const GRADES: PlasticGrade[] = [
  'Virgin PP Copolymer',
  'Heavy Duty HDPE',
  'Acid-Resistant ABS',
  'Industrial Polymer',
];

const UNITS: UnitType[] = ['Piece', 'Dozen', 'Set', 'Carton/Bosta'];

export const InventoryTab: React.FC<InventoryTabProps> = ({ role }) => {
  const {
    products,
    suppliers,
    movements,
    orders,
    authToken,
    authUser,
    addProduct,
    updateProduct,
    deleteProduct,
    recordStockMovement,
    recordOpeningStockBatch,
    archiveAndDeleteRecord,
  } = useStore();

  const canViewCost = role === 'super_admin' || role === 'manager';
  const canDelete =
    role === 'super_admin' ||
    role === 'manager' ||
    Boolean(authUser?.permissions?.canDelete);

  const [subTab, setSubTab] = useState<'catalog' | 'opening_stock' | 'stock_in' | 'wastage' | 'restock'>('catalog');
  const [search, setSearch] = useState('');
  const [studioOpen, setStudioOpen] = useState(false);

  // Confirm delete modal target
  const [confirmTarget, setConfirmTarget] = useState<{
    kind: 'product' | 'movement';
    id: string;
    label: string;
    detail?: string;
  } | null>(null);

  // Opening stock batch state
  const [openingMode, setOpeningMode] = useState<'set' | 'add'>('set');
  const [openingInputs, setOpeningInputs] = useState<Record<string, string>>({});
  const [openingNote, setOpeningNote] = useState('পূর্বের মজুদ / ওপেনিং স্টক (লাইভ শুরুর পূর্বে)');
  const [openingFeedback, setOpeningFeedback] = useState('');

  // Add / Edit Product Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [formSku, setFormSku] = useState('');
  const [formName, setFormName] = useState('');
  const [formNameBn, setFormNameBn] = useState('');
  const [formCat, setFormCat] = useState<ProductCategory>('Auto Battery Casings');
  const [formSubCat, setFormSubCat] = useState('ব্যাটারি ক্যাসিং');
  const [formBrand, setFormBrand] = useState('Megal Accessories');
  const [formGrade, setFormGrade] = useState<PlasticGrade>('Virgin PP Copolymer');
  const [formSize, setFormSize] = useState('');
  const [formColors, setFormColors] = useState('কালো (Black), নীল (Blue)');
  const [formUnit, setFormUnit] = useState<UnitType>('Piece');
  const [formPackQty, setFormPackQty] = useState(1);
  const [formRetail, setFormRetail] = useState(0);
  const [formWholesale, setFormWholesale] = useState(0);
  const [formMinWh, setFormMinWh] = useState(50);
  const [formCost, setFormCost] = useState(0);
  const [formStock, setFormStock] = useState(0);
  const [formAlert, setFormAlert] = useState(50);
  const [formImage, setFormImage] = useState(LOGO_ICON_512);
  const [formDesc, setFormDesc] = useState('');

  // Stock-In Form + AI Invoice Scanner
  const [inSupplierId, setInSupplierId] = useState(suppliers[0]?.id ?? '');
  const [inInvoiceNo, setInInvoiceNo] = useState('');
  const [inProductId, setInProductId] = useState(products[0]?.id ?? '');
  const [inQty, setInQty] = useState(50);
  const [inUnitCost, setInUnitCost] = useState(products[0]?.purchaseCost ?? 0);
  const [inPaid, setInPaid] = useState(0);
  const [inNote, setInNote] = useState('');
  const [inFeedback, setInFeedback] = useState('');
  const [scanningInvoice, setScanningInvoice] = useState(false);
  const [scannedRows, setScannedRows] = useState<
    Array<{ matchedSku: string; itemName: string; qty: number; unitCost: number; unitType: string }>
  >([]);

  // Wastage / Damage Form
  const [outProductId, setOutProductId] = useState(products[0]?.id ?? '');
  const [outType, setOutType] = useState<'damage' | 'out'>('damage');
  const [outQty, setOutQty] = useState(1);
  const [outNote, setOutNote] = useState('');
  const [outFeedback, setOutFeedback] = useState('');

  useEffect(() => {
    if (suppliers.length > 0 && !suppliers.some((s) => s.id === inSupplierId)) {
      setInSupplierId(suppliers[0].id);
    }
  }, [suppliers, inSupplierId]);

  useEffect(() => {
    if (products.length > 0 && !products.some((p) => p.id === inProductId)) {
      setInProductId(products[0].id);
      setInUnitCost(products[0].purchaseCost);
    }
    if (products.length > 0 && !products.some((p) => p.id === outProductId)) {
      setOutProductId(products[0].id);
    }
  }, [products, inProductId, outProductId]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.nameBn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.capacitySize.toLowerCase().includes(q)
    );
  }, [products, search]);

  const openNewProductModal = () => {
    setEditingProduct(null);
    setFormSku(`MGL-${Math.floor(100 + Math.random() * 900)}`);
    setFormName('');
    setFormNameBn('');
    setFormCat('Auto Battery Casings');
    setFormSubCat('অটো পার্টস');
    setFormBrand('Megal Accessories');
    setFormGrade('Virgin PP Copolymer');
    setFormSize('Standard');
    setFormColors('কালো (Black), নীল (Blue)');
    setFormUnit('Piece');
    setFormPackQty(1);
    setFormRetail(50);
    setFormWholesale(45);
    setFormMinWh(50);
    setFormCost(32);
    setFormStock(100);
    setFormAlert(50);
    setFormImage(LOGO_ICON_512);
    setFormDesc('');
    setProductModalOpen(true);
  };

  const openEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setFormSku(p.sku);
    setFormName(p.name);
    setFormNameBn(p.nameBn);
    setFormCat(p.category);
    setFormSubCat(p.subCategory);
    setFormBrand(p.brand);
    setFormGrade(p.grade);
    setFormSize(p.capacitySize);
    setFormColors(p.colors.join(', '));
    setFormUnit(p.unitType);
    setFormPackQty(p.packConversionQty);
    setFormRetail(p.retailPrice);
    setFormWholesale(p.wholesalePrice);
    setFormMinWh(p.minWholesaleQty);
    setFormCost(p.purchaseCost);
    setFormStock(p.stockQty);
    setFormAlert(p.stockAlertThreshold);
    setFormImage(p.imageUrl);
    setFormDesc(p.description);
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const colorsArr = formColors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        sku: formSku.trim(),
        name: formName.trim(),
        nameBn: formNameBn.trim(),
        category: formCat,
        subCategory: formSubCat.trim(),
        brand: formBrand.trim(),
        grade: formGrade,
        capacitySize: formSize.trim(),
        colors: colorsArr.length ? colorsArr : ['Standard'],
        unitType: formUnit,
        packConversionQty: Math.max(1, Number(formPackQty) || 1),
        retailPrice: Number(formRetail) || 0,
        wholesalePrice: Number(formWholesale) || 0,
        minWholesaleQty: Math.max(1, Number(formMinWh) || 1),
        purchaseCost: canViewCost ? Number(formCost) || 0 : editingProduct.purchaseCost,
        stockQty: Math.max(0, Number(formStock) || 0),
        stockAlertThreshold: Math.max(0, Number(formAlert) || 0),
        imageUrl: formImage.trim() || LOGO_ICON_512,
        description: formDesc.trim(),
      });
    } else {
      addProduct({
        sku: formSku.trim(),
        name: formName.trim(),
        nameBn: formNameBn.trim(),
        category: formCat,
        subCategory: formSubCat.trim(),
        brand: formBrand.trim(),
        grade: formGrade,
        capacitySize: formSize.trim(),
        colors: colorsArr.length ? colorsArr : ['Standard'],
        unitType: formUnit,
        packConversionQty: Math.max(1, Number(formPackQty) || 1),
        retailPrice: Number(formRetail) || 0,
        wholesalePrice: Number(formWholesale) || 0,
        minWholesaleQty: Math.max(1, Number(formMinWh) || 1),
        purchaseCost: canViewCost ? Number(formCost) || 0 : 0,
        stockQty: Math.max(0, Number(formStock) || 0),
        stockAlertThreshold: Math.max(0, Number(formAlert) || 0),
        imageUrl: formImage.trim() || LOGO_ICON_512,
        description: formDesc.trim(),
        featured: true,
        active: true,
      });
    }
    setProductModalOpen(false);
  };

  const handleInvoiceScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanningInvoice(true);
    setInFeedback('');
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/ai/scan-invoice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken ?? ''}`,
        },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: file.type || 'image/jpeg',
          catalogSummary: products.map((p) => ({
            sku: p.sku,
            name: p.name,
            unitType: p.unitType,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setInFeedback(data.error ?? 'মেমো স্ক্যান করা যায়নি।');
      } else {
        if (data.invoiceNo) setInInvoiceNo(String(data.invoiceNo));
        if (data.paidAmount) setInPaid(Number(data.paidAmount) || 0);
        if (data.supplierName) {
          const matchedSup = suppliers.find((s) =>
            s.name.toLowerCase().includes(String(data.supplierName).toLowerCase().slice(0, 6))
          );
          if (matchedSup) setInSupplierId(matchedSup.id);
        }
        if (Array.isArray(data.items) && data.items.length > 0) {
          setScannedRows(data.items);
          const first = data.items[0];
          const prod = products.find((p) => p.sku === first.matchedSku) ?? products[0];
          if (prod) {
            setInProductId(prod.id);
            setInQty(Number(first.qty) || 1);
            setInUnitCost(Number(first.unitCost) || prod.purchaseCost);
          }
          setInFeedback(`AI মেমো থেকে ${data.items.length} টি আইটেম শনাক্ত করেছে।`);
        } else {
          setInFeedback('মেমো স্ক্যান হয়েছে, তবে স্পষ্ট আইটেম পাওয়া যায়নি।');
        }
      }
    } catch (err) {
      setInFeedback(err instanceof Error ? err.message : 'নেটওয়ার্ক ত্রুটি।');
    } finally {
      setScanningInvoice(false);
    }
  };

  const handleStockInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordStockMovement({
      productId: inProductId,
      type: 'in',
      qty: Number(inQty) || 0,
      unitCost: canViewCost
        ? Number(inUnitCost) || 0
        : products.find((p) => p.id === inProductId)?.purchaseCost ?? 0,
      supplierId: inSupplierId || undefined,
      invoiceNo: inInvoiceNo.trim(),
      paidAmount: canViewCost ? Number(inPaid) || 0 : 0,
      note: inNote.trim() || 'প্রোডাকশন / স্টক ইন',
    });
    setInFeedback(res.ok ? 'স্টক ইন সফলভাবে যুক্ত হয়েছে।' : res.error ?? 'ব্যর্থ হয়েছে');
    if (res.ok) {
      setInNote('');
      setInInvoiceNo('');
    }
  };

  const handleCommitScannedAll = () => {
    let count = 0;
    scannedRows.forEach((row) => {
      const prod =
        products.find((p) => p.sku === row.matchedSku) ??
        products.find((p) =>
          p.name.toLowerCase().includes((row.itemName || '').toLowerCase().slice(0, 8))
        );
      if (prod && row.qty > 0) {
        recordStockMovement({
          productId: prod.id,
          type: 'in',
          qty: Number(row.qty),
          unitCost: canViewCost ? Number(row.unitCost) || prod.purchaseCost : prod.purchaseCost,
          supplierId: inSupplierId || undefined,
          invoiceNo: inInvoiceNo.trim(),
          paidAmount: 0,
          note: `AI স্ক্যান (${row.itemName})`,
        });
        count++;
      }
    });
    setScannedRows([]);
    setInFeedback(`${count} টি আইটেম স্টকে যুক্ত হয়েছে।`);
  };

  const handleWastageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === outProductId);
    const res = recordStockMovement({
      productId: outProductId,
      type: outType,
      qty: Number(outQty) || 0,
      unitCost: prod?.purchaseCost ?? 0,
      note: outNote.trim() || (outType === 'damage' ? 'ড্যামেজ / ওয়েস্টেজ' : 'স্যাম্পল আউট'),
    });
    setOutFeedback(res.ok ? 'স্টক বাদ দেওয়া হয়েছে।' : res.error ?? 'ব্যর্থ হয়েছে');
    if (res.ok) setOutNote('');
  };

  const handleSaveOpeningStock = (e: React.FormEvent) => {
    e.preventDefault();
    const entries = products
      .map((p) => {
        const raw = (openingInputs[p.id] ?? '').trim();
        if (raw === '') return null;
        const val = Math.max(0, Math.round(Number(toEnDigits(raw))));
        if (!Number.isFinite(val)) return null;
        return {
          productId: p.id,
          qty: val,
          mode: openingMode,
          note: openingNote.trim() || 'পূর্বের মজুদ / ওপেনিং স্টক',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (entries.length === 0) {
      setOpeningFeedback('কমপক্ষে একটি পণ্যের পূর্বের মজুদের পরিমাণ লিখুন।');
      return;
    }

    const updatedCount = recordOpeningStockBatch(entries);
    setOpeningInputs({});
    setOpeningFeedback(
      `${updatedCount} টি পণ্যের পূর্বের মজুদ সফলভাবে সংরক্ষণ হয়েছে (সাপ্লায়ার বা ক্যাশ হিসাবে কোনো প্রভাব ফেলেনি)।`
    );
    setTimeout(() => setOpeningFeedback(''), 5000);
  };

  const restockSuggestions = useMemo(() => {
    return products
      .filter((p) => p.active && p.stockQty <= p.stockAlertThreshold * 1.4)
      .map((p) => {
        const recentSold = orders
          .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
          .reduce(
            (s, o) => s + o.items.filter((i) => i.productId === p.id).reduce((is, i) => is + i.qty, 0),
            0
          );
        const suggestedQty = Math.max(p.stockAlertThreshold * 2 - p.stockQty, recentSold * 2, 50);
        return {
          product: p,
          recentSold,
          suggestedQty,
          estimatedCost: suggestedQty * p.purchaseCost,
        };
      })
      .sort((a, b) => a.product.stockQty - b.product.stockQty);
  }, [orders, products]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            পণ্য ইনভেন্টরি ও স্টক কন্ট্রোল
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            ডাবল ক্যাসিং (৳৯০), সিঙ্গেল ক্যাসিং (৳৪৬), ৭ ইঞ্চি ৩ কোয়ার্টার (৳৩৫), ৪ ইঞ্চি ট্রে (৳১৮) ও নতুন পণ্য যুক্ত করুন
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStudioOpen(true)}
            className="h-10 px-3.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
          >
            <ImagePlus className="w-4 h-4 text-blue-900" />
            ফটো স্টুডিও ও প্রোমো
          </button>
          <button
            type="button"
            onClick={openNewProductModal}
            className="h-10 px-4 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            নতুন প্রোডাক্ট যোগ
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit overflow-x-auto max-w-full">
        {(
          [
            { id: 'catalog', label: 'প্রোডাক্ট তালিকা ও স্টক' },
            { id: 'opening_stock', label: 'পূর্বের মজুদ / ওপেনিং স্টক' },
            { id: 'stock_in', label: 'স্টক ইন / প্রোডাকশন' },
            { id: 'wastage', label: 'ড্যামেজ / স্টক আউট' },
            { id: 'restock', label: `রিস্টক প্ল্যানার (${restockSuggestions.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              subTab === t.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'catalog' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="নাম, SKU, সাইজ লিখে খুঁজুন..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
              />
            </div>
            <span className="text-xs text-slate-500 font-mono">
              মোট {filteredProducts.length} / {products.length} টি পণ্য
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">প্রোডাক্ট</th>
                  <th className="py-3 px-3">গ্রেড ও সাইজ</th>
                  <th className="py-3 px-3">ইউনিট</th>
                  <th className="py-3 px-3 text-right">বিক্রয় দর</th>
                  <th className="py-3 px-3 text-right">হোলসেল দর</th>
                  {canViewCost && <th className="py-3 px-3 text-right">উৎপাদন খরচ</th>}
                  <th className="py-3 px-3 text-right">স্টক</th>
                  <th className="py-3 px-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => {
                  const isLow = p.stockQty <= p.stockAlertThreshold;
                  return (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-md overflow-hidden border border-slate-200 shrink-0 bg-white">
                            <ProductImage
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{p.name}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {p.sku} · {p.category}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div className="font-medium">{p.grade}</div>
                        <div className="text-[11px] text-slate-500">{p.capacitySize}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                        {p.unitType} ({p.packConversionQty})
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                        {formatBDT(p.retailPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-blue-900 font-semibold">
                        {formatBDT(p.wholesalePrice)}
                      </td>
                      {canViewCost && (
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                          {formatBDT(p.purchaseCost)}
                        </td>
                      )}
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <span
                          className={
                            isLow ? 'text-rose-700 font-bold' : 'text-slate-900 font-semibold'
                          }
                        >
                          {p.stockQty}
                        </span>
                        {isLow && (
                          <span className="block text-[10px] text-rose-600">
                            অ্যালার্ট ≤ {p.stockAlertThreshold}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditProductModal(p)}
                          className="text-xs font-medium text-blue-900 hover:text-blue-950 mr-3"
                        >
                          এডিট
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmTarget({
                                kind: 'product',
                                id: p.id,
                                label: p.name,
                                detail: `SKU: ${p.sku} · বর্তমান মজুদ: ${p.stockQty} ${p.unitType}`,
                              })
                            }
                            aria-label="প্রোডাক্ট ডিলিট"
                            className="text-slate-400 hover:text-rose-600 inline-flex items-center p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'opening_stock' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-900 shrink-0">
                <ClipboardList className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  পূর্বের মজুদ / ওপেনিং স্টক এন্ট্রি
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  লাইভ হিসাব শুরুর আগে গোডাউনে আগে থেকেই থাকা প্রোডাক্ট স্টক একসাথে বসিয়ে নিন। এতে সাপ্লায়ার বাকি বা নগদ ক্যাশে কোনো প্রভাব পড়বে না।
                </p>
              </div>
            </div>

            <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setOpeningMode('set')}
                className={`px-3 py-1.5 rounded-md font-semibold ${
                  openingMode === 'set' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                সরাসরি মজুদ সেট
              </button>
              <button
                type="button"
                onClick={() => setOpeningMode('add')}
                className={`px-3 py-1.5 rounded-md font-semibold ${
                  openingMode === 'add' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                আগের সাথে যোগ (+)
              </button>
            </div>
          </div>

          {openingFeedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{openingFeedback}</span>
            </div>
          )}

          <form onSubmit={handleSaveOpeningStock} className="space-y-4">
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-3">প্রোডাক্ট</th>
                    <th className="py-2.5 px-3 text-right">বর্তমান মজুদ</th>
                    <th className="py-2.5 px-3 text-right">
                      {openingMode === 'set' ? 'নতুন ওপেনিং মজুদ' : 'যোগ হবে (+)'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100">
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-900 block">{p.name}</span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {p.sku} · {p.unitType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-700">
                        {p.stockQty}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          placeholder={openingMode === 'set' ? String(p.stockQty) : '0'}
                          value={openingInputs[p.id] ?? ''}
                          onChange={(e) =>
                            setOpeningInputs((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          className="w-28 sm:w-32 h-9 px-2.5 border border-slate-300 rounded-lg font-mono text-right ml-auto"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder="নোট (যেমন: ডিসেম্বর লাইভ শুরুর ওপেনিং স্টক)"
                value={openingNote}
                onChange={(e) => setOpeningNote(e.target.value)}
                className="flex-1 min-w-[220px] h-10 px-3 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="h-10 px-5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <PackagePlus className="w-4 h-4" />
                পূর্বের মজুদ সেভ করুন
              </button>
            </div>
          </form>
        </div>
      )}

      {subTab === 'stock_in' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  কারখানা উৎপাদন / স্টক ইন এন্ট্রি
                </h2>
                <p className="text-xs text-slate-500">
                  নতুন মাল গোডাউনে যোগ করুন অথবা সাপ্লায়ার মেমো ছবি দিয়ে AI স্ক্যান করুন
                </p>
              </div>
              <label className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                {scanningInvoice ? 'স্ক্যান হচ্ছে...' : 'AI মেমো স্ক্যান'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleInvoiceScan}
                  className="hidden"
                />
              </label>
            </div>

            {inFeedback && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
                {inFeedback}
              </div>
            )}

            {scannedRows.length > 0 && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-blue-900" />
                    AI মেমো থেকে পাওয়া আইটেম ({scannedRows.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleCommitScannedAll}
                    className="px-3 py-1.5 bg-blue-900 text-white text-xs font-semibold rounded-md"
                  >
                    সব স্টকে যোগ করুন
                  </button>
                </div>
                {scannedRows.map((r, i) => (
                  <div
                    key={i}
                    className="text-xs flex justify-between text-slate-700 border-t border-slate-200 pt-1.5"
                  >
                    <span>
                      {r.itemName} ({r.matchedSku || 'নতুন'})
                    </span>
                    <span className="font-mono">
                      {r.qty} {r.unitType} @ {formatBDT(r.unitCost)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleStockInSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">সাপ্লায়ার</label>
                  <select
                    value={inSupplierId}
                    onChange={(e) => setInSupplierId(e.target.value)}
                    className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    চালান / ব্যাচ নং
                  </label>
                  <input
                    type="text"
                    placeholder="যেমন: BATCH-2026-01"
                    value={inInvoiceNo}
                    onChange={(e) => setInInvoiceNo(e.target.value)}
                    className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">প্রোডাক্ট</label>
                <select
                  value={inProductId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setInProductId(id);
                    const p = products.find((x) => x.id === id);
                    if (p) setInUnitCost(p.purchaseCost);
                  }}
                  className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (মজুদ: {p.stockQty})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">পরিমাণ</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={inQty}
                    onChange={(e) => setInQty(Number(e.target.value))}
                    className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
                  />
                </div>
                {canViewCost && (
                  <>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        প্রতি পিস খরচ (৳)
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={inUnitCost}
                        onChange={(e) => setInUnitCost(Number(e.target.value))}
                        className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-slate-700 block mb-1">
                        নগদ পরিশোধ (৳)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={inPaid}
                        onChange={(e) => setInPaid(Number(e.target.value))}
                        className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
                      />
                    </div>
                  </>
                )}
              </div>

              <input
                type="text"
                placeholder="ব্যাচ বা উৎপাদন নোট"
                value={inNote}
                onChange={(e) => setInNote(e.target.value)}
                className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg"
              />

              <button
                type="submit"
                className="h-10 px-5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
              >
                <PackagePlus className="w-4 h-4" />
                স্টক ইন সেভ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">সাম্প্রতিক স্টক মুভমেন্ট</h3>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {movements.slice(0, 12).map((m) => (
                <div key={m.id} className="p-3 border border-slate-200 rounded-lg text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">{m.productName}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          m.qtyDelta > 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {m.qtyDelta > 0 ? `+${m.qtyDelta}` : m.qtyDelta}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({
                              kind: 'movement',
                              id: m.id,
                              label: m.productName,
                              detail: `${m.type.toUpperCase()} (${m.qtyDelta}) · ${m.note}`,
                            })
                          }
                          title="স্টক মুভমেন্ট রিমুভ"
                          className="p-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    {m.type.toUpperCase()} · {m.note}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {m.performedBy} · {formatDateTime(m.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'wastage' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">ড্যামেজ / নষ্ট মাল বাদ দিন</h2>
            {outFeedback && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800">
                {outFeedback}
              </div>
            )}
            <form onSubmit={handleWastageSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">কারণ</label>
                <select
                  value={outType}
                  onChange={(e) => setOutType(e.target.value as 'damage' | 'out')}
                  className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="damage">ভাঙা / নষ্ট ক্যাসিং (ড্যামেজ)</option>
                  <option value="out">স্যাম্পল / অন্যান্য বাদ</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">প্রোডাক্ট</label>
                <select
                  value={outProductId}
                  onChange={(e) => setOutProductId(e.target.value)}
                  className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (মজুদ: {p.stockQty})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">পরিমাণ</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={outQty}
                  onChange={(e) => setOutQty(Number(e.target.value))}
                  className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <input
                type="text"
                required
                placeholder="বিবরণ (যেমন: মেশিন থেকে ভাঙা)"
                value={outNote}
                onChange={(e) => setOutNote(e.target.value)}
                className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="h-10 px-5 bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold rounded-lg"
              >
                স্টক থেকে বাদ দিন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">ড্যামেজ ও স্টক-আউট হিস্ট্রি</h3>
            <div className="space-y-2">
              {movements
                .filter((m) => m.type === 'damage' || m.type === 'out')
                .map((m) => (
                  <div
                    key={m.id}
                    className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 block truncate">{m.productName}</span>
                      <span className="text-slate-500 block truncate">
                        {m.note} · {formatDateTime(m.createdAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-rose-700">{m.qtyDelta}</span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmTarget({
                              kind: 'movement',
                              id: m.id,
                              label: m.productName,
                              detail: `${m.type.toUpperCase()} (${m.qtyDelta}) · ${m.note}`,
                            })
                          }
                          title="ড্যামেজ এন্ট্রি রিমুভ"
                          className="p-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'restock' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              প্রোডাকশন / রিস্টক প্ল্যানার
            </h2>
            <p className="text-xs text-slate-500">
              যেসব পণ্যের স্টক অ্যালার্ট সীমার নিচে বা কাছাকাছি
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">SKU ও পণ্য</th>
                  <th className="py-3 px-3 text-right">বর্তমান মজুদ</th>
                  <th className="py-3 px-3 text-right">সতর্কতা সীমা</th>
                  <th className="py-3 px-3 text-right">বিক্রিত সংখ্যা</th>
                  <th className="py-3 px-3 text-right">প্রয়োজনীয় উৎপাদন</th>
                  {canViewCost && <th className="py-3 px-4 text-right">আনুমানিক খরচ</th>}
                </tr>
              </thead>
              <tbody>
                {restockSuggestions.map((row) => (
                  <tr key={row.product.id} className="border-b border-slate-100">
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900 block">{row.product.name}</span>
                      <span className="font-mono text-[11px] text-slate-500">{row.product.sku}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-rose-700 tabular-nums">
                      {row.product.stockQty} {row.product.unitType}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {row.product.stockAlertThreshold}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">{row.recentSold}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-blue-900 tabular-nums">
                      +{row.suggestedQty} {row.product.unitType}
                    </td>
                    {canViewCost && (
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                        {formatBDT(row.estimatedCost)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          onClick={() => setProductModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl p-6 my-auto max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h2 className="text-base font-bold text-slate-900">
                {editingProduct ? `${editingProduct.sku} এডিট করুন` : 'নতুন প্রোডাক্ট যোগ করুন'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">SKU কোড</label>
                  <input
                    required
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-medium text-slate-700 block mb-1">প্রোডাক্টের নাম</label>
                  <input
                    required
                    placeholder="যেমন: ডাবল ক্যাসিং / ৬ ইঞ্চি কভার"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">সংক্ষিপ্ত সাব-টাইটেল</label>
                  <input
                    value={formNameBn}
                    onChange={(e) => setFormNameBn(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ব্র্যান্ড</label>
                  <input
                    required
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ক্যাটাগরি</label>
                  <select
                    value={formCat}
                    onChange={(e) => setFormCat(e.target.value as ProductCategory)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">প্লাস্টিক গ্রেড</label>
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value as PlasticGrade)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">সাইজ / মাপ</label>
                  <input
                    required
                    value={formSize}
                    onChange={(e) => setFormSize(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ইউনিট</label>
                  <select
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value as UnitType)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">প্যাক সংখ্যা</label>
                  <input
                    type="number"
                    min={1}
                    value={formPackQty}
                    onChange={(e) => setFormPackQty(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">মজুদ (স্টক)</label>
                  <input
                    type="number"
                    min={0}
                    value={formStock}
                    onChange={(e) => setFormStock(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">অ্যালার্ট সীমা</label>
                  <input
                    type="number"
                    min={0}
                    value={formAlert}
                    onChange={(e) => setFormAlert(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">বিক্রয় দর (৳)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formRetail}
                    onChange={(e) => setFormRetail(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">হোলসেল দর (৳)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formWholesale}
                    onChange={(e) => setFormWholesale(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">মিনিমাম হোলসেল</label>
                  <input
                    type="number"
                    min={1}
                    value={formMinWh}
                    onChange={(e) => setFormMinWh(Number(e.target.value))}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                {canViewCost && (
                  <div>
                    <label className="font-medium text-slate-700 block mb-1">উৎপাদন খরচ (৳)</label>
                    <input
                      type="number"
                      min={0}
                      value={formCost}
                      onChange={(e) => setFormCost(Number(e.target.value))}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">কালারসমূহ</label>
                  <input
                    value={formColors}
                    onChange={(e) => setFormColors(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ছবির URL</label>
                  <input
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">বিবরণ</label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="h-9 px-4 border border-slate-300 rounded-lg font-medium"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-9 px-5 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                >
                  সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BulkPhotoStudioModal open={studioOpen} onClose={() => setStudioOpen(false)} />

      <ConfirmModal
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.kind === 'product'
            ? 'প্রোডাক্ট তালিকা থেকে ডিলিট করবেন?'
            : 'স্টক মুভমেন্ট এন্ট্রি মুছবেন?'
        }
        message={
          confirmTarget?.kind === 'product'
            ? 'প্রোডাক্টটি ডিলিট করলে ইনভেন্টরি তালিকা থেকে সরে যাবে।'
            : 'মুভমেন্ট এন্ট্রি রিমুভ করলে স্টক ও সাপ্লায়ার হিসাব স্বয়ংক্রিয়ভাবে রিভার্স হবে।'
        }
        detail={confirmTarget ? `${confirmTarget.label}${confirmTarget.detail ? ` · ${confirmTarget.detail}` : ''}` : undefined}
        confirmLabel="হ্যাঁ, ডিলিট করুন"
        onConfirm={() => {
          if (confirmTarget?.kind === 'product') {
            deleteProduct(confirmTarget.id);
          } else if (confirmTarget?.kind === 'movement') {
            archiveAndDeleteRecord('stock_movement', confirmTarget.id);
          }
          setConfirmTarget(null);
        }}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
};
