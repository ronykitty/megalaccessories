import React, { useState } from 'react';
import { CheckCircle2, PackageCheck, Search, Truck, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Order, OrderStatus } from '../../types';
import { formatBDT, formatDateTime } from '../../utils/format';

interface OrderTrackerModalProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
}

const TIMELINE_STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered'];

export const OrderTrackerModal: React.FC<OrderTrackerModalProps> = ({
  open,
  initialQuery = '',
  onClose,
}) => {
  const { orders } = useStore();
  const [query, setQuery] = useState(initialQuery);
  const [searched, setSearched] = useState(Boolean(initialQuery));

  if (!open) return null;

  const cleanQuery = query.trim().toLowerCase();
  const matchedOrders: Order[] = cleanQuery
    ? orders.filter(
        (o) =>
          o.orderCode.toLowerCase().includes(cleanQuery) ||
          o.customerPhone.replace(/\s+/g, '').includes(cleanQuery.replace(/\s+/g, ''))
      )
    : [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearched(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-xl p-6 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">লাইভ অর্ডার ও চালান ট্র্যাকার</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              আপনার চালান কোড (যেমন: MGL-2611-1001) বা মোবাইল নাম্বার দিন
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearched(true);
              }}
              placeholder="MGL-2611-1001 বা 01715445566"
              className="w-full h-11 pl-10 pr-4 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-900 font-mono"
            />
          </div>
          <button
            type="submit"
            className="h-11 px-5 bg-blue-900 text-white text-sm font-medium rounded-lg hover:bg-blue-950 whitespace-nowrap shrink-0"
          >
            ট্র্যাক করুন
          </button>
        </form>

        <div className="mt-5 space-y-4 max-h-[60vh] overflow-y-auto">
          {!searched || !cleanQuery ? (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center">
              <Truck className="w-8 h-8 text-slate-400 mx-auto mb-2 stroke-[1.5]" />
              <p className="text-sm font-medium text-slate-700">
                প্যাকিং, ট্রান্সপোর্ট ও ডেলিভারি স্ট্যাটাস দেখুন
              </p>
              <p className="text-xs text-slate-500 mt-1">
                উদাহরণ চালান কোড: <span className="font-mono text-slate-800">MGL-2611-1001</span> বা{' '}
                <span className="font-mono text-slate-800">MGL-2611-1002</span>
              </p>
            </div>
          ) : matchedOrders.length === 0 ? (
            <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg text-center text-sm text-slate-600">
              <span className="font-mono font-semibold">{query}</span> এর জন্য কোনো অর্ডার পাওয়া যায়নি।
            </div>
          ) : (
            matchedOrders.map((order) => {
              const stepIdx = TIMELINE_STEPS.indexOf(order.status);
              const isCancelledOrReturned =
                order.status === 'Cancelled' || order.status === 'Returned';

              return (
                <div key={order.id} className="border border-slate-200 rounded-lg p-4 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-base text-slate-900">
                          {order.orderCode}
                        </span>
                        <span className="text-xs text-slate-500">·</span>
                        <span className="text-xs font-semibold text-teal-800">{order.status}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {order.customerName} · {formatDateTime(order.createdAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-base tabular-nums text-slate-900">
                        {formatBDT(order.netTotal)}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {order.paymentMethod} · {order.paymentStatus}
                      </span>
                    </div>
                  </div>

                  {isCancelledOrReturned ? (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 font-medium">
                      This order is marked as {order.status}. Contact {order.customerPhone ? 'our helpline' : 'support'} for assistance.
                    </div>
                  ) : (
                    <div className="grid grid-cols-5 gap-1.5 pt-1">
                      {TIMELINE_STEPS.map((step, idx) => {
                        const completed = stepIdx >= idx;
                        return (
                          <div key={step} className="flex flex-col items-center text-center">
                            <div
                              className={`w-full h-1.5 rounded-full mb-2 ${
                                completed ? 'bg-teal-600' : 'bg-slate-200'
                              }`}
                            />
                            <span
                              className={`text-[11px] font-medium ${
                                completed ? 'text-slate-900' : 'text-slate-400'
                              }`}
                            >
                              {step}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {order.courierTrackingNo && (
                    <div className="flex items-center gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                      <PackageCheck className="w-4 h-4 text-teal-700 shrink-0" />
                      <span>
                        Courier / Transport Ref:{' '}
                        <strong className="font-mono">{order.courierTrackingNo}</strong>
                      </span>
                    </div>
                  )}

                  <div className="border-t border-slate-100 pt-3 space-y-1.5">
                    {order.items.map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-xs text-slate-700">
                        <span className="truncate pr-2">
                          {item.name} ({item.color}) × {item.qty} {item.unitType}
                        </span>
                        <span className="font-mono tabular-nums shrink-0">
                          {formatBDT(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-teal-700" />
            Real-time sync with Chawk Bazaar & Savar dispatch
          </span>
        </div>
      </div>
    </div>
  );
};
