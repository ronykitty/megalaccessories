import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { FileText, Printer, Receipt, SlidersHorizontal, Truck, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  LOGO_FULL_TRANSPARENT,
  LOGO_THERMAL_58MM,
  LOGO_THERMAL_80MM,
} from '../../data/seedData';
import type { Order } from '../../types';
import { formatBDT, formatBundleLabel, formatDateTime, toBnDigits } from '../../utils/format';

export type PrintVoucherMode = 'challan' | 'a4' | 'blank' | 'thermal80' | 'thermal58';

interface PrintVoucherModalProps {
  order: Order | null;
  initialMode?: PrintVoucherMode;
  onClose: () => void;
}

function formatStampTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    let hours = d.getHours();
    const mins = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${dd}/${mm}/${yyyy} ${String(hours).padStart(2, '0')}:${mins} ${ampm}`;
  } catch {
    return formatDateTime(iso);
  }
}

export const PrintVoucherModal: React.FC<PrintVoucherModalProps> = ({
  order,
  initialMode = 'challan',
  onClose,
}) => {
  const { settings, products } = useStore();
  const [mode, setMode] = useState<PrintVoucherMode>(initialMode);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [blankConfig, setBlankConfig] = useState({
    showBranding: true,
    showContact: true,
    showOrderMeta: false,
    showCustomerInfo: false,
    showItems: false,
    showRatesTotals: false,
    showTransport: true,
    showSeal: false,
    showQr: false,
    showSignatures: true,
    blankRowCount: 6,
  });

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode, order?.id]);

  useEffect(() => {
    if (!order) return;
    const trackUrl = `${window.location.origin}/?track=${encodeURIComponent(order.orderCode)}`;
    QRCode.toDataURL(trackUrl, { width: 132, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [order]);

  // Build standardized challan item list: all active catalog items (4 core + any newly added) + any custom items in order
  const challanRows = useMemo(() => {
    if (!order) return [];
    const activeCatalog = products.filter((p) => p.active);
    const rows: Array<{
      key: string;
      name: string;
      color?: string;
      bundles: number;
      qty: number;
      unitType: string;
      ordered: boolean;
    }> = [];

    const matchedItemIndices = new Set<number>();

    for (const prod of activeCatalog) {
      const matchingItems = order.items
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => item.productId === prod.id || item.sku === prod.sku);

      if (matchingItems.length > 0) {
        let totalBundles = 0;
        let totalQty = 0;
        const colors: string[] = [];
        for (const { item, idx } of matchingItems) {
          matchedItemIndices.add(idx);
          totalBundles += item.bundleQty ?? 0;
          totalQty += item.qty;
          if (item.color && !colors.includes(item.color)) colors.push(item.color);
        }
        rows.push({
          key: prod.id,
          name: prod.name,
          color: colors.join(', '),
          bundles: totalBundles,
          qty: totalQty,
          unitType: prod.unitType,
          ordered: true,
        });
      } else {
        rows.push({
          key: prod.id,
          name: prod.name,
          bundles: 0,
          qty: 0,
          unitType: prod.unitType,
          ordered: false,
        });
      }
    }

    // Any extra/custom ordered items that were not in activeCatalog
    order.items.forEach((item, idx) => {
      if (!matchedItemIndices.has(idx)) {
        rows.push({
          key: `custom-${idx}`,
          name: item.name,
          color: item.color,
          bundles: item.bundleQty ?? 0,
          qty: item.qty,
          unitType: item.unitType,
          ordered: true,
        });
      }
    });

    return rows;
  }, [order, products]);

  if (!order) return null;

  const dueAmount = Math.max(0, order.netTotal - order.paidAmount);
  const isPaidStamp = order.paymentStatus === 'Paid' && dueAmount === 0;
  const totalBundles = order.items.reduce((s, i) => s + (i.bundleQty ?? 0), 0);
  const totalPieces = order.items.reduce((s, i) => s + i.qty, 0);

  const zoneLabel =
    order.deliveryZone === 'inside_dhaka'
      ? 'ঢাকার ভেতরে'
      : order.deliveryZone === 'outside_dhaka'
        ? 'ঢাকার বাইরে কুরিয়ার'
        : 'সারাদেশে ট্রান্সপোর্ট';

  const platformLabel =
    order.platform === 'POS' ? 'ফ্যাক্টরি / কাউন্টার (POS)' : order.platform;

  const stampTime = formatStampTimestamp(order.updatedAt || order.createdAt);

  const renderSeal = (compact = false) => {
    if (isPaidStamp) {
      return (
        <div
          aria-label="PAID পরিশোধিত সীল"
          className={`pointer-events-none select-none rounded-full border-[3px] border-red-700/90 bg-white/85 flex flex-col items-center justify-center text-red-700 -rotate-12 ${
            compact ? 'w-24 h-24' : 'w-36 h-36 shadow-xs'
          }`}
        >
          <div
            className={`rounded-full border border-red-700/60 flex flex-col items-center justify-center px-2 text-center ${
              compact ? 'w-[84px] h-[84px]' : 'w-[126px] h-[126px]'
            }`}
          >
            <span className={`${compact ? 'text-[7px]' : 'text-[9px]'} font-bold tracking-tight text-red-700`}>
              {settings.shopNameBn}
            </span>
            <span className={`${compact ? 'text-base' : 'text-2xl'} font-black tracking-widest leading-none mt-0.5 text-red-700`}>
              PAID
            </span>
            <span className={`${compact ? 'text-[8px]' : 'text-[11px]'} font-bold mt-0.5 text-red-700`}>
              পরিশোধিত
            </span>
            {!compact && <div className="w-24 border-t border-red-700/80 my-1" />}
            <span className={`${compact ? 'text-[6.5px] mt-0.5' : 'text-[8px]'} font-mono font-bold text-red-700 leading-none`}>
              {stampTime}
            </span>
          </div>
        </div>
      );
    }

    // Classic Rectangular DUE Rubber Stamp Seal in Megal Accessories name
    return (
      <div
        aria-label="DUE বাকি সীল"
        className={`pointer-events-none select-none border-[3px] border-rose-700/90 rounded-md bg-white/90 text-rose-700 -rotate-6 flex flex-col items-center justify-center text-center ${
          compact ? 'px-3 py-1.5' : 'px-5 py-2.5 shadow-xs'
        }`}
      >
        <span className={`${compact ? 'text-[7px]' : 'text-[10px]'} font-bold tracking-wide text-rose-800`}>
          {settings.shopNameBn}
        </span>
        <span className={`${compact ? 'text-base' : 'text-2xl'} font-black tracking-widest leading-tight text-rose-700`}>
          DUE
        </span>
        <span className={`${compact ? 'text-[8px]' : 'text-xs'} font-bold text-rose-700`}>
          {order.paymentStatus === 'Partial' ? 'আংশিক বাকি (DUE)' : 'বাকি (কন্ডিশন / ডিউ)'}
        </span>
        <span className={`${compact ? 'text-[6.5px]' : 'text-[8.5px]'} font-mono font-bold text-rose-700 border-t border-rose-700/50 mt-1 pt-0.5`}>
          {stampTime}
        </span>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar */}
        <div className="no-print px-3 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setMode('challan')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                mode === 'challan'
                  ? 'bg-white text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              ভ্যান / কুরিয়ার চালান
            </button>
            <button
              type="button"
              onClick={() => setMode('a4')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                mode === 'a4'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              A4 ইনভয়েস (বিল)
            </button>
            <button
              type="button"
              onClick={() => setMode('blank')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                mode === 'blank'
                  ? 'bg-white text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              ব্ল্যাংক / কাস্টম
            </button>
            <button
              type="button"
              onClick={() => setMode('thermal80')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                mode === 'thermal80'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              80mm থার্মাল
            </button>
            <button
              type="button"
              onClick={() => setMode('thermal58')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                mode === 'thermal58'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              58mm থার্মাল
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-4 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              প্রিন্ট করুন
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Blank / Custom Voucher Toggle Bar */}
        {mode === 'blank' && (
          <div className="no-print px-5 py-3 bg-blue-50/70 border-b border-blue-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-blue-950">
                ব্ল্যাংক / কাস্টম ইনভয়েস সেটিংস (যেকোনো অংশ টিক দিয়ে রাখুন বা বাদ দিন):
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setBlankConfig((prev) => ({
                      ...prev,
                      showBranding: false,
                      showContact: false,
                      showOrderMeta: true,
                      showCustomerInfo: true,
                      showItems: true,
                      showRatesTotals: true,
                      showTransport: true,
                      showSeal: false,
                      showQr: false,
                      showSignatures: true,
                    }))
                  }
                  className="px-2.5 py-1 rounded bg-amber-100 border border-amber-300 text-amber-950 font-semibold hover:bg-amber-200"
                >
                  নাম ও নাম্বার ছাড়া প্রিন্ট
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBlankConfig((prev) => ({
                      ...prev,
                      showBranding: true,
                      showContact: true,
                      showOrderMeta: false,
                      showCustomerInfo: false,
                      showItems: false,
                      showRatesTotals: false,
                      showTransport: true,
                      showSeal: false,
                      showQr: false,
                      showSignatures: true,
                    }))
                  }
                  className="px-2.5 py-1 rounded bg-white border border-blue-300 text-blue-900 font-semibold hover:bg-blue-100"
                >
                  খালি ফর্ম (ব্ল্যাংক প্যাড)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBlankConfig((prev) => ({
                      ...prev,
                      showBranding: true,
                      showContact: true,
                      showOrderMeta: true,
                      showCustomerInfo: true,
                      showItems: true,
                      showRatesTotals: true,
                      showTransport: true,
                      showSeal: true,
                      showQr: true,
                      showSignatures: true,
                    }))
                  }
                  className="px-2.5 py-1 rounded bg-blue-900 text-white font-semibold hover:bg-blue-950"
                >
                  সব তথ্য চালু করুন
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] text-slate-800">
              {[
                { key: 'showBranding', label: 'কোম্পানি লোগো ও নাম' },
                { key: 'showContact', label: 'ঠিকানা ও মোবাইল' },
                { key: 'showOrderMeta', label: 'চালান নং ও তারিখ' },
                { key: 'showCustomerInfo', label: 'ক্রেতার তথ্য (পূর্ণ)' },
                { key: 'showItems', label: 'অর্ডারের পণ্য তালিকা' },
                { key: 'showRatesTotals', label: 'দর ও টাকার হিসাব' },
                { key: 'showTransport', label: 'ট্রান্সপোর্ট ঘর' },
                { key: 'showSeal', label: 'PAID / DUE সীল' },
                { key: 'showQr', label: 'QR কোড' },
                { key: 'showSignatures', label: 'স্বাক্ষরের লাইন' },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center gap-1.5 bg-white border border-slate-200 rounded px-2 py-1.5 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(blankConfig[opt.key as keyof typeof blankConfig])}
                    onChange={(e) =>
                      setBlankConfig((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                    }
                    className="accent-blue-900"
                  />
                  <span className="font-medium truncate">{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Printable Sheet Preview */}
        <div className="p-3 sm:p-6 bg-slate-100 max-h-[80vh] overflow-auto">
          {mode === 'challan' ? (
            /* Van Driver & Courier Delivery Challan */
            <div
              id="print-sheet"
              className="print-a4 relative mx-auto w-full min-w-[680px] sm:min-w-0 max-w-[780px] bg-white border border-slate-300 p-5 sm:p-9 text-slate-900 shadow-xs"
            >
              {/* Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 gap-4">
                <div className="flex items-start gap-3.5">
                  <img
                    src={LOGO_FULL_TRANSPARENT}
                    alt="Megal Accessories"
                    className="h-16 sm:h-20 w-auto object-contain shrink-0"
                  />
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-blue-950">
                      {settings.shopNameBn} ({settings.shopName})
                    </h1>
                    <p className="text-xs font-semibold text-orange-700 mt-0.5">{settings.motto}</p>
                    <p className="text-xs text-slate-700 mt-1">ঠিকানা: {settings.chawkAddress}</p>
                    <p className="text-xs font-mono text-slate-800 mt-0.5">
                      মোবাইল: {settings.phone} · ম্যানেজার: {settings.managerPhone}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-block px-3 py-1 bg-blue-950 text-white text-xs font-bold rounded">
                    ডেলিভারি চালান (কুরিয়ার কপি)
                  </span>
                  <span className="font-mono text-lg font-bold text-slate-900 block mt-1.5">
                    চালান নং: {order.orderCode}
                  </span>
                  <span className="text-xs text-slate-700 block mt-0.5">
                    তারিখ: <span className="font-mono font-semibold">{formatDateTime(order.createdAt)}</span>
                  </span>
                </div>
              </div>

              {/* Customer Details Header (তারিখ, নাম, ফ্যাক্টরির নাম, জেলা, ঠিকানা, মোবাইল নাম্বার) */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm bg-slate-50/60 border border-slate-300 rounded-lg p-4">
                <div>
                  <span className="text-slate-500 text-xs block">তারিখ ও সময়</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatDateTime(order.createdAt)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">মোবাইল নাম্বার</span>
                  <span className="font-mono font-bold text-slate-900 text-base">
                    {order.customerPhone}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">ক্রেতার নাম</span>
                  <span className="font-bold text-slate-900">{order.customerName}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-xs block">ফ্যাক্টরি / প্রতিষ্ঠানের নাম</span>
                  <span className="font-bold text-slate-900">
                    {order.factoryName || order.customerName}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-500 text-xs block">উপজেলা, জেলা ও ঠিকানা</span>
                  <span className="font-semibold text-slate-900">
                    {order.upazila ? `উপজেলা: ${order.upazila}, ` : ''}
                    {order.district ? `জেলা: ${order.district} · ` : ''}
                    {order.customerAddress}
                  </span>
                </div>
              </div>

              {/* Dashed Separator */}
              <div className="my-4 border-t-2 border-dashed border-slate-500" />

              {/* Item Table — 4 Standard Items + Any Extra Products */}
              <table className="w-full text-sm border border-slate-400 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b-2 border-slate-400 text-slate-900">
                    <th className="py-2.5 px-3 border-r border-slate-300 w-12 text-center">নং</th>
                    <th className="py-2.5 px-3 border-r border-slate-300 text-left">
                      মালের বিবরণ (আইটেম নাম)
                    </th>
                    <th className="py-2.5 px-3 border-r border-slate-300 text-center w-44">
                      বান্ডিল / বস্তা
                    </th>
                    <th className="py-2.5 px-3 text-right w-36">পরিমাণ (পিস)</th>
                  </tr>
                </thead>
                <tbody>
                  {challanRows.map((row, idx) => (
                    <tr
                      key={row.key}
                      className={`border-b border-slate-300 ${
                        row.ordered ? 'bg-white font-semibold text-slate-900' : 'bg-slate-50/40 text-slate-500'
                      }`}
                    >
                      <td className="py-3 px-3 border-r border-slate-300 text-center font-mono">
                        {toBnDigits(idx + 1)}
                      </td>
                      <td className="py-3 px-3 border-r border-slate-300">
                        <span className="block">{row.name}</span>
                        {row.color && (
                          <span className="text-[11px] font-normal text-slate-600">
                            কালার: {row.color}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 border-r border-slate-300 text-center">
                        {row.ordered && row.bundles > 0 ? (
                          <span className="font-bold text-slate-900">
                            {formatBundleLabel(row.bundles)}
                          </span>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-base tabular-nums">
                        {row.ordered ? (
                          <span className="font-bold text-slate-900">
                            {toBnDigits(row.qty)} পিস
                          </span>
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-400 font-bold text-slate-900">
                    <td colSpan={2} className="py-2.5 px-3 border-r border-slate-300 text-right">
                      সর্বমোট ডেলিভারি মাল:
                    </td>
                    <td className="py-2.5 px-3 border-r border-slate-300 text-center">
                      {totalBundles > 0 ? formatBundleLabel(totalBundles) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-base">
                      {toBnDigits(totalPieces)} পিস
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Dashed Separator */}
              <div className="my-4 border-t-2 border-dashed border-slate-500" />

              {/* Bottom Section: Transport Name + Megal PAID/DUE Seal */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div className="space-y-2.5 flex-1">
                  <div className="p-3.5 border-2 border-slate-400 rounded-lg bg-slate-50">
                    <span className="text-xs font-semibold text-slate-600 block">
                      ট্রান্সপোর্ট / কুরিয়ারের নাম:
                    </span>
                    <span className="text-base font-bold text-blue-950 block mt-0.5">
                      {order.transportName ||
                        (order.deliveryZone === 'inside_dhaka'
                          ? 'ফ্যাক্টরি নিজস্ব ভ্যান (ঢাকার ভেতরে)'
                          : 'নির্ধারিত কুরিয়ার / ট্রান্সপোর্ট')}
                    </span>
                    {order.courierTrackingNo && (
                      <span className="text-xs font-mono text-slate-700 block mt-0.5">
                        রসিদ / বুকিং নং: {order.courierTrackingNo}
                      </span>
                    )}
                  </div>

                  {order.notes && (
                    <p className="text-xs text-slate-700">
                      <strong>নোট:</strong> {order.notes}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500">
                    ভ্যান ড্রাইভারের কপি — কুরিয়ারে/ট্রান্সপোর্টে মাল বুকিং করার পর স্বাক্ষরসহ অফিসে জমা দিন।
                  </p>
                </div>

                {/* Megal Accessories Official PAID / DUE Seal */}
                <div className="shrink-0 flex flex-col items-center justify-center min-w-[170px]">
                  {renderSeal(false)}
                </div>
              </div>

              {/* Signatures */}
              <div className="mt-14 pt-4 grid grid-cols-3 gap-6 text-xs text-slate-700">
                <div>
                  <div className="border-t border-slate-500 pt-1.5 font-semibold">
                    ভ্যান ড্রাইভারের স্বাক্ষর
                  </div>
                </div>
                <div className="text-center">
                  <div className="border-t border-slate-500 pt-1.5 font-semibold">
                    কুরিয়ার / ক্রেতার স্বাক্ষর
                  </div>
                </div>
                <div className="text-right">
                  <div className="border-t border-slate-500 pt-1.5 font-semibold">
                    ম্যানেজার স্বাক্ষর ({settings.shopNameBn})
                  </div>
                </div>
              </div>
            </div>
          ) : mode === 'a4' ? (
            /* A4 Full Financial Invoice */
            <div
              id="print-sheet"
              className="print-a4 relative mx-auto w-full min-w-[680px] sm:min-w-0 max-w-[800px] bg-white border border-slate-300 p-5 sm:p-9 text-slate-900 shadow-xs"
            >
              {/* Top Header */}
              <div className="flex items-start justify-between border-b-2 border-blue-950 pb-4 gap-4">
                <div className="flex items-start gap-3.5">
                  <img
                    src={LOGO_FULL_TRANSPARENT}
                    alt="Megal Accessories"
                    className="h-16 sm:h-20 w-auto object-contain shrink-0"
                  />
                  <div>
                    <h1 className="text-lg sm:text-xl font-bold tracking-tight text-blue-950">
                      {settings.shopName} ({settings.shopNameBn})
                    </h1>
                    <p className="text-xs font-semibold text-orange-700 mt-0.5">{settings.motto}</p>
                    <p className="text-xs text-slate-700 mt-1">ঠিকানা: {settings.chawkAddress}</p>
                    <p className="text-xs font-mono text-slate-800 mt-0.5">
                      মোবাইল: {settings.phone} · ম্যানেজার: {settings.managerPhone}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 block">
                    INVOICE / ক্যাশ ও বাকি মেমো
                  </span>
                  <span className="font-mono text-lg font-bold text-slate-900 block mt-0.5">
                    {order.orderCode}
                  </span>
                  <span className="text-xs text-slate-700 block mt-1">
                    তারিখ ও সময়:{' '}
                    <span className="font-mono">{formatDateTime(order.createdAt)}</span>
                  </span>
                </div>
              </div>

              {/* 2-Box Customer & Order Info Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5 text-xs">
                <div className="border border-slate-300 rounded-lg p-3.5 bg-slate-50/40 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 border-b border-slate-200 pb-1 mb-1.5">
                    ক্রেতা ও ফ্যাক্টরির তথ্য (CUSTOMER)
                  </div>
                  <p className="font-bold text-sm text-slate-900">নাম: {order.customerName}</p>
                  {order.factoryName && (
                    <p className="font-semibold text-slate-800">ফ্যাক্টরি/প্রতিষ্ঠান: {order.factoryName}</p>
                  )}
                  <p className="text-slate-800">
                    মোবাইল: <span className="font-mono font-semibold">{order.customerPhone}</span>
                  </p>
                  <p className="text-slate-700">
                    {order.upazila ? `উপজেলা: ${order.upazila}, ` : ''}
                    {order.district ? `জেলা: ${order.district} · ` : ''}
                    ঠিকানা: {order.customerAddress}
                  </p>
                  <p className="text-slate-600">ডেলিভারি জোন: {zoneLabel}</p>
                </div>

                <div className="border border-slate-300 rounded-lg p-3.5 bg-slate-50/40 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 border-b border-slate-200 pb-1 mb-1.5">
                    অর্ডার ও পেমেন্ট তথ্য (ORDER INFO)
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600">অবস্থা (Status):</span>
                    <span className="font-bold text-slate-900">{order.status}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600">পেমেন্ট মাধ্যম:</span>
                    <span className="font-bold text-slate-900 text-right">
                      {order.paymentMethod}
                      {order.bankName ? ` (${order.bankName})` : ''}
                    </span>
                  </div>
                  {(order.senderNumber || order.trxId) && (
                    <div className="flex justify-between gap-2 text-[11px]">
                      <span className="text-slate-600">প্রেরক / TrxID:</span>
                      <span className="font-mono font-semibold text-slate-800 text-right">
                        {order.senderNumber ? `${order.senderNumber}` : ''}
                        {order.senderNumber && order.trxId ? ' · ' : ''}
                        {order.trxId ? `TrxID: ${order.trxId}` : ''}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 items-center">
                    <span className="text-slate-600">পেমেন্ট অবস্থা:</span>
                    {isPaidStamp ? (
                      <span className="font-bold text-emerald-800">Paid (পরিশোধিত)</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[11px]">
                        {order.paymentStatus === 'Partial' ? 'Partial (আংশিক বাকি)' : 'Due (বাকি)'}
                      </span>
                    )}
                  </div>
                  {order.transportName && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600">ট্রান্সপোর্ট/কুরিয়ার:</span>
                      <span className="font-semibold text-slate-900 text-right">
                        {order.transportName}
                      </span>
                    </div>
                  )}
                  {order.courierTrackingNo && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-600">কুরিয়ার ট্র্যাকিং:</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {order.courierTrackingNo}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-600">মাধ্যম:</span>
                    <span className="font-medium text-slate-800">{platformLabel}</span>
                  </div>
                </div>
              </div>

              {/* Itemized Table */}
              <table className="w-full text-xs mt-5 border border-slate-300 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-left text-slate-800">
                    <th className="py-2.5 px-2.5 border-r border-slate-200 w-10">#</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-200">পণ্যের বিবরণ</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-200">বান্ডিল / সাইজ</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-200 text-right">পরিমাণ</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-200 text-right">দর (রেট)</th>
                    <th className="py-2.5 px-2.5 text-right">মোট</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-slate-200">
                      <td className="py-2.5 px-2.5 border-r border-slate-200 font-mono text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-2.5 border-r border-slate-200">
                        <span className="font-semibold text-slate-900 block">{item.name}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {item.sku} · {item.color}
                        </span>
                      </td>
                      <td className="py-2.5 px-2.5 border-r border-slate-200 text-slate-700">
                        {item.bundleQty && item.bundleQty > 0
                          ? formatBundleLabel(item.bundleQty)
                          : item.size}
                      </td>
                      <td className="py-2.5 px-2.5 border-r border-slate-200 text-right font-mono tabular-nums">
                        {item.qty} পিস
                      </td>
                      <td className="py-2.5 px-2.5 border-r border-slate-200 text-right font-mono tabular-nums">
                        {formatBDT(item.unitPrice)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatBDT(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Bottom 2-Column Split: QR Tracking + Terms | Totals + PAID/DUE Seal */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-6 items-start relative">
                <div className="sm:col-span-6 space-y-3 text-xs">
                  {qrDataUrl && (
                    <div className="border border-slate-300 rounded-lg p-3 flex items-center gap-3 bg-slate-50/40">
                      <img
                        src={qrDataUrl}
                        alt={`Track ${order.orderCode}`}
                        className="w-20 h-20 border border-slate-200 bg-white p-0.5 shrink-0"
                      />
                      <div className="space-y-1 min-w-0">
                        <span className="font-bold text-slate-900 block">
                          অর্ডার লাইভ ট্র্যাক করুন
                        </span>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          QR কোড স্ক্যান করে বা ওয়েবসাইটে চালান কোড দিয়ে সরাসরি ডেলিভারি অবস্থা দেখুন।
                        </p>
                        <span className="font-mono text-[10px] text-blue-900 block truncate">
                          ?track={order.orderCode}
                        </span>
                      </div>
                    </div>
                  )}

                  {order.notes && (
                    <p className="p-2.5 bg-slate-50 border border-slate-200 rounded text-slate-700">
                      <strong>নোট:</strong> {order.notes}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    বিক্রিত মালামাল সারাদেশে ট্রান্সপোর্ট/কুরিয়ারের মাধ্যমে সরবরাহ করা হয়। মাল বুঝে পাওয়ার ২৪ ঘণ্টার মধ্যে কোনো সমস্যা থাকলে জানাতে হবে।
                  </p>
                </div>

                <div className="sm:col-span-6 relative flex flex-col items-end">
                  {/* Megal PAID or DUE Stamp */}
                  <div className="pointer-events-none select-none absolute -left-4 sm:-left-10 -top-4 z-10">
                    {renderSeal(false)}
                  </div>

                  <div className="w-full max-w-xs border border-slate-300 rounded-lg p-3.5 space-y-1.5 text-xs bg-slate-50/50">
                    <div className="flex justify-between">
                      <span className="text-slate-600">সাবটোটাল (Subtotal)</span>
                      <span className="font-mono tabular-nums">{formatBDT(order.subtotal)}</span>
                    </div>
                    {order.discountTotal > 0 && (
                      <div className="flex justify-between text-rose-700">
                        <span>ডিসকাউন্ট</span>
                        <span className="font-mono tabular-nums">
                          -{formatBDT(order.discountTotal)}
                        </span>
                      </div>
                    )}
                    {order.deliveryFee > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-600">ডেলিভারি / ট্রান্সপোর্ট ভাড়া</span>
                        <span className="font-mono tabular-nums">{formatBDT(order.deliveryFee)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-bold border-t border-slate-900 pt-1.5">
                      <span>সর্বমোট বিল (Net Total)</span>
                      <span className="font-mono tabular-nums">{formatBDT(order.netTotal)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-800 font-bold">
                      <span>পেইড / জমা (Paid)</span>
                      <span className="font-mono tabular-nums">{formatBDT(order.paidAmount)}</span>
                    </div>
                    <div
                      className={`flex justify-between font-bold border-t border-slate-300 pt-1.5 text-sm ${
                        dueAmount > 0 ? 'text-rose-700' : 'text-slate-700'
                      }`}
                    >
                      <span>বাকি / ডিউ (Due)</span>
                      <span className="font-mono tabular-nums">{formatBDT(dueAmount)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Signatures */}
              <div className="mt-14 pt-4 grid grid-cols-2 gap-12 text-xs text-slate-700">
                <div>
                  <div className="border-t border-slate-500 pt-1.5 w-48 font-semibold">
                    ক্রেতার স্বাক্ষর (Customer Sign)
                  </div>
                </div>
                <div className="text-right">
                  <div className="border-t border-slate-500 pt-1.5 w-52 ml-auto font-semibold">
                    ম্যানেজার স্বাক্ষর (Manager Sign)
                  </div>
                </div>
              </div>
            </div>
          ) : mode === 'blank' ? (
            /* Blank / Customizable Invoice Sheet */
            <div
              id="print-sheet"
              className="print-a4 relative mx-auto w-full min-w-[680px] sm:min-w-0 max-w-[800px] bg-white border border-slate-300 p-5 sm:p-9 text-slate-900 shadow-xs"
            >
              {/* Header */}
              {(blankConfig.showBranding || blankConfig.showContact || blankConfig.showOrderMeta) && (
                <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4 gap-4">
                  <div className="flex items-start gap-3.5">
                    {blankConfig.showBranding && (
                      <img
                        src={LOGO_FULL_TRANSPARENT}
                        alt="Megal Accessories"
                        className="h-16 sm:h-20 w-auto object-contain shrink-0"
                      />
                    )}
                    <div>
                      {blankConfig.showBranding && (
                        <>
                          <h1 className="text-xl font-bold tracking-tight text-blue-950">
                            {settings.shopNameBn} ({settings.shopName})
                          </h1>
                          <p className="text-xs font-semibold text-orange-700 mt-0.5">{settings.motto}</p>
                        </>
                      )}
                      {blankConfig.showContact && (
                        <>
                          <p className="text-xs text-slate-700 mt-1">ঠিকানা: {settings.chawkAddress}</p>
                          <p className="text-xs font-mono text-slate-800 mt-0.5">
                            মোবাইল: {settings.phone} · ম্যানেজার: {settings.managerPhone}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold rounded">
                      ইনভয়েস / চালান
                    </span>
                    {blankConfig.showOrderMeta ? (
                      <>
                        <span className="font-mono text-base font-bold text-slate-900 block mt-1.5">
                          নং: {order.orderCode}
                        </span>
                        <span className="text-xs text-slate-700 block mt-0.5 font-mono">
                          তারিখ: {formatDateTime(order.createdAt)}
                        </span>
                      </>
                    ) : (
                      <div className="mt-2 space-y-1.5 text-xs text-slate-700 text-right">
                        <div>চালান নং: ..............................</div>
                        <div>তারিখ: ..................................</div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Customer Details Box (Populated or Blank Lines) */}
              {blankConfig.showCustomerInfo ? (
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border border-slate-300 rounded-lg p-3.5 bg-slate-50/40">
                  <div>
                    <strong>নাম:</strong> {order.customerName}
                  </div>
                  <div>
                    <strong>মোবাইল:</strong> <span className="font-mono">{order.customerPhone}</span>
                  </div>
                  <div>
                    <strong>ফ্যাক্টরি / প্রতিষ্ঠান:</strong> {order.factoryName || order.customerName}
                  </div>
                  <div>
                    <strong>জেলা / উপজেলা:</strong>{' '}
                    {[order.upazila, order.district].filter(Boolean).join(', ') || '—'}
                  </div>
                  <div className="sm:col-span-2">
                    <strong>ঠিকানা:</strong> {order.customerAddress}
                  </div>
                </div>
              ) : (
                <div className="mt-4 border border-slate-300 rounded-lg p-4 space-y-3 text-xs text-slate-700">
                  <div className="grid grid-cols-2 gap-4">
                    <div>নাম: .......................................................................</div>
                    <div>মোবাইল: .................................................................</div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>ফ্যাক্টরি / প্রতিষ্ঠান: .............................................</div>
                    <div>জেলা / উপজেলা: .....................................................</div>
                  </div>
                  <div>ঠিকানা: ........................................................................................................................................</div>
                </div>
              )}

              {/* Items Table */}
              <table className="w-full text-xs mt-5 border border-slate-400 border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-400 text-slate-900">
                    <th className="py-2.5 px-2.5 border-r border-slate-300 w-10 text-center">নং</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-300 text-left">পণ্যের বিবরণ</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-300 text-center w-28">বান্ডিল</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-300 text-right w-24">পরিমাণ</th>
                    <th className="py-2.5 px-2.5 border-r border-slate-300 text-right w-24">দর</th>
                    <th className="py-2.5 px-2.5 text-right w-28">মোট টাকা</th>
                  </tr>
                </thead>
                <tbody>
                  {blankConfig.showItems
                    ? order.items.map((item, idx) => (
                        <tr key={idx} className="border-b border-slate-300">
                          <td className="py-2.5 px-2.5 border-r border-slate-300 text-center font-mono">
                            {toBnDigits(idx + 1)}
                          </td>
                          <td className="py-2.5 px-2.5 border-r border-slate-300 font-semibold">
                            {item.name} ({item.color})
                          </td>
                          <td className="py-2.5 px-2.5 border-r border-slate-300 text-center">
                            {item.bundleQty ? formatBundleLabel(item.bundleQty) : '—'}
                          </td>
                          <td className="py-2.5 px-2.5 border-r border-slate-300 text-right font-mono">
                            {item.qty} পিস
                          </td>
                          <td className="py-2.5 px-2.5 border-r border-slate-300 text-right font-mono">
                            {blankConfig.showRatesTotals ? formatBDT(item.unitPrice) : ''}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono font-semibold">
                            {blankConfig.showRatesTotals ? formatBDT(item.lineTotal) : ''}
                          </td>
                        </tr>
                      ))
                    : Array.from({ length: blankConfig.blankRowCount }).map((_, idx) => (
                        <tr key={idx} className="border-b border-slate-300 h-9">
                          <td className="py-2 px-2.5 border-r border-slate-300 text-center font-mono text-slate-400">
                            {toBnDigits(idx + 1)}
                          </td>
                          <td className="py-2 px-2.5 border-r border-slate-300" />
                          <td className="py-2 px-2.5 border-r border-slate-300" />
                          <td className="py-2 px-2.5 border-r border-slate-300" />
                          <td className="py-2 px-2.5 border-r border-slate-300" />
                          <td className="py-2 px-2.5" />
                        </tr>
                      ))}
                </tbody>
              </table>

              {/* Footer Grid */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                <div className="sm:col-span-6 space-y-2 text-xs">
                  {blankConfig.showTransport && (
                    <div className="p-3 border border-slate-300 rounded-lg bg-slate-50/40">
                      <span className="text-slate-600 block text-[11px]">ট্রান্সপোর্ট / কুরিয়ারের নাম:</span>
                      <span className="font-bold text-slate-900 block mt-1">
                        {blankConfig.showOrderMeta && order.transportName
                          ? order.transportName
                          : '..................................................................'}
                      </span>
                    </div>
                  )}
                  {blankConfig.showQr && qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt={`Track ${order.orderCode}`}
                      className="w-16 h-16 border border-slate-200 bg-white p-0.5"
                    />
                  )}
                </div>

                <div className="sm:col-span-6 flex items-start justify-end gap-4">
                  {blankConfig.showSeal && <div className="shrink-0">{renderSeal(true)}</div>}
                  <div className="w-60 border border-slate-300 rounded-lg p-3 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span>সর্বমোট বিল:</span>
                      <span className="font-mono font-bold">
                        {blankConfig.showRatesTotals ? formatBDT(order.netTotal) : '..................'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>পেইড / জমা:</span>
                      <span className="font-mono font-bold">
                        {blankConfig.showRatesTotals ? formatBDT(order.paidAmount) : '..................'}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-slate-300 pt-1.5 font-bold">
                      <span>বাকি / ডিউ:</span>
                      <span className="font-mono">
                        {blankConfig.showRatesTotals ? formatBDT(dueAmount) : '..................'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {blankConfig.showSignatures && (
                <div className="mt-14 pt-4 grid grid-cols-2 gap-12 text-xs text-slate-700">
                  <div>
                    <div className="border-t border-slate-500 pt-1.5 w-48 font-semibold">
                      ক্রেতার স্বাক্ষর
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="border-t border-slate-500 pt-1.5 w-52 ml-auto font-semibold">
                      ম্যানেজার স্বাক্ষর{blankConfig.showBranding ? ` (${settings.shopNameBn})` : ''}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* 80mm or 58mm Thermal POS Receipt */
            <div
              id="print-sheet"
              className={`mx-auto ${
                mode === 'thermal58'
                  ? 'print-thermal-58 w-[220px] p-3 text-[10px]'
                  : 'print-thermal w-[302px] p-4 text-[11px]'
              } bg-white border border-slate-300 text-black font-mono leading-tight shadow-xs`}
            >
              <div className="text-center border-b border-dashed border-slate-500 pb-2.5">
                <img
                  src={mode === 'thermal58' ? LOGO_THERMAL_58MM : LOGO_THERMAL_80MM}
                  alt="Megal Accessories"
                  className={`${mode === 'thermal58' ? 'w-32' : 'w-44'} h-auto mx-auto mb-1.5`}
                />
                <div className="text-[9px]">ঠিকানা: {settings.chawkAddress}</div>
                <div className="text-[10px] font-bold">মোবাইল: {settings.phone}</div>
              </div>

              <div className="py-2 border-b border-dashed border-slate-500 space-y-0.5 text-[10px]">
                <div className="flex justify-between font-bold">
                  <span>চালান: {order.orderCode}</span>
                  <span>{order.platform}</span>
                </div>
                <div>তারিখ: {formatDateTime(order.createdAt)}</div>
                <div>নাম: {order.customerName}</div>
                {order.factoryName && <div>ফ্যাক্টরি: {order.factoryName}</div>}
                <div>ফোন: {order.customerPhone}</div>
                <div>
                  ঠিকানা: {order.upazila ? `${order.upazila}, ` : ''}
                  {order.district ? `${order.district}, ` : ''}
                  {order.customerAddress}
                </div>
                {order.transportName && <div>ট্রান্সপোর্ট: {order.transportName}</div>}
                <div>
                  পেমেন্ট: {order.paymentMethod}
                  {order.bankName ? ` (${order.bankName})` : ''}
                </div>
                {order.senderNumber && <div>প্রেরক: {order.senderNumber}</div>}
                {order.trxId && <div>TrxID: {order.trxId}</div>}
              </div>

              <div className="py-2 border-b border-dashed border-slate-500 space-y-1.5">
                <div className="flex justify-between font-bold text-[10px] border-b border-slate-400 pb-1">
                  <span>পণ্য ও দর</span>
                  <span>টাকা</span>
                </div>
                {order.items.map((item, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="font-semibold">
                      {item.name}
                      {item.bundleQty && item.bundleQty > 0
                        ? ` (${item.bundleQty} বান্ডিল)`
                        : ''}
                    </div>
                    <div className="flex justify-between text-[10px] tabular-nums">
                      <span>
                        {item.qty} × ৳{Math.round(item.unitPrice)}
                      </span>
                      <span>৳{Math.round(item.lineTotal)}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="py-2 border-b border-dashed border-slate-500 space-y-0.5 tabular-nums">
                <div className="flex justify-between">
                  <span>সাবটোটাল:</span>
                  <span>{formatBDT(order.subtotal)}</span>
                </div>
                {order.discountTotal > 0 && (
                  <div className="flex justify-between">
                    <span>ডিসকাউন্ট:</span>
                    <span>-{formatBDT(order.discountTotal)}</span>
                  </div>
                )}
                {order.deliveryFee > 0 && (
                  <div className="flex justify-between">
                    <span>ডেলিভারি:</span>
                    <span>{formatBDT(order.deliveryFee)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-400">
                  <span>সর্বমোট বিল:</span>
                  <span>{formatBDT(order.netTotal)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>পেইড ({order.paymentMethod}):</span>
                  <span>{formatBDT(order.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>বাকি (DUE):</span>
                  <span>{formatBDT(dueAmount)}</span>
                </div>
              </div>

              <div className="my-2.5 flex justify-center">{renderSeal(true)}</div>

              <div className="pt-2 text-center space-y-2">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`Track ${order.orderCode}`}
                    className={`${mode === 'thermal58' ? 'w-16 h-16' : 'w-20 h-20'} mx-auto`}
                  />
                )}
                <div className="pt-4 border-t border-dashed border-slate-400 flex justify-between text-[9px]">
                  <span>ক্রেতার স্বাক্ষর</span>
                  <span>ম্যানেজার স্বাক্ষর</span>
                </div>
                <div className="text-[9px] font-semibold">
                  মেগাল এক্সেসরিজ — সারাদেশে বিশ্বস্ত অটো পার্টস সরবরাহকারী
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
