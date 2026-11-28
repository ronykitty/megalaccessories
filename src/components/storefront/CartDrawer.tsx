import React, { useState } from 'react';
import {
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ALL_BD_UPAZILAS, BD_UPAZILAS_BY_DISTRICT } from '../../data/bdLocations';
import { BD_BANKS, BD_DISTRICTS } from '../../data/seedData';
import type { DeliveryZone, Order, OrderItem, PaymentMethod } from '../../types';
import { formatBDT, isValidBdPhone, normalizeBdPhone, trackMarketingEvent } from '../../utils/format';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  onTrackOrder: (orderCode: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ open, onClose, onTrackOrder }) => {
  const {
    cart,
    products,
    coupons,
    settings,
    updateCartQty,
    removeFromCart,
    clearCart,
    placeOrder,
    customerSignInOrRegister,
  } = useStore();

  const [customerName, setCustomerName] = useState('');
  const [factoryName, setFactoryName] = useState('');
  const [district, setDistrict] = useState('');
  const [upazila, setUpazila] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>('transport');
  const [transportName, setTransportName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [bankSearch, setBankSearch] = useState('');
  const [bankName, setBankName] = useState(BD_BANKS[0]);
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [lookupPin, setLookupPin] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});

  if (!open) return null;

  const discountRate = settings.globalDiscountPercent > 0 ? settings.globalDiscountPercent / 100 : 0;

  const resolvedLines = cart
    .map((line) => {
      const product = products.find((p) => p.id === line.productId);
      if (!product) return null;
      const isWholesale = line.qty >= product.minWholesaleQty;
      const retailAfterGlobal = Math.round(product.retailPrice * (1 - discountRate));
      const unitPrice = isWholesale ? product.wholesalePrice : retailAfterGlobal;
      const lineTotal = unitPrice * line.qty;
      return {
        line,
        product,
        isWholesale,
        unitPrice,
        lineTotal,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotal = resolvedLines.reduce((acc, item) => acc + item.lineTotal, 0);
  const freeThreshold = settings.freeDeliveryThreshold;

  const activeCoupon = coupons.find(
    (c) => c.active && c.code.toUpperCase() === appliedCouponCode.toUpperCase()
  );
  let couponDiscount = 0;
  if (activeCoupon && subtotal >= activeCoupon.minOrderAmount) {
    couponDiscount =
      activeCoupon.type === 'percent'
        ? Math.round((subtotal * activeCoupon.value) / 100)
        : activeCoupon.value;
  }

  const baseDeliveryFee =
    deliveryZone === 'inside_dhaka'
      ? settings.insideDhakaFee
      : deliveryZone === 'outside_dhaka'
        ? settings.outsideDhakaFee
        : settings.transportBookingFee;

  const deliveryFee =
    freeThreshold > 0 && deliveryZone === 'inside_dhaka' && subtotal >= freeThreshold
      ? 0
      : baseDeliveryFee;
  const netTotal = Math.max(0, subtotal - couponDiscount + deliveryFee);

  const handleApplyCoupon = () => {
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const found = coupons.find((c) => c.active && c.code.toUpperCase() === code);
    if (!found) {
      setCouponError('Invalid or expired coupon code.');
      return;
    }
    if (subtotal < found.minOrderAmount) {
      setCouponError(`Minimum order ${formatBDT(found.minOrderAmount)} required for ${found.code}.`);
      return;
    }
    setAppliedCouponCode(found.code);
  };

  const handleCustomerLookup = () => {
    const normalized = normalizeBdPhone(customerPhone);
    if (!normalized) {
      setAccountStatus('অটো-ফিল করতে মোবাইল নাম্বার লিখুন।');
      return;
    }
    const cust = customerSignInOrRegister(
      normalized,
      customerName.trim() || undefined,
      customerAddress.trim() || undefined,
      lookupPin.trim() || undefined
    );
    if (cust) {
      setCustomerName(cust.name);
      if (cust.factoryName) setFactoryName(cust.factoryName);
      if (cust.district) setDistrict(cust.district);
      if (cust.upazila) setUpazila(cust.upazila);
      setCustomerAddress(cust.address);
      setDeliveryZone(cust.defaultZone);
      setAccountStatus(
        cust.totalOrders > 0
          ? `স্বাগতম, ${cust.name} (পূর্বের অর্ডার: ${cust.totalOrders}টি)`
          : `প্রোফাইল পাওয়া গেছে: ${cust.name}`
      );
    } else {
      setAccountStatus('এই নাম্বারে সেভ করা তথ্য নেই — নিচে নাম, ফ্যাক্টরি, জেলা ও ঠিকানা লিখুন।');
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!resolvedLines.length) return;
    const normalizedPhone = normalizeBdPhone(customerPhone);
    if (!isValidBdPhone(normalizedPhone)) {
      setSubmitError('সঠিক ১১ সংখ্যার বাংলাদেশী মোবাইল নাম্বার দিন (013, 014, 015, 016, 017, 018, 019)।');
      return;
    }
    if (!customerName.trim() || !factoryName.trim() || !district.trim() || !customerAddress.trim()) {
      setSubmitError('দয়া করে আপনার নাম, ফ্যাক্টরির নাম, জেলা এবং সম্পূর্ণ ঠিকানা লিখুন।');
      return;
    }
    const isMfs =
      paymentMethod === 'bKash' || paymentMethod === 'Nagad' || paymentMethod === 'Rocket';
    if (isMfs && (!isValidBdPhone(senderNumber) || !trxId.trim())) {
      setSubmitError(`${paymentMethod} প্রেরকের সঠিক মোবাইল নাম্বার এবং TrxID লিখুন।`);
      return;
    }

    setSubmitting(true);
    const items: OrderItem[] = resolvedLines.map((r) => ({
      productId: r.product.id,
      sku: r.product.sku,
      name: r.product.name,
      size: r.product.capacitySize,
      color: r.line.color,
      unitType: r.product.unitType,
      bundleQty: r.line.qty >= 20 && r.line.qty % 20 === 0 ? r.line.qty / 20 : undefined,
      qty: r.line.qty,
      unitPrice: r.unitPrice,
      discountAmount: 0,
      lineTotal: r.lineTotal,
      unitCost: r.product.purchaseCost,
    }));

    const result = await placeOrder({
      customerName: customerName.trim(),
      factoryName: factoryName.trim(),
      district: district.trim(),
      upazila: upazila.trim() || undefined,
      customerPhone: normalizedPhone,
      customerAddress: customerAddress.trim(),
      deliveryZone,
      transportName: transportName.trim() || undefined,
      platform: 'Storefront',
      paymentMethod,
      paymentStatus: paymentMethod === 'COD' ? 'Due' : 'Paid',
      paidAmount: paymentMethod === 'COD' ? 0 : netTotal,
      bankName: paymentMethod === 'Bank' ? bankName : undefined,
      senderNumber: isMfs ? normalizeBdPhone(senderNumber) : undefined,
      trxId: trxId.trim() || undefined,
      couponCode: appliedCouponCode || undefined,
      deliveryFee,
      discountTotal: couponDiscount,
      items,
      createdBy: 'Storefront',
    });

    setSubmitting(false);
    if (!result.ok || !result.order) {
      setSubmitError(result.error ?? 'অর্ডার সম্পন্ন করা যায়নি।');
      return;
    }

    trackMarketingEvent(
      'Purchase',
      {
        currency: 'BDT',
        value: result.order.netTotal,
        order_id: result.order.orderCode,
      },
      settings.gtmId,
      settings.metaPixelId
    );

    clearCart();
    setSenderNumber('');
    setTrxId('');
    setConfirmedOrder(result.order);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-blue-900" />
            <h2 className="text-base font-bold text-slate-900">
              অর্ডার ব্যাগ ({resolvedLines.reduce((s, l) => s + l.line.qty, 0)})
            </h2>
          </div>
          <button
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="বন্ধ করুন"
            className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-center">
            <div className="border border-emerald-200 bg-emerald-50/50 rounded-xl p-6 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto" />
              <h3 className="text-xl font-bold text-slate-900">অর্ডার কনফার্ম হয়েছে</h3>
              <p className="text-sm text-slate-600">
                ধন্যবাদ, <strong>{confirmedOrder.customerName}</strong>। আপনার চালান কোড:
              </p>
              <div className="inline-block px-4 py-2 bg-white border border-slate-200 rounded-lg font-mono font-bold text-lg text-slate-900">
                {confirmedOrder.orderCode}
              </div>
              <p className="text-xs text-slate-500">
                মোট বিল: <strong className="font-mono">{formatBDT(confirmedOrder.netTotal)}</strong>{' '}
                · {confirmedOrder.paymentMethod}
              </p>
              <p className="text-xs text-slate-600">
                হেল্পলাইন (ম্যানেজার):{' '}
                <strong className="font-mono">{settings.managerPhone}</strong>
              </p>
              <div className="pt-3 flex flex-col sm:flex-row gap-2.5 justify-center">
                <button
                  type="button"
                  onClick={() => {
                    const code = confirmedOrder.orderCode;
                    setConfirmedOrder(null);
                    onClose();
                    onTrackOrder(code);
                  }}
                  className="px-4 py-2.5 bg-blue-900 text-white text-sm font-medium rounded-lg hover:bg-blue-950"
                >
                  লাইভ স্ট্যাটাস ট্র্যাক করুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    onClose();
                  }}
                  className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
                >
                  শপিং চালিয়ে যান
                </button>
              </div>
            </div>
          </div>
        ) : resolvedLines.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <ShoppingBag className="w-12 h-12 text-slate-300 mb-3 stroke-[1.5]" />
            <h3 className="text-base font-semibold text-slate-900">আপনার অর্ডার ব্যাগ খালি</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-xs">
              ডাবল ক্যাসিং, সিঙ্গেল ক্যাসিং, ৭ ইঞ্চি ক্যাসিং বা ৪ ইঞ্চি ট্রে ব্যাগে যোগ করুন।
            </p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
            {/* Logistics Banner */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2.5 text-xs text-slate-700">
              <Truck className="w-4 h-4 text-blue-900 shrink-0" />
              <span>
                সারাদেশে ট্রান্সপোর্ট ও কুরিয়ারে ডেলিভারি। ম্যানেজার:{' '}
                <strong className="font-mono">{settings.managerPhone}</strong>
              </span>
            </div>

            {/* Cart Items */}
            <div className="space-y-3">
              {resolvedLines.map(({ line, product, isWholesale, lineTotal }) => {
                const key = `${line.productId}-${line.color}`;
                const draftVal = qtyDrafts[key] ?? String(line.qty);
                return (
                  <div
                    key={key}
                    className="flex gap-3.5 p-3 border border-slate-200 rounded-lg bg-white"
                  >
                    <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 shrink-0 bg-slate-50">
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-semibold text-slate-900 truncate">
                          {product.name}
                        </h4>
                        <button
                          type="button"
                          onClick={() => removeFromCart(line.productId, line.color)}
                          aria-label="মুছুন"
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-500">
                        {line.color} · {product.capacitySize}
                        {isWholesale ? ' · হোলসেল দর' : ''}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex items-center border border-slate-200 rounded-md">
                          <button
                            type="button"
                            onClick={() => {
                              const next = Math.max(1, line.qty - 1);
                              setQtyDrafts((d) => ({ ...d, [key]: String(next) }));
                              updateCartQty(line.productId, line.color, next);
                            }}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-slate-900"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={draftVal}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setQtyDrafts((d) => ({ ...d, [key]: raw }));
                              const parsed = Number(raw);
                              if (raw !== '' && Number.isFinite(parsed) && parsed >= 1) {
                                updateCartQty(line.productId, line.color, Math.floor(parsed));
                              }
                            }}
                            onBlur={() => {
                              const parsed = Math.max(1, Math.floor(Number(draftVal) || 1));
                              setQtyDrafts((d) => ({ ...d, [key]: String(parsed) }));
                              updateCartQty(line.productId, line.color, parsed);
                            }}
                            className="w-12 text-center font-mono text-xs font-semibold tabular-nums focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = line.qty + 1;
                              setQtyDrafts((d) => ({ ...d, [key]: String(next) }));
                              updateCartQty(line.productId, line.color, next);
                            }}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-slate-900"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-mono font-semibold text-sm tabular-nums text-slate-900">
                          {formatBDT(lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Coupon Code */}
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="কুপন কোড (যেমন: MEGAL5, BULK500)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  className="flex-1 h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono uppercase focus:outline-none focus:border-blue-900"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="h-10 px-4 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap"
                >
                  Apply
                </button>
              </div>
              {couponError && <p className="text-xs text-rose-600">{couponError}</p>}
              {appliedCouponCode && !couponError && (
                <p className="text-xs text-emerald-700 font-medium">
                  কুপন {appliedCouponCode} প্রয়োগ হয়েছে (-{formatBDT(couponDiscount)})
                </p>
              )}
            </div>

            {/* Checkout Form */}
            <form
              id="storefront-checkout-form"
              onSubmit={handleCheckout}
              className="space-y-3.5 pt-3 border-t border-slate-200"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">ডেলিভারি ও পেমেন্ট তথ্য</h3>
                <button
                  type="button"
                  onClick={handleCustomerLookup}
                  className="text-xs font-medium text-blue-900 hover:text-blue-950 flex items-center gap-1"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  ফোন দিয়ে অটো-ফিল
                </button>
              </div>

              {accountStatus && (
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                  {accountStatus}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  required
                  placeholder="মোবাইল * (017 / 018 / 019 / 015 / 013 / 014)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-blue-900"
                />
                <input
                  type="password"
                  placeholder="ঐচ্ছিক ৪ সংখ্যার পিন"
                  value={lookupPin}
                  onChange={(e) => setLookupPin(e.target.value)}
                  className="h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-blue-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  placeholder="আপনার নাম *"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
                />
                <input
                  type="text"
                  required
                  placeholder="ফ্যাক্টরি / প্রতিষ্ঠানের নাম *"
                  value={factoryName}
                  onChange={(e) => setFactoryName(e.target.value)}
                  className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
                />
              </div>

              <div className="space-y-2 p-3 bg-slate-50 border border-slate-200 rounded-lg">
                <input
                  type="text"
                  placeholder="জেলা বা উপজেলা/থানা খুঁজুন (যেমন: সাভার, বগুড়া, মতলব, কেরানীগঞ্জ...)"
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
                  className="w-full h-9 px-3 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:border-blue-900"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    required
                    value={district}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      setUpazila('');
                    }}
                    className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-900"
                  >
                    <option value="">জেলা নির্বাচন করুন (৬৪ জেলা) *</option>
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
                    className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-900"
                  >
                    <option value="">উপজেলা / থানা নির্বাচন করুন</option>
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
                <input
                  type="text"
                  placeholder="পছন্দের ট্রান্সপোর্ট / কুরিয়ার"
                  value={transportName}
                  onChange={(e) => setTransportName(e.target.value)}
                  className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-900"
                />
              </div>

              <textarea
                required
                rows={2}
                placeholder="ডেলিভারির সম্পূর্ণ ঠিকানা * (দোকান/বাড়ি, বাজার, থানা)"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900"
              />

              {/* Delivery Zone */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  ডেলিভারি মাধ্যম
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      id: 'transport',
                      label: 'সারাদেশে ট্রান্সপোর্ট',
                      fee: settings.transportBookingFee,
                    },
                    { id: 'inside_dhaka', label: 'ঢাকার ভেতরে', fee: settings.insideDhakaFee },
                    {
                      id: 'outside_dhaka',
                      label: 'ঢাকার বাইরে কুরিয়ার',
                      fee: settings.outsideDhakaFee,
                    },
                  ].map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setDeliveryZone(zone.id as DeliveryZone)}
                      className={`p-2 text-left rounded-lg border text-xs transition-colors ${
                        deliveryZone === zone.id
                          ? 'border-blue-900 bg-blue-50 text-blue-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="font-semibold block truncate">{zone.label}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {zone.fee > 0 ? formatBDT(zone.fee) : 'অর্ডার অনুযায়ী'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  পেমেন্ট মাধ্যম
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['COD', 'Bank', 'bKash', 'Nagad', 'Rocket'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`h-9 text-xs font-semibold rounded-lg border transition-colors ${
                        paymentMethod === method
                          ? 'border-blue-900 bg-blue-50 text-blue-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {method === 'COD' ? 'ক্যাশ' : method === 'Bank' ? 'ব্যাংক' : method}
                    </button>
                  ))}
                </div>

                {paymentMethod === 'Bank' && (
                  <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <label className="block text-xs font-medium text-slate-700">
                      কোন ব্যাংকের মাধ্যমে পেমেন্ট করবেন:
                    </label>
                    <input
                      type="text"
                      placeholder="ব্যাংকের নাম খুঁজুন (যেমন: Islami, DBBL, BRAC, City...)"
                      value={bankSearch}
                      onChange={(e) => {
                        setBankSearch(e.target.value);
                        const q = e.target.value.trim().toLowerCase();
                        const match = BD_BANKS.find((b) => b.toLowerCase().includes(q));
                        if (match) setBankName(match);
                      }}
                      className="w-full h-8 px-2.5 text-xs border border-slate-300 rounded-md bg-white"
                    />
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full h-9 px-2.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      {BD_BANKS.filter(
                        (b) => !bankSearch.trim() || b.toLowerCase().includes(bankSearch.trim().toLowerCase())
                      ).map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="ব্যাংক রেফারেন্স / ট্রানজেকশন নং (ঐচ্ছিক)"
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      className="w-full h-9 px-3 text-xs border border-slate-300 rounded-md font-mono bg-white"
                    />
                  </div>
                )}

                {(paymentMethod === 'bKash' ||
                  paymentMethod === 'Nagad' ||
                  paymentMethod === 'Rocket') && (
                  <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <p className="text-xs text-slate-700">
                      আমাদের {paymentMethod} নাম্বার:{' '}
                      <strong className="font-mono">
                        {paymentMethod === 'bKash'
                          ? settings.bkashNumber
                          : paymentMethod === 'Nagad'
                            ? settings.nagadNumber
                            : settings.rocketNumber}
                      </strong>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="tel"
                        required
                        placeholder={`প্রেরকের ${paymentMethod} নাম্বার`}
                        value={senderNumber}
                        onChange={(e) => setSenderNumber(e.target.value)}
                        className="w-full h-9 px-3 text-xs border border-slate-300 rounded-md font-mono bg-white focus:outline-none focus:border-blue-900"
                      />
                      <input
                        type="text"
                        required
                        placeholder={`${paymentMethod} TrxID`}
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value)}
                        className="w-full h-9 px-3 text-xs border border-slate-300 rounded-md font-mono uppercase bg-white focus:outline-none focus:border-blue-900"
                      />
                    </div>
                  </div>
                )}
              </div>

              {submitError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                  {submitError}
                </div>
              )}
            </form>
          </div>
        )}

        {/* Sticky Footer Summary */}
        {!confirmedOrder && resolvedLines.length > 0 && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>সাবটোটাল</span>
                <span className="font-mono tabular-nums">{formatBDT(subtotal)}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>কুপন ({appliedCouponCode})</span>
                  <span className="font-mono tabular-nums">-{formatBDT(couponDiscount)}</span>
                </div>
              )}
              {deliveryFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>ডেলিভারি / ট্রান্সপোর্ট</span>
                  <span className="font-mono tabular-nums">{formatBDT(deliveryFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>মোট প্রদেয়</span>
                <span className="font-mono tabular-nums">{formatBDT(netTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="storefront-checkout-form"
              disabled={submitting}
              className="w-full h-11 bg-blue-900 hover:bg-blue-950 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {submitting ? 'অর্ডার প্রসেস হচ্ছে...' : `অর্ডার কনফার্ম করুন · ${formatBDT(netTotal)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
