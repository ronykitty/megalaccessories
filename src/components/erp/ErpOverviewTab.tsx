import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Boxes,
  Clock,
  Cog,
  Landmark,
  Sliders,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { OrderPlatform, ProductCategory, UserRole } from '../../types';
import { formatBDT, isoToBdDate, toEnDigits, todayBdDate } from '../../utils/format';

function shiftBdYmd(ymd: string, deltaDays: number): string {
  const baseMs = new Date(`${ymd}T12:00:00+06:00`).getTime() + deltaDays * 86400000;
  return isoToBdDate(new Date(baseMs).toISOString());
}

interface ErpOverviewTabProps {
  role: UserRole;
  onNavigateTab: (tab: string) => void;
}

type RangePreset = 'today' | '7d' | '30d' | 'custom';

const DONUT_COLORS = ['#1e3a8a', '#ea580c', '#0f766e', '#6366f1', '#0284c7', '#64748b'];

function isBankChannel(method?: string): boolean {
  return (
    method === 'Bank' ||
    method === 'Cheque' ||
    method === 'bKash' ||
    method === 'Nagad' ||
    method === 'Rocket'
  );
}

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
    loadUnloadLogs,
    productionLogs,
    makingOrders,
    dailyCashIns,
    bankLoans,
    customers,
    settings,
    authUser,
    updateSettings,
  } = useStore();

  const [range, setRange] = useState<RangePreset>('7d');
  const [customStart, setCustomStart] = useState(() => shiftBdYmd(todayBdDate(), -14));
  const [customEnd, setCustomEnd] = useState(() => todayBdDate());
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  // Quick Opening Balance Modal (Super Admin)
  const [openingModalOpen, setOpeningModalOpen] = useState(false);
  const [opCash, setOpCash] = useState(String(settings.openingCashBalance || 0));
  const [opBank, setOpBank] = useState(String(settings.openingBankBalance || 0));
  const [opBaki, setOpBaki] = useState(String(settings.openingPreviousBaki || 0));
  const [opSupDue, setOpSupDue] = useState(String(settings.openingPreviousSupplierDue || 0));

  const canViewFinancials =
    role === 'super_admin' ||
    role === 'manager' ||
    Boolean(authUser?.permissions?.canViewReports);
  const isSuperAdmin = role === 'super_admin';

  // Live Company Cash & Bank Balance Calculation
  const companyBalances = useMemo(() => {
    let cashIn = 0;
    let bankIn = 0;

    orders
      .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned')
      .forEach((o) => {
        if (isBankChannel(o.paymentMethod)) bankIn += o.paidAmount;
        else cashIn += o.paidAmount;
      });

    bakiTransactions
      .filter(
        (b) =>
          b.type === 'payment_received' ||
          (b.type === 'sale_due' && !b.id.startsWith('bk-ord-') && b.paidAmount > 0)
      )
      .forEach((b) => {
        if (isBankChannel(b.paymentMethod)) bankIn += b.paidAmount;
        else cashIn += b.paidAmount;
      });

    makingOrders.forEach((m) => {
      m.payments.forEach((p) => {
        if (isBankChannel(p.paymentMethod)) bankIn += p.amount;
        else cashIn += p.amount;
      });
    });

    dailyCashIns.forEach((d) => {
      if (isBankChannel(d.paymentMethod)) bankIn += d.amount;
      else cashIn += d.amount;
    });

    let cashOut = 0;
    let bankOut = 0;

    rawMaterials.forEach((r) => {
      if (isBankChannel(r.paymentMethod)) bankOut += r.paidAmount;
      else cashOut += r.paidAmount;
    });

    expenses.forEach((e) => {
      if (isBankChannel(e.paymentMethod)) bankOut += e.amount;
      else cashOut += e.amount;
    });

    loadUnloadLogs.forEach((l) => {
      if (isBankChannel(l.paymentMethod)) bankOut += l.totalWage;
      else cashOut += l.totalWage;
    });

    vanLogs.forEach((v) => {
      cashOut += v.paidAmount;
    });

    staffLedger
      .filter((e) => e.type === 'advance' || e.type === 'salary_paid')
      .forEach((e) => {
        cashOut += e.amount;
      });

    const cashBalance = (settings.openingCashBalance || 0) + cashIn - cashOut;
    const bankBalance = (settings.openingBankBalance || 0) + bankIn - bankOut;
    const totalCompanyBalance = cashBalance + bankBalance;

    return { cashBalance, bankBalance, totalCompanyBalance, cashIn, bankIn, cashOut, bankOut };
  }, [
    bakiTransactions,
    dailyCashIns,
    expenses,
    loadUnloadLogs,
    makingOrders,
    orders,
    rawMaterials,
    settings.openingBankBalance,
    settings.openingCashBalance,
    staffLedger,
    vanLogs,
  ]);

  // Helper to compute Income & Expense for any date window [startMs, endMs]
  const computeWindowFinancials = useMemo(() => {
    return (startMs: number, endMs: number) => {
      const validOrders = orders.filter((o) => {
        if (o.status === 'Cancelled' || o.status === 'Returned') return false;
        const t = new Date(o.createdAt).getTime();
        return t >= startMs && t <= endMs;
      });
      const salesRevenue = validOrders.reduce((s, o) => s + o.netTotal, 0);
      const salesPaid = validOrders.reduce((s, o) => s + o.paidAmount, 0);
      const bakiCollected = bakiTransactions
        .filter((b) => {
          const t = new Date(`${b.date}T12:00:00+06:00`).getTime();
          const isCollected =
            b.type === 'payment_received' ||
            (b.type === 'sale_due' && !b.id.startsWith('bk-ord-') && b.paidAmount > 0);
          return isCollected && t >= startMs && t <= endMs;
        })
        .reduce((s, b) => s + b.paidAmount, 0);

      const makingCollected = makingOrders
        .flatMap((m) => m.payments)
        .filter((p) => {
          const t = new Date(`${p.date}T12:00:00+06:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, p) => s + p.amount, 0);

      const dailyCashInCollected = dailyCashIns
        .filter((d) => {
          const t = new Date(`${d.date}T12:00:00+06:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, d) => s + d.amount, 0);

      const totalIncome = salesPaid + bakiCollected + makingCollected + dailyCashInCollected;

      const rawMaterialPaid = rawMaterials
        .filter((r) => {
          const t = new Date(`${r.date}T12:00:00+06:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, r) => s + r.paidAmount, 0);

      const staffOutflow = staffLedger
        .filter((e) => {
          if (e.type !== 'advance' && e.type !== 'salary_paid') return false;
          const t = new Date(`${e.date}T12:00:00+06:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, e) => s + e.amount, 0);

      const vanWages = vanLogs
        .filter((v) => {
          const t = new Date(`${v.date}T12:00:00+06:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, v) => s + v.paidAmount, 0);

      const loadUnloadPaid = loadUnloadLogs
        .filter((l) => {
          const t = new Date(`${l.date}T12:00:00+06:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, l) => s + l.totalWage, 0);

      const generalExp = expenses
        .filter((e) => {
          const t = new Date(`${e.date}T12:00:00+06:00`).getTime();
          return t >= startMs && t <= endMs;
        })
        .reduce((s, e) => s + e.amount, 0);

      const totalExpense = rawMaterialPaid + staffOutflow + vanWages + loadUnloadPaid + generalExp;
      return {
        salesRevenue,
        salesPaid,
        bakiCollected,
        makingCollected,
        totalIncome,
        totalExpense,
        netBalance: totalIncome - totalExpense,
        orderCount: validOrders.length,
      };
    };
  }, [bakiTransactions, dailyCashIns, expenses, loadUnloadLogs, makingOrders, orders, rawMaterials, staffLedger, vanLogs]);

  // Explicit Daily / Weekly / Monthly summaries (Bangladesh Timezone)
  const periodicSummaries = useMemo(() => {
    const todayYmd = todayBdDate();
    const endMs = new Date(`${todayYmd}T23:59:59.999+06:00`).getTime();
    const todayStartMs = new Date(`${todayYmd}T00:00:00+06:00`).getTime();
    const weekStartMs = new Date(`${shiftBdYmd(todayYmd, -6)}T00:00:00+06:00`).getTime();
    const monthStartMs = new Date(`${todayYmd.slice(0, 7)}-01T00:00:00+06:00`).getTime();

    return {
      daily: computeWindowFinancials(todayStartMs, endMs),
      weekly: computeWindowFinancials(weekStartMs, endMs),
      monthly: computeWindowFinancials(monthStartMs, endMs),
    };
  }, [computeWindowFinancials]);

  // Today's Production vs Today's Sales
  const todayProdStats = useMemo(() => {
    const todayStr = todayBdDate();
    const todayLogs = productionLogs.filter((p) => p.date === todayStr);
    const good = todayLogs.reduce((s, p) => s + p.goodQty, 0);
    const bad = todayLogs.reduce((s, p) => s + p.badQty, 0);
    const net = todayLogs.reduce((s, p) => s + p.netGoodQty, 0);
    const todaySoldQty = orders
      .filter((o) => o.status !== 'Cancelled' && o.status !== 'Returned' && isoToBdDate(o.createdAt) === todayStr)
      .reduce((s, o) => s + o.items.reduce((acc, it) => acc + it.qty, 0), 0);
    return { good, bad, net, todaySoldQty };
  }, [orders, productionLogs]);

  const { startDate, endDate, endYmd } = useMemo(() => {
    const todayYmd = todayBdDate();
    if (range === 'today') {
      return {
        startDate: new Date(`${todayYmd}T00:00:00+06:00`),
        endDate: new Date(`${todayYmd}T23:59:59.999+06:00`),
        endYmd: todayYmd,
      };
    }
    if (range === '7d') {
      return {
        startDate: new Date(`${shiftBdYmd(todayYmd, -6)}T00:00:00+06:00`),
        endDate: new Date(`${todayYmd}T23:59:59.999+06:00`),
        endYmd: todayYmd,
      };
    }
    if (range === '30d') {
      return {
        startDate: new Date(`${shiftBdYmd(todayYmd, -29)}T00:00:00+06:00`),
        endDate: new Date(`${todayYmd}T23:59:59.999+06:00`),
        endYmd: todayYmd,
      };
    }
    return {
      startDate: new Date(`${customStart}T00:00:00+06:00`),
      endDate: new Date(`${customEnd}T23:59:59.999+06:00`),
      endYmd: customEnd,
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

  const totalBakiDue =
    customers.reduce((s, c) => s + c.bakiBalance, 0) + (settings.openingPreviousBaki || 0);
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

  // Build Daily Trend series (up to 14 days in BD timezone)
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
      const iso = shiftBdYmd(endYmd, -i);
      const d = new Date(`${iso}T12:00:00+06:00`);
      const label = d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        timeZone: 'Asia/Dhaka',
      });
      const dayStart = new Date(`${iso}T00:00:00+06:00`).getTime();
      const dayEnd = new Date(`${iso}T23:59:59.999+06:00`).getTime();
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
  }, [computeWindowFinancials, endDate, endYmd, startDate]);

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

  const handleSaveOpening = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      openingCashBalance: Number(toEnDigits(opCash)) || 0,
      openingBankBalance: Number(toEnDigits(opBank)) || 0,
      openingPreviousBaki: Number(toEnDigits(opBaki)) || 0,
      openingPreviousSupplierDue: Number(toEnDigits(opSupDue)) || 0,
    });
    setOpeningModalOpen(false);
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
            কোম্পানির মোট ক্যাশ ও ব্যাংক ব্যালেন্স, প্রোডাকশন, বাকি খাতা ও কারখানা ব্যয়ের সমন্বিত হিসাব
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => {
                setOpCash(String(settings.openingCashBalance || 0));
                setOpBank(String(settings.openingBankBalance || 0));
                setOpBaki(String(settings.openingPreviousBaki || 0));
                setOpSupDue(String(settings.openingPreviousSupplierDue || 0));
                setOpeningModalOpen(true);
              }}
              className="h-9 px-3 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5 text-blue-900" />
              পূর্বের হিসাব সেট/আপডেট
            </button>
          )}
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

      {/* Company Total Live Cash + Bank Balance Banner (Owner & Manager) */}
      {canViewFinancials && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-blue-950 text-white rounded-xl p-5 space-y-1.5">
            <span className="text-xs text-blue-200 block">
              কোম্পানির মোট ব্যালেন্স (নগদ ক্যাশ + ব্যাংক/MFS)
            </span>
            <p className="text-2xl font-bold font-mono tabular-nums">
              {formatBDT(companyBalances.totalCompanyBalance)}
            </p>
            <span className="text-[11px] text-blue-200 block">
              ওপেনিং ব্যালেন্স + সব জমা - সব নগদ/ব্যাংক ব্যয়
            </span>
          </div>
          <div className="bg-white border border-emerald-200 rounded-xl p-5 space-y-1.5">
            <span className="text-xs font-medium text-emerald-800 block">
              হাতে নগদ ক্যাশ ব্যালেন্স (Cash in Hand)
            </span>
            <p
              className={`text-2xl font-bold font-mono tabular-nums ${
                companyBalances.cashBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatBDT(companyBalances.cashBalance)}
            </p>
            <span className="text-[11px] text-slate-500 block font-mono">
              ওপেনিং: {formatBDT(settings.openingCashBalance || 0)}
            </span>
          </div>
          <div className="bg-white border border-blue-200 rounded-xl p-5 space-y-1.5">
            <span className="text-xs font-medium text-blue-900 block">
              ব্যাংক ও MFS ব্যালেন্স (Bank / bKash / Nagad / Rocket)
            </span>
            <p
              className={`text-2xl font-bold font-mono tabular-nums ${
                companyBalances.bankBalance >= 0 ? 'text-blue-900' : 'text-rose-700'
              }`}
            >
              {formatBDT(companyBalances.bankBalance)}
            </p>
            <span className="text-[11px] text-slate-500 block font-mono">
              ওপেনিং: {formatBDT(settings.openingBankBalance || 0)}
            </span>
          </div>
        </div>
      )}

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
                  <span className="text-slate-500 block">নগদ/ব্যাংক আয় (জমা+আদায়)</span>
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
              <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>মোট বিক্রয় বিল (বাকি সহ)</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {formatBDT(card.data.salesRevenue)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">নিট নগদ ব্যালেন্স</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      card.data.netBalance >= 0 ? 'text-blue-950' : 'text-rose-700'
                    }`}
                  >
                    {formatBDT(card.data.netBalance)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Operational & Balance KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('production')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 flex items-start justify-between transition-colors"
        >
          <div>
            <span className="text-xs font-medium text-slate-500">
              আজকের প্রোডাকশন বনাম বিক্রি
            </span>
            <p className="text-xl font-bold font-mono tabular-nums text-blue-950 mt-1">
              উৎপাদন: {todayProdStats.net} পিস · বিক্রি: {todayProdStats.todaySoldQty} পিস
            </p>
            <span className="text-xs text-slate-500 mt-1 block font-mono">
              ভালো: {todayProdStats.good} · কাটা/খারাপ: {todayProdStats.bad}
            </span>
          </div>
          <Cog className="w-5 h-5 text-blue-900" />
        </button>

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
              নাস্তা, ওভারটাইম, লোড-আনলোড ও অগ্রিম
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
              মোট মজুদ: {products.reduce((s, p) => s + p.stockQty, 0)} পিস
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

      {/* Quick Opening Balances Modal */}
      {openingModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setOpeningModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                সফটওয়্যার শুরুর পূর্বের হিসাব (Opening Balances)
              </h3>
              <button
                type="button"
                onClick={() => setOpeningModalOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveOpening} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-600 block mb-1">পূর্বের হাতে নগদ ক্যাশ (৳)</label>
                <input
                  type="number"
                  value={opCash}
                  onChange={(e) => setOpCash(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-slate-600 block mb-1">পূর্বের ব্যাংক/MFS ব্যালেন্স (৳)</label>
                <input
                  type="number"
                  value={opBank}
                  onChange={(e) => setOpBank(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-slate-600 block mb-1">পূর্বের মার্কেট বাকি পাওনা (৳)</label>
                <input
                  type="number"
                  value={opBaki}
                  onChange={(e) => setOpBaki(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-slate-600 block mb-1">পূর্বের সাপ্লায়ার দেনা (৳)</label>
                <input
                  type="number"
                  value={opSupDue}
                  onChange={(e) => setOpSupDue(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                হিসাব আপডেট করুন
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
