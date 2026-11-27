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
import type { DeliveryZone, Order, OrderItem, PaymentMethod } from '../../types';
import { formatBDT, trackMarketingEvent } from '../../utils/format';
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
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<DeliveryZone>('inside_dhaka');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [trxId, setTrxId] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [lookupPin, setLookupPin] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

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
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const freeProgress = Math.min(100, Math.round((subtotal / Math.max(1, freeThreshold)) * 100));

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
    deliveryZone === 'inside_dhaka' && subtotal >= freeThreshold ? 0 : baseDeliveryFee;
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
    if (!customerPhone.trim()) {
      setAccountStatus('Enter your phone number to autofill.');
      return;
    }
    const cust = customerSignInOrRegister(
      customerPhone.trim(),
      customerName.trim() || undefined,
      customerAddress.trim() || undefined,
      lookupPin.trim() || undefined
    );
    if (cust) {
      setCustomerName(cust.name);
      setCustomerAddress(cust.address);
      setDeliveryZone(cust.defaultZone);
      setAccountStatus(
        cust.totalOrders > 0
          ? `Welcome back, ${cust.name} (${cust.totalOrders} past orders)`
          : `Profile saved for ${cust.name}`
      );
    } else {
      setAccountStatus('No saved profile for this phone (or incorrect PIN). Fill details below.');
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!resolvedLines.length) return;
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      setSubmitError('Please enter your name, phone number, and full delivery address.');
      return;
    }
    if ((paymentMethod === 'bKash' || paymentMethod === 'Nagad') && !trxId.trim()) {
      setSubmitError(`Please enter your ${paymentMethod} Transaction ID (TrxID).`);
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
      qty: r.line.qty,
      unitPrice: r.unitPrice,
      discountAmount: 0,
      lineTotal: r.lineTotal,
      unitCost: r.product.purchaseCost,
    }));

    const result = await placeOrder({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      deliveryZone,
      platform: 'Storefront',
      paymentMethod,
      paymentStatus: paymentMethod === 'COD' ? 'Due' : 'Paid',
      paidAmount: paymentMethod === 'COD' ? 0 : netTotal,
      trxId: trxId.trim(),
      couponCode: appliedCouponCode || undefined,
      deliveryFee,
      discountTotal: couponDiscount,
      items,
      createdBy: 'Storefront',
    });

    setSubmitting(false);
    if (!result.ok || !result.order) {
      setSubmitError(result.error ?? 'Could not place order.');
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
    setConfirmedOrder(result.order);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-teal-700" />
            <h2 className="text-base font-bold text-slate-900">
              Shopping Bag ({resolvedLines.reduce((s, l) => s + l.line.qty, 0)})
            </h2>
          </div>
          <button
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close bag"
            className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-center">
            <div className="border border-teal-200 bg-teal-50/50 rounded-xl p-6 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-teal-700 mx-auto" />
              <h3 className="text-xl font-bold text-slate-900">Order Confirmed</h3>
              <p className="text-sm text-slate-600">
                Thank you, <strong>{confirmedOrder.customerName}</strong>. Your order code is:
              </p>
              <div className="inline-block px-4 py-2 bg-white border border-slate-200 rounded-lg font-mono font-bold text-lg text-slate-900">
                {confirmedOrder.orderCode}
              </div>
              <p className="text-xs text-slate-500">
                Net Payable: <strong className="font-mono">{formatBDT(confirmedOrder.netTotal)}</strong> ·{' '}
                {confirmedOrder.paymentMethod}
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
                  className="px-4 py-2.5 bg-teal-700 text-white text-sm font-medium rounded-lg hover:bg-teal-800"
                >
                  Track Live Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    onClose();
                  }}
                  className="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
                >
                  Continue Shopping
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
            {/* Free Delivery Progress Bar */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="flex items-center gap-1.5 font-medium text-slate-700">
                  <Truck className="w-4 h-4 text-blue-900" />
                  {remainingForFree === 0
                    ? 'ফ্রি ঢাকা ডেলিভারি আনলক হয়েছে'
                    : `ফ্রি ঢাকা ডেলিভারির জন্য আরও ${formatBDT(remainingForFree)} যোগ করুন`}
                </span>
                <span className="font-mono tabular-nums text-slate-500">{freeProgress}%</span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-900 transition-all duration-300"
                  style={{ width: `${freeProgress}%` }}
                />
              </div>
            </div>

            {/* Cart Items */}
            <div className="space-y-3">
              {resolvedLines.map(({ line, product, isWholesale, lineTotal }) => (
                <div
                  key={`${line.productId}-${line.color}`}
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
                      <h4 className="text-sm font-semibold text-slate-900 truncate">{product.name}</h4>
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
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center border border-slate-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => updateCartQty(line.productId, line.color, line.qty - 1)}
                          className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-slate-900"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-semibold tabular-nums">
                          {line.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(line.productId, line.color, line.qty + 1)}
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
              ))}
            </div>

            {/* Coupon Code */}
            <div className="space-y-1.5">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="কুপন কোড (যেমন: MEGAL5, DEALER500)"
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
                <p className="text-xs text-teal-700 font-medium">
                  Coupon {appliedCouponCode} applied (-{formatBDT(couponDiscount)})
                </p>
              )}
            </div>

            {/* Checkout Form */}
            <form id="storefront-checkout-form" onSubmit={handleCheckout} className="space-y-3.5 pt-3 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Delivery & Payment</h3>
                <button
                  type="button"
                  onClick={handleCustomerLookup}
                  className="text-xs font-medium text-teal-700 hover:text-teal-900 flex items-center gap-1"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Autofill by Phone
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
                  placeholder="Phone (e.g. 01712345678)"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-teal-700"
                />
                <input
                  type="password"
                  placeholder="Optional 4-digit PIN"
                  value={lookupPin}
                  onChange={(e) => setLookupPin(e.target.value)}
                  className="h-10 px-3 text-xs border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-teal-700"
                />
              </div>

              <input
                type="text"
                required
                placeholder="Full Name / Shop Name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full h-10 px-3 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />

              <textarea
                required
                rows={2}
                placeholder="Full Delivery Address (House, Road, Area, Thana, District)"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-teal-700"
              />

              {/* Delivery Zone */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Delivery Zone
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'inside_dhaka', label: 'Inside Dhaka', fee: settings.insideDhakaFee },
                    { id: 'outside_dhaka', label: 'Outside Dhaka', fee: settings.outsideDhakaFee },
                    { id: 'transport', label: 'Transport Book', fee: settings.transportBookingFee },
                  ].map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setDeliveryZone(zone.id as DeliveryZone)}
                      className={`p-2 text-left rounded-lg border text-xs transition-colors ${
                        deliveryZone === zone.id
                          ? 'border-teal-700 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="font-semibold block truncate">{zone.label}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {zone.id === 'inside_dhaka' && subtotal >= freeThreshold
                          ? 'Free'
                          : formatBDT(zone.fee)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['COD', 'bKash', 'Nagad'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`h-10 text-xs font-semibold rounded-lg border transition-colors ${
                        paymentMethod === method
                          ? 'border-teal-700 bg-teal-50 text-teal-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {method === 'COD' ? 'Cash on Delivery' : method}
                    </button>
                  ))}
                </div>

                {(paymentMethod === 'bKash' || paymentMethod === 'Nagad') && (
                  <div className="mt-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <p className="text-xs text-slate-700">
                      Send Money to{' '}
                      <strong className="font-mono">
                        {paymentMethod === 'bKash' ? settings.bkashNumber : settings.nagadNumber}
                      </strong>{' '}
                      and enter TrxID below:
                    </p>
                    <input
                      type="text"
                      required
                      placeholder={`Enter ${paymentMethod} TrxID`}
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      className="w-full h-9 px-3 text-xs border border-slate-300 rounded-md font-mono uppercase bg-white focus:outline-none focus:border-teal-700"
                    />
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
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatBDT(subtotal)}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-teal-700">
                  <span>Coupon ({appliedCouponCode})</span>
                  <span className="font-mono tabular-nums">-{formatBDT(couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Delivery / Transport</span>
                <span className="font-mono tabular-nums">
                  {deliveryFee === 0 ? 'Free' : formatBDT(deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                <span>Net Payable</span>
                <span className="font-mono tabular-nums">{formatBDT(netTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              form="storefront-checkout-form"
              disabled={submitting}
              className="w-full h-11 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-400 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {submitting ? 'Confirming Order...' : `Confirm Order · ${formatBDT(netTotal)}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
