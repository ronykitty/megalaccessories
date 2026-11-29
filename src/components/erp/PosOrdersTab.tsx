import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  MessageSquareText,
  PlusCircle,
  Printer,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Truck,
  Wand2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ALL_BD_UPAZILAS, BD_UPAZILAS_BY_DISTRICT } from '../../data/bdLocations';
import { BD_BANKS, BD_DISTRICTS } from '../../data/seedData';
import type {
  DeliveryZone,
  Order,
  OrderItem,
  OrderPlatform,
  OrderStatus,
  PaymentMethod,
  Product,
} from '../../types';
import {
  formatBDT,
  formatDateTime,
  generateWalkInCashPhone,
  isoToBdDate,
  isValidOrderPhone,
  isWalkInCashPhone,
  normalizeBdPhone,
  todayIsoDate,
  toEnDigits,
} from '../../utils/format';
import { ConfirmModal } from './ConfirmModal';
import { PrintVoucherModal, type PrintVoucherMode } from './PrintVoucherModal';

interface PosLine {
  productId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  unitType: Product['unitType'];
  bundleInput: string;
  qtyInput: string;
  priceInput: string;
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

  const canDelete = authUser?.role === 'super_admin' || Boolean(authUser?.permissions?.canDelete);

  const [subTab, setSubTab] = useState<'pos' | 'orders'>('pos');
  const [posSearch, setPosSearch] = useState('');
  const [posCart, setPosCart] = useState<PosLine[]>([]);
  const [showAiBox, setShowAiBox] = useState(false);
  const [showExtraCharges, setShowExtraCharges] = useState(false);

  // Mandatory Customer Fields
  const [custPhone, setCustPhone] = useState('');
  const [custName, setCustName] = useState('');
  const [factoryName, setFactoryName] = useState('');
  const [district, setDistrict] = useState('');
  const [upazila, setUpazila] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [custAddress, setCustAddress] = useState('');

  // Custom Ad-Hoc Product Form
  const [showCustomProductBox, setShowCustomProductBox] = useState(false);
  const [customProdName, setCustomProdName] = useState('');
  const [customProdSize, setCustomProdSize] = useState('কাস্টম');
  const [customProdColor, setCustomProdColor] = useState('কালো');
  const [customProdBundles, setCustomProdBundles] = useState('');
  const [customProdQty, setCustomProdQty] = useState('');
  const [customProdPrice, setCustomProdPrice] = useState('');

  // Logistics & Payment
  const [zone, setZone] = useState<DeliveryZone>('transport');
  const [transportName, setTransportName] = useState('');
  const [platform, setPlatform] = useState<OrderPlatform>('POS');
  const [payMode, setPayMode] = useState<'paid' | 'due' | 'partial'>('paid');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [bankSearch, setBankSearch] = useState('');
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
  const [onlyToday, setOnlyToday] = useState(false);
  const [districtFilter, setDistrictFilter] = useState('All');
  const [orderSort, setOrderSort] = useState<'newest' | 'district_asc'>('newest');
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [printInitialMode, setPrintInitialMode] = useState<PrintVoucherMode>('challan');
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const [courierDraftId, setCourierDraftId] = useState<string | null>(null);
  const [courierCodeInput, setCourierCodeInput] = useState('');
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'delete_order'; order: Order }
    | { kind: 'clear_cart' }
    | null
  >(null);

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

  const filteredBanks = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    if (!q) return BD_BANKS;
    const matches = BD_BANKS.filter((b) => b.toLowerCase().includes(q));
    return matches.length > 0 ? matches : BD_BANKS;
  }, [bankSearch]);

  const addPosLine = (p: Product, color?: string) => {
    const chosenColor = color || p.colors[0] || 'Standard';
    setPosCart((prev) => {
      const idx = prev.findIndex((l) => l.productId === p.id && l.color === chosenColor);
      if (idx >= 0) {
        const next = [...prev];
        const currentQty = Math.max(0, Number(toEnDigits(next[idx].qtyInput)) || 0);
        next[idx] = { ...next[idx], qtyInput: String(currentQty + 20) };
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
          bundleInput: '',
          qtyInput: '',
          priceInput: String(p.retailPrice),
          discountInput: '',
          unitCost: p.purchaseCost,
        },
      ];
    });
  };

  const getLineNums = (line: PosLine) => {
    const bundleQty = Math.max(0, Math.floor(Number(toEnDigits(line.bundleInput)) || 0));
    const qty = Math.max(0, Math.floor(Number(toEnDigits(line.qtyInput)) || 0));
    const unitPrice = Math.max(0, Number(toEnDigits(line.priceInput)) || 0);
    const discVal = Math.max(0, Number(toEnDigits(line.discountInput)) || 0);
    const gross = unitPrice * qty;
    const discountAmount = Math.min(gross, discVal);
    return {
      bundleQty,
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
  const extraDeliveryFee = Math.max(0, Number(toEnDigits(extraDeliveryFeeInput)) || 0);
  const posNetTotal = Math.max(0, posSubtotal - couponDisc + extraDeliveryFee);

  const computedPaidAmount = useMemo(() => {
    if (payMode === 'paid') return posNetTotal;
    if (payMode === 'due') return 0;
    const typed = Math.max(0, Number(toEnDigits(paidInput)) || 0);
    return Math.min(posNetTotal, typed);
  }, [payMode, paidInput, posNetTotal]);

  const computedDueAmount = Math.max(0, posNetTotal - computedPaidAmount);

  const handleAddCustomProductLine = () => {
    if (!customProdName.trim()) {
      setPosError('কাস্টম প্রোডাক্টের নাম লিখুন।');
      return;
    }
    const qtyNum = Math.max(1, Math.floor(Number(toEnDigits(customProdQty)) || 0));
    const rateNum = Math.max(0, Number(toEnDigits(customProdPrice)) || 0);
    if (qtyNum <= 0) {
      setPosError('কাস্টম প্রোডাক্টের পরিমাণ (পিস) লিখুন।');
      return;
    }
    const customId = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setPosCart((prev) => [
      ...prev,
      {
        productId: customId,
        sku: 'CUSTOM',
        name: customProdName.trim(),
        size: customProdSize.trim() || 'কাস্টম',
        color: customProdColor.trim() || 'Standard',
        unitType: 'Piece',
        bundleInput: customProdBundles.trim(),
        qtyInput: String(qtyNum),
        priceInput: String(rateNum),
        discountInput: '',
        unitCost: 0,
      },
    ]);
    setCustomProdName('');
    setCustomProdBundles('');
    setCustomProdQty('');
    setCustomProdPrice('');
    setShowCustomProductBox(false);
    setPosError('');
  };

  const handlePhoneAutofill = (rawVal: string) => {
    setCustPhone(rawVal);
    const clean = normalizeBdPhone(rawVal);
    if (clean.length >= 6 && !isWalkInCashPhone(clean)) {
      const found = customers.find((c) => normalizeBdPhone(c.phone) === clean);
      if (found) {
        setCustName(found.name);
        if (found.factoryName) setFactoryName(found.factoryName);
        if (found.district) setDistrict(found.district);
        if (found.upazila) setUpazila(found.upazila);
        setCustAddress(found.address);
        setZone(found.defaultZone);
      }
    }
  };

  const handleZoneChange = (newZone: DeliveryZone) => {
    setZone(newZone);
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
        if (data.phone) setCustPhone(normalizeBdPhone(String(data.phone)));
        if (data.address) setCustAddress(String(data.address));
        if (
          data.deliveryZone === 'inside_dhaka' ||
          data.deliveryZone === 'outside_dhaka' ||
          data.deliveryZone === 'transport'
        ) {
          handleZoneChange(data.deliveryZone);
        }
        if (data.notes) setPosNote(String(data.notes));
        setPlatform('WhatsApp');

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
                bundleInput: qty >= 20 && qty % 20 === 0 ? String(qty / 20) : '',
                qtyInput: String(qty),
                priceInput: String(price),
                discountInput: '',
                unitCost: prod.purchaseCost,
              });
            }
          }
          if (nextLines.length > 0) {
            setPosCart(nextLines);
          }
        }
        setExtractMessage('মেসেজ থেকে তথ্য যুক্ত হয়েছে — অনুগ্রহ করে নাম, ফ্যাক্টরি, জেলা ও নাম্বার চেক করুন।');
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

    const invalidLine = posCart.find((l) => (Number(toEnDigits(l.qtyInput)) || 0) <= 0);
    if (invalidLine) {
      setPosError(`"${invalidLine.name}"-এর পরিমাণ (পিস) লিখুন।`);
      return;
    }

    const normalizedPhone = normalizeBdPhone(custPhone);
    if (!isValidOrderPhone(normalizedPhone)) {
      setPosError(
        'সঠিক ১১ সংখ্যার মোবাইল নাম্বার দিন অথবা ওয়াক-ইন ক্যাশ ক্রেতার জন্য "অটো নাম্বার" বাটনে ক্লিক করুন।'
      );
      return;
    }

    if (!custName.trim()) {
      setPosError('ক্রেতার নাম লেখা বাধ্যতামূলক।');
      return;
    }
    if (!factoryName.trim()) {
      setPosError('ফ্যাক্টরি / দোকানের নাম লেখা বাধ্যতামূলক।');
      return;
    }
    if (!district.trim()) {
      setPosError('জেলা নির্বাচন করা বাধ্যতামূলক।');
      return;
    }
    if (!custAddress.trim()) {
      setPosError('সম্পূর্ণ ঠিকানা লেখা বাধ্যতামূলক।');
      return;
    }

    if (payMode === 'partial' && computedPaidAmount <= 0) {
      setPosError('আংশিক জমার ক্ষেত্রে জমার পরিমাণ লিখুন অথবা "ডিউ / বাকি" অপশন বেছে নিন।');
      return;
    }

    const items: OrderItem[] = posCart.map((l) => {
      const { bundleQty, qty, unitPrice, discountAmount, lineTotal } = getLineNums(l);
      return {
        productId: l.productId,
        sku: l.sku,
        name: l.name,
        size: l.size,
        color: l.color,
        unitType: l.unitType,
        bundleQty: bundleQty > 0 ? bundleQty : undefined,
        qty,
        unitPrice,
        discountAmount,
        lineTotal,
        unitCost: l.unitCost,
      };
    });

    const paidNum = computedPaidAmount;
    const payStatus: 'Paid' | 'Partial' | 'Due' =
      paidNum >= posNetTotal && posNetTotal > 0 ? 'Paid' : paidNum > 0 ? 'Partial' : 'Due';
    const isBankMethod = payMethod === 'Bank' || payMethod === 'Cheque';
    const isMfsMethod = payMethod === 'bKash' || payMethod === 'Nagad' || payMethod === 'Rocket';

    const res = await placeOrder({
      customerName: custName.trim(),
      factoryName: factoryName.trim(),
      district: district.trim(),
      upazila: upazila.trim() || undefined,
      customerPhone: normalizedPhone,
      customerAddress: custAddress.trim(),
      deliveryZone: zone,
      transportName: transportName.trim() || undefined,
      platform,
      paymentMethod: payMethod,
      paymentStatus: payStatus,
      paidAmount: paidNum,
      bankName: isBankMethod ? bankName : undefined,
      senderNumber: isMfsMethod ? normalizeBdPhone(senderNumber) || senderNumber.trim() || undefined : undefined,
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
    setFactoryName('');
    setDistrict('');
    setUpazila('');
    setLocationSearch('');
    setCustPhone('');
    setCustAddress('');
    setPaidInput('');
    setPayMode('paid');
    setSenderNumber('');
    setTrxId('');
    setExtraDeliveryFeeInput('');
    setCouponCode('');
    setPosNote('');
    setTransportName('');
  };

  const todayDateStr = todayIsoDate();

  const todaySummary = useMemo(() => {
    const todays = orders.filter(
      (o) => isoToBdDate(o.createdAt) === todayDateStr && o.status !== 'Cancelled'
    );
    const totalBilled = todays.reduce((s, o) => s + o.netTotal, 0);
    const totalPaid = todays.reduce((s, o) => s + o.paidAmount, 0);
    const totalDue = todays.reduce((s, o) => s + Math.max(0, o.netTotal - o.paidAmount), 0);
    return {
      count: todays.length,
      totalBilled,
      totalPaid,
      totalDue,
    };
  }, [orders, todayDateStr]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (onlyToday && isoToBdDate(o.createdAt) !== todayDateStr) return false;
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (districtFilter !== 'All' && (o.district ?? '') !== districtFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.factoryName ?? '').toLowerCase().includes(q) ||
        (o.district ?? '').toLowerCase().includes(q) ||
        (o.upazila ?? '').toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q)
      );
    });
    if (orderSort === 'district_asc') {
      return [...list].sort((a, b) => {
        const da = (a.district ?? 'zzz').localeCompare(b.district ?? 'zzz', 'bn');
        if (da !== 0) return da;
        const ua = (a.upazila ?? 'zzz').localeCompare(b.upazila ?? 'zzz', 'bn');
        if (ua !== 0) return ua;
        return b.createdAt.localeCompare(a.createdAt);
      });
    }
    return list;
  }, [districtFilter, onlyToday, orderSearch, orderSort, orders, statusFilter, todayDateStr]);

  const copyWhatsAppConfirmation = (order: Order) => {
    const lines = order.items
      .map(
        (i) =>
          `• ${i.name}${i.bundleQty ? ` (${i.bundleQty} বান্ডিল)` : ''} × ${i.qty} পিস = ${formatBDT(i.lineTotal)}`
      )
      .join('\n');
    const due = Math.max(0, order.netTotal - order.paidAmount);
    const msg = `আসসালামু আলাইকুম ${order.customerName},\n*${settings.shopNameBn}*-এ আপনার অর্ডার/চালান *${order.orderCode}* (${order.status})।\nফ্যাক্টরি: ${order.factoryName || '-'}${order.district ? ` (${order.district})` : ''}\nতারিখ: ${formatDateTime(order.createdAt)}\n\n${lines}\n\n${order.transportName ? `ট্রান্সপোর্ট: ${order.transportName}\n` : ''}মোট বিল: ${formatBDT(order.netTotal)}\nপেইড: ${formatBDT(order.paidAmount)} | ডিউ/বাকি: ${formatBDT(due)}\nট্র্যাকিং: ${window.location.origin}/?track=${order.orderCode}`;
    navigator.clipboard.writeText(msg);
    setCopiedOrderId(order.id);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  const openPrint = (order: Order, initialMode: PrintVoucherMode) => {
    setPrintInitialMode(initialMode);
    setPrintOrder(order);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">অর্ডার ও ডেলিভারি চালান (POS)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            সহজ অর্ডার এন্ট্রি, পেইড/ডিউ সীল, সকল ব্যাংক ও ভ্যান ড্রাইভারের কুরিয়ার চালান প্রিন্ট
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
          {/* Left: Product Picker (+ Optional AI Reader) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900">
                  ১. পণ্য বেছে নিন (ক্লিক করলেই অর্ডারে যোগ হবে)
                </h2>
                <span className="text-[11px] text-slate-500">{filteredPosProducts.length}টি আইটেম</span>
              </div>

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[480px] overflow-y-auto pr-1">
                {filteredPosProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={p.stockQty <= 0}
                    onClick={() => addPosLine(p)}
                    className="text-left p-3.5 border border-slate-200 hover:border-blue-800 hover:bg-blue-50/30 disabled:opacity-50 rounded-lg bg-white transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                        <span>{p.sku}</span>
                        <span
                          className={
                            p.stockQty <= p.stockAlertThreshold ? 'text-rose-600 font-bold' : 'text-emerald-700'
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
                      <span className="text-[11px] font-sans font-semibold text-blue-800">
                        + যোগ করুন
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {/* Inline Custom Product Add */}
              <div className="pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCustomProductBox((v) => !v)}
                  className="w-full h-9 px-3 bg-slate-50 hover:bg-blue-50 border border-dashed border-blue-400 text-blue-950 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4 text-blue-800" />
                  + কাস্টম প্রোডাক্ট যোগ (ক্যাটালগের বাইরের আইটেম)
                </button>
                {showCustomProductBox && (
                  <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                    <input
                      type="text"
                      placeholder="কাস্টম প্রোডাক্টের নাম * (যেমন: স্পেশাল হ্যান্ডেল / ঢাকনা)"
                      value={customProdName}
                      onChange={(e) => setCustomProdName(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded bg-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="সাইজ / মাপ"
                        value={customProdSize}
                        onChange={(e) => setCustomProdSize(e.target.value)}
                        className="h-8 px-2.5 border border-slate-300 rounded bg-white"
                      />
                      <input
                        type="text"
                        placeholder="কালার"
                        value={customProdColor}
                        onChange={(e) => setCustomProdColor(e.target.value)}
                        className="h-8 px-2.5 border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="বান্ডিল"
                        value={customProdBundles}
                        onChange={(e) => setCustomProdBundles(e.target.value)}
                        className="h-8 px-2 border border-slate-300 rounded bg-white font-mono"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="পরিমাণ (পিস) *"
                        value={customProdQty}
                        onChange={(e) => setCustomProdQty(e.target.value)}
                        className="h-8 px-2 border border-slate-400 rounded bg-white font-mono font-bold"
                      />
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="দর (৳) *"
                        value={customProdPrice}
                        onChange={(e) => setCustomProdPrice(e.target.value)}
                        className="h-8 px-2 border border-blue-400 rounded bg-white font-mono font-bold"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCustomProductLine}
                      className="w-full h-8 bg-blue-900 hover:bg-blue-950 text-white rounded font-semibold"
                    >
                      কার্টে কাস্টম আইটেম যোগ করুন
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Collapsible AI Extractor */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAiBox((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <span className="flex items-center gap-1.5">
                  <MessageSquareText className="w-4 h-4 text-blue-900" />
                  WhatsApp / মেসেজ থেকে অটো-ফিল (ঐচ্ছিক)
                </span>
                {showAiBox ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showAiBox && (
                <div className="p-4 pt-1 border-t border-slate-100 space-y-2.5">
                  <textarea
                    rows={2}
                    value={inboxText}
                    onChange={(e) => setInboxText(e.target.value)}
                    placeholder='মেসেজ পেস্ট করুন যেমন: "৫০ পিস ডাবল ক্যাসিং, বগুড়া, সোহেল 01812345678"'
                    className="w-full p-2.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
                  />
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={handleAiExtractOrder}
                    className="h-9 px-4 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {extracting ? 'বিশ্লেষণ হচ্ছে...' : 'অটো ফিল করুন'}
                  </button>
                  {extractMessage && (
                    <p className="text-xs text-emerald-800 font-medium">{extractMessage}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Simple Order Form & Billing */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <form onSubmit={handlePosSubmit} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-blue-900" />
                  ২. অর্ডার ও চালান এন্ট্রি ({posCart.length} আইটেম)
                </h2>
                {posCart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: 'clear_cart' })}
                    className="text-xs text-rose-600 hover:underline font-medium"
                  >
                    সব মুছুন
                  </button>
                )}
              </div>

              {posSuccessOrder && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-emerald-950 block text-sm">
                      চালান {posSuccessOrder.orderCode} তৈরি সম্পন্ন!
                    </span>
                    <span className="text-emerald-800 font-mono">
                      মোট: {formatBDT(posSuccessOrder.netTotal)} · জমা:{' '}
                      {formatBDT(posSuccessOrder.paidAmount)} · অবস্থা:{' '}
                      <strong>{posSuccessOrder.paymentStatus}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openPrint(posSuccessOrder, 'challan')}
                      className="px-3 py-2 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-md inline-flex items-center gap-1.5"
                    >
                      <Truck className="w-3.5 h-3.5" /> কুরিয়ার চালান প্রিন্ট
                    </button>
                    <button
                      type="button"
                      onClick={() => openPrint(posSuccessOrder, 'a4')}
                      className="px-3 py-2 bg-white border border-slate-300 text-slate-800 font-semibold rounded-md inline-flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" /> বিল / মেমো
                    </button>
                  </div>
                </div>
              )}

              {/* Cart Items */}
              {posCart.length === 0 ? (
                <div className="py-7 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg bg-slate-50/50">
                  বাম পাশ থেকে পণ্যের নামের ওপর ক্লিক করুন — এরপর এখানে বান্ডিল, পিস ও দর লিখুন
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {posCart.map((line, idx) => {
                    const { lineTotal } = getLineNums(line);
                    return (
                      <div
                        key={`${line.productId}-${line.color}`}
                        className="p-3 border border-slate-200 rounded-lg text-xs space-y-2 bg-slate-50/60"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-bold text-slate-900">{line.name}</span>
                            <span className="text-[11px] text-slate-500 ml-2">
                              ({line.sku} · {line.color})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPosCart((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-600 p-1"
                            title="সরান"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
                          <div>
                            <span className="text-[10px] text-slate-600 block font-semibold mb-0.5">
                              বান্ডিল (ঐচ্ছিক)
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              placeholder="যেমন: 5"
                              value={line.bundleInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                const bundles = Math.max(0, Math.floor(Number(toEnDigits(val)) || 0));
                                setPosCart((prev) =>
                                  prev.map((l, i) =>
                                    i === idx
                                      ? {
                                          ...l,
                                          bundleInput: val,
                                          qtyInput:
                                            bundles > 0 && (!l.qtyInput || Number(toEnDigits(l.qtyInput)) === (Number(toEnDigits(l.bundleInput)) || 0) * 20)
                                              ? String(bundles * 20)
                                              : l.qtyInput,
                                        }
                                      : l
                                  )
                                );
                              }}
                              className="w-full h-9 px-2 border border-slate-300 rounded bg-white font-mono text-xs"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-800 block font-bold mb-0.5">
                              পরিমাণ (পিস) *
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              placeholder="যেমন: 100"
                              value={line.qtyInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPosCart((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, qtyInput: val } : l))
                                );
                              }}
                              className="w-full h-9 px-2 border border-slate-400 rounded bg-white font-mono text-xs font-bold"
                            />
                          </div>
                          <div>
                            <span className="text-[10px] text-blue-900 block font-bold mb-0.5">
                              দর / রেট (৳)
                            </span>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="দর"
                              value={line.priceInput}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPosCart((prev) =>
                                  prev.map((l, i) => (i === idx ? { ...l, priceInput: val } : l))
                                );
                              }}
                              className="w-full h-9 px-2 border border-blue-400 rounded bg-white font-mono text-xs font-bold text-blue-950"
                            />
                          </div>
                          <div className="text-right pb-1">
                            <span className="text-[10px] text-slate-500 block">মোট টাকা</span>
                            <span className="font-mono font-bold text-sm text-slate-900">
                              {formatBDT(lineTotal)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Mandatory Customer & Logistics Form */}
              <div className="space-y-3 pt-3 border-t border-slate-200 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    ক্রেতা ও ডেলিভারি তথ্য (<span className="text-rose-600">* চিহ্নিত ঘর অবশ্যই পূরণ করুন</span>)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700">
                        মোবাইল নাম্বার <span className="text-rose-600">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const generated = generateWalkInCashPhone();
                          setCustPhone(generated);
                          if (!custName.trim()) setCustName('ক্যাশ ক্রেতা (Walk-in)');
                          if (!factoryName.trim()) setFactoryName('নগদ কাউন্টার');
                        }}
                        className="text-[10px] font-bold text-blue-900 hover:text-blue-950 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded inline-flex items-center gap-1"
                        title="নগদ / ওয়াক-ইন ক্রেতার জন্য অটো নাম্বার"
                      >
                        <Wand2 className="w-3 h-3" /> অটো নাম্বার
                      </button>
                    </div>
                    <input
                      type="tel"
                      required
                      placeholder="017XXXXXXXX অথবা অটো নাম্বার"
                      value={custPhone}
                      onChange={(e) => handlePhoneAutofill(e.target.value)}
                      className={`w-full h-9 px-3 border rounded-lg font-mono ${
                        custPhone && !isValidOrderPhone(custPhone)
                          ? 'border-rose-400 bg-rose-50/40'
                          : 'border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ক্রেতার নাম <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="ক্রেতার পুরো নাম লিখুন"
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    ফ্যাক্টরি / দোকানের নাম <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="ফ্যাক্টরি বা প্রতিষ্ঠানের নাম"
                    value={factoryName}
                    onChange={(e) => setFactoryName(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-700">
                      জেলা ও উপজেলা খুঁজুন <span className="text-rose-600">*</span> (৬৪ জেলা ও সব উপজেলা)
                    </span>
                    <input
                      type="text"
                      placeholder="খুঁজুন: সাভার, বগুড়া, মতলব..."
                      value={locationSearch}
                      onChange={(e) => {
                        const q = e.target.value;
                        setLocationSearch(q);
                        const ql = q.trim().toLowerCase();
                        if (!ql) return;
                        const matchUpz = ALL_BD_UPAZILAS.find((u) =>
                          u.upazila.toLowerCase().includes(ql)
                        );
                        if (matchUpz) {
                          setDistrict(matchUpz.district);
                          setUpazila(matchUpz.upazila);
                        } else {
                          const matchDist = BD_DISTRICTS.find((d) =>
                            d.toLowerCase().includes(ql)
                          );
                          if (matchDist) {
                            setDistrict(matchDist);
                            setUpazila('');
                          }
                        }
                      }}
                      className="h-7 w-44 px-2 border border-slate-300 rounded bg-white text-[11px]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      required
                      value={district}
                      onChange={(e) => {
                        setDistrict(e.target.value);
                        setUpazila('');
                      }}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">-- জেলা নির্বাচন (৬৪ জেলা) --</option>
                      {BD_DISTRICTS.filter(
                        (d) =>
                          !locationSearch.trim() ||
                          d.toLowerCase().includes(locationSearch.trim().toLowerCase()) ||
                          (BD_UPAZILAS_BY_DISTRICT[d] ?? []).some((u) =>
                            u.toLowerCase().includes(locationSearch.trim().toLowerCase())
                          )
                      ).map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={upazila}
                      onChange={(e) => setUpazila(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">-- উপজেলা / থানা (ঐচ্ছিক) --</option>
                      {(district
                        ? BD_UPAZILAS_BY_DISTRICT[district] ?? []
                        : ALL_BD_UPAZILAS.filter(
                            (u) =>
                              !locationSearch.trim() ||
                              u.upazila.toLowerCase().includes(locationSearch.trim().toLowerCase())
                          ).map((u) => u.upazila)
                      ).map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    বিস্তারিত ঠিকানা <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="দোকান/বাড়ি নং, বাজার, থানা..."
                    value={custAddress}
                    onChange={(e) => setCustAddress(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ট্রান্সপোর্ট / কুরিয়ারের নাম (চালানে ছাপা হবে)
                    </label>
                    <input
                      type="text"
                      placeholder="যেমন: সুন্দরবন / এস.এ পরিবহন / করতোয়া"
                      value={transportName}
                      onChange={(e) => setTransportName(e.target.value)}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      ডেলিভারি জোন
                    </label>
                    <select
                      value={zone}
                      onChange={(e) => handleZoneChange(e.target.value as DeliveryZone)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="transport">সারাদেশে ট্রান্সপোর্ট</option>
                      <option value="outside_dhaka">কুরিয়ার সার্ভিস</option>
                      <option value="inside_dhaka">ঢাকার ভেতরে (ভ্যান)</option>
                    </select>
                  </div>
                </div>

                {/* Clear Paid / Due / Partial Toggle */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">পেমেন্ট স্ট্যাটাস (পেইড নাকি ডিউ?)</span>
                    <div className="grid grid-cols-3 gap-1.5 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setPayMode('paid');
                          setPaidInput('');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          payMode === 'paid'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        পেইড (Paid)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPayMode('due');
                          setPaidInput('0');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          payMode === 'due'
                            ? 'bg-rose-700 text-white border-rose-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        ডিউ / বাকি (Due)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPayMode('partial');
                          setPaidInput('');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                          payMode === 'partial'
                            ? 'bg-amber-600 text-white border-amber-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        আংশিক জমা
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <span className="text-[11px] font-semibold text-slate-700 block mb-1">
                        পেমেন্ট মাধ্যম
                      </span>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Cash">ক্যাশ (Cash)</option>
                        <option value="Bank">ব্যাংক (Bank Transfer)</option>
                        <option value="bKash">বিকাশ (bKash)</option>
                        <option value="Nagad">নগদ (Nagad)</option>
                        <option value="Rocket">রকেট (Rocket)</option>
                        <option value="Cheque">চেক (Cheque)</option>
                        <option value="COD">কন্ডিশন / COD</option>
                      </select>
                    </div>

                    {payMode === 'partial' ? (
                      <div>
                        <span className="text-[11px] font-bold text-amber-800 block mb-1">
                          কত টাকা জমা দিয়েছেন? (৳)
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="জমা টাকার পরিমাণ লিখুন"
                          value={paidInput}
                          onChange={(e) => setPaidInput(e.target.value)}
                          className="w-full h-9 px-3 border border-amber-400 rounded-lg font-mono font-bold bg-white"
                        />
                      </div>
                    ) : (
                      <div className="flex items-end">
                        <div
                          className={`w-full h-9 px-3 rounded-lg border flex items-center justify-between font-mono font-bold ${
                            payMode === 'paid'
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                              : 'bg-rose-50 border-rose-300 text-rose-900'
                          }`}
                        >
                          <span>{payMode === 'paid' ? 'জমা:' : 'বাকি (ডিউ):'}</span>
                          <span>
                            {formatBDT(payMode === 'paid' ? posNetTotal : computedDueAmount)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {(payMethod === 'Bank' || payMethod === 'Cheque') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div className="space-y-1">
                        <input
                          type="text"
                          placeholder="ব্যাংক খুঁজুন (যেমন: Islami, DBBL, BRAC...)"
                          value={bankSearch}
                          onChange={(e) => {
                            setBankSearch(e.target.value);
                            const q = e.target.value.trim().toLowerCase();
                            const firstMatch = BD_BANKS.find((b) => b.toLowerCase().includes(q));
                            if (firstMatch) setBankName(firstMatch);
                          }}
                          className="w-full h-8 px-2.5 border border-slate-300 rounded-md bg-white text-[11px]"
                        />
                        <select
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          className="w-full h-9 px-2 border border-slate-300 rounded-md bg-white text-xs"
                        >
                          {filteredBanks.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                          চেক / ব্যাংক রেফারেন্স নং (ঐচ্ছিক)
                        </span>
                        <input
                          type="text"
                          placeholder="ট্রানজেকশন / চেক নং"
                          value={trxId}
                          onChange={(e) => setTrxId(e.target.value)}
                          className="w-full h-9 px-2.5 border border-slate-300 rounded-md font-mono text-xs bg-white"
                        />
                      </div>
                    </div>
                  )}

                  {(payMethod === 'bKash' || payMethod === 'Nagad' || payMethod === 'Rocket') && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <div>
                        <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                          প্রেরকের {payMethod} নাম্বার
                        </span>
                        <input
                          type="tel"
                          placeholder="01XXXXXXXXX"
                          value={senderNumber}
                          onChange={(e) => setSenderNumber(e.target.value)}
                          className="w-full h-9 px-2.5 border border-slate-300 rounded-md font-mono text-xs bg-white"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold text-slate-600 block mb-1">
                          {payMethod} TrxID
                        </span>
                        <input
                          type="text"
                          placeholder="যেমন: BKH8821A9"
                          value={trxId}
                          onChange={(e) => setTrxId(e.target.value)}
                          className="w-full h-9 px-2.5 border border-slate-300 rounded-md font-mono uppercase text-xs bg-white"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Collapsible Extra Charges & Notes */}
                <button
                  type="button"
                  onClick={() => setShowExtraCharges((v) => !v)}
                  className="text-[11px] font-semibold text-blue-900 hover:underline flex items-center gap-1"
                >
                  {showExtraCharges ? 'অতিরিক্ত ভাড়া / কুপন / নোট লুকান' : '+ পরিবহন ভাড়া, কুপন, অর্ডার মাধ্যম বা নোট লিখুন (ঐচ্ছিক)'}
                </button>

                {showExtraCharges && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                    <div>
                      <span className="text-[10px] text-slate-600 block">পরিবহন ভাড়া (৳)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={extraDeliveryFeeInput}
                        onChange={(e) => setExtraDeliveryFeeInput(e.target.value)}
                        className="w-full h-8 px-2 border border-slate-300 rounded bg-white font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 block">কুপন কোড</span>
                      <input
                        type="text"
                        placeholder="MEGAL5"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        className="w-full h-8 px-2 border border-slate-300 rounded bg-white font-mono uppercase"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 block">অর্ডার মাধ্যম</span>
                      <select
                        value={platform}
                        onChange={(e) => setPlatform(e.target.value as OrderPlatform)}
                        className="w-full h-8 px-2 border border-slate-300 rounded bg-white"
                      >
                        <option value="POS">কাউন্টার (POS)</option>
                        <option value="WhatsApp">WhatsApp</option>
                        <option value="Facebook">Facebook</option>
                      </select>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-600 block">বিশেষ নোট</span>
                      <input
                        type="text"
                        placeholder="নোট..."
                        value={posNote}
                        onChange={(e) => setPosNote(e.target.value)}
                        className="w-full h-8 px-2 border border-slate-300 rounded bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {posError && (
                <div className="p-2.5 bg-rose-50 border border-rose-300 rounded-lg text-xs font-medium text-rose-800">
                  {posError}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 space-y-1.5">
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
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-emerald-800">পেইড / জমা: {formatBDT(computedPaidAmount)}</span>
                  <span className={computedDueAmount > 0 ? 'text-rose-700' : 'text-slate-600'}>
                    বাকি / ডিউ: {formatBDT(computedDueAmount)}
                  </span>
                </div>
                <button
                  type="submit"
                  className="w-full h-11 bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold rounded-lg mt-2"
                >
                  অর্ডার কনফার্ম ও চালান তৈরি করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        /* Order Management Table */
        <div className="space-y-4">
          {/* Today's Order KPI Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <span className="text-[11px] text-slate-500 block">আজকের অর্ডার ({todayDateStr})</span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5 block">
                {todaySummary.count} টি
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <span className="text-[11px] text-slate-500 block">আজকের মোট বিল</span>
              <span className="text-lg font-bold font-mono tabular-nums text-blue-950 mt-0.5 block">
                {formatBDT(todaySummary.totalBilled)}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <span className="text-[11px] text-slate-500 block">আজকের নগদ / পেইড</span>
              <span className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-0.5 block">
                {formatBDT(todaySummary.totalPaid)}
              </span>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-3.5">
              <span className="text-[11px] text-slate-500 block">আজকের বাকি / ডিউ</span>
              <span className="text-lg font-bold font-mono tabular-nums text-rose-700 mt-0.5 block">
                {formatBDT(todaySummary.totalDue)}
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="চালান, নাম, ফ্যাক্টরি, জেলা, উপজেলা বা ফোন..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 text-xs border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOnlyToday((v) => !v)}
                    className={`h-9 px-3 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 ${
                      onlyToday
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    আজকের অর্ডার ({todaySummary.count})
                  </button>

                  <select
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                    className="h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="All">সব জেলা (৬৪ জেলা)</option>
                    {BD_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>

                  <select
                    value={orderSort}
                    onChange={(e) => setOrderSort(e.target.value as 'newest' | 'district_asc')}
                    className="h-9 px-2.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="newest">ক্রম: নতুন থেকে পুরাতন</option>
                    <option value="district_asc">ক্রম: জেলার ক্রম (ক→হ)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['All', ...ORDER_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 text-xs font-medium rounded-md border ${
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
                  <th className="py-3 px-3">ক্রেতা, ফ্যাক্টরি ও জেলা</th>
                  <th className="py-3 px-3">পণ্য ও ট্রান্সপোর্ট</th>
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
                        {order.factoryName && (
                          <span className="text-[11px] font-medium text-blue-900 block">
                            {order.factoryName}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-slate-500">
                          {order.customerPhone}
                          {order.upazila ? ` · ${order.upazila}` : ''}
                          {order.district ? ` · ${order.district}` : ''}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <span className="block">
                          {order.items.length} আইটেম ·{' '}
                          {order.items.reduce((s, i) => s + i.qty, 0)} পিস
                        </span>
                        {order.transportName && (
                          <span className="text-[11px] text-slate-500 block">
                            {order.transportName}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {formatBDT(order.netTotal)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              order.paymentStatus === 'Paid' && due === 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : order.paymentStatus === 'Partial'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {order.paymentStatus === 'Paid' && due === 0
                              ? 'PAID'
                              : order.paymentStatus === 'Partial'
                                ? 'PARTIAL'
                                : 'DUE'}
                          </span>
                          <span className="text-[11px] text-slate-700 font-medium">
                            {order.paymentMethod}
                          </span>
                        </div>
                        {order.bankName && (
                          <span className="text-[10px] text-slate-500 block">{order.bankName}</span>
                        )}
                        {(order.senderNumber || order.trxId) && (
                          <span className="text-[10px] font-mono text-slate-500 block">
                            {order.senderNumber ?? ''} {order.trxId ? `(${order.trxId})` : ''}
                          </span>
                        )}
                        {due > 0 && (
                          <span className="text-[11px] font-mono font-semibold text-rose-700 block">
                            বাকি: {formatBDT(due)}
                          </span>
                        )}
                        {due > 0 && (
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
                            onClick={() => openPrint(order, 'challan')}
                            title="ভ্যান ড্রাইভার ও কুরিয়ার চালান প্রিন্ট"
                            className="h-8 px-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-md inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Truck className="w-3.5 h-3.5" /> চালান
                          </button>
                          <button
                            type="button"
                            onClick={() => openPrint(order, 'a4')}
                            title="A4 ইনভয়েস / বিল মেমো প্রিন্ট"
                            className="h-8 px-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-md inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <Printer className="w-3.5 h-3.5" /> বিল
                          </button>
                          <button
                            type="button"
                            onClick={() => openPrint(order, 'blank')}
                            title="ব্ল্যাংক / কাস্টম ইনভয়েস প্রিন্ট"
                            className="h-8 px-2 bg-white border border-slate-300 hover:bg-slate-50 text-blue-900 rounded-md inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" /> ব্ল্যাংক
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
                            title="ট্রান্সপোর্ট / কুরিয়ার রসিদ নং"
                            className="h-8 px-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-md inline-flex items-center gap-1 text-[11px] font-medium"
                          >
                            {order.courierTrackingNo ? 'রসিদ' : 'বুকিং'}
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ kind: 'delete_order', order })}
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
        </div>
      )}

      <PrintVoucherModal
        order={printOrder}
        initialMode={printInitialMode}
        onClose={() => setPrintOrder(null)}
      />

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction?.kind === 'clear_cart'
            ? 'অর্ডার কার্টের সব আইটেম মুছবেন?'
            : 'অর্ডার ও চালান ডিলিট করবেন?'
        }
        message={
          confirmAction?.kind === 'clear_cart'
            ? 'বর্তমানে বাছাই করা সব পণ্য কার্ট থেকে সরিয়ে ফেলা হবে।'
            : 'ডিলিট করলে এই অর্ডার লেনদেন থেকে বাদ যাবে এবং রিকভারি আর্কাইভে জমা থাকবে।'
        }
        detail={
          confirmAction?.kind === 'delete_order'
            ? `চালান: ${confirmAction.order.orderCode} · ${confirmAction.order.customerName} (${formatBDT(confirmAction.order.netTotal)})`
            : undefined
        }
        confirmLabel={confirmAction?.kind === 'clear_cart' ? 'হ্যাঁ, কার্ট মুছুন' : 'হ্যাঁ, ডিলিট করুন'}
        tone={confirmAction?.kind === 'clear_cart' ? 'warning' : 'danger'}
        onConfirm={() => {
          if (confirmAction?.kind === 'clear_cart') {
            setPosCart([]);
          } else if (confirmAction?.kind === 'delete_order') {
            archiveAndDeleteRecord('order', confirmAction.order.id);
          }
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
