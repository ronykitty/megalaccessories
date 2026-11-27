import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { FileText, Printer, Receipt, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  LOGO_FULL_TRANSPARENT,
  LOGO_THERMAL_58MM,
  LOGO_THERMAL_80MM,
} from '../../data/seedData';
import type { Order } from '../../types';
import { formatBDT, formatDateTime } from '../../utils/format';

interface PrintVoucherModalProps {
  order: Order | null;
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

export const PrintVoucherModal: React.FC<PrintVoucherModalProps> = ({ order, onClose }) => {
  const { settings } = useStore();
  const [mode, setMode] = useState<'a4' | 'thermal80' | 'thermal58'>('a4');
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!order) return;
    const trackUrl = `${window.location.origin}/?track=${encodeURIComponent(order.orderCode)}`;
    QRCode.toDataURL(trackUrl, { width: 132, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [order]);

  if (!order) return null;

  const dueAmount = Math.max(0, order.netTotal - order.paidAmount);
  const isPaidStamp = order.paymentStatus === 'Paid' && dueAmount === 0;
  const zoneLabel =
    order.deliveryZone === 'inside_dhaka'
      ? 'ঢাকার ভেতরে'
      : order.deliveryZone === 'outside_dhaka'
        ? 'ঢাকার বাইরে কুরিয়ার'
        : 'সারাদেশে ট্রান্সপোর্ট';

  const platformLabel =
    order.platform === 'POS' ? 'ফ্যাক্টরি / কাউন্টার (POS)' : order.platform;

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
        <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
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
              A4 ডেলিভারি চালান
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

        {/* Printable Sheet Preview */}
        <div className="p-4 sm:p-6 bg-slate-100 max-h-[80vh] overflow-y-auto flex justify-center">
          {mode === 'a4' ? (
            <div
              id="print-sheet"
              className="print-a4 relative w-full max-w-[800px] bg-white border border-slate-300 p-7 sm:p-9 text-slate-900 shadow-xs"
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
                    <p className="text-xs font-semibold text-orange-700 mt-0.5">
                      {settings.motto}
                    </p>
                    <p className="text-xs text-slate-700 mt-1">
                      ঠিকানা: {settings.chawkAddress}
                    </p>
                    <p className="text-xs font-mono text-slate-800 mt-0.5">
                      মোবাইল: {settings.phone} · bKash/Nagad: {settings.bkashNumber}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 block">
                    INVOICE / ডেলিভারি চালান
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
                    বিল ও ডেলিভারি ঠিকানা (CUSTOMER)
                  </div>
                  <p className="font-bold text-sm text-slate-900">নাম: {order.customerName}</p>
                  <p className="text-slate-800">
                    ফোন: <span className="font-mono font-semibold">{order.customerPhone}</span>
                  </p>
                  <p className="text-slate-700">ঠিকানা: {order.customerAddress}</p>
                  <p className="text-slate-600">ডেলিভারি জোন: {zoneLabel}</p>
                </div>

                <div className="border border-slate-300 rounded-lg p-3.5 bg-slate-50/40 space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 border-b border-slate-200 pb-1 mb-1.5">
                    অর্ডার ও ডেলিভারি তথ্য (ORDER INFO)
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
                        {order.paymentStatus === 'Partial' ? 'Partial (আংশিক)' : 'Due (বাকি)'}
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
                    <th className="py-2.5 px-2.5 border-r border-slate-200">সাইজ / কালার</th>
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
                        <span className="font-mono text-[10px] text-slate-500">{item.sku}</span>
                      </td>
                      <td className="py-2.5 px-2.5 border-r border-slate-200 text-slate-700">
                        {item.size} · {item.color}
                      </td>
                      <td className="py-2.5 px-2.5 border-r border-slate-200 text-right font-mono tabular-nums">
                        {item.qty} {item.unitType}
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

              {/* Bottom 2-Column Split: QR Tracking + Terms | Totals + Round PAID Stamp */}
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
                  {/* Round Red PAID Rubber Stamp Seal (only when Paid & dueAmount === 0) */}
                  {isPaidStamp && (
                    <div
                      aria-label="PAID পরিশোধিত সীল"
                      className="pointer-events-none select-none absolute -left-4 sm:-left-10 -top-4 z-10 w-36 h-36 rounded-full border-[3.5px] border-red-700/90 bg-white/75 flex flex-col items-center justify-center text-red-700 shadow-xs -rotate-12"
                    >
                      <div className="w-[126px] h-[126px] rounded-full border border-red-700/60 flex flex-col items-center justify-center px-2 text-center">
                        <span className="text-[9px] font-bold tracking-tight text-red-700">
                          {settings.shopNameBn}
                        </span>
                        <span className="text-2xl font-black tracking-widest leading-none mt-0.5 text-red-700">
                          PAID
                        </span>
                        <span className="text-[11px] font-bold mt-0.5 text-red-700">
                          পরিশোধিত
                        </span>
                        <div className="w-24 border-t border-red-700/80 my-1" />
                        <span className="text-[8px] font-mono font-bold text-red-700 leading-none">
                          {formatStampTimestamp(order.updatedAt || order.createdAt)}
                        </span>
                      </div>
                    </div>
                  )}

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
                    <div className="flex justify-between">
                      <span className="text-slate-600">ডেলিভারি / ট্রান্সপোর্ট ভাড়া</span>
                      <span className="font-mono tabular-nums">{formatBDT(order.deliveryFee)}</span>
                    </div>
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
          ) : (
            /* 80mm or 58mm Thermal POS Receipt */
            <div
              id="print-sheet"
              className={`${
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
                <div>তারিখ ও সময়: {formatDateTime(order.createdAt)}</div>
                <div>নাম: {order.customerName}</div>
                <div>ফোন: {order.customerPhone}</div>
                <div>ঠিকানা: {order.customerAddress}</div>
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
                      {item.name} ({item.color})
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
                <div className="flex justify-between">
                  <span>ডেলিভারি:</span>
                  <span>{formatBDT(order.deliveryFee)}</span>
                </div>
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

              {isPaidStamp && (
                <div className="my-2.5 flex justify-center">
                  <div className="w-24 h-24 rounded-full border-2 border-red-700 flex flex-col items-center justify-center text-red-700 -rotate-12 text-center">
                    <span className="text-[7px] font-bold">{settings.shopNameBn}</span>
                    <span className="text-base font-black leading-none">PAID</span>
                    <span className="text-[8px] font-bold">পরিশোধিত</span>
                    <span className="text-[7px] mt-0.5">{formatStampTimestamp(order.createdAt)}</span>
                  </div>
                </div>
              )}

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
