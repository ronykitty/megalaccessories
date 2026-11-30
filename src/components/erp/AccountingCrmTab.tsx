import React, { useEffect, useMemo, useState } from 'react';
import { Download, Printer, RotateCcw, Upload, Users, Wallet } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BD_BANKS, LOGO_HORIZONTAL } from '../../data/seedData';
import type { PaymentMethod, UserRole } from '../../types';
import {
  downloadCSV,
  downloadJSON,
  formatBDT,
  formatDateTime,
  isoToBdDate,
  toEnDigits,
  todayBdDate,
} from '../../utils/format';
import { PartyStatementModal, type PartyStatementTarget } from './PartyStatementModal';

interface AccountingCrmTabProps {
  role: UserRole;
  initialView?: 'reports' | 'crm' | 'suppliers' | 'audit' | 'backup';
}

type ReportPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

function isBankChannel(method?: string): boolean {
  return (
    method === 'Bank' ||
    method === 'Cheque' ||
    method === 'bKash' ||
    method === 'Nagad' ||
    method === 'Rocket'
  );
}

export const AccountingCrmTab: React.FC<AccountingCrmTabProps> = ({
  role,
  initialView = role === 'staff' ? 'crm' : 'reports',
}) => {
  const {
    orders,
    products,
    expenses,
    suppliers,
    customers,
    auditLogs,
    movements,
    bakiTransactions,
    rawMaterials,
    staffMembers,
    staffLedger,
    vanDrivers,
    vanLogs,
    bankLoans,
    loadUnloadLogs,
    productionLogs,
    returnDamages,
    makingOrders,
    dailyCashIns,
    deletedItems,
    coupons,
    reviews,
    settings,
    authUser,
    addSupplier,
    recordSupplierPayment,
    restoreDeletedRecord,
    importFullBackup,
  } = useStore();

  const isSuperAdmin = role === 'super_admin';
  const canRestore = isSuperAdmin || Boolean(authUser?.permissions?.canRestoreDeleted);
  const canViewReports =
    role === 'super_admin' ||
    role === 'manager' ||
    Boolean(authUser?.permissions?.canViewReports);

  const [subTab, setSubTab] = useState<'reports' | 'crm' | 'suppliers' | 'audit' | 'backup'>(
    canViewReports ? initialView : 'crm'
  );
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [refDate, setRefDate] = useState(() => todayBdDate());
  const [restoreMsg, setRestoreMsg] = useState('');

  // Supplier Payment & Add
  const [paySupId, setPaySupId] = useState(suppliers[0]?.id ?? '');
  const [paySupAmount, setPaySupAmount] = useState('');
  const [paySupMethod, setPaySupMethod] = useState<PaymentMethod>('Cash');
  const [paySupBank, setPaySupBank] = useState(BD_BANKS[0]);
  const [supName, setSupName] = useState('');
  const [supPerson, setSupPerson] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddr, setSupAddr] = useState('');
  const [backupNotice, setBackupNotice] = useState('');
  const [statementTarget, setStatementTarget] = useState<PartyStatementTarget | null>(null);

  useEffect(() => {
    if (suppliers.length > 0 && !suppliers.some((s) => s.id === paySupId)) {
      setPaySupId(suppliers[0].id);
    }
  }, [suppliers, paySupId]);

  // Live Cash & Bank Balance across the company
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
    makingOrders.forEach((m) =>
      m.payments.forEach((p) => {
        if (isBankChannel(p.paymentMethod)) bankIn += p.amount;
        else cashIn += p.amount;
      })
    );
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
    return { cashBalance, bankBalance, total: cashBalance + bankBalance };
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

  // Connected Financial & Production Report Window Calculation
  const reportData = useMemo(() => {
    const anchor = new Date(`${refDate}T12:00:00`);
    const end = new Date(anchor);
    end.setHours(23, 59, 59, 999);
    const start = new Date(anchor);
    start.setHours(0, 0, 0, 0);

    let periodLabel = `${refDate} (দৈনিক রিপোর্ট)`;
    if (period === 'weekly') {
      start.setDate(start.getDate() - 6);
      const startYmd = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
      periodLabel = `${startYmd} হতে ${refDate} (সাপ্তাহিক রিপোর্ট)`;
    } else if (period === 'monthly') {
      start.setDate(1);
      end.setMonth(anchor.getMonth() + 1, 0);
      end.setHours(23, 59, 59, 999);
      periodLabel = `${refDate.slice(0, 7)} (মাসিক রিপোর্ট)`;
    } else if (period === 'yearly') {
      start.setMonth(0, 1);
      end.setMonth(11, 31);
      end.setHours(23, 59, 59, 999);
      periodLabel = `${anchor.getFullYear()} (বাৎসরিক রিপোর্ট)`;
    }

    const startMs = start.getTime();
    const endMs = end.getTime();
    const inRangeIso = (dateStr: string) => {
      const ymd = dateStr.length > 10 ? isoToBdDate(dateStr) : dateStr.slice(0, 10);
      const t = new Date(`${ymd}T12:00:00`).getTime();
      return t >= startMs && t <= endMs;
    };

    const validOrders = orders.filter(
      (o) => o.status !== 'Cancelled' && o.status !== 'Returned' && inRangeIso(o.createdAt)
    );
    const salesTotal = validOrders.reduce((s, o) => s + o.netTotal, 0);
    const salesPaid = validOrders.reduce((s, o) => s + o.paidAmount, 0);
    const bakiCollected = bakiTransactions
      .filter(
        (b) =>
          (b.type === 'payment_received' ||
            (b.type === 'sale_due' && !b.id.startsWith('bk-ord-') && b.paidAmount > 0)) &&
          inRangeIso(b.date)
      )
      .reduce((s, b) => s + b.paidAmount, 0);

    const makingCollected = makingOrders
      .flatMap((m) => m.payments)
      .filter((p) => inRangeIso(p.date))
      .reduce((s, p) => s + p.amount, 0);

    const dailyCashInCollected = dailyCashIns
      .filter((d) => inRangeIso(d.date))
      .reduce((s, d) => s + d.amount, 0);

    const totalIncome = salesPaid + bakiCollected + makingCollected + dailyCashInCollected;

    // Connected Factory & Operational Expense Categories
    const rawMaterialCost = rawMaterials
      .filter((r) => inRangeIso(r.date))
      .reduce((s, r) => s + r.paidAmount, 0);

    const staffTiffin = staffLedger
      .filter((e) => e.type === 'tiffin' && inRangeIso(e.date))
      .reduce((s, e) => s + e.amount, 0);
    const staffOvertime = staffLedger
      .filter((e) => (e.type === 'overtime' || e.type === 'extra_ot' || e.type === 'bonus') && inRangeIso(e.date))
      .reduce((s, e) => s + e.amount, 0);
    const staffAdvanceAndPay = staffLedger
      .filter((e) => (e.type === 'advance' || e.type === 'salary_paid') && inRangeIso(e.date))
      .reduce((s, e) => s + e.amount, 0);
    // Only actual cash paid out to staff (advance + salary_paid) is deducted from cash/expense; tiffin & OT accrue to monthly payable
    const staffTotal = staffAdvanceAndPay;

    const vanDriverWages = vanLogs
      .filter((v) => inRangeIso(v.date))
      .reduce((s, v) => s + v.paidAmount, 0);

    const loadUnloadCost = loadUnloadLogs
      .filter((l) => inRangeIso(l.date))
      .reduce((s, l) => s + l.totalWage, 0);

    const expByCat = (cat: string) =>
      expenses
        .filter((e) => e.category === cat && inRangeIso(e.date))
        .reduce((s, e) => s + e.amount, 0);

    const diceMachineExp = expByCat('ডাইশ ও মেশিন') + expByCat('ফ্যাক্টরি খুচরা ও মেশিন খরচ');
    const workshopExp = expByCat('ওয়ার্কশপ') + expByCat('ওয়ার্কশপ ও গোডাউন');
    const teaExp = expByCat('চা-নাস্তা আপ্যায়ন');
    const billsRentExp =
      expByCat('বিদ্যুৎ বিল') + expByCat('ওয়াশা পানি ও গ্যাস বিল') + expByCat('ঘর ভাড়া');
    const bankLoanPaid = expByCat('ব্যাংক লোন কিস্তি');
    const supplierPaidExp = expByCat('সাপ্লায়ার বকেয়া পরিশোধ');
    const bossExp = expByCat('বসের খরচ');
    const haolatAndLicenseExp = expByCat('হাওলাদ ও দেনা পরিশোধ') + expByCat('লাইসেন্স ও বাৎসরিক কর');
    const otherExp =
      expByCat('পরিবহন ও লেবার') +
      expByCat('লোড-আনলোড মজুরি') +
      expByCat('অন্যান্য') +
      haolatAndLicenseExp;

    const totalExpense =
      rawMaterialCost +
      staffTotal +
      vanDriverWages +
      loadUnloadCost +
      diceMachineExp +
      workshopExp +
      teaExp +
      billsRentExp +
      bankLoanPaid +
      supplierPaidExp +
      bossExp +
      otherExp;

    // Production & Return/Damage Summary
    const prodInRange = productionLogs.filter((p) => inRangeIso(p.date));
    const prodGood = prodInRange.reduce((s, p) => s + p.goodQty, 0);
    const prodBad = prodInRange.reduce((s, p) => s + p.badQty, 0);
    const prodNetGood = prodInRange.reduce((s, p) => s + p.netGoodQty, 0);

    const returnsInRange = returnDamages.filter((r) => inRangeIso(r.date));
    const returnMoneyLess = returnsInRange
      .filter((r) => r.mode === 'money_less')
      .reduce((s, r) => s + r.totalAmount, 0);
    const returnReplaceQty = returnsInRange
      .filter((r) => r.mode === 'replacement')
      .reduce((s, r) => s + r.qty, 0);

    const netProfit = totalIncome - totalExpense;
    const totalMarketBaki =
      customers.reduce((s, c) => s + c.bakiBalance, 0) + (settings.openingPreviousBaki || 0);
    const totalLoanRemaining = bankLoans.reduce(
      (s, l) => s + Math.max(0, l.totalLoanAmount - l.totalPaid),
      0
    );

    return {
      periodLabel,
      orderCount: validOrders.length,
      salesTotal,
      salesPaid,
      bakiCollected,
      makingCollected,
      dailyCashInCollected,
      totalIncome,
      rawMaterialCost,
      staffTiffin,
      staffOvertime,
      staffAdvanceAndPay,
      staffTotal,
      vanDriverWages,
      loadUnloadCost,
      diceMachineExp,
      workshopExp,
      teaExp,
      billsRentExp,
      bankLoanPaid,
      supplierPaidExp,
      bossExp,
      otherExp,
      totalExpense,
      prodGood,
      prodBad,
      prodNetGood,
      returnMoneyLess,
      returnReplaceQty,
      netProfit,
      totalMarketBaki,
      totalLoanRemaining,
    };
  }, [
    bakiTransactions,
    bankLoans,
    customers,
    dailyCashIns,
    expenses,
    loadUnloadLogs,
    makingOrders,
    orders,
    period,
    productionLogs,
    rawMaterials,
    refDate,
    returnDamages,
    settings.openingPreviousBaki,
    staffLedger,
    vanLogs,
  ]);

  const [supPayToast, setSupPayToast] = useState('');

  const handleSupplierPay = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(toEnDigits(paySupAmount));
    if (!paySupId || !Number.isFinite(amt) || amt <= 0) return;
    const targetSup = suppliers.find((s) => s.id === paySupId);
    recordSupplierPayment(
      paySupId,
      amt,
      'সাপ্লায়ার বকেয়া / তাগাদা পরিশোধ',
      paySupMethod,
      paySupMethod === 'Bank' ? paySupBank : undefined,
      refDate
    );
    setPaySupAmount('');
    setSupPayToast(
      `${targetSup?.name ?? 'সাপ্লায়ার'}-কে ${formatBDT(amt)} জমা সাপ্লায়ার ও কাঁচামাল খাতায় সমন্বয় হয়েছে।`
    );
    setTimeout(() => setSupPayToast(''), 3200);
  };

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !supPhone.trim()) return;
    addSupplier({
      name: supName.trim(),
      contactPerson: supPerson.trim(),
      phone: supPhone.trim(),
      address: supAddr.trim(),
      totalBilled: 0,
      totalPaid: 0,
      balanceDue: 0,
    });
    setSupName('');
    setSupPerson('');
    setSupPhone('');
    setSupAddr('');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ok = importFullBackup(parsed);
      setBackupNotice(
        ok ? 'সম্পূর্ণ ব্যাকআপ সফলভাবে রিস্টোর করা হয়েছে।' : 'সঠিক JSON ব্যাকআপ ফাইল নয়।'
      );
    } catch {
      setBackupNotice('JSON ফাইল পড়া যায়নি।');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          {canViewReports
            ? 'বিস্তারিত আর্থিক রিপোর্ট, ক্রেতা CRM ও ডিলিট রিকভারি'
            : 'ক্রেতা ও ডিলার তালিকা (CRM)'}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          দৈনিক, সাপ্তাহিক, মাসিক ও বাৎসরিক আয়-ব্যয়ের পূর্ণাঙ্গ হিসাব, প্রোডাকশন সামারি, ক্যাশ-ব্যাংক ব্যালেন্স ও অডিট রিকভারি
        </p>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit overflow-x-auto max-w-full">
        {canViewReports && (
          <>
            <button
              type="button"
              onClick={() => setSubTab('reports')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                subTab === 'reports' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              দৈনিক / সাপ্তাহিক / মাসিক / বাৎসরিক রিপোর্ট
            </button>
            <button
              type="button"
              onClick={() => setSubTab('suppliers')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                subTab === 'suppliers' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              সাপ্লায়ার খাতা
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => setSubTab('crm')}
          className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
            subTab === 'crm' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          ক্রেতা / পার্টি CRM
        </button>
        {(isSuperAdmin || canRestore) && (
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              subTab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            অডিট লগ ও ডিলিট রিকভারি ({deletedItems.length})
          </button>
        )}
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setSubTab('backup')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              subTab === 'backup' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            CSV ও JSON ব্যাকআপ
          </button>
        )}
      </div>

      {/* Connected Daily / Weekly / Monthly / Yearly Financial Report */}
      {canViewReports && subTab === 'reports' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              {(
                [
                  { id: 'daily', label: 'দৈনিক' },
                  { id: 'weekly', label: 'সাপ্তাহিক' },
                  { id: 'monthly', label: 'মাসিক' },
                  { id: 'yearly', label: 'বাৎসরিক' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPeriod(p.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md ${
                    period === p.id ? 'bg-blue-900 text-white' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={refDate}
                onChange={(e) => setRefDate(e.target.value)}
                className="h-9 px-3 text-xs border border-slate-300 rounded-lg font-mono"
              />
              <button
                type="button"
                onClick={() =>
                  downloadCSV(
                    `megal-report-${period}-${refDate}.csv`,
                    ['Category', 'Item', 'Amount_BDT'],
                    [
                      ['Income', 'Sales Billed (Total)', reportData.salesTotal],
                      ['Income', 'Order Cash/Bank Paid', reportData.salesPaid],
                      ['Income', 'Baki Collections', reportData.bakiCollected],
                      ['Income', 'Making Order Payments', reportData.makingCollected],
                      ['Income', 'Total Realized Inflow', reportData.totalIncome],
                      ['Expense', 'Raw Materials & Powder', reportData.rawMaterialCost],
                      ['Expense', 'Staff Advance & Salary Paid', reportData.staffAdvanceAndPay],
                      ['Info (Accrued)', 'Staff Tiffin Accrued', reportData.staffTiffin],
                      ['Info (Accrued)', 'Staff Overtime Accrued', reportData.staffOvertime],
                      ['Expense', 'Van Driver Wages', reportData.vanDriverWages],
                      ['Expense', 'Load/Unload Wages', reportData.loadUnloadCost],
                      ['Expense', 'Dice & Machine', reportData.diceMachineExp],
                      ['Expense', 'Workshop', reportData.workshopExp],
                      ['Expense', 'Tea & Hospitality', reportData.teaExp],
                      ['Expense', 'Electricity & Rent', reportData.billsRentExp],
                      ['Expense', 'Bank Loan Installments', reportData.bankLoanPaid],
                      ['Expense', 'Supplier Due Paid', reportData.supplierPaidExp],
                      ['Expense', 'Boss Expenses', reportData.bossExp],
                      ['Expense', 'Other Expenses', reportData.otherExp],
                      ['Production', 'Good Pieces', reportData.prodGood],
                      ['Production', 'Bad/Cut Pieces', reportData.prodBad],
                      ['Production', 'Net Good Pieces', reportData.prodNetGood],
                      ['Returns', 'Money Less Amount', reportData.returnMoneyLess],
                      ['Balance', 'Cash in Hand', companyBalances.cashBalance],
                      ['Balance', 'Bank/MFS Balance', companyBalances.bankBalance],
                      ['Summary', 'Net Period Balance', reportData.netProfit],
                    ]
                  )
                }
                className="h-9 px-3.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> CSV ডাউনলোড
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> প্রিন্ট রিপোর্ট
              </button>
            </div>
          </div>

          <div
            id="print-sheet"
            className="print-a4 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-blue-950 pb-4">
              <div className="flex items-start gap-3">
                <img
                  src={LOGO_HORIZONTAL}
                  alt="Megal Accessories"
                  className="h-11 w-auto object-contain shrink-0"
                />
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {settings.shopName} ({settings.shopNameBn}) — পূর্ণাঙ্গ আয়-ব্যয় ও প্রোডাকশন বিবরণী
                  </h2>
                  <p className="text-xs text-slate-700 mt-0.5">
                    ঠিকানা: {settings.chawkAddress} · অফিস:{' '}
                    <span className="font-mono font-semibold">{settings.phone}</span> · ম্যানেজার:{' '}
                    <span className="font-mono font-semibold">{settings.managerPhone}</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">সময়কাল: {reportData.periodLabel}</p>
                </div>
              </div>
              <div className="text-right font-mono text-xs">
                <span className="text-slate-500 block">রিপোর্ট প্রিন্ট সময়</span>
                <span className="font-semibold text-slate-800">
                  {new Date().toLocaleString('bn-BD')}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              {/* Income Column */}
              <div className="border border-emerald-200 bg-emerald-50/30 rounded-xl p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-emerald-900 border-b border-emerald-200 pb-2">
                  আয়ের খাতসমূহ (Income)
                </h3>
                <div className="flex justify-between">
                  <span className="text-slate-700">
                    পণ্য বিক্রয় বিল ({reportData.orderCount} টি অর্ডার — বাকি সহ)
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-slate-800">
                    {formatBDT(reportData.salesTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">অর্ডার হতে নগদ/ব্যাংকে জমা</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-800">
                    +{formatBDT(reportData.salesPaid)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">বাকি খাতা হতে আদায়</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-800">
                    +{formatBDT(reportData.bakiCollected)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-700">মেকিং অর্ডার হতে জমা</span>
                  <span className="font-mono font-bold tabular-nums text-emerald-800">
                    +{formatBDT(reportData.makingCollected)}
                  </span>
                </div>
                {reportData.dailyCashInCollected > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-700">প্রতিদিন খাতা (হাওলাদ ও নগদ জমা)</span>
                    <span className="font-mono font-bold tabular-nums text-emerald-800">
                      +{formatBDT(reportData.dailyCashInCollected)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-emerald-300 text-sm font-bold text-emerald-950">
                  <span>মোট নগদ/ব্যাংক আয় (Cash & Bank Inflow)</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.totalIncome)}</span>
                </div>

                {/* Production & Return Summary inside Left Column */}
                <div className="pt-3 mt-3 border-t border-emerald-200 space-y-1.5">
                  <h4 className="font-bold text-slate-800">প্রোডাকশন ও রিটার্ন সারসংক্ষেপ</h4>
                  <div className="flex justify-between">
                    <span>মোট ভালো মাল উৎপাদন</span>
                    <span className="font-mono font-semibold text-emerald-800">
                      {reportData.prodGood} পিস
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>কাটা / খারাপ মাল</span>
                    <span className="font-mono font-semibold text-rose-700">
                      {reportData.prodBad} পিস
                    </span>
                  </div>
                  <div className="flex justify-between font-semibold text-blue-950">
                    <span>নিট ভালো মাল উৎপাদন</span>
                    <span className="font-mono">{reportData.prodNetGood} পিস</span>
                  </div>
                  <div className="flex justify-between text-rose-700">
                    <span>রিটার্ন / ড্যামেজ টাকা লেস</span>
                    <span className="font-mono">{formatBDT(reportData.returnMoneyLess)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>রিটার্ন রিপ্লেসমেন্ট (পিস)</span>
                    <span className="font-mono">{reportData.returnReplaceQty} পিস</span>
                  </div>
                </div>
              </div>

              {/* Expense Column */}
              <div className="border border-rose-200 bg-rose-50/20 rounded-xl p-4 space-y-2">
                <h3 className="text-sm font-bold text-rose-900 border-b border-rose-200 pb-2">
                  ব্যয়ের খাতসমূহ (All Factory & Admin Expenses)
                </h3>
                <div className="flex justify-between">
                  <span>কাঁচামাল ও পাউডার ক্রয় (পরিশোধিত)</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.rawMaterialCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>স্টাফকে নগদ প্রদান (অগ্রিম ও বেতন)</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.staffTotal)}</span>
                </div>
                {(reportData.staffTiffin > 0 || reportData.staffOvertime > 0) && (
                  <div className="flex justify-between text-[11px] text-slate-500 pl-2">
                    <span>(নাস্তা ও ওভারটাইম অর্জিত — মাসিক বেতনে সমন্বয়)</span>
                    <span className="font-mono tabular-nums">
                      {formatBDT(reportData.staffTiffin + reportData.staffOvertime)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>ভ্যানগাড়ির চালক মজুরি ({vanDrivers.length} জন)</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.vanDriverWages)}</span>
                </div>
                <div className="flex justify-between">
                  <span>গাড়ি লোড-আনলোড মজুরি</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.loadUnloadCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>ডাইশ ও মেশিন খরচ</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.diceMachineExp)}</span>
                </div>
                <div className="flex justify-between">
                  <span>ওয়ার্কশপ ও গোডাউন মেরামত</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.workshopExp)}</span>
                </div>
                <div className="flex justify-between">
                  <span>দৈনিক চা-নাস্তা আপ্যায়ন</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.teaExp)}</span>
                </div>
                <div className="flex justify-between">
                  <span>বিদ্যুৎ বিল ও ঘর ভাড়া</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.billsRentExp)}</span>
                </div>
                <div className="flex justify-between">
                  <span>ব্যাংক লোন কিস্তি</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.bankLoanPaid)}</span>
                </div>
                {reportData.supplierPaidExp > 0 && (
                  <div className="flex justify-between">
                    <span>সাপ্লায়ার বকেয়া পরিশোধ</span>
                    <span className="font-mono tabular-nums">{formatBDT(reportData.supplierPaidExp)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>বসের দৈনিক / মাসিক খরচ</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.bossExp)}</span>
                </div>
                {reportData.otherExp > 0 && (
                  <div className="flex justify-between">
                    <span>অন্যান্য ও পরিবহন</span>
                    <span className="font-mono tabular-nums">{formatBDT(reportData.otherExp)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-rose-300 text-sm font-bold text-rose-950">
                  <span>মোট ব্যয় (Total Expense)</span>
                  <span className="font-mono tabular-nums">{formatBDT(reportData.totalExpense)}</span>
                </div>
              </div>
            </div>

            {/* Bottom Summary Strip including Cash & Bank */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
              <div className="p-4 rounded-xl bg-blue-950 text-white">
                <span className="text-xs text-blue-200 block">সময়কাল নিট ব্যালেন্স</span>
                <span className="text-lg font-bold font-mono tabular-nums mt-1 block">
                  {formatBDT(reportData.netProfit)}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-xs text-emerald-800 block">বর্তমান ক্যাশ + ব্যাংক</span>
                <span className="text-lg font-bold font-mono tabular-nums text-emerald-900 mt-1 block">
                  {formatBDT(companyBalances.total)}
                </span>
                <span className="text-[10px] font-mono text-emerald-700 block">
                  ক্যাশ {formatBDT(companyBalances.cashBalance)} · ব্যাংক {formatBDT(companyBalances.bankBalance)}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block">মার্কেটে মোট বাকি পাওনা</span>
                <span className="text-lg font-bold font-mono tabular-nums text-rose-700 mt-1 block">
                  {formatBDT(reportData.totalMarketBaki)}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 block">মোট ব্যাংক লোন বকেয়া</span>
                <span className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1 block">
                  {formatBDT(reportData.totalLoanRemaining)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {canViewReports && subTab === 'suppliers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-blue-900" />
              সাপ্লায়ার বকেয়া পরিশোধ
            </h2>
            <form onSubmit={handleSupplierPay} className="space-y-3 text-xs">
              {supPayToast && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 font-medium">
                  {supPayToast}
                </div>
              )}
              <select
                value={paySupId}
                onChange={(e) => setPaySupId(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg bg-white"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (বাকি: {formatBDT(s.balanceDue)})
                  </option>
                ))}
              </select>
              {(() => {
                const selSup = suppliers.find((s) => s.id === paySupId);
                const amt = Number(toEnDigits(paySupAmount)) || 0;
                if (!selSup) return null;
                return (
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg flex justify-between font-mono text-[11px]">
                    <span>বাকি: {formatBDT(selSup.balanceDue)}</span>
                    <span className="text-emerald-700 font-bold">
                      জমার পর বাকি:{' '}
                      {formatBDT(Math.max(0, selSup.totalBilled - (selSup.totalPaid + amt)))}
                    </span>
                  </div>
                );
              })()}
              <input
                type="number"
                min={1}
                required
                placeholder="পরিশোধের পরিমাণ (৳)"
                value={paySupAmount}
                onChange={(e) => setPaySupAmount(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={paySupMethod}
                  onChange={(e) => setPaySupMethod(e.target.value as PaymentMethod)}
                  className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Cash">Cash (নগদ)</option>
                  <option value="Bank">Bank (ব্যাংক)</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                </select>
                {paySupMethod === 'Bank' && (
                  <select
                    value={paySupBank}
                    onChange={(e) => setPaySupBank(e.target.value)}
                    className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {BD_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <button
                type="submit"
                className="h-10 px-4 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                পেমেন্ট সেভ করুন
              </button>
            </form>

            <div className="pt-4 border-t border-slate-200">
              <h3 className="text-xs font-bold text-slate-900 mb-2">নতুন সাপ্লায়ার যোগ</h3>
              <form onSubmit={handleAddSupplier} className="space-y-2 text-xs">
                <input
                  required
                  placeholder="সাপ্লায়ার / মিলের নাম"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="দায়িত্বপ্রাপ্ত ব্যক্তি"
                    value={supPerson}
                    onChange={(e) => setSupPerson(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg"
                  />
                  <input
                    required
                    placeholder="ফোন নাম্বার"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <input
                  placeholder="ঠিকানা"
                  value={supAddr}
                  onChange={(e) => setSupAddr(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="h-9 px-3.5 bg-slate-900 text-white font-medium rounded-lg"
                >
                  সাপ্লায়ার যোগ করুন
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">সাপ্লায়ার</th>
                  <th className="py-3 px-3 text-right">মোট বিল</th>
                  <th className="py-3 px-3 text-right">পরিশোধ</th>
                  <th className="py-3 px-3 text-right">বাকি পাওনা</th>
                  <th className="py-3 px-4 text-right">স্টেটমেন্ট</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900 block">{s.name}</span>
                      <span className="text-[11px] text-slate-500">
                        {s.contactPerson} · {s.phone}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {formatBDT(s.totalBilled)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                      {formatBDT(s.totalPaid)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${
                        s.balanceDue > 0 ? 'text-rose-700' : 'text-slate-500'
                      }`}
                    >
                      {formatBDT(s.balanceDue)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setStatementTarget({ kind: 'supplier', supplierId: s.id })
                        }
                        className="h-8 px-2.5 bg-blue-900 hover:bg-blue-950 text-white text-[11px] font-semibold rounded-lg inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'crm' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-900" />
              রেজিস্টার্ড ক্রেতা ও ডিলার তালিকা ({customers.length} জন)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">ক্রেতা / প্রতিষ্ঠানের নাম</th>
                  <th className="py-3 px-3">মোবাইল</th>
                  <th className="py-3 px-3">ঠিকানা</th>
                  <th className="py-3 px-3 text-right">অর্ডার</th>
                  <th className="py-3 px-3 text-right">মোট ক্রয়</th>
                  <th className="py-3 px-3 text-right">বর্তমান বাকি</th>
                  <th className="py-3 px-4 text-right">স্টেটমেন্ট</th>
                </tr>
              </thead>
              <tbody>
                {[...customers]
                  .sort((a, b) => b.totalSpent - a.totalSpent)
                  .map((c) => (
                    <tr key={c.id} className="border-b border-slate-100">
                      <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                      <td className="py-3 px-3 font-mono text-slate-700">{c.phone}</td>
                      <td className="py-3 px-3 text-slate-600">{c.address}</td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                        {c.totalOrders}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-emerald-800">
                        {formatBDT(c.totalSpent)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono font-bold tabular-nums ${
                          c.bakiBalance > 0 ? 'text-rose-700' : 'text-slate-500'
                        }`}
                      >
                        {formatBDT(c.bakiBalance)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            setStatementTarget({ kind: 'customer', customerId: c.id })
                          }
                          className="h-8 px-2.5 bg-blue-900 hover:bg-blue-950 text-white text-[11px] font-semibold rounded-lg inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" /> PDF
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(isSuperAdmin || canRestore) && subTab === 'audit' && (
        <div className="space-y-6">
          {restoreMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-semibold">
              {restoreMsg}
            </div>
          )}

          {/* Deleted Records Recovery Archive */}
          <div className="bg-white border border-rose-200 rounded-xl overflow-hidden">
            <div className="p-4 bg-rose-50/50 border-b border-rose-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  ডিলিট হওয়া ডাটা আর্কাইভ ও রিস্টোর ({deletedItems.length} টি)
                </h2>
                <p className="text-xs text-slate-600">
                  কে কী ডিলিট করেছে তার রেকর্ড এবং শুধুমাত্র সুপার অ্যাডমিনের মাধ্যমে ১-ক্লিক রিস্টোর
                </p>
              </div>
            </div>
            {deletedItems.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                বর্তমানে ডিলিট হওয়া কোনো ডাটা আর্কাইভে নেই।
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {deletedItems.map((del) => (
                  <div
                    key={del.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">{del.label}</span>
                      <span className="text-slate-600 block">{del.summary}</span>
                      <span className="text-[11px] font-mono text-slate-500">
                        ডিলিট করেছেন: {del.deletedBy} ({del.deletedRole}) ·{' '}
                        {formatDateTime(del.deletedAt)}
                      </span>
                    </div>
                    {canRestore && (
                      <button
                        type="button"
                        onClick={() => {
                          const ok = restoreDeletedRecord(del.id);
                          if (ok) {
                            setRestoreMsg(`"${del.label}" সফলভাবে রিস্টোর করা হয়েছে!`);
                            setTimeout(() => setRestoreMsg(''), 3000);
                          }
                        }}
                        className="h-9 px-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> রিস্টোর করুন
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">সিস্টেম অডিট লগ</h2>
            </div>
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">{log.action}</span>
                    <span className="text-slate-500 ml-2">{log.detail}</span>
                  </div>
                  <div className="text-slate-500 font-mono text-[11px]">
                    {log.actorName} ({log.actorRole}) · {formatDateTime(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {isSuperAdmin && subTab === 'backup' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-3xl">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              CSV এক্সপোর্ট এবং সম্পূর্ণ ERP ব্যাকআপ ও রিস্টোর
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              সমস্ত অর্ডার, স্টাফ, বাকি খাতা, প্রোডাকশন ও কারখানার হিসাব ডাউনলোড বা পুনরুদ্ধার করুন।
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  'megal-orders.csv',
                  ['OrderCode', 'Date', 'Customer', 'Phone', 'Platform', 'Status', 'Payment', 'NetTotal', 'Paid'],
                  orders.map((o) => [
                    o.orderCode,
                    o.createdAt,
                    o.customerName,
                    o.customerPhone,
                    o.platform,
                    o.status,
                    o.paymentStatus,
                    o.netTotal,
                    o.paidAmount,
                  ])
                )
              }
              className="h-11 px-4 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-blue-900" /> অর্ডার CSV ডাউনলোড
            </button>

            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  'megal-inventory.csv',
                  ['SKU', 'Name', 'Category', 'Grade', 'Size', 'Rate', 'Cost', 'Stock'],
                  products.map((p) => [
                    p.sku,
                    p.name,
                    p.category,
                    p.grade,
                    p.capacitySize,
                    p.retailPrice,
                    p.purchaseCost,
                    p.stockQty,
                  ])
                )
              }
              className="h-11 px-4 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-blue-900" /> স্টক ও প্রোডাক্ট CSV
            </button>

            <button
              type="button"
              onClick={() =>
                downloadJSON(`megal-accessories-backup-${todayBdDate()}.json`, {
                  products,
                  orders,
                  suppliers,
                  movements,
                  expenses,
                  customers,
                  bakiTransactions,
                  rawMaterials,
                  staffMembers,
                  staffLedger,
                  vanDrivers,
                  vanLogs,
                  bankLoans,
                  loadUnloadLogs,
                  productionLogs,
                  returnDamages,
                  makingOrders,
                  deletedItems,
                  coupons,
                  reviews,
                  auditLogs,
                  settings,
                })
              }
              className="h-11 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" /> পূর্ণাঙ্গ JSON ব্যাকআপ ডাউনলোড
            </button>

            <label className="h-11 px-4 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" /> JSON ব্যাকআপ রিস্টোর
              <input
                type="file"
                accept="application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </label>
          </div>

          {backupNotice && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900">
              {backupNotice}
            </div>
          )}
        </div>
      )}

      <PartyStatementModal
        target={statementTarget}
        onClose={() => setStatementTarget(null)}
      />
    </div>
  );
};
