import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  MessageSquareText,
  Printer,
  Search,
  ShoppingCart,
  Sparkles,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BD_BANKS } from '../../data/seedData';
import type {
  DeliveryZone,
  Order,
  OrderItem,
  OrderPlatform,
  OrderStatus,
  PaymentMethod,
  Product,
} from '../../types';
import { formatBDT, formatDateTime } from '../../utils/format';
import { PrintVoucherModal } from './PrintVoucherModal';

interface PosLine {
  productId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  unitType: Product['unitType'];
  qtyInput: string;
  priceInput: string;
  discountMode: 'flat' | 'percent';
  discountInput: string;
  unitCost: number;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
];

export const PosOrdersTab: React.FC = () => {
  const {
    products,
    orders,
    customers,
    coupons,
    settings,
    authToken,
    authUser,
    placeOrder,
    updateOrderStatus,
    updateOrderPayment,
    archiveAndDeleteRecord,
  } = useStore();

  const [subTab, setSubTab] = useState<'pos' | 'orders'>('pos');
  const [posSearch, setPosSearch] = useState('');
  const [posCart, setPosCart] = useState<PosLine[]>([]);
  const [custPhone, setCustPhone] = useState('');
  const [custName, setCustName] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [zone, setZone] = useState<DeliveryZone>('transport');
  const [transportName, setTransportName] = useState('');
  const [platform, setPlatform] = useState<OrderPlatform>('POS');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [bankName, setBankName] = useState(BD_BANKS[0]);
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [paidInput, setPaidInput] = useState<string>('');
  const [couponCode, setCouponCode] = useState('');
  const [extraDeliveryFeeInput, setExtraDeliveryFeeInput] = useState<string>('');
  const [posNote, setPosNote] = useState('');
  const [posError, setPosError] = useState('');
  const [posSuccessOrder, setPosSuccessOrder] = useState<Order | null>(null);

  // AI Inbox Order Extractor
  const [inboxText, setInboxText] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractMessage, setExtractMessage] = useState('');

  // Orders Management state
  const [orderSearch, setOrderSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [courierDraftId, setCourierDraftId] = useState<string | null>(null);
  const [courierCodeInput, setCourierCodeInput] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredPosProducts = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return products.filter(
      (p) =>
        p.active &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.capacitySize.toLowerCase().includes(q))
    );
  }, [posSearch, products]);

  const addPosLine = (p: Product, color?: string) => {
    const chosenColor = color || p.colors[0] || 'Standard';
    setPosCart((prev) => {
      const idx = prev.findIndex((l) => l.productId === p.id && l.color === chosenColor);
      if (idx >= 0) {
        const next = [...prev];
        const currentQty = Math.max(0, Number(next[idx].qtyInput) || 0);
        next[idx] = { ...next[idx], qtyInput: String(currentQty + 1) };
        return next;
      }
      return [
        ...prev,
        {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          size: p.capacitySize,
          color: chosenColor,
          unitType: p.unitType,
          qtyInput: '',
          priceInput: String(p.retailPrice),
          discountMode: 'flat',
          discountInput: '',
          unitCost: p.purchaseCost,
        },
      ];
    });
  };

  const getLineNums = (line: PosLine) => {
    const qty = Math.max(0, Number(line.qtyInput) || 0);
    const unitPrice = Math.max(0, Number(line.priceInput) || 0);
    const discVal = Math.max(0, Number(line.discountInput) || 0);
    const gross = unitPrice * qty;
    const disc = line.discountMode === 'percent' ? Math.round((gross * discVal) / 100) : discVal;
    const discountAmount = Math.min(gross, Math.max(0, disc));
    return {
      qty,
      unitPrice,
      discountAmount,
      lineTotal: Math.max(0, gross - discountAmount),
    };
  };

  const posSubtotal = posCart.reduce((s, l) => s + getLineNums(l).lineTotal, 0);
  const activeCoupon = coupons.find(
    (c) => c.active && c.code.toUpperCase() === couponCode.trim().toUpperCase()
  );
  const couponDisc =
    activeCoupon && posSubtotal >= activeCoupon.minOrderAmount
      ? activeCoupon.type === 'percent'
        ? Math.round((posSubtotal * activeCoupon.value) / 100)
        : activeCoupon.value
      : 0;
  const extraDeliveryFee = Math.max(0, Number(extraDeliveryFeeInput) || 0);
  const posNetTotal = Math.max(0, posSubtotal - couponDisc + extraDeliveryFee);

  const handlePhoneAutofill = (phoneVal: string) => {
    setCustPhone(phoneVal);
    const clean = phoneVal.replace(/\s+/g, '');
    if (clean.length >= 6) {
      const found = customers.find((c) => c.phone.replace(/\s+/g, '') === clean);
      if (found) {
        setCustName(found.name);
        setCustAddress(found.address);
        setZone(found.defaultZone);
      }
    }
  };

  const handleZoneChange = (newZone: DeliveryZone) => {
    setZone(newZone);
    // Keep delivery fee 0 unless settings explicitly configured a non-zero custom fee
    const fee =
      newZone === 'inside_dhaka'
        ? settings.insideDhakaFee
        : newZone === 'outside_dhaka'
          ? settings.outsideDhakaFee
          : settings.transportBookingFee;
    setExtraDeliveryFeeInput(fee > 0 ? String(fee) : '');
  };

  const handleAiExtractOrder = async () => {
    if (!inboxText.trim()) return;
    setExtracting(true);
    setExtractMessage('');
    try {
      const res = await fetch('/api/ai/extract-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken ?? ''}`,
        },
        body: JSON.stringify({
          messageText: inboxText,
          catalogSummary: products.map((p) => ({
            sku: p.sku,
            name: p.name,
            size: p.capacitySize,
            colors: p.colors,
            unitType: p.unitType,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setExtractMessage(data.error ?? 'অর্ডার তথ্য বিশ্লেষণ করা যায়নি।');
      } else {
        if (data.customerName) setCustName(String(data.customerName));
        if (data.phone) setCustPhone(String(data.phone));
        if (data.address) setCustAddress(String(data.address));
        if (
          data.deliveryZone === 'inside_dhaka' ||
          data.deliveryZone === 'outside_dhaka' ||
          data.deliveryZone === 'transport'
        ) {
          handleZoneChange(data.deliveryZone);
        }
        if (data.notes) setPosNote(String(data.notes));
        setPlatform('Facebook');

        if (Array.isArray(data.items) && data.items.length > 0) {
          const nextLines: PosLine[] = [];
          for (const item of data.items) {
            const prod =
              products.find((p) => p.sku === item.matchedSku) ??
              products.find((p) =>
                p.name.toLowerCase().includes(String(item.itemName || '').toLowerCase().slice(0, 6))
              );
            if (prod) {
              const qty = Math.max(1, Number(item.qty) || 1);
              const price = qty >= prod.minWholesaleQty ? prod.wholesalePrice : prod.retailPrice;
              nextLines.push({
                productId: prod.id,
                sku: prod.sku,
                name: prod.name,
                size: prod.capacitySize,
                color: item.color || prod.colors[0] || 'Standard',
                unitType: prod.unitType,
                qtyInput: String(qty),
                priceInput: String(price),
                discountMode: 'flat',
                discountInput: '',
                unitCost: prod.purchaseCost,
              });
            }
          }
          if (nextLines.length > 0) {
            setPosCart(nextLines);
          }
        }
        setExtractMessage('মেসেজ থেকে ক্রেতার তথ্য ও পণ্য কার্টে যুক্ত হয়েছে।');
      }
    } catch (err) {
      setExtractMessage(err instanceof Error ? err.message : 'নেটওয়ার্ক ত্রুটি।');
    } finally {
      setExtracting(false);
    }
  };

  const handlePosSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPosError('');
    if (!posCart.length) {
      setPosError('অন্তত একটি প্রোডাক্ট সিলেক্ট করুন।');
      return;
    }
    const invalidLine = posCart.find((l) => (Number(l.qtyInput) || 0) <= 0);
    if (invalidLine) {
      setPosError(`"${invalidLine.name}"-এর পরিমাণ (Qty) লিখুন।`);
      return;
    }

    const items: OrderItem[] = posCart.map((l) => {
      const { qty, unitPrice, discountAmount, lineTotal } = getLineNums(l);
      return {
        productId: l.productId,
        sku: l.sku,
        name: l.name,
        size: l.size,
        color: l.color,
        unitType: l.unitType,
        qty,
        unitPrice,
        discountAmount,
        lineTotal,
        unitCost: l.unitCost,
      };
    });

    const paidNum = paidInput === '' ? posNetTotal : Math.max(0, Number(paidInput) || 0);
    const payStatus = paidNum >= posNetTotal ? 'Paid' : paidNum > 0 ? 'Partial' : 'Due';
    const isBankMethod = payMethod === 'Bank' || payMethod === 'Cheque';
    const isMfsMethod = payMethod === 'bKash' || payMethod === 'Nagad' || payMethod === 'Rocket';

    const res = await placeOrder({
      customerName: custName.trim() || 'ক্যাশ ক্রেতা',
      customerPhone: custPhone.trim() || '01700000000',
      customerAddress: custAddress.trim() || 'ফ্যাক্টরি / কাউন্টার ডেলিভারি',
      deliveryZone: zone,
      transportName: transportName.trim() || undefined,
      platform,
      paymentMethod: payMethod,
      paymentStatus: payStatus,
      paidAmount: paidNum,
      bankName: isBankMethod ? bankName : undefined,
      senderNumber: isMfsMethod ? senderNumber.trim() || undefined : undefined,
      trxId: isMfsMethod || isBankMethod ? trxId.trim() || undefined : undefined,
      couponCode: activeCoupon?.code,
      deliveryFee: extraDeliveryFee,
      discountTotal: couponDisc,
      notes: posNote.trim() || undefined,
      items,
      createdBy: authUser?.name ?? 'Staff',
    });

    if (!res.ok || !res.order) {
      setPosError(res.error ?? 'অর্ডার সেভ করা যায়নি।');
      return;
    }

    setPosSuccessOrder(res.order);
    setPosCart([]);
    setCustName('');
    setCustPhone('');
    setCustAddress('');
    setPaidInput('');
    setSenderNumber('');
    setTrxId('');
    setExtraDeliveryFeeInput('');
    setCouponCode('');
    setPosNote('');
    setTransportName('');
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [orderSearch, orders, statusFilter]);

  const copyWhatsAppConfirmation = (order: Order) => {
    const lines = order.items
      .map((i) => `• ${i.name} × ${i.qty} @ ৳${i.unitPrice} = ${formatBDT(i.lineTotal)}`)
      .join('\n');
    const due = Math.max(0, order.netTotal - order.paidAmount);
    const msg = `আসসালামু আলাইকুম ${order.customerName},\n*${settings.shopName}*-এ আপনার অর্ডার/চালান *${order.orderCode}* (${order.status})। \nতারিখ: ${formatDateTime(order.createdAt)}\n\n${lines}\n\n${order.deliveryFee > 0 ? `পরিবহন: ${formatBDT(order.deliveryFee)}\n` : ''}মোট বিল: ${formatBDT(order.netTotal)}\nপেইড: ${formatBDT(order.paidAmount)} | ডিউ/বাকি: ${formatBDT(due)}\nট্র্যাকিং: ${window.location.origin}/?track=${order.orderCode}`;
    navigator.clipboard.writeText(msg);
    setCopiedOrderId(order.id);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">অর্ডার ও ডেলিভারি চালান (POS)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            কাস্টমার অনুযায়ী কাস্টম রেট এন্ট্রি, ব্যাংক/মোবাইল ব্যাংকিং তথ্য, পেইড/ডিউ সীল এবং A4 ও থার্মাল চালান প্রিন্ট
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('pos')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              subTab === 'pos' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            নতুন অর্ডার / চালান তৈরি
          </button>
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              subTab === 'orders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            সকল অর্ডার ও চালান ({orders.length})
          </button>
        </div>
      </div>

      {subTab === 'pos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: AI Extractor + Product Picker */}
          <div className="lg:col-span-6 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <MessageSquareText className="w-4 h-4 text-blue-900" />
                  AI ইনবক্স অর্ডার রিডার (WhatsApp / Facebook মেসেজ)
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <textarea
                  rows={2}
                  value={inboxText}
                  onChange={(e) => setInboxText(e.target.value)}
                  placeholder='মেসেজ পেস্ট করুন যেমন: "ভাই ৫০ পিস ডাবল ক্যাসিং আর ১০০ পিস ৪ ইঞ্চি ট্রে পাঠান, কুমিল্লা, নাম সোহেল 01812345678"'
                  className="flex-1 p-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
                />
                <button
                  type="button"
                  disabled={extracting}
                  onClick={handleAiExtractOrder}
                  className="sm:w-32 h-10 sm:h-auto px-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {extracting ? 'বিশ্লেষণ...' : 'অটো ফিল'}
                </button>
              </div>
              {extractMessage && (
                <p className="text-xs text-emerald-800 font-medium">{extractMessage}</p>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder="প্রোডাক্ট খুঁজুন (ডাবল ক্যাসিং, সিঙ্গেল, ৭ ইঞ্চি, ৪ ইঞ্চি ট্রে)..."
                  className="w-full h-10 pl-9 pr-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
                {filteredPosProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={p.stockQty <= 0}
                    onClick={() => addPosLine(p)}
                    className="text-left p-3.5 border border-slate-200 hover:border-blue-800 disabled:opacity-50 rounded-lg bg-white transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                        <span>{p.sku}</span>
                        <span
                          className={
                            p.stockQty <= p.stockAlertThreshold ? 'text-rose-600 font-bold' : ''
                          }
                        >
                          মজুদ: {p.stockQty}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 mt-1">{p.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{p.capacitySize}</div>
                    </div>
                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-baseline justify-between text-xs font-mono tabular-nums">
                      <span className="font-bold text-blue-950 text-sm">
                        {formatBDT(p.retailPrice)}
                      </span>
                      <span className="text-[11px] text-slate-500">কার্টে যোগ +</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: POS Cart & Custom Rate Billing */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <form onSubmit={handlePosSubmit} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-blue-900" />
                  বিল ও চালান তৈরি ({posCart.length} আইটেম)
                </h2>
                {posCart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPosCart([])}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    সব মুছুন
                  </button>
                )}
              </div>

              {posSuccessOrder && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-emerald-950 block">
                      চালান {posSuccessOrder.orderCode} তৈরি সম্পন্ন
                    </span>
                    <span className="text-emerald-800 font-mono">
                      মোট: {formatBDT(posSuccessOrder.netTotal)} · পেইড:{' '}
                      {formatBDT(posSuccessOrder.paidAmount)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPrintOrder(posSuccessOrder)}
                    className="px-3 py-1.5 bg-blue-900 text-white font-semibold rounded-md inline-flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" /> চালান প্রিন্ট
                  </button>
                </div>
              )}

              {posCart.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-lg">
                  বাম পাশ থেকে প্রোডাক্ট ক্লিক করুন — এরপর নিচে পরিমাণ ও কাস্টম রেট টাইপ করুন
                </div>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {posCart.map((line, idx) => {
                    const { lineTotal } = getLineNums(line);
                    return (
                      <div
                        key={`${line.productId}-${line.color}`}
                        className="p-2.5 border border-slate-200 rounded-lg text-xs space-y-2 bg-slate-50/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900 block">{line.name}</span>
                            <span className="text-[11px] text-slate-500">
                              {line.sku} · {line.color}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPosCart((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-4 gap-2 items-center">
                          <div>
                            <span className="text-[10px] text-slate-600 block font-semibold">
                              পরিমাণ (Qty)
                            </span>
                            <input
                              type="number"
                              min={1}
                              placeholder="যেমন: 100"
                              value={line.qtyInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPosCart((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, qtyInput: val } : l))
                                );
                              }}
                              className="w-full h-8 px-2 border border-slate-300 rounded bg-white font-mono text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-blue-900 block font-bold">
                              কাস্টম রেট (৳)
                            </span>
                            <input
                              type="number"
                              min={0}
                              step="any"
                              placeholder="দর"
                              value={line.priceInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPosCart((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, priceInput: val } : l))
                                );
                              }}
                              className="w-full h-8 px-2 border border-blue-400 rounded bg-white font-mono text-xs font-bold text-blue-950"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-600 block">
                              ছাড় ({line.discountMode === 'percent' ? '%' : '৳'})
                            </span>
                            <div className="flex">
                              <input
                                type="number"
                                min={0}
                                placeholder="0"
                                value={line.discountInput}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setPosCart((prev) =>
                                    prev.map((l, i) =>
                                      i === idx ? { ...l, discountInput: val } : l
                                    )
                                  );
                                }}
                                className="w-full h-8 px-1.5 border border-slate-300 rounded-l bg-white font-mono text-xs"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPosCart((prev) =>
                                    prev.map((l, i) =>
                                      i === idx
                                        ? {
                                            ...l,
                                            discountMode:
                                              l.discountMode === 'flat' ? 'percent' : 'flat',
                                          }
                                        : l
                                    )
                                  )
                                }
                                className="px-1.5 h-8 bg-slate-100 border border-l-0 border-slate-300 rounded-r text-[10px] font-mono"
                              >
                                {line.discountMode === 'percent' ? '%' : '৳'}
                              </button>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-slate-500 block">মোট</span>
                            <span className="font-mono font-bold text-slate-900">
                              {formatBDT(lineTotal)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Customer & Logistics */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    placeholder="মোবাইল নাম্বার (অটো-ফিল)"
                    value={custPhone}
                    onChange={(e) => handlePhoneAutofill(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    placeholder="ক্রেতা / পার্টির নাম"
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <input
                  type="text"
                  placeholder="ঠিকানা (জেলা / থানা / বাজার)"
                  value={custAddress}
                  onChange={(e) => setCustAddress(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />

                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value as OrderPlatform)}
                    className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="POS">ফ্যাক্টরি / কাউন্টার</option>
                    <option value="WhatsApp">WhatsApp</option>
                    <option value="Facebook">Facebook</option>
                  </select>
                  <select
                    value={zone}
                    onChange={(e) => handleZoneChange(e.target.value as DeliveryZone)}
                    className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="transport">সারাদেশে ট্রান্সপোর্ট</option>
                    <option value="inside_dhaka">ঢাকার ভেতরে</option>
                    <option value="outside_dhaka">ঢাকার বাইরে কুরিয়ার</option>
                  </select>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Cash">ক্যাশ</option>
                    <option value="Bank">ব্যাংক</option>
                    <option value="bKash">bKash</option>
                    <option value="Nagad">Nagad</option>
                    <option value="Rocket">Rocket</option>
                    <option value="Cheque">চেক</option>
                    <option value="COD">COD</option>
                  </select>
                </div>

                {(payMethod === 'Bank' || payMethod === 'Cheque') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        ব্যাংকের নাম নির্বাচন করুন
                      </span>
                      <select
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white text-xs"
                      >
                        {BD_BANKS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        চেক / রেফারেন্স নং (ঐচ্ছিক)
                      </span>
                      <input
                        type="text"
                        placeholder="ট্রানজেকশন / চেক নং"
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono text-xs bg-white"
                      />
                    </div>
                  </div>
                )}

                {(payMethod === 'bKash' || payMethod === 'Nagad' || payMethod === 'Rocket') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        প্রেরকের {payMethod} নাম্বার
                      </span>
                      <input
                        type="tel"
                        placeholder="01XXXXXXXXX"
                        value={senderNumber}
                        onChange={(e) => setSenderNumber(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono text-xs bg-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                        {payMethod} ট্রানজেকশন আইডি (TrxID)
                      </span>
                      <input
                        type="text"
                        placeholder="যেমন: BKH8821A9"
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono uppercase text-xs bg-white"
                      />
                    </div>
                  </div>
                )}

                {zone === 'transport' && (
                  <input
                    type="text"
                    placeholder="ট্রান্সপোর্টের নাম (যেমন: এস.আর / সুন্দরবন / করতোয়া)"
                    value={transportName}
                    onChange={(e) => setTransportName(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block">
                      কাস্টম পরিবহন ভাড়া (৳)
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder="0 (লাগলে লিখুন)"
                      value={extraDeliveryFeeInput}
                      onChange={(e) => setExtraDeliveryFeeInput(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">কুপন কোড</span>
                    <input
                      type="text"
                      placeholder="MEGAL5"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono uppercase"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-800 font-semibold block">
                      পেইড / জমা (৳)
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder={String(posNetTotal)}
                      value={paidInput}
                      onChange={(e) => setPaidInput(e.target.value)}
                      className="w-full h-9 px-2.5 border border-emerald-400 rounded-lg font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              {posError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                  {posError}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>
                    সাবটোটাল {couponDisc > 0 ? `(কুপন -${formatBDT(couponDisc)})` : ''}
                  </span>
                  <span className="font-mono">{formatBDT(posSubtotal)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900">
                  <span>সর্বমোট বিল</span>
                  <span className="font-mono tabular-nums">{formatBDT(posNetTotal)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-rose-700">
                  <span>বাকি / ডিউ (অটো বাকি খাতায় যোগ হবে যদি বাকি থাকে)</span>
                  <span className="font-mono tabular-nums">
                    {formatBDT(
                      Math.max(
                        0,
                        posNetTotal -
                          (paidInput === '' ? posNetTotal : Math.max(0, Number(paidInput) || 0))
                      )
                    )}
                  </span>
                </div>
                <button
                  type="submit"
                  className="w-full h-11 bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold rounded-lg"
                >
                  অর্ডার কনফার্ম ও চালান তৈরি করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        /* Order Management Table */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="চালান কোড, নাম বা ফোন দিয়ে খুঁজুন..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="w-full h-9 pl-9 pr-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['All', ...ORDER_STATUSES] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                    statusFilter === st
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">চালান নং ও সময়</th>
                  <th className="py-3 px-3">ক্রেতা / পার্টি</th>
                  <th className="py-3 px-3">পণ্য</th>
                  <th className="py-3 px-3 text-right">মোট বিল</th>
                  <th className="py-3 px-3">পেইড / ডিউ</th>
                  <th className="py-3 px-3">স্ট্যাটাস</th>
                  <th className="py-3 px-4 text-right">চালান ও অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const due = Math.max(0, order.netTotal - order.paidAmount);
                  return (
                    <tr key={order.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-900 block">
                          {order.orderCode}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {order.platform} · {formatDateTime(order.createdAt)}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-semibold text-slate-900 block">
                          {order.customerName}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {order.customerPhone}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        {order.items.length} আইটেম ·{' '}
                        {order.items.reduce((s, i) => s + i.qty, 0)} পিস
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {formatBDT(order.netTotal)}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-medium text-slate-800 block">
                          {order.paymentMethod}
                          {order.bankName ? ` · ${order.bankName}` : ''} · {order.paymentStatus}
                        </span>
                        {(order.senderNumber || order.trxId) && (
                          <span className="text-[10px] font-mono text-slate-500 block">
                            {order.senderNumber ?? ''} {order.trxId ? `(${order.trxId})` : ''}
                          </span>
                        )}
                        {due > 0 && (
                          <span className="text-[11px] font-mono text-rose-700 block">
                            বাকি: {formatBDT(due)}
                          </span>
                        )}
                        {order.paymentStatus !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() => updateOrderPayment(order.id, order.netTotal, 'Paid')}
                            className="text-[11px] text-blue-800 hover:underline font-medium"
                          >
                            পুরো পেইড মার্ক করুন
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            updateOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          className="h-8 px-2 border border-slate-300 rounded-md bg-white text-xs font-medium"
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrintOrder(order)}
                            title="A4 / 80mm / 58mm চালান প্রিন্ট"
                            className="h-8 px-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-md inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Printer className="w-3.5 h-3.5" /> চালান
                          </button>
                          <button
                            type="button"
                            onClick={() => copyWhatsAppConfirmation(order)}
                            title="WhatsApp মেসেজ কপি"
                            className="h-8 px-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            {copiedOrderId === order.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            WA
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCourierDraftId(courierDraftId === order.id ? null : order.id);
                              setCourierCodeInput(
                                order.courierTrackingNo ?? `MGL-${order.orderCode}`
                              );
                            }}
                            title="ট্রান্সপোর্ট / কুরিয়ার বুকিং"
                            className="h-8 px-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            {order.courierTrackingNo ? 'বুকড' : 'ট্রান্সপোর্ট'}
                          </button>
                          {confirmDeleteId === order.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                archiveAndDeleteRecord('order', order.id);
                                setConfirmDeleteId(null);
                              }}
                              className="h-8 px-2 bg-rose-700 text-white rounded-md text-[11px] font-semibold"
                            >
                              নিশ্চিত ডিলিট
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(order.id)}
                              title="ডিলিট (সুপার এডমিন রিস্টোর করতে পারবেন)"
                              className="h-8 w-8 inline-flex items-center justify-center bg-white border border-slate-300 hover:border-rose-300 hover:text-rose-700 text-slate-500 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {courierDraftId === order.id && (
                          <div className="mt-2 flex items-center justify-end gap-1.5">
                            <input
                              type="text"
                              value={courierCodeInput}
                              onChange={(e) => setCourierCodeInput(e.target.value)}
                              placeholder="ট্রান্সপোর্ট রসিদ নং"
                              className="h-7 w-36 px-2 border border-slate-300 rounded font-mono text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                updateOrderStatus(order.id, 'Shipped', courierCodeInput.trim());
                                setCourierDraftId(null);
                              }}
                              className="h-7 px-2.5 bg-blue-900 text-white rounded text-[11px] font-semibold"
                            >
                              সেভ ও ডিসপ্যাচ
                            </button>
                          </div>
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

      <PrintVoucherModal order={printOrder} onClose={() => setPrintOrder(null)} />
    </div>
  );
};
