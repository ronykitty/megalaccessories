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
                mode === 'a4' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              A4 ডেলিভারি চালান
            </button>
            <button
              type="button"
              onClick={() => setMode('thermal80')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                mode === 'thermal80' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              80mm থার্মাল
            </button>
            <button
              type="button"
              onClick={() => setMode('thermal58')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors ${
                mode === 'thermal58' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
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
        <div className="p-6 bg-slate-100 max-h-[78vh] overflow-y-auto flex justify-center">
          {mode === 'a4' ? (
            <div
              id="print-sheet"
              className="print-a4 w-full max-w-[790px] bg-white border border-slate-200 p-8 text-slate-900 shadow-xs"
            >
              {/* A4 Chalan Header with Official Megal Accessories Logo */}
              <div className="flex items-start justify-between border-b-2 border-blue-950 pb-5 gap-4">
                <div className="flex items-start gap-4">
                  <img
                    src={LOGO_FULL_TRANSPARENT}
                    alt="Megal Accessories"
                    className="h-20 w-auto object-contain shrink-0"
                  />
                  <div>
                    <h1 className="text-xl font-bold tracking-tight text-blue-950 uppercase">
                      {settings.shopName} ({settings.shopNameBn})
                    </h1>
                    <p className="text-xs font-semibold text-orange-700 mt-0.5">
                      {settings.motto}
                    </p>
                    <p className="text-xs text-slate-600 mt-1">{settings.chawkAddress}</p>
                    <p className="text-xs text-slate-600">{settings.address}</p>
                    <p className="text-xs font-mono text-slate-800 mt-0.5">
                      মোবাইল: {settings.phone} · bKash/Nagad: {settings.bkashNumber}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-900 block">
                    ডেলিভারি চালান / ক্যাশ মেমো
                  </span>
                  <span className="font-mono text-lg font-bold text-slate-900 block mt-0.5">
                    {order.orderCode}
                  </span>
                  <span className="text-xs font-mono text-slate-700 block mt-1">
                    তারিখ ও সময়: {formatDateTime(order.createdAt)}
                  </span>
                  <span className="text-xs font-semibold text-slate-800 block mt-0.5">
                    স্ট্যাটাস: {order.status} ({order.paymentStatus})
                  </span>
                </div>
              </div>

              {/* Customer & Transport Info */}
              <div className="grid grid-cols-2 gap-6 py-4 border-b border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 font-semibold block mb-1">ক্রেতা / পার্টি তথ্য:</span>
                  <p className="font-bold text-sm text-slate-900">নাম: {order.customerName}</p>
                  <p className="font-mono text-slate-800 mt-0.5">ফোন: {order.customerPhone}</p>
                  <p className="text-slate-700 mt-0.5">ঠিকানা: {order.customerAddress}</p>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 font-semibold block mb-1">
                    ট্রান্সপোর্ট ও পেমেন্ট বিবরণ:
                  </span>
                  <p className="text-slate-800">
                    মাধ্যম: <strong>{order.platform}</strong> · জোন:{' '}
                    <strong>{order.deliveryZone.replace('_', ' ')}</strong>
                  </p>
                  {order.transportName && (
                    <p className="text-slate-800 mt-0.5">
                      ট্রান্সপোর্ট: <strong>{order.transportName}</strong>
                    </p>
                  )}
                  {order.courierTrackingNo && (
                    <p className="font-mono text-slate-700 mt-0.5">
                      ট্র্যাকিং নং: {order.courierTrackingNo}
                    </p>
                  )}
                  <p className="text-slate-800 mt-0.5">
                    পেমেন্ট: <strong>{order.paymentMethod}</strong>
                    {order.trxId ? ` (TrxID: ${order.trxId})` : ''}
                  </p>
                </div>
              </div>

              {/* Itemized Table */}
              <table className="w-full text-xs mt-4 border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-300 text-left text-slate-700 bg-slate-50">
                    <th className="py-2.5 px-2">#</th>
                    <th className="py-2.5 px-2">পণ্যের বিবরণ</th>
                    <th className="py-2.5 px-2">সাইজ / কালার</th>
                    <th className="py-2.5 px-2 text-right">পরিমাণ</th>
                    <th className="py-2.5 px-2 text-right">দর (রেট)</th>
                    <th className="py-2.5 px-2 text-right">মোট টাকা</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-slate-200">
                      <td className="py-2.5 px-2 font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-2">
                        <span className="font-semibold text-slate-900 block">{item.name}</span>
                        <span className="font-mono text-[10px] text-slate-500">{item.sku}</span>
                      </td>
                      <td className="py-2.5 px-2 text-slate-700">
                        {item.size} · {item.color}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {item.qty} {item.unitType}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatBDT(item.unitPrice)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums">
                        {formatBDT(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals Box */}
              <div className="mt-6 flex flex-col sm:flex-row justify-between gap-6 items-end">
                <div className="text-xs text-slate-600 max-w-sm space-y-2">
                  {order.notes && (
                    <p className="p-2 bg-slate-50 border border-slate-200 rounded">
                      <strong>নোট:</strong> {order.notes}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500">
                    বিক্রিত মালামাল সারাদেশে ট্রান্সপোর্ট/কুরিয়ারের মাধ্যমে সরবরাহ করা হয়। মাল বুঝে পাওয়ার ২৪ ঘণ্টার মধ্যে কোনো সমস্যা থাকলে জানাতে হবে।
                  </p>
                </div>

                <div className="w-72 border border-slate-200 rounded-lg p-3.5 space-y-1.5 text-xs bg-slate-50/50">
                  <div className="flex justify-between">
                    <span className="text-slate-600">মোট বিল (Subtotal)</span>
                    <span className="font-mono tabular-nums">{formatBDT(order.subtotal)}</span>
                  </div>
                  {order.discountTotal > 0 && (
                    <div className="flex justify-between text-rose-700">
                      <span>ডিসকাউন্ট</span>
                      <span className="font-mono tabular-nums">-{formatBDT(order.discountTotal)}</span>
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
                  <div className="flex justify-between font-bold text-rose-700 border-t border-slate-300 pt-1 text-sm">
                    <span>ডিউ / বাকি (Due)</span>
                    <span className="font-mono tabular-nums">{formatBDT(dueAmount)}</span>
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
                <div className="text-[9px]">{settings.chawkAddress}</div>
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

              <div className="pt-3 text-center space-y-2">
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
