import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Boxes,
  Clock,
  Landmark,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { OrderPlatform, ProductCategory, UserRole } from '../../types';
import { formatBDT } from '../../utils/format';

interface ErpOverviewTabProps {
  role: UserRole;
  onNavigateTab: (tab: string) => void;
}

type RangePreset = 'today' | '7d' | '30d' | 'custom';

const DONUT_COLORS = ['#1e3a8a', '#ea580c', '#0f766e', '#6366f1', '#0284c7', '#64748b'];

export const ErpOverviewTab: React.FC<ErpOverviewTabProps> = ({ role, onNavigateTab }) => {
  const {
    orders,
    products,
    expenses,
    bakiTransactions,
    rawMaterials,
    staffMembers,
    staffLedger,
    vanLogs,
    bankLoans,
    customers,
  } = useStore();

  const [range, setRange] = useState<RangePreset>('7d');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date(Date.now() - 14 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const canViewFinancials = role === 'super_admin' || role === 'manager';

  // Helper to compute Income & Expense for any date window [startMs, endMs]
  const computeWindowFinancials = useMemo(() => {
    return (startMs: number, endMs: number) => {
      const validOrders = orders.filter((o) => {
        if (o.status === 'Cancelled' || o.status === 'Returned') return false;
        const t = new Date(o.createdAt).getTime();
        return t >= startMs && t <= endMs;
      });
      const salesRevenue = validOrders.reduce((s, o) => s + o.netTotal, 0);
      const bakiCollected = bakiTransactions
        .filter((b) => {
          const t = new Date(`${b.date}T12:00:00`).getTime();
          return b.type === 'payment_received' && t >= startMs && t <= endMs;
        })
        .reduce((s, b) => s + b.paidAmount, 0);
      const totalIncome = salesRevenue + bakiCollected;

      const rawMaterialPaid = rawMaterials
        .filter((r) => {
          const t = new Date(`${r.date}T12:00:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, r) => s + r.paidAmount, 0);

      const staffOutflow = staffLedger
        .filter((e) => {
          const t = new Date(`${e.date}T12:00:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, e) => s + e.amount, 0);

      const vanWages = vanLogs
        .filter((v) => {
          const t = new Date(`${v.date}T12:00:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, v) => s + v.paidAmount, 0);

      const generalExp = expenses
        .filter((e) => {
          const t = new Date(`${e.date}T12:00:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, e) => s + e.amount, 0);

      const totalExpense = rawMaterialPaid + staffOutflow + vanWages + generalExp;
      return {
        salesRevenue,
        bakiCollected,
        totalIncome,
        totalExpense,
        netBalance: totalIncome - totalExpense,
        orderCount: validOrders.length,
      };
    };
  }, [bakiTransactions, expenses, orders, rawMaterials, staffLedger, vanLogs]);

  // Explicit Daily / Weekly / Monthly summaries
  const periodicSummaries = useMemo(() => {
    const nowEnd = new Date();
    nowEnd.setHours(23, 59, 59, 999);
    const endMs = nowEnd.getTime();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const weekStart = new Date();
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - 6);

    const monthStart = new Date(nowEnd.getFullYear(), nowEnd.getMonth(), 1, 0, 0, 0, 0);

    return {
      daily: computeWindowFinancials(todayStart.getTime(), endMs),
      weekly: computeWindowFinancials(weekStart.getTime(), endMs),
      monthly: computeWindowFinancials(monthStart.getTime(), endMs),
    };
  }, [computeWindowFinancials]);

  const { startDate, endDate } = useMemo(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    if (range === 'today') return { startDate: start, endDate: end };
    if (range === '7d') {
      start.setDate(start.getDate() - 6);
      return { startDate: start, endDate: end };
    }
    if (range === '30d') {
      start.setDate(start.getDate() - 29);
      return { startDate: start, endDate: end };
    }
    return {
      startDate: new Date(`${customStart}T00:00:00`),
      endDate: new Date(`${customEnd}T23:59:59`),
    };
  }, [customEnd, customStart, range]);

  const activeRangeSummary = useMemo(
    () => computeWindowFinancials(startDate.getTime(), endDate.getTime()),
    [computeWindowFinancials, endDate, startDate]
  );

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return t >= startDate.getTime() && t <= endDate.getTime();
    });
  }, [endDate, orders, startDate]);

  const activeSalesOrders = useMemo(
    () => filteredOrders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned'),
    [filteredOrders]
  );

  const totalBakiDue = customers.reduce((s, c) => s + c.bakiBalance, 0);
  const totalLoanDue = bankLoans.reduce(
    (s, l) => s + Math.max(0, l.totalLoanAmount - l.totalPaid),
    0
  );
  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Packed'
  ).length;
  const lowStockCount = products.filter(
    (p) => p.active && p.stockQty <= p.stockAlertThreshold
  ).length;
  const inventoryValue = products.reduce((s, p) => s + p.stockQty * p.purchaseCost, 0);

  // Build Daily Trend series (up to 14 days)
  const dailySeries = useMemo(() => {
    const daysCount = Math.min(
      14,
      Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1)
    );
    const points: Array<{
      label: string;
      iso: string;
      income: number;
      expense: number;
      net: number;
    }> = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(endDate.getTime() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const dayStart = new Date(`${iso}T00:00:00`).getTime();
      const dayEnd = new Date(`${iso}T23:59:59`).getTime();
      const fin = computeWindowFinancials(dayStart, dayEnd);
      points.push({
        label,
        iso,
        income: fin.totalIncome,
        expense: fin.totalExpense,
        net: fin.netBalance,
      });
    }
    return points;
  }, [computeWindowFinancials, endDate, startDate]);

  const maxChartVal = Math.max(
    1000,
    ...dailySeries.map((d) => Math.max(d.income, d.expense, Math.abs(d.net)))
  );

  // Category Breakdown
  const categoryBreakdown = useMemo(() => {
    const map = new Map<ProductCategory, number>();
    activeSalesOrders.forEach((o) => {
      o.items.forEach((it) => {
        const prod = products.find((p) => p.id === it.productId);
        const cat = prod?.category ?? 'Auto Battery Casings';
        map.set(cat, (map.get(cat) ?? 0) + it.lineTotal);
      });
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [activeSalesOrders, products]);

  // Platform Breakdown
  const platformBreakdown = useMemo(() => {
    const map = new Map<OrderPlatform, number>();
    filteredOrders.forEach((o) => {
      map.set(o.platform, (map.get(o.platform) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [filteredOrders]);

  const renderDonut = (items: Array<{ name: string; value: number }>, formatAsMoney: boolean) => {
    const total = items.reduce((s, i) => s + i.value, 0);
    if (total === 0) {
      return (
        <div className="h-44 flex items-center justify-center text-xs text-slate-400">
          নির্বাচিত সময়ে কোনো লেনদেন নেই
        </div>
      );
    }

    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return (
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <svg width="144" height="144" viewBox="0 0 144 144" className="shrink-0">
          <circle cx="72" cy="72" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="20" />
          {items.map((item, idx) => {
            const frac = item.value / total;
            const dash = frac * circumference;
            const currentOffset = offset;
            offset += dash;
            return (
              <circle
                key={item.name}
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                strokeWidth="20"
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={-currentOffset}
                transform="rotate(-90 72 72)"
              />
            );
          })}
          <text
            x="72"
            y="69"
            textAnchor="middle"
            className="fill-slate-500 text-[10px] font-medium"
          >
            মোট
          </text>
          <text
            x="72"
            y="85"
            textAnchor="middle"
            className="fill-slate-900 text-xs font-bold font-mono"
          >
            {formatAsMoney ? formatBDT(total) : `${total} টি`}
          </text>
        </svg>

        <div className="flex-1 w-full space-y-2">
          {items.map((item, idx) => {
            const pct = Math.round((item.value / total) * 100);
            return (
              <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                <span className="flex items-center gap-2 text-slate-700 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                  {formatAsMoney ? formatBDT(item.value) : `${item.value}`} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header + Date Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            মেগাল এক্সেসরিজ — লাইভ ড্যাশবোর্ড
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            বিক্রয়, বাকি খাতা, স্টাফ বেতন, কারখানা ব্যয় ও স্টকের রিয়েল-টাইম সমন্বিত হিসাব
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
            {(
              [
                { id: 'today', label: 'আজকে' },
                { id: '7d', label: '৭ দিন' },
                { id: '30d', label: '৩০ দিন' },
                { id: 'custom', label: 'কাস্টম' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  range === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {range === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
              />
              <span className="text-slate-400">–</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
              />
            </div>
          )}
        </div>
      </div>

      {/* Explicit Daily, Weekly, Monthly Income vs Expense Cards (Owner & Manager) */}
      {canViewFinancials && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              { title: 'দৈনিক আয় ও ব্যয় (আজ)', data: periodicSummaries.daily },
              { title: 'সাপ্তাহিক আয় ও ব্যয় (৭ দিন)', data: periodicSummaries.weekly },
              { title: 'মাসিক আয় ও ব্যয় (চলতি মাস)', data: periodicSummaries.monthly },
            ] as const
          ).map((card) => (
            <div
              key={card.title}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">{card.title}</span>
                <TrendingUp className="w-4 h-4 text-blue-900" />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">মোট আয় (বিক্রয়+আদায়)</span>
                  <span className="text-base font-bold font-mono tabular-nums text-emerald-700">
                    +{formatBDT(card.data.totalIncome)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">মোট ব্যয় (সব খাত)</span>
                  <span className="text-base font-bold font-mono tabular-nums text-rose-700">
                    -{formatBDT(card.data.totalExpense)}
                  </span>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">নিট ব্যালেন্স</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    card.data.netBalance >= 0 ? 'text-blue-950' : 'text-rose-700'
                  }`}
                >
                  {formatBDT(card.data.netBalance)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Operational & Balance KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('baki')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex items-start justify-between transition-colors"
        >
          <div>
            <span className="text-xs font-medium text-slate-500">মার্কেটে মোট বাকি পাওনা</span>
            <p className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
              {formatBDT(totalBakiDue)}
            </p>
            <span className="text-xs text-slate-500 mt-1 block">
              {customers.filter((c) => c.bakiBalance > 0).length} জন পার্টির নিকট বকেয়া
            </span>
          </div>
          <Wallet className="w-5 h-5 text-rose-600" />
        </button>

        {canViewFinancials && (
          <button
            type="button"
            onClick={() => onNavigateTab('factory')}
            className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex items-start justify-between transition-colors"
          >
            <div>
              <span className="text-xs font-medium text-slate-500">ব্যাংক লোন বকেয়া (Due)</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBDT(totalLoanDue)}
              </p>
              <span className="text-xs text-slate-500 mt-1 block">
                {bankLoans.length} টি ব্যাংক অ্যাকাউন্ট
              </span>
            </div>
            <Landmark className="w-5 h-5 text-blue-900" />
          </button>
        )}

        <button
          type="button"
          onClick={() => onNavigateTab('staff')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex items-start justify-between transition-colors"
        >
          <div>
            <span className="text-xs font-medium text-slate-500">মোট অ্যাক্টিভ স্টাফ</span>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {staffMembers.filter((s) => s.active).length} জন
            </p>
            <span className="text-xs text-slate-500 mt-1 block">
              নাস্তা, ওভারটাইম ও অগ্রিম ম্যানেজমেন্ট
            </span>
          </div>
          <Users className="w-5 h-5 text-teal-700" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('pos')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex items-start justify-between transition-colors"
        >
          <div>
            <span className="text-xs font-medium text-slate-500">ডেলিভারির অপেক্ষায় অর্ডার</span>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {pendingOrdersCount} টি
            </p>
            <span className="text-xs text-amber-700 font-medium mt-1 block">
              Pending, Confirmed ও Packed
            </span>
          </div>
          <Clock className="w-5 h-5 text-amber-600" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('inventory')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex items-start justify-between transition-colors"
        >
          <div>
            <span className="text-xs font-medium text-slate-500">লো-স্টক অ্যালার্ট</span>
            <p className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
              {lowStockCount} টি পণ্য
            </p>
            <span className="text-xs text-slate-500 mt-1 block">
              মোট মজুদ:{' '}
              {products.reduce((s, p) => s + p.stockQty, 0)} পিস
            </span>
          </div>
          <AlertTriangle className="w-5 h-5 text-rose-600" />
        </button>

        {canViewFinancials && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between">
            <div>
              <span className="text-xs font-medium text-slate-500">স্টক মালের উৎপাদন মূল্য</span>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatBDT(inventoryValue)}
              </p>
              <span className="text-xs text-slate-500 mt-1 block">
                নির্বাচিত রেঞ্জে বিক্রি: {formatBDT(activeRangeSummary.salesRevenue)}
              </span>
            </div>
            <Boxes className="w-5 h-5 text-slate-600" />
          </div>
        )}
      </div>

      {/* Interactive SVG Combo Trend Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {canViewFinancials
                ? 'দৈনিক আয় বনাম মোট ব্যয় ও নিট ব্যালেন্স গ্রাফ'
                : 'দৈনিক বিক্রয় প্রবণতা'}
            </h2>
            <p className="text-xs text-slate-500">
              বিস্তারিত টাকার হিসাব দেখতে বার-এর উপর মাউস রাখুন
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-700">
              <span className="w-3 h-3 rounded-xs bg-blue-900" /> মোট আয়
            </span>
            {canViewFinancials && (
              <>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-3 h-0.5 bg-orange-600" /> মোট ব্যয়
                </span>
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span className="w-3 h-0.5 bg-teal-600" /> নিট ব্যালেন্স
                </span>
              </>
            )}
          </div>
        </div>

        <div className="relative overflow-x-auto">
          <svg
            viewBox={`0 0 ${Math.max(520, dailySeries.length * 64)} 220`}
            className="w-full h-56 min-w-[480px]"
          >
            {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
              const y = 180 - frac * 150;
              return (
                <g key={frac}>
                  <line
                    x1="48"
                    y1={y}
                    x2={Math.max(500, dailySeries.length * 64 - 16)}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x="42"
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {Math.round((maxChartVal * frac) / 1000)}k
                  </text>
                </g>
              );
            })}

            {dailySeries.map((pt, idx) => {
              const x = 64 + idx * 58;
              const barH = Math.max(2, (pt.income / maxChartVal) * 150);
              const y = 180 - barH;
              return (
                <g
                  key={pt.iso}
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={x}
                    y={y}
                    width="24"
                    height={barH}
                    rx="3"
                    fill={hoveredDayIdx === idx ? '#172554' : '#1e3a8a'}
                    opacity={hoveredDayIdx === idx ? 1 : 0.85}
                  />
                  <text
                    x={x + 12}
                    y="198"
                    textAnchor="middle"
                    className="fill-slate-500 text-[10px] font-mono"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}

            {canViewFinancials && dailySeries.length > 1 && (
              <>
                <polyline
                  fill="none"
                  stroke="#ea580c"
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  points={dailySeries
                    .map((pt, idx) => {
                      const x = 64 + idx * 58 + 12;
                      const y = 180 - (pt.expense / maxChartVal) * 150;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
                <polyline
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="2.2"
                  points={dailySeries
                    .map((pt, idx) => {
                      const x = 64 + idx * 58 + 12;
                      const clamped = Math.max(0, pt.net);
                      const y = 180 - (clamped / maxChartVal) * 150;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
              </>
            )}
          </svg>

          {hoveredDayIdx !== null && dailySeries[hoveredDayIdx] && (
            <div className="mt-2 px-3 py-2 bg-slate-900 text-white text-xs rounded-lg inline-flex flex-wrap items-center gap-4 font-mono">
              <span>{dailySeries[hoveredDayIdx].label}</span>
              <span>আয়: {formatBDT(dailySeries[hoveredDayIdx].income)}</span>
              {canViewFinancials && (
                <>
                  <span>ব্যয়: {formatBDT(dailySeries[hoveredDayIdx].expense)}</span>
                  <span>নিট: {formatBDT(dailySeries[hoveredDayIdx].net)}</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Donut Breakdown Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Banknote className="w-4 h-4 text-blue-900" />
            ক্যাটাগরি অনুযায়ী বিক্রয়
          </h2>
          {renderDonut(categoryBreakdown, true)}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">অর্ডার মাধ্যম অনুযায়ী বিশ্লেষণ</h2>
          {renderDonut(platformBreakdown, false)}
        </div>
      </div>
    </div>
  );
};
