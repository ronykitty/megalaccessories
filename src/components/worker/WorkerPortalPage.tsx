import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Printer,
  RefreshCw,
  Truck,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_FULL_TRANSPARENT, LOGO_HORIZONTAL, LOGO_ICON_512 } from '../../data/seedData';
import type { StaffLedgerType } from '../../types';
import {
  currentBdMonth,
  currentBdYear,
  formatBDT,
  getActiveMonthsCountForStaff,
  getThursdayWeekInfo,
  toBnDigits,
  todayBdDate,
} from '../../utils/format';

interface WorkerPortalPageProps {
  onNavigateStorefront: () => void;
}

interface WorkerSession {
  workerType: 'staff' | 'van_driver';
  workerId: string;
  userId: string;
  name: string;
}

const LEDGER_TYPE_LABELS: Record<StaffLedgerType, string> = {
  tiffin: 'নাস্তা ভাতা',
  overtime: 'ওভারটাইম (২ হাজিরা)',
  extra_ot: 'এক্সট্রা ওভারটাইম',
  bonus: 'বোনাস ও উৎসব ভাতা',
  load_unload: 'গাড়ি লোড/আনলোড',
  advance: 'অগ্রিম গ্রহণ',
  salary_paid: 'বেতন পরিশোধ',
};

export const WorkerPortalPage: React.FC<WorkerPortalPageProps> = ({ onNavigateStorefront }) => {
  const {
    staffMembers,
    staffLedger,
    vanDrivers,
    vanLogs,
    settings,
    supabaseStatus,
    pullAllDataFromSupabase,
  } = useStore();

  // Keep session strictly in React state (never localStorage)
  const [workerToken, setWorkerToken] = useState<string>('');
  const [workerSession, setWorkerSession] = useState<WorkerSession | null>(null);

  // Login Form State
  const [userIdInput, setUserIdInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Cloud Refresh State
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState('');

  // Staff Period Filters
  const [staffPeriodMode, setStaffPeriodMode] = useState<'month' | 'year'>('month');
  const [staffSelectedMonth, setStaffSelectedMonth] = useState(() => currentBdMonth());
  const [staffSelectedYear, setStaffSelectedYear] = useState(() => currentBdYear());

  // Van Driver Period Filters
  const currentWeekInfo = useMemo(() => getThursdayWeekInfo(todayBdDate()), []);
  const [vanPeriodMode, setVanPeriodMode] = useState<'all' | 'week' | 'month' | 'year'>('week');
  const [vanSelectedWeek, setVanSelectedWeek] = useState<string>(currentWeekInfo.weekKey);
  const [vanSelectedMonth, setVanSelectedMonth] = useState(() => currentBdMonth());
  const [vanSelectedYear, setVanSelectedYear] = useState(() => currentBdYear());

  // Auto-pull latest cloud records when Supabase connects, when tab regains focus, and every 5s while logged in
  useEffect(() => {
    if (supabaseStatus === 'connected') {
      void pullAllDataFromSupabase();
    }
  }, [supabaseStatus, pullAllDataFromSupabase]);

  useEffect(() => {
    if (!workerToken || !workerSession || supabaseStatus !== 'connected') return;
    const syncNow = () => {
      if (document.visibilityState === 'visible') {
        void pullAllDataFromSupabase();
      }
    };
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', syncNow);
    const timer = setInterval(syncNow, 5000);
    return () => {
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', syncNow);
      clearInterval(timer);
    };
  }, [workerToken, workerSession, supabaseStatus, pullAllDataFromSupabase]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      const res = await fetch('/api/worker/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userIdInput.trim(),
          password: passwordInput,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        token?: string;
        worker?: WorkerSession;
      };
      if (!res.ok || !data.token || !data.worker) {
        setLoginError(data.error || 'ইউজার আইডি বা পাসওয়ার্ড সঠিক নয়।');
        setLoginLoading(false);
        return;
      }
      if (supabaseStatus === 'connected') {
        await pullAllDataFromSupabase().catch(() => {});
      }
      setWorkerToken(data.token);
      setWorkerSession(data.worker);
      setPasswordInput('');
    } catch {
      setLoginError('সার্ভারের সাথে সংযোগ পাওয়া যায়নি।');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = () => {
    setWorkerToken('');
    setWorkerSession(null);
    setUserIdInput('');
    setPasswordInput('');
    setLoginError('');
    setRefreshNote('');
  };

  const handleRefresh = async () => {
    if (supabaseStatus !== 'connected' || refreshing) return;
    setRefreshing(true);
    setRefreshNote('');
    try {
      await pullAllDataFromSupabase();
      setRefreshNote('সর্বশেষ হিসাব আপডেট হয়েছে।');
      setTimeout(() => setRefreshNote(''), 3000);
    } catch {
      setRefreshNote('রিফ্রেশ করা যায়নি, আবার চেষ্টা করুন।');
    } finally {
      setRefreshing(false);
    }
  };

  // ==================== STAFF CALCULATIONS ====================
  const matchedStaff = useMemo(() => {
    if (!workerSession || workerSession.workerType !== 'staff') return null;
    return staffMembers.find((s) => s.id === workerSession.workerId) ?? null;
  }, [staffMembers, workerSession]);

  const staffYearOptions = useMemo(() => {
    const bdYear = Number(currentBdYear());
    const yrs = new Set<string>([
      String(bdYear - 1),
      String(bdYear),
      String(bdYear + 1),
      staffSelectedMonth.slice(0, 4),
    ]);
    if (matchedStaff) {
      staffLedger
        .filter((e) => e.staffId === matchedStaff.id)
        .forEach((e) => {
          if (/^\d{4}-/.test(e.date)) yrs.add(e.date.slice(0, 4));
        });
    }
    return Array.from(yrs).sort().reverse();
  }, [matchedStaff, staffLedger, staffSelectedMonth]);

  const staffSummary = useMemo(() => {
    if (!matchedStaff) return null;
    const prefix = staffPeriodMode === 'month' ? staffSelectedMonth : staffSelectedYear;
    const entries = staffLedger
      .filter((e) => e.staffId === matchedStaff.id && e.date.startsWith(prefix))
      .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));

    const tiffinTotal = entries
      .filter((e) => e.type === 'tiffin')
      .reduce((s, e) => s + e.amount, 0);
    const tiffinDays = entries.filter((e) => e.type === 'tiffin').length;
    const overtimeTotal = entries
      .filter((e) => e.type === 'overtime')
      .reduce((s, e) => s + e.amount, 0);
    const overtimeCount = entries
      .filter((e) => e.type === 'overtime')
      .reduce((s, e) => s + e.units, 0);
    const extraOtTotal = entries
      .filter((e) => e.type === 'extra_ot')
      .reduce((s, e) => s + e.amount, 0);
    const bonusTotal = entries
      .filter((e) => e.type === 'bonus')
      .reduce((s, e) => s + e.amount, 0);
    const loadUnloadTotal = entries
      .filter((e) => e.type === 'load_unload')
      .reduce((s, e) => s + e.amount, 0);
    const loadUnloadCount = entries.filter((e) => e.type === 'load_unload').length;
    const advanceEntries = entries.filter((e) => e.type === 'advance');
    const advanceTotal = advanceEntries.reduce((s, e) => s + e.amount, 0);
    const paidTotal = entries
      .filter((e) => e.type === 'salary_paid')
      .reduce((s, e) => s + e.amount, 0);

    const activeMonthsInYear = getActiveMonthsCountForStaff(
      entries,
      staffSelectedYear,
      matchedStaff.joinedAt
    );
    const baseSalaryTotal =
      staffPeriodMode === 'month'
        ? matchedStaff.basicSalary
        : matchedStaff.basicSalary * activeMonthsInYear;

    const grossEarnings =
      baseSalaryTotal +
      tiffinTotal +
      overtimeTotal +
      extraOtTotal +
      bonusTotal +
      loadUnloadTotal;
    const netPayable = grossEarnings - advanceTotal - paidTotal;
    const twoHaziraRate = Math.round((matchedStaff.basicSalary / 30) * 2);

    return {
      entries,
      baseSalaryTotal,
      activeMonthsInYear,
      tiffinTotal,
      tiffinDays,
      overtimeTotal,
      overtimeCount,
      extraOtTotal,
      bonusTotal,
      loadUnloadTotal,
      loadUnloadCount,
      advanceTotal,
      advanceCount: advanceEntries.length,
      paidTotal,
      grossEarnings,
      netPayable,
      twoHaziraRate,
    };
  }, [matchedStaff, staffLedger, staffPeriodMode, staffSelectedMonth, staffSelectedYear]);

  // ==================== VAN DRIVER CALCULATIONS ====================
  const matchedDriver = useMemo(() => {
    if (!workerSession || workerSession.workerType !== 'van_driver') return null;
    return vanDrivers.find((d) => d.id === workerSession.workerId) ?? null;
  }, [vanDrivers, workerSession]);

  const driverAllLogs = useMemo(() => {
    if (!matchedDriver) return [];
    return vanLogs
      .filter((l) => l.driverId === matchedDriver.id)
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
  }, [matchedDriver, vanLogs]);

  const driverOverallTotals = useMemo(() => {
    const totalPieces = driverAllLogs.reduce((s, l) => s + l.piecesDelivered, 0);
    const totalWage = driverAllLogs.reduce((s, l) => s + l.totalWage, 0);
    const advanceTotal = driverAllLogs
      .filter((l) => l.entryType === 'advance')
      .reduce((s, l) => s + l.paidAmount, 0);
    const totalPaid = driverAllLogs.reduce((s, l) => s + l.paidAmount, 0);
    return {
      totalPieces,
      totalWage,
      advanceTotal,
      cashClearedTotal: totalPaid - advanceTotal,
      totalPaid,
      netDue: totalWage - totalPaid,
      logsCount: driverAllLogs.length,
    };
  }, [driverAllLogs]);

  const driverWeekOptions = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getThursdayWeekInfo>>();
    map.set(currentWeekInfo.weekKey, currentWeekInfo);
    driverAllLogs.forEach((l) => {
      const info = getThursdayWeekInfo(l.date);
      if (!map.has(info.weekKey)) map.set(info.weekKey, info);
    });
    return Array.from(map.values()).sort((a, b) => b.weekKey.localeCompare(a.weekKey));
  }, [currentWeekInfo, driverAllLogs]);

  const driverYearOptions = useMemo(() => {
    const bdYear = Number(currentBdYear());
    const yrs = new Set<string>([
      String(bdYear - 1),
      String(bdYear),
      String(bdYear + 1),
      vanSelectedMonth.slice(0, 4),
    ]);
    driverAllLogs.forEach((l) => {
      if (/^\d{4}-/.test(l.date)) yrs.add(l.date.slice(0, 4));
    });
    return Array.from(yrs).sort().reverse();
  }, [driverAllLogs, vanSelectedMonth]);

  const driverFilteredLogs = useMemo(() => {
    if (vanPeriodMode === 'all') return driverAllLogs;
    if (vanPeriodMode === 'week') {
      return driverAllLogs.filter((l) => getThursdayWeekInfo(l.date).weekKey === vanSelectedWeek);
    }
    if (vanPeriodMode === 'month') {
      return driverAllLogs.filter((l) => l.date.startsWith(vanSelectedMonth));
    }
    return driverAllLogs.filter((l) => l.date.startsWith(vanSelectedYear));
  }, [driverAllLogs, vanPeriodMode, vanSelectedWeek, vanSelectedMonth, vanSelectedYear]);

  const driverWeeklyCards = useMemo(() => {
    const map = new Map<
      string,
      {
        info: ReturnType<typeof getThursdayWeekInfo>;
        pieces: number;
        totalWage: number;
        paid: number;
        due: number;
      }
    >();
    driverAllLogs.forEach((l) => {
      const info = getThursdayWeekInfo(l.date);
      const cur = map.get(info.weekKey) ?? {
        info,
        pieces: 0,
        totalWage: 0,
        paid: 0,
        due: 0,
      };
      cur.pieces += l.piecesDelivered;
      cur.totalWage += l.totalWage;
      cur.paid += l.paidAmount;
      cur.due = cur.totalWage - cur.paid;
      map.set(info.weekKey, cur);
    });
    return Array.from(map.values())
      .sort((a, b) => b.info.weekKey.localeCompare(a.info.weekKey))
      .slice(0, 6);
  }, [driverAllLogs]);

  const driverSummary = useMemo(() => {
    const totalPieces = driverFilteredLogs.reduce((s, l) => s + l.piecesDelivered, 0);
    const totalWage = driverFilteredLogs.reduce((s, l) => s + l.totalWage, 0);
    const advanceTotal = driverFilteredLogs
      .filter((l) => l.entryType === 'advance')
      .reduce((s, l) => s + l.paidAmount, 0);
    const totalPaid = driverFilteredLogs.reduce((s, l) => s + l.paidAmount, 0);
    const netDue = totalWage - totalPaid;
    return {
      totalPieces,
      totalWage,
      advanceTotal,
      cashClearedTotal: totalPaid - advanceTotal,
      totalPaid,
      netDue,
      logsCount: driverFilteredLogs.length,
    };
  }, [driverFilteredLogs]);

  const vanPeriodLabel = useMemo(() => {
    if (vanPeriodMode === 'all') return 'সর্বমোট (সব এন্ট্রি)';
    if (vanPeriodMode === 'week') {
      const found = driverWeekOptions.find((w) => w.weekKey === vanSelectedWeek);
      return found
        ? `${found.startDateStr} থেকে ${found.thuDateStr} (${found.labelBn})`
        : vanSelectedWeek;
    }
    if (vanPeriodMode === 'month') return `${vanSelectedMonth} (মাসিক)`;
    return `${vanSelectedYear} (বাৎসরিক)`;
  }, [driverWeekOptions, vanPeriodMode, vanSelectedMonth, vanSelectedWeek, vanSelectedYear]);

  // ==================== LOGIN SCREEN ====================
  if (!workerToken || !workerSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2.5">
            <img
              src={LOGO_HORIZONTAL}
              alt={settings.shopName}
              className="h-12 w-auto mx-auto object-contain"
            />
            <div className="pt-1">
              <h1 className="text-lg font-bold text-slate-900">স্টাফ ও ভ্যান ড্রাইভার পোর্টাল</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                আপনার বেতন, ভাতা, বোনাস ও ডেলিভারি হিসাব দেখতে লগইন করুন
              </p>
            </div>
          </div>

          {loginError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-medium text-rose-700 text-center">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="worker-userid"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                ইউজার আইডি (User ID)
              </label>
              <input
                id="worker-userid"
                type="text"
                required
                autoComplete="username"
                autoCapitalize="none"
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                placeholder="আপনার ইউজার আইডি লিখুন"
                className="w-full h-12 px-3.5 border border-slate-300 rounded-xl text-sm font-mono bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
              />
            </div>

            <div>
              <label
                htmlFor="worker-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  id="worker-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="পাসওয়ার্ড দিন"
                  className="w-full h-12 px-3.5 pr-12 border border-slate-300 rounded-xl text-sm font-mono bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900/20 focus:border-blue-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="পাসওয়ার্ড দেখুন বা লুকান"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-lg"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full h-12 bg-blue-950 hover:bg-slate-900 disabled:opacity-60 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2 transition"
            >
              <KeyRound className="w-4 h-4" />
              {loginLoading ? 'যাচাই করা হচ্ছে...' : 'লগইন করুন'}
            </button>
          </form>

          <p className="text-[11px] text-center text-slate-500">
            ইউজার আইডি বা পাসওয়ার্ড না থাকলে ম্যানেজারের সাথে যোগাযোগ করুন।
          </p>

          <div className="pt-3 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="min-h-11 px-4 text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              স্টোরফ্রন্ট দেখুন
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== STAFF DASHBOARD ====================
  if (workerSession.workerType === 'staff') {
    const staffPeriodLabel =
      staffPeriodMode === 'month' ? staffSelectedMonth : `${staffSelectedYear} (বার্ষিক)`;

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900">
        {/* Top Action Bar (Hidden on Print) */}
        <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={matchedStaff?.photoUrl || LOGO_FULL_TRANSPARENT}
                alt={matchedStaff?.name || workerSession.name}
                className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {matchedStaff?.name || workerSession.name}
                  </h1>
                  <span className="text-[11px] font-mono text-slate-500">
                    @{workerSession.userId}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {matchedStaff?.designation || 'কারখানা স্টাফ'} · {settings.shopName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {supabaseStatus === 'connected' && (
                <button
                  type="button"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="h-11 px-3.5 border border-slate-300 bg-white hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  হিসাব রিফ্রেশ
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="h-11 px-4 bg-blue-950 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                প্রিন্ট / PDF রিপোর্ট
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="h-11 px-3.5 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                লগআউট
              </button>
            </div>
          </div>
        </header>

        {/* Interactive Mobile-First View */}
        <main className="no-print max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
          {refreshNote && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-800">
              {refreshNote}
            </div>
          )}

          {!matchedStaff || !staffSummary ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
              <UserCheck className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                আপনার প্রোফাইল তথ্য এই ডিভাইসে লোড হচ্ছে বা পাওয়া যায়নি।
              </p>
              {supabaseStatus === 'connected' && (
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="h-11 px-5 bg-blue-950 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" /> সার্ভার থেকে তথ্য আনুন
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Period Filter Bar */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStaffPeriodMode('month')}
                    className={`h-11 px-4 rounded-xl text-xs font-semibold border transition ${
                      staffPeriodMode === 'month'
                        ? 'bg-blue-950 text-white border-blue-950'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    মাস অনুযায়ী
                  </button>
                  <button
                    type="button"
                    onClick={() => setStaffPeriodMode('year')}
                    className={`h-11 px-4 rounded-xl text-xs font-semibold border transition ${
                      staffPeriodMode === 'year'
                        ? 'bg-blue-950 text-white border-blue-950'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    পুরো বছর
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  {staffPeriodMode === 'month' ? (
                    <input
                      type="month"
                      value={staffSelectedMonth}
                      onChange={(e) => setStaffSelectedMonth(e.target.value)}
                      className="h-11 px-3 border border-slate-300 rounded-xl text-xs font-mono bg-white"
                    />
                  ) : (
                    <select
                      value={staffSelectedYear}
                      onChange={(e) => setStaffSelectedYear(e.target.value)}
                      className="h-11 px-3 border border-slate-300 rounded-xl text-xs font-mono bg-white"
                    >
                      {staffYearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y} সাল
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-500">মূল বেতন</div>
                  <div className="text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {formatBDT(staffSummary.baseSalaryTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {staffPeriodMode === 'month'
                      ? 'মাসিক বেসিক'
                      : `${toBnDigits(staffSummary.activeMonthsInYear)} মাস`}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-500">নাস্তা ভাতা</div>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                    +{formatBDT(staffSummary.tiffinTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {toBnDigits(staffSummary.tiffinDays)} দিন × ৳{matchedStaff.dailyTiffinRate || 10}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-500">ওভারটাইম (২ হাজিরা)</div>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                    +{formatBDT(staffSummary.overtimeTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {toBnDigits(staffSummary.overtimeCount)}টি × {formatBDT(staffSummary.twoHaziraRate)}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-500">এক্সট্রা OT</div>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                    +{formatBDT(staffSummary.extraOtTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">অতিরিক্ত ঘন্টা/হাজিরা</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-500">বোনাস ও উৎসব ভাতা</div>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                    +{formatBDT(staffSummary.bonusTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">ঈদ/উৎসব/ইনসেনটিভ</div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-500">গাড়ি লোড-আনলোড</div>
                  <div className="text-lg font-bold text-emerald-700 tabular-nums mt-1">
                    +{formatBDT(staffSummary.loadUnloadTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {toBnDigits(staffSummary.loadUnloadCount)} বার অংশগ্রহণ
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                  <div className="text-[11px] text-slate-500">অগ্রিম + পরিশোধিত</div>
                  <div className="text-lg font-bold text-rose-700 tabular-nums mt-1">
                    -{formatBDT(staffSummary.advanceTotal + staffSummary.paidTotal)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    অগ্রিম {formatBDT(staffSummary.advanceTotal)} · পরিশোধ {formatBDT(staffSummary.paidTotal)}
                  </div>
                </div>

                <div className="bg-blue-950 text-white rounded-2xl p-4">
                  <div className="text-[11px] text-blue-200">নিট প্রাপ্য ব্যালেন্স</div>
                  <div className="text-xl font-bold tabular-nums mt-1">
                    {formatBDT(staffSummary.netPayable)}
                  </div>
                  <div className="text-[11px] text-blue-200 mt-0.5">সময়কাল: {staffPeriodLabel}</div>
                </div>
              </div>

              {/* Itemized Ledger History */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    বেতন, ভাতা ও অগ্রিমের বিস্তারিত খাতা ({staffPeriodLabel})
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {toBnDigits(staffSummary.entries.length)}টি এন্ট্রি
                  </span>
                </div>

                {staffSummary.entries.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    নির্বাচিত সময়কালে কোনো এন্ট্রি পাওয়া যায়নি।
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {staffSummary.entries.map((entry) => {
                      const isDebit = entry.type === 'advance' || entry.type === 'salary_paid';
                      return (
                        <div
                          key={entry.id}
                          className="px-4 py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900">
                              {LEDGER_TYPE_LABELS[entry.type]}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate mt-0.5">
                              <span className="font-mono">{entry.date}</span>
                              {entry.note ? ` · ${entry.note}` : ''}
                            </div>
                          </div>
                          <div
                            className={`text-sm font-bold tabular-nums shrink-0 ${
                              isDebit ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {isDebit ? '-' : '+'}
                            {formatBDT(entry.amount)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </main>

        {/* Printable A4 PDF Report (Visible on Print) */}
        {matchedStaff && staffSummary && (
          <div className="hidden print:block p-2">
            <div
              id="print-sheet"
              className="print-a4 bg-white p-6 text-slate-900 space-y-5 border border-slate-300"
            >
              <div className="flex items-center justify-between border-b-2 border-blue-950 pb-4">
                <div className="flex items-center gap-3">
                  <img
                    src={LOGO_FULL_TRANSPARENT}
                    alt={settings.shopName}
                    className="h-14 w-auto object-contain"
                  />
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{settings.shopName}</h2>
                    <p className="text-xs text-slate-600">{settings.tagline}</p>
                    <p className="text-[11px] text-slate-700 mt-0.5">
                      ঠিকানা: {settings.chawkAddress} · মোবাইল:{' '}
                      <span className="font-mono">{settings.phone}</span>
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <div className="font-bold text-sm">বেতন ও ভাতা বিবরণী (Staff Statement)</div>
                  <div className="font-mono text-slate-600">সময়কাল: {staffPeriodLabel}</div>
                  <div className="font-mono text-slate-500">
                    প্রিন্ট: {new Date().toLocaleString('bn-BD')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                <img
                  src={matchedStaff.photoUrl || LOGO_FULL_TRANSPARENT}
                  alt={matchedStaff.name}
                  className="w-20 h-20 rounded-lg object-cover border border-slate-300 bg-white shrink-0"
                />
                <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs flex-1">
                  <div>
                    <span className="text-slate-500">নাম:</span>{' '}
                    <strong className="text-sm">{matchedStaff.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">পদবী:</span>{' '}
                    <strong>{matchedStaff.designation}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">মোবাইল:</span>{' '}
                    <span className="font-mono">{matchedStaff.phone}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">পোর্টাল আইডি:</span>{' '}
                    <span className="font-mono">@{workerSession.userId}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-500">ঠিকানা:</span> {matchedStaff.address}
                  </div>
                </div>
              </div>

              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-300 text-left">
                    <th className="py-2">বেতন ও ভাতার খাত</th>
                    <th className="py-2 text-right">বিবরণ</th>
                    <th className="py-2 text-right">পরিমাণ (৳)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 tabular-nums">
                  <tr>
                    <td className="py-2 font-medium">মূল বেতন (Basic Salary)</td>
                    <td className="py-2 text-right">
                      {staffPeriodMode === 'month'
                        ? 'মাসিক'
                        : `${staffSummary.activeMonthsInYear} মাস`}
                    </td>
                    <td className="py-2 text-right font-semibold">
                      {formatBDT(staffSummary.baseSalaryTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2">দৈনিক নাস্তার টাকা</td>
                    <td className="py-2 text-right">
                      {staffSummary.tiffinDays} দিন × ৳{matchedStaff.dailyTiffinRate || 10}
                    </td>
                    <td className="py-2 text-right text-emerald-800">
                      +{formatBDT(staffSummary.tiffinTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2">ওভারটাইম (২ হাজিরা সমান)</td>
                    <td className="py-2 text-right">
                      {staffSummary.overtimeCount}টি × {formatBDT(staffSummary.twoHaziraRate)}
                    </td>
                    <td className="py-2 text-right text-emerald-800">
                      +{formatBDT(staffSummary.overtimeTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2">এক্সট্রা ওভারটাইম</td>
                    <td className="py-2 text-right">অতিরিক্ত হাজিরা / ঘন্টা</td>
                    <td className="py-2 text-right text-emerald-800">
                      +{formatBDT(staffSummary.extraOtTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2">বোনাস ও উৎসব ভাতা</td>
                    <td className="py-2 text-right">বোনাস / ইনসেনটিভ</td>
                    <td className="py-2 text-right text-emerald-800">
                      +{formatBDT(staffSummary.bonusTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2">গাড়ি লোড-আনলোড মজুরি</td>
                    <td className="py-2 text-right">{staffSummary.loadUnloadCount} বার</td>
                    <td className="py-2 text-right text-emerald-800">
                      +{formatBDT(staffSummary.loadUnloadTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2">অগ্রিম গ্রহণ (Advance)</td>
                    <td className="py-2 text-right">{staffSummary.advanceCount} বার</td>
                    <td className="py-2 text-right text-rose-700">
                      -{formatBDT(staffSummary.advanceTotal)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2">ইতিমধ্যে পরিশোধিত</td>
                    <td className="py-2 text-right">ক্যাশ / ব্যাংক</td>
                    <td className="py-2 text-right text-rose-700">
                      -{formatBDT(staffSummary.paidTotal)}
                    </td>
                  </tr>
                  <tr className="border-t-2 border-slate-900 text-sm font-bold">
                    <td className="py-3" colSpan={2}>
                      নিট বকেয়া / প্রাপ্য বেতন ({staffPeriodLabel})
                    </td>
                    <td className="py-3 text-right">{formatBDT(staffSummary.netPayable)}</td>
                  </tr>
                </tbody>
              </table>

              {staffSummary.entries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-800 border-b border-slate-300 pb-1">
                    তারিখভিত্তিক লেনদেন বিবরণ
                  </div>
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-600">
                        <th className="py-1">তারিখ</th>
                        <th className="py-1">খাত</th>
                        <th className="py-1">নোট</th>
                        <th className="py-1 text-right">পরিমাণ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {staffSummary.entries.map((entry) => {
                        const isDebit = entry.type === 'advance' || entry.type === 'salary_paid';
                        return (
                          <tr key={entry.id}>
                            <td className="py-1 font-mono">{entry.date}</td>
                            <td className="py-1">{LEDGER_TYPE_LABELS[entry.type]}</td>
                            <td className="py-1">{entry.note || '—'}</td>
                            <td className="py-1 text-right font-semibold">
                              {isDebit ? '-' : '+'}
                              {formatBDT(entry.amount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="pt-10 grid grid-cols-2 gap-12 text-xs">
                <div className="border-t border-slate-400 pt-1.5 w-44">স্টাফের স্বাক্ষর</div>
                <div className="border-t border-slate-400 pt-1.5 w-44 ml-auto text-right">
                  ম্যানেজার / কর্তৃপক্ষের স্বাক্ষর
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== VAN DRIVER DASHBOARD ====================
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Action Bar (Hidden on Print) */}
      <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={matchedDriver?.photoUrl || LOGO_ICON_512}
              alt={matchedDriver?.name || workerSession.name}
              className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-slate-50 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {matchedDriver?.name || workerSession.name}
                </h1>
                <span className="text-[11px] font-mono text-slate-500">
                  @{workerSession.userId}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                ভ্যান ড্রাইভার{matchedDriver?.phone ? ` · ${matchedDriver.phone}` : ''} ·{' '}
                {settings.shopName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {supabaseStatus === 'connected' && (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={refreshing}
                className="h-11 px-3.5 border border-slate-300 bg-white hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                হিসাব রিফ্রেশ
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="h-11 px-4 bg-blue-950 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট / PDF রিপোর্ট
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-11 px-3.5 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              লগআউট
            </button>
          </div>
        </div>
      </header>

      {/* Interactive Mobile-First Van Driver View */}
      <main className="no-print max-w-4xl mx-auto p-4 sm:p-6 space-y-5">
        {refreshNote && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-medium text-emerald-800">
            {refreshNote}
          </div>
        )}

        {!matchedDriver ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-3">
            <Truck className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">
              আপনার ড্রাইভার প্রোফাইল তথ্য এই ডিভাইসে লোড হচ্ছে বা পাওয়া যায়নি।
            </p>
            {supabaseStatus === 'connected' && (
              <button
                type="button"
                onClick={handleRefresh}
                className="h-11 px-5 bg-blue-950 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" /> সার্ভার থেকে তথ্য আনুন
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Always-Visible Overall Account Balance Banner */}
            <div className="bg-blue-950 text-white rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] text-blue-200 font-semibold">
                    সর্বমোট হিসাব (সব সপ্তাহ ও মাস মিলে)
                  </div>
                  <div className="text-xs text-blue-100 mt-0.5">
                    মোট {toBnDigits(driverOverallTotals.logsCount)}টি এন্ট্রি ·{' '}
                    {toBnDigits(driverOverallTotals.totalPieces)} পিস ডেলিভারি
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-blue-200">
                    {driverOverallTotals.netDue < 0 ? 'অগ্রিম বেশি নেওয়া' : 'মোট নিট পাওনা'}
                  </div>
                  <div className="text-xl sm:text-2xl font-bold tabular-nums">
                    {driverOverallTotals.netDue < 0
                      ? formatBDT(Math.abs(driverOverallTotals.netDue))
                      : formatBDT(driverOverallTotals.netDue)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-white/15 text-xs tabular-nums">
                <div>
                  <span className="text-[10px] text-blue-200 block">মোট পিস</span>
                  <span className="font-bold">{toBnDigits(driverOverallTotals.totalPieces)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-blue-200 block">সর্বমোট আয়</span>
                  <span className="font-bold text-emerald-300">
                    {formatBDT(driverOverallTotals.totalWage)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-blue-200 block">অগ্রিম / পরিশোধ (-)</span>
                  <span className="font-bold text-amber-300">
                    -{formatBDT(driverOverallTotals.totalPaid)}
                  </span>
                </div>
              </div>
            </div>

            {/* Period Filter Selector */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVanPeriodMode('all')}
                  className={`h-11 px-3.5 rounded-xl text-xs font-semibold border transition ${
                    vanPeriodMode === 'all'
                      ? 'bg-blue-950 text-white border-blue-950'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  সব এন্ট্রি
                </button>
                <button
                  type="button"
                  onClick={() => setVanPeriodMode('week')}
                  className={`h-11 px-3.5 rounded-xl text-xs font-semibold border transition ${
                    vanPeriodMode === 'week'
                      ? 'bg-blue-950 text-white border-blue-950'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  সাপ্তাহিক (শুক্র→বৃহ)
                </button>
                <button
                  type="button"
                  onClick={() => setVanPeriodMode('month')}
                  className={`h-11 px-3.5 rounded-xl text-xs font-semibold border transition ${
                    vanPeriodMode === 'month'
                      ? 'bg-blue-950 text-white border-blue-950'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  মাস অনুযায়ী
                </button>
                <button
                  type="button"
                  onClick={() => setVanPeriodMode('year')}
                  className={`h-11 px-3.5 rounded-xl text-xs font-semibold border transition ${
                    vanPeriodMode === 'year'
                      ? 'bg-blue-950 text-white border-blue-950'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  পুরো বছর
                </button>
              </div>

              {vanPeriodMode !== 'all' && (
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                  {vanPeriodMode === 'week' ? (
                    <select
                      value={vanSelectedWeek}
                      onChange={(e) => setVanSelectedWeek(e.target.value)}
                      className="w-full sm:w-auto h-11 px-3 border border-slate-300 rounded-xl text-xs bg-white"
                    >
                      {driverWeekOptions.map((w) => (
                        <option key={w.weekKey} value={w.weekKey}>
                          {w.startDateStr} → {w.thuDateStr} ({w.labelBn})
                        </option>
                      ))}
                    </select>
                  ) : vanPeriodMode === 'month' ? (
                    <input
                      type="month"
                      value={vanSelectedMonth}
                      onChange={(e) => setVanSelectedMonth(e.target.value)}
                      className="w-full sm:w-auto h-11 px-3 border border-slate-300 rounded-xl text-xs font-mono bg-white"
                    />
                  ) : (
                    <select
                      value={vanSelectedYear}
                      onChange={(e) => setVanSelectedYear(e.target.value)}
                      className="w-full sm:w-auto h-11 px-3 border border-slate-300 rounded-xl text-xs font-mono bg-white"
                    >
                      {driverYearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y} সাল
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {/* Per-Piece Rate Strip */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <div className="text-xs font-bold text-slate-800 mb-2">
                আপনার নির্ধারিত প্রতি পিস ভাড়া / রেট
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">ডাবল ক্যাসিং</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    ৳ {matchedDriver.rateDouble ?? matchedDriver.ratePerPiece} / পিস
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">সিঙ্গেল ক্যাসিং</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    ৳ {matchedDriver.rateSingle ?? matchedDriver.ratePerPiece} / পিস
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">৭ ইঞ্চি ৩ কোয়ার্টার</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    ৳ {matchedDriver.rate7Inch ?? matchedDriver.ratePerPiece} / পিস
                  </div>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="text-slate-500">৪ ইঞ্চি ট্রে</div>
                  <div className="font-bold text-slate-900 tabular-nums mt-0.5">
                    ৳ {matchedDriver.rate4Inch ?? matchedDriver.ratePerPiece} / পিস
                  </div>
                </div>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-[11px] text-slate-500">মোট ডেলিভারি পিস</div>
                <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                  {toBnDigits(driverSummary.totalPieces)} পিস
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {toBnDigits(driverSummary.logsCount)}টি এন্ট্রি
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-[11px] text-slate-500">মোট আয় / মজুরি</div>
                <div className="text-xl font-bold text-emerald-700 tabular-nums mt-1">
                  {formatBDT(driverSummary.totalWage)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">পিস রেট অনুযায়ী</div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <div className="text-[11px] text-slate-500">অগ্রিম ও পরিশোধ (-)</div>
                <div className="text-xl font-bold text-rose-700 tabular-nums mt-1">
                  -{formatBDT(driverSummary.totalPaid)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  অগ্রিম {formatBDT(driverSummary.advanceTotal)} · পরিশোধ{' '}
                  {formatBDT(driverSummary.cashClearedTotal)}
                </div>
              </div>

              <div className="bg-blue-950 text-white rounded-2xl p-4">
                <div className="text-[11px] text-blue-200">
                  {driverSummary.netDue < 0 ? 'অগ্রিম সমন্বয়যোগ্য' : 'নিট পাওনা ব্যালেন্স'}
                </div>
                <div className="text-xl font-bold tabular-nums mt-1">
                  {driverSummary.netDue < 0
                    ? formatBDT(Math.abs(driverSummary.netDue))
                    : formatBDT(driverSummary.netDue)}
                </div>
                <div className="text-[11px] text-blue-200 mt-0.5">
                  {driverSummary.netDue > 0
                    ? 'মোট আয় থেকে অগ্রিম বাদে প্রাপ্য'
                    : driverSummary.netDue === 0
                      ? 'সব হিসাব ক্লিয়ার / পরিশোধিত (৳0)'
                      : 'অগ্রিম বেশি নেওয়া — পরবর্তী কাজ থেকে সমন্বয় হবে'}
                </div>
              </div>
            </div>

            {/* Thursday Weekly Breakdown Cards */}
            {driverWeeklyCards.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="text-xs font-bold text-slate-900">
                  বৃহস্পতিবার সাপ্তাহিক ক্লোজিং সারসংক্ষেপ (শুক্র → বৃহ)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {driverWeeklyCards.map((wk) => (
                    <button
                      key={wk.info.weekKey}
                      type="button"
                      onClick={() => {
                        setVanPeriodMode('week');
                        setVanSelectedWeek(wk.info.weekKey);
                      }}
                      className={`text-left p-3 rounded-xl border transition ${
                        vanPeriodMode === 'week' && vanSelectedWeek === wk.info.weekKey
                          ? 'border-blue-900 bg-blue-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{wk.info.labelBn}</span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {toBnDigits(wk.pieces)} পিস
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {wk.info.startDateStr} → {wk.info.thuDateStr}
                      </div>
                      <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="text-emerald-700 font-semibold">
                          আয় {formatBDT(wk.totalWage)} · গ্রহণ -{formatBDT(wk.paid)}
                        </span>
                        <span
                          className={`font-bold ${
                            wk.due > 0
                              ? 'text-blue-900'
                              : wk.due < 0
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {wk.due > 0
                            ? `পাওনা ${formatBDT(wk.due)}`
                            : wk.due < 0
                              ? `অগ্রিম ${formatBDT(Math.abs(wk.due))}`
                              : 'ক্লিয়ার ৳0'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Itemized Delivery / Courier / Advance Log */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  ডেলিভারি, কুরিয়ার ও পেমেন্ট বিবরণ ({vanPeriodLabel})
                </h2>
                <span className="text-xs text-slate-500 tabular-nums">
                  {toBnDigits(driverFilteredLogs.length)}টি
                </span>
              </div>

              {driverFilteredLogs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  নির্বাচিত সময়কালে কোনো ডেলিভারি বা লেনদেন নেই।
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {driverFilteredLogs.map((log) => {
                    const weekInfo = getThursdayWeekInfo(log.date);
                    const breakdown = [
                      log.doubleQty ? `ডাবল: ${log.doubleQty}` : '',
                      log.singleQty ? `সিঙ্গেল: ${log.singleQty}` : '',
                      log.sevenInchQty ? `৭": ${log.sevenInchQty}` : '',
                      log.fourInchQty ? `৪": ${log.fourInchQty}` : '',
                      log.otherQty
                        ? `${log.otherItemName || 'অন্যান্য'}: ${log.otherQty}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ');

                    const typeText =
                      log.entryType === 'advance'
                        ? 'অগ্রিম গ্রহণ'
                        : log.entryType === 'weekly_clear'
                          ? 'বৃহস্পতিবার বিল ক্লিয়ার'
                          : 'মাল ডেলিভারি';

                    return (
                      <div key={log.id} className="p-4 space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900">
                              {typeText}
                              {log.piecesDelivered > 0
                                ? ` · ${toBnDigits(log.piecesDelivered)} পিস`
                                : ''}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              <span className="font-mono">{log.date}</span> · বৃহ. ক্লোজিং{' '}
                              <span className="font-mono">{weekInfo.thuDateStr}</span>
                              {log.courierLocation ? ` · ${log.courierLocation}` : ''}
                            </div>
                          </div>

                          <div className="text-right tabular-nums shrink-0">
                            {log.entryType === 'advance' ? (
                              <>
                                <div className="text-xs font-bold text-amber-700">
                                  অগ্রিম: -{formatBDT(log.paidAmount)}
                                </div>
                                <div className="text-[11px] text-slate-500">আয় থেকে মাইনাস</div>
                              </>
                            ) : log.entryType === 'weekly_clear' ? (
                              <>
                                <div className="text-xs font-bold text-emerald-700">
                                  বিল ক্লিয়ার: -{formatBDT(log.paidAmount)}
                                </div>
                                <div className="text-[11px] text-slate-500">সাপ্তাহিক পরিশোধ</div>
                              </>
                            ) : (
                              <>
                                <div className="text-xs font-bold text-emerald-700">
                                  আয়: +{formatBDT(log.totalWage)}
                                </div>
                                {log.paidAmount > 0 ? (
                                  <div className="text-[11px] text-rose-700 font-semibold">
                                    নগদ গ্রহণ: -{formatBDT(log.paidAmount)}
                                  </div>
                                ) : (
                                  <div className="text-[11px] text-slate-500">সাপ্তাহিক বিলে যোগ</div>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        {breakdown && (
                          <div className="text-[11px] text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg">
                            {breakdown}
                          </div>
                        )}

                        {log.note && (
                          <div className="text-[11px] text-slate-500">নোট: {log.note}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Printable A4 PDF Report (Visible on Print) */}
      {matchedDriver && (
        <div className="hidden print:block p-2">
          <div
            id="print-sheet"
            className="print-a4 bg-white p-6 text-slate-900 space-y-5 border border-slate-300"
          >
            <div className="flex items-center justify-between border-b-2 border-blue-950 pb-4">
              <div className="flex items-center gap-3">
                <img
                  src={LOGO_FULL_TRANSPARENT}
                  alt={settings.shopName}
                  className="h-14 w-auto object-contain"
                />
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{settings.shopName}</h2>
                  <p className="text-xs text-slate-600">{settings.tagline}</p>
                  <p className="text-[11px] text-slate-700 mt-0.5">
                    ঠিকানা: {settings.chawkAddress} · মোবাইল:{' '}
                    <span className="font-mono">{settings.phone}</span>
                  </p>
                </div>
              </div>
              <div className="text-right text-xs">
                <div className="font-bold text-sm">ভ্যান ড্রাইভার হিসাব বিবরণী</div>
                <div className="font-mono text-slate-600">{vanPeriodLabel}</div>
                <div className="font-mono text-slate-500">
                  প্রিন্ট: {new Date().toLocaleString('bn-BD')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
              <img
                src={matchedDriver.photoUrl || LOGO_ICON_512}
                alt={matchedDriver.name}
                className="w-20 h-20 rounded-lg object-cover border border-slate-300 bg-white shrink-0"
              />
              <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs flex-1">
                <div>
                  <span className="text-slate-500">ড্রাইভারের নাম:</span>{' '}
                  <strong className="text-sm">{matchedDriver.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">পোর্টাল আইডি:</span>{' '}
                  <span className="font-mono">@{workerSession.userId}</span>
                </div>
                <div>
                  <span className="text-slate-500">মোবাইল:</span>{' '}
                  <span className="font-mono">{matchedDriver.phone}</span>
                </div>
                <div>
                  <span className="text-slate-500">ঠিকানা:</span> {matchedDriver.address || '—'}
                </div>
                <div className="col-span-2 text-[11px] text-slate-600 pt-1">
                  রেট: ডাবল ৳{matchedDriver.rateDouble ?? matchedDriver.ratePerPiece} · সিঙ্গেল ৳
                  {matchedDriver.rateSingle ?? matchedDriver.ratePerPiece} · ৭" ৳
                  {matchedDriver.rate7Inch ?? matchedDriver.ratePerPiece} · ৪" ট্রে ৳
                  {matchedDriver.rate4Inch ?? matchedDriver.ratePerPiece}
                </div>
              </div>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-300 text-left">
                  <th className="py-2">তারিখ</th>
                  <th className="py-2">বিবরণ ও কুরিয়ার</th>
                  <th className="py-2 text-right">পিস</th>
                  <th className="py-2 text-right">মোট ভাড়া</th>
                  <th className="py-2 text-right">নগদ/অগ্রিম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums">
                {driverFilteredLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-1.5 font-mono">{log.date}</td>
                    <td className="py-1.5">
                      {log.entryType === 'advance'
                        ? 'অগ্রিম গ্রহণ'
                        : log.entryType === 'weekly_clear'
                          ? 'বৃহস্পতিবার বিল ক্লিয়ার'
                          : 'মাল ডেলিভারি'}
                      {log.courierLocation ? ` (${log.courierLocation})` : ''}
                      {log.note ? ` — ${log.note}` : ''}
                    </td>
                    <td className="py-1.5 text-right">{log.piecesDelivered}</td>
                    <td className="py-1.5 text-right">{formatBDT(log.totalWage)}</td>
                    <td className="py-1.5 text-right">{formatBDT(log.paidAmount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 font-bold text-xs tabular-nums">
                  <td className="py-2.5" colSpan={2}>
                    মোট হিসাব
                  </td>
                  <td className="py-2.5 text-right">{driverSummary.totalPieces} পিস</td>
                  <td className="py-2.5 text-right">{formatBDT(driverSummary.totalWage)}</td>
                  <td className="py-2.5 text-right">{formatBDT(driverSummary.totalPaid)}</td>
                </tr>
                <tr className="border-t border-slate-300 font-bold text-sm tabular-nums">
                  <td className="py-2.5" colSpan={4}>
                    নিট বকেয়া পাওনা
                  </td>
                  <td className="py-2.5 text-right">{formatBDT(driverSummary.netDue)}</td>
                </tr>
              </tfoot>
            </table>

            <div className="pt-10 grid grid-cols-2 gap-12 text-xs">
              <div className="border-t border-slate-400 pt-1.5 w-44">ড্রাইভারের স্বাক্ষর</div>
              <div className="border-t border-slate-400 pt-1.5 w-44 ml-auto text-right">
                ম্যানেজার / কর্তৃপক্ষের স্বাক্ষর
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
