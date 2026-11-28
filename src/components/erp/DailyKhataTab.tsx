import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Printer,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BD_BANKS, LOGO_HORIZONTAL, MACHINE_LIST } from '../../data/seedData';
import type { ExpenseCategory, PaymentMethod } from '../../types';
import { formatBDT, toEnDigits } from '../../utils/format';

type CollectionMode = 'baki_party' | 'making_party' | 'owner_deposit' | 'haolat_in';

type ExpenseActionType =
  | 'general_expense'
  | 'machine_minor'
  | 'raw_material'
  | 'staff_payout'
  | 'supplier_pay'
  | 'loan_pay'
  | 'load_unload';

interface ExpensePreset {
  id: string;
  label: string;
  actionType: ExpenseActionType;
  category?: ExpenseCategory;
  subType?: string;
  defaultTitle: string;
}

const EXPENSE_PRESETS: ExpensePreset[] = [
  {
    id: 'workshop',
    label: 'ওয়ার্কশপ',
    actionType: 'general_expense',
    category: 'ওয়ার্কশপ',
    defaultTitle: 'ওয়ার্কশপ খরচ',
  },
  {
    id: 'wasa_gas',
    label: 'ওয়াশা পানি / গ্যাস বিল',
    actionType: 'general_expense',
    category: 'ওয়াশা পানি ও গ্যাস বিল',
    defaultTitle: 'ওয়াশা পানি ও গ্যাস বিল',
  },
  {
    id: 'office_den',
    label: 'কারেন্ট / অফিস ডেন',
    actionType: 'general_expense',
    category: 'চা-নাস্তা আপ্যায়ন',
    subType: 'অফিস ডেন ও কারেন্ট খরচ',
    defaultTitle: 'অফিস ডেন / কারেন্ট খরচ',
  },
  {
    id: 'boss_adv',
    label: 'অগ্রিম বসের খরচ',
    actionType: 'general_expense',
    category: 'বসের খরচ',
    defaultTitle: 'অগ্রিম বসের খরচ',
  },
  {
    id: 'rickshaw',
    label: 'যাতায়াত / রিক্সা ভাড়া',
    actionType: 'general_expense',
    category: 'পরিবহন ও লেবার',
    subType: 'যাতায়াত ও রিক্সা ভাড়া',
    defaultTitle: 'যাতায়াত ও রিক্সা ভাড়া',
  },
  {
    id: 'hospitality',
    label: 'আপ্যায়ন খরচ',
    actionType: 'general_expense',
    category: 'চা-নাস্তা আপ্যায়ন',
    defaultTitle: 'আপ্যায়ন ও চা-নাস্তা',
  },
  {
    id: 'van_rent',
    label: 'ভ্যান ভাড়া',
    actionType: 'general_expense',
    category: 'পরিবহন ও লেবার',
    subType: 'ভ্যান ভাড়া',
    defaultTitle: 'ভ্যান ভাড়া',
  },
  {
    id: 'electricity',
    label: 'বিদ্যুৎ বিল',
    actionType: 'general_expense',
    category: 'বিদ্যুৎ বিল',
    defaultTitle: 'কারখানা / অফিস বিদ্যুৎ বিল',
  },
  {
    id: 'raw_mat',
    label: 'র মেটেরিয়াল / পাউডার',
    actionType: 'raw_material',
    defaultTitle: 'পিপি দানা / পাউডার ক্রয়',
  },
  {
    id: 'cut_powder',
    label: 'কাটা পাউডার / গুঁড়া',
    actionType: 'raw_material',
    defaultTitle: 'কাটা পাউডার / গুঁড়া মাল ক্রয়',
  },
  {
    id: 'staff_pay',
    label: 'স্টাফ বেতন / অগ্রিম',
    actionType: 'staff_payout',
    defaultTitle: 'স্টাফ বেতন / অগ্রিম প্রদান',
  },
  {
    id: 'cnc_shaper',
    label: 'CNC / শেপায়ার্ড',
    actionType: 'general_expense',
    category: 'ডাইশ ও মেশিন',
    subType: 'CNC ও শেপায়ার্ড',
    defaultTitle: 'CNC ও শেপায়ার্ড মেশিন কাজ',
  },
  {
    id: 'molding_wage',
    label: 'মোল্ডিং মজুরি',
    actionType: 'general_expense',
    category: 'অন্যান্য',
    subType: 'মোল্ডিং মজুরি',
    defaultTitle: 'মোল্ডিং কাজ মজুরি',
  },
  {
    id: 'machine_minor',
    label: 'ফ্যাক্টরি খুচরা (মেশিন)',
    actionType: 'machine_minor',
    category: 'ফ্যাক্টরি খুচরা ও মেশিন খরচ',
    defaultTitle: 'মেশিন খুচরা খরচ',
  },
  {
    id: 'supplier_tagada',
    label: 'পাওনাদার তাগাদা জমা',
    actionType: 'supplier_pay',
    defaultTitle: 'পাওনাদার / সাপ্লায়ার তাগাদা জমা',
  },
  {
    id: 'haolat_pay',
    label: 'হাওলাদ-দান জমা',
    actionType: 'general_expense',
    category: 'হাওলাদ ও দেনা পরিশোধ',
    defaultTitle: 'হাওলাদ ও দেনা পরিশোধ',
  },
  {
    id: 'bank_loan',
    label: 'ব্যাংক লোন কিস্তি',
    actionType: 'loan_pay',
    defaultTitle: 'ব্যাংক লোন কিস্তি জমা',
  },
  {
    id: 'load_unload',
    label: 'গাড়ি লোড/আনলোড',
    actionType: 'load_unload',
    defaultTitle: 'গাড়ি লোড/আনলোড মজুরি',
  },
  {
    id: 'house_rent',
    label: 'ঘর ভাড়া',
    actionType: 'general_expense',
    category: 'ঘর ভাড়া',
    defaultTitle: 'কারখানা / গোডাউন ঘর ভাড়া',
  },
  {
    id: 'license_tax',
    label: 'লাইসেন্স ও বাৎসরিক কর',
    actionType: 'general_expense',
    category: 'লাইসেন্স ও বাৎসরিক কর',
    subType: 'ট্রেড / ফায়ার / কলকারখানা লাইসেন্স',
    defaultTitle: 'ট্রেড / ফায়ার / কলকারখানা লাইসেন্স ও বাৎসরিক কর',
  },
  {
    id: 'leave_staff',
    label: 'ছুটি ও স্টাফ খরচ',
    actionType: 'general_expense',
    category: 'অন্যান্য',
    subType: 'ছুটি ও স্টাফ খরচ',
    defaultTitle: 'ছুটি ও স্টাফ সংক্রান্ত খরচ',
  },
];

export const DailyKhataTab: React.FC = () => {
  const {
    orders,
    customers,
    makingOrders,
    bakiTransactions,
    dailyCashIns,
    expenses,
    rawMaterials,
    loadUnloadLogs,
    vanLogs,
    staffMembers,
    staffLedger,
    suppliers,
    bankLoans,
    settings,
    authUser,
    recordBakiPayment,
    recordMakingPayment,
    addDailyCashIn,
    addExpense,
    addRawMaterialPurchase,
    recordStaffLedgerEntry,
    recordSupplierPayment,
    recordLoanPayment,
    addLoadUnloadEntry,
    archiveAndDeleteRecord,
  } = useStore();

  const canDelete =
    authUser?.role === 'super_admin' ||
    authUser?.role === 'manager' ||
    Boolean(authUser?.permissions?.canDelete);

  const [khataDate, setKhataDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [feedback, setFeedback] = useState('');
  const [confirmDel, setConfirmDel] = useState<{
    type: 'daily_cash_in' | 'expense';
    id: string;
  } | null>(null);

  // Left: Collection State
  const [colMode, setColMode] = useState<CollectionMode>('baki_party');
  const [colPartyId, setColPartyId] = useState(() => customers[0]?.id ?? '');
  const [colMakingId, setColMakingId] = useState(() => makingOrders[0]?.id ?? '');
  const [colPartyName, setColPartyName] = useState('');
  const [colAmountInput, setColAmountInput] = useState('');
  const [colMethod, setColMethod] = useState<PaymentMethod>('Cash');
  const [colBankName, setColBankName] = useState(BD_BANKS[0]);
  const [colNote, setColNote] = useState('');

  // Right: Daily Expense State
  const [activePresetId, setActivePresetId] = useState<string>('workshop');
  const activePreset =
    EXPENSE_PRESETS.find((p) => p.id === activePresetId) ?? EXPENSE_PRESETS[0];

  const [expTitle, setExpTitle] = useState(EXPENSE_PRESETS[0].defaultTitle);
  const [expMachine, setExpMachine] = useState<string>(MACHINE_LIST[0]);
  const [expAmountInput, setExpAmountInput] = useState('');
  const [expMethod, setExpMethod] = useState<PaymentMethod>('Cash');
  const [expBankName, setExpBankName] = useState(BD_BANKS[0]);
  const [expNote, setExpNote] = useState('');

  // Special linked dropdown states
  const [rmSupplierName, setRmSupplierName] = useState('');
  const [rmKgInput, setRmKgInput] = useState('50');
  const [staffSelId, setStaffSelId] = useState(() => staffMembers[0]?.id ?? '');
  const [staffPayType, setStaffPayType] = useState<'advance' | 'salary_paid'>('advance');
  const [supSelId, setSupSelId] = useState(() => suppliers[0]?.id ?? '');
  const [loanSelId, setLoanSelId] = useState(() => bankLoans[0]?.id ?? '');
  const [luParty, setLuParty] = useState('');
  const [luQtyInput, setLuQtyInput] = useState('100');

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3200);
  };

  const selectPreset = (preset: ExpensePreset) => {
    setActivePresetId(preset.id);
    setExpTitle(preset.defaultTitle);
  };

  const handleCollectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(toEnDigits(colAmountInput)) || 0);
    if (amt <= 0) return;

    if (colMode === 'baki_party') {
      if (!colPartyId) return;
      recordBakiPayment({
        customerId: colPartyId,
        amount: amt,
        paymentMethod: colMethod,
        bankName: colMethod === 'Bank' ? colBankName : undefined,
        note: colNote.trim() || 'প্রতিদিন খাতা — বাকি পার্টি আদায়',
        date: khataDate,
      });
      showToast(`পার্টি বাকি আদায় ${formatBDT(amt)} সংরক্ষণ হয়েছে।`);
    } else if (colMode === 'making_party') {
      if (!colMakingId) return;
      recordMakingPayment({
        orderId: colMakingId,
        amount: amt,
        paymentMethod: colMethod,
        bankName: colMethod === 'Bank' ? colBankName : undefined,
        date: khataDate,
        note: colNote.trim() || 'প্রতিদিন খাতা — মেকিং পার্টি জমা',
      });
      showToast(`মেকিং পার্টি জমা ${formatBDT(amt)} সংরক্ষণ হয়েছে।`);
    } else {
      const party =
        colPartyName.trim() ||
        (colMode === 'owner_deposit' ? 'রনি / মালিক জমা' : 'হাওলাদ / নগদ ক্যাশ ইন');
      addDailyCashIn({
        type: colMode === 'owner_deposit' ? 'owner_deposit' : 'haolat_in',
        partyName: party,
        amount: amt,
        paymentMethod: colMethod,
        bankName: colMethod === 'Bank' ? colBankName : undefined,
        date: khataDate,
        note: colNote.trim(),
      });
      showToast(`${party}: ${formatBDT(amt)} কালেকশন খাতায় যুক্ত হয়েছে।`);
    }
    setColAmountInput('');
    setColPartyName('');
    setColNote('');
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(toEnDigits(expAmountInput)) || 0);
    if (amt <= 0) return;

    if (activePreset.actionType === 'raw_material') {
      const kg = Math.max(1, Number(toEnDigits(rmKgInput)) || 1);
      addRawMaterialPurchase({
        materialName: expTitle.trim() || activePreset.defaultTitle,
        supplierName: rmSupplierName.trim() || 'স্থানীয় সাপ্লায়ার',
        qtyKg: kg,
        ratePerKg: Math.round((amt / kg) * 100) / 100,
        previousDue: 0,
        totalCost: amt,
        paidAmount: amt,
        dueAmount: 0,
        paymentMethod: expMethod,
        bankName: expMethod === 'Bank' ? expBankName : undefined,
        date: khataDate,
        note: expNote.trim() || 'প্রতিদিন খাতা থেকে এন্ট্রি',
      });
    } else if (activePreset.actionType === 'staff_payout') {
      if (!staffSelId) return;
      recordStaffLedgerEntry({
        staffId: staffSelId,
        type: staffPayType,
        units: 1,
        amount: amt,
        date: khataDate,
        note: expNote.trim() || expTitle.trim() || 'প্রতিদিন খাতা — স্টাফ প্রদান',
      });
    } else if (activePreset.actionType === 'supplier_pay') {
      if (!supSelId) return;
      recordSupplierPayment(
        supSelId,
        amt,
        expNote.trim() || expTitle.trim() || 'পাওনাদার তাগাদা জমা',
        expMethod,
        expMethod === 'Bank' ? expBankName : undefined
      );
    } else if (activePreset.actionType === 'loan_pay') {
      if (!loanSelId) return;
      recordLoanPayment(
        loanSelId,
        amt,
        khataDate,
        expNote.trim() || expTitle.trim() || 'ব্যাংক লোন কিস্তি',
        expMethod,
        expMethod === 'Bank' ? expBankName : undefined
      );
    } else if (activePreset.actionType === 'load_unload') {
      const qty = Math.max(1, Number(toEnDigits(luQtyInput)) || 1);
      addLoadUnloadEntry({
        mode: 'unload',
        partyName: luParty.trim() || 'কারখানা গাড়ি',
        materialType: expTitle.trim() || 'মাল লোড/আনলোড',
        qty,
        ratePerUnit: Math.round((amt / qty) * 100) / 100,
        totalWage: amt,
        paymentMethod: expMethod,
        bankName: expMethod === 'Bank' ? expBankName : undefined,
        staffIds: [],
        staffNames: [],
        manualHelpers: 'প্রতিদিন খাতা',
        date: khataDate,
        note: expNote.trim(),
      });
    } else {
      const cat: ExpenseCategory = activePreset.category ?? 'অন্যান্য';
      const subType =
        activePreset.actionType === 'machine_minor' ? expMachine : activePreset.subType;
      addExpense({
        category: cat,
        subType,
        title:
          activePreset.actionType === 'machine_minor'
            ? `${expMachine} — ${expTitle.trim() || 'খুচরা খরচ'}`
            : expTitle.trim() || activePreset.defaultTitle,
        amount: amt,
        paymentMethod: expMethod,
        bankName: expMethod === 'Bank' ? expBankName : undefined,
        date: khataDate,
        note: expNote.trim(),
      });
    }

    setExpAmountInput('');
    setExpNote('');
    showToast(`${expTitle.trim() || activePreset.label} (${formatBDT(amt)}) খরচ সেভ হয়েছে।`);
  };

  // Compute Selected Day's Collection & Expenses
  const dayData = useMemo(() => {
    const collections: Array<{
      id: string;
      sourceLabel: string;
      party: string;
      method: string;
      amount: number;
      note?: string;
      deletableCashInId?: string;
    }> = [];

    orders
      .filter(
        (o) =>
          o.status !== 'Cancelled' &&
          o.status !== 'Returned' &&
          o.createdAt.startsWith(khataDate) &&
          o.paidAmount > 0
      )
      .forEach((o) => {
        collections.push({
          id: `col-ord-${o.id}`,
          sourceLabel: 'অর্ডার জমা',
          party: `${o.customerName} (${o.orderCode})`,
          method: o.paymentMethod,
          amount: o.paidAmount,
        });
      });

    bakiTransactions
      .filter((b) => b.type === 'payment_received' && b.date === khataDate)
      .forEach((b) => {
        collections.push({
          id: `col-bk-${b.id}`,
          sourceLabel: 'বাকি আদায়',
          party: b.customerName,
          method: b.paymentMethod,
          amount: b.paidAmount,
          note: b.note,
        });
      });

    makingOrders.forEach((mo) => {
      mo.payments
        .filter((p) => p.date === khataDate)
        .forEach((p) => {
          collections.push({
            id: `col-mk-${p.id}`,
            sourceLabel: 'মেকিং জমা',
            party: mo.companyName,
            method: p.paymentMethod,
            amount: p.amount,
            note: p.note,
          });
        });
    });

    dailyCashIns
      .filter((d) => d.date === khataDate)
      .forEach((d) => {
        collections.push({
          id: `col-dc-${d.id}`,
          sourceLabel: d.type === 'owner_deposit' ? 'রনি / মালিক জমা' : 'হাওলাদ / ক্যাশ ইন',
          party: d.partyName,
          method: d.paymentMethod,
          amount: d.amount,
          note: d.note,
          deletableCashInId: d.id,
        });
      });

    const outflows: Array<{
      id: string;
      categoryLabel: string;
      title: string;
      method: string;
      amount: number;
      note?: string;
      deletableExpenseId?: string;
    }> = [];

    expenses
      .filter((e) => e.date === khataDate)
      .forEach((e) => {
        outflows.push({
          id: `out-exp-${e.id}`,
          categoryLabel: e.subType ? `${e.category} (${e.subType})` : e.category,
          title: e.title,
          method: e.paymentMethod || 'Cash',
          amount: e.amount,
          note: e.note,
          deletableExpenseId: e.id,
        });
      });

    rawMaterials
      .filter((r) => r.date === khataDate && r.paidAmount > 0)
      .forEach((r) => {
        outflows.push({
          id: `out-rm-${r.id}`,
          categoryLabel: 'র মেটেরিয়াল / পাউডার',
          title: `${r.materialName} (${r.qtyKg} kg) — ${r.supplierName}`,
          method: r.paymentMethod,
          amount: r.paidAmount,
          note: r.note,
        });
      });

    loadUnloadLogs
      .filter((l) => l.date === khataDate)
      .forEach((l) => {
        outflows.push({
          id: `out-lu-${l.id}`,
          categoryLabel: l.mode === 'load' ? 'গাড়ি লোড' : 'গাড়ি আনলোড',
          title: `${l.partyName} (${l.materialType})`,
          method: l.paymentMethod,
          amount: l.totalWage,
          note: l.note,
        });
      });

    vanLogs
      .filter((v) => v.date === khataDate && v.paidAmount > 0)
      .forEach((v) => {
        outflows.push({
          id: `out-van-${v.id}`,
          categoryLabel: 'ভ্যান ড্রাইভার',
          title: `${v.driverName} (${v.piecesDelivered} পিস)`,
          method: 'Cash',
          amount: v.paidAmount,
          note: v.note,
        });
      });

    staffLedger
      .filter((s) => (s.type === 'advance' || s.type === 'salary_paid') && s.date === khataDate)
      .forEach((s) => {
        outflows.push({
          id: `out-stf-${s.id}`,
          categoryLabel: s.type === 'advance' ? 'স্টাফ অগ্রিম' : 'স্টাফ বেতন',
          title: s.staffName,
          method: 'Cash',
          amount: s.amount,
          note: s.note,
        });
      });

    const totalIn = collections.reduce((s, c) => s + c.amount, 0);
    const totalOut = outflows.reduce((s, o) => s + o.amount, 0);

    return {
      collections,
      outflows,
      totalIn,
      totalOut,
      netDay: totalIn - totalOut,
    };
  }, [
    bakiTransactions,
    dailyCashIns,
    expenses,
    khataDate,
    loadUnloadLogs,
    makingOrders,
    orders,
    rawMaterials,
    staffLedger,
    vanLogs,
  ]);

  return (
    <div className="space-y-6">
      {/* Header + Date Selector + Print */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            প্রতিদিন খাতা — দৈনিক কালেকশন ও খরচ (Daily Khata)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            বাম পাশে দিনের সকল জমা/কালেকশন এবং ডান পাশে ফ্যাক্টরির সকল খরচ ও মেশিন খুচরা ব্যয় একসাথে হিসাব করুন
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={khataDate}
            onChange={(e) => setKhataDate(e.target.value)}
            className="h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white font-mono font-semibold"
          />
          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" /> খাতা প্রিন্ট
          </button>
        </div>
      </div>

      {/* Top 3 Summary KPIs */}
      <div className="no-print grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-emerald-200 rounded-xl p-4">
          <span className="text-xs font-medium text-emerald-800 flex items-center gap-1.5">
            <ArrowDownCircle className="w-4 h-4" /> দিনের মোট কালেকশন ({khataDate})
          </span>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            +{formatBDT(dayData.totalIn)}
          </p>
          <span className="text-[11px] text-slate-500">
            {dayData.collections.length} টি জমার এন্ট্রি
          </span>
        </div>

        <div className="bg-white border border-rose-200 rounded-xl p-4">
          <span className="text-xs font-medium text-rose-800 flex items-center gap-1.5">
            <ArrowUpCircle className="w-4 h-4" /> দিনের মোট খরচ ({khataDate})
          </span>
          <p className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
            -{formatBDT(dayData.totalOut)}
          </p>
          <span className="text-[11px] text-slate-500">
            {dayData.outflows.length} টি খরচের এন্ট্রি
          </span>
        </div>

        <div className="bg-blue-950 text-white rounded-xl p-4">
          <span className="text-xs text-blue-200 block">
            দিনের নিট নগদ অবস্থান ({khataDate})
          </span>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1">
            {formatBDT(dayData.netDay)}
          </p>
          <span className="text-[11px] text-blue-200 block">
            কালেকশন বিয়োগ দৈনিক খরচ (অবশিষ্ট ক্যাশ)
          </span>
        </div>
      </div>

      {feedback && (
        <div className="no-print p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Two-Column Input Forms */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: COLLECTION */}
        <div className="lg:col-span-5 bg-white border border-emerald-200 rounded-xl p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
            <h2 className="text-sm font-bold text-emerald-950">
              বাম পাতা: কালেকশন (Collection)
            </h2>
            <span className="text-[11px] font-mono text-emerald-700">{khataDate}</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {(
              [
                { id: 'baki_party', label: 'পার্টি বাকি আদায়' },
                { id: 'making_party', label: 'মেকিং পার্টি জমা' },
                { id: 'owner_deposit', label: 'রনি / মালিক জমা' },
                { id: 'haolat_in', label: 'হাওলাদ-ক্যাশ ইন' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setColMode(tab.id)}
                className={`h-9 px-2.5 rounded-lg font-semibold border transition-colors ${
                  colMode === tab.id
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleCollectionSubmit} className="space-y-3 text-xs">
            {colMode === 'baki_party' && (
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">
                  পার্টি / ক্রেতা নির্বাচন করুন
                </label>
                <select
                  required
                  value={colPartyId}
                  onChange={(e) => setColPartyId(e.target.value)}
                  className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (বাকি: {formatBDT(c.bakiBalance)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {colMode === 'making_party' && (
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">
                  মেকিং অর্ডার পার্টি নির্বাচন করুন
                </label>
                <select
                  required
                  value={colMakingId}
                  onChange={(e) => setColMakingId(e.target.value)}
                  className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  {makingOrders.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.companyName} — {m.productDescription} (বাকি: {formatBDT(m.dueAmount)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(colMode === 'owner_deposit' || colMode === 'haolat_in') && (
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">
                  {colMode === 'owner_deposit' ? 'কার নামে জমা (যেমন: রনি)' : 'হাওলাদ / উৎস নাম'}
                </label>
                <input
                  placeholder={
                    colMode === 'owner_deposit' ? 'যেমন: রনি / মালিক ক্যাশ' : 'যার কাছ থেকে হাওলাদ নেয়া হলো'
                  }
                  value={colPartyName}
                  onChange={(e) => setColPartyName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">জমার পরিমাণ (৳)</label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="যেমন: 5000"
                  value={colAmountInput}
                  onChange={(e) => setColAmountInput(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">মাধ্যম</label>
                <select
                  value={colMethod}
                  onChange={(e) => setColMethod(e.target.value as PaymentMethod)}
                  className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Cash">Cash (নগদ)</option>
                  <option value="Bank">Bank (ব্যাংক)</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="Rocket">Rocket</option>
                </select>
              </div>
            </div>

            {colMethod === 'Bank' && (
              <select
                value={colBankName}
                onChange={(e) => setColBankName(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
              >
                {BD_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            )}

            <input
              placeholder="নোট (ঐচ্ছিক)"
              value={colNote}
              onChange={(e) => setColNote(e.target.value)}
              className="w-full h-9 px-3 border border-slate-300 rounded-lg"
            />

            <button
              type="submit"
              className="w-full h-10 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg"
            >
              কালেকশন জমা সেভ করুন
            </button>
          </form>
        </div>

        {/* RIGHT COLUMN: DAILY EXPENSES */}
        <div className="lg:col-span-7 bg-white border border-rose-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-rose-100 pb-3">
            <h2 className="text-sm font-bold text-rose-950">
              ডান পাতা: খরচ (Daily Expenses — ১-ক্লিক খাত নির্বাচন)
            </h2>
            <span className="text-[11px] font-mono text-rose-700">{khataDate}</span>
          </div>

          {/* Handwritten Ledger Quick-Pick Chips */}
          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_PRESETS.map((preset) => {
              const selected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                    selected
                      ? 'bg-rose-700 text-white border-rose-700'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleExpenseSubmit} className="space-y-3 text-xs pt-2 border-t border-slate-100">
            {activePreset.actionType === 'machine_minor' && (
              <div>
                <label className="text-[11px] text-slate-600 font-semibold block mb-1">
                  মেশিন নির্বাচন করুন (কোন মেশিনের খরচ)
                </label>
                <select
                  value={expMachine}
                  onChange={(e) => setExpMachine(e.target.value)}
                  className="w-full h-10 px-2.5 border border-blue-300 rounded-lg bg-blue-50/50 font-semibold"
                >
                  {MACHINE_LIST.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activePreset.actionType === 'raw_material' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="সাপ্লায়ার / পার্টির নাম"
                  value={rmSupplierName}
                  onChange={(e) => setRmSupplierName(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="পরিমাণ (কেজি)"
                  value={rmKgInput}
                  onChange={(e) => setRmKgInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            )}

            {activePreset.actionType === 'staff_payout' && (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={staffSelId}
                  onChange={(e) => setStaffSelId(e.target.value)}
                  className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  {staffMembers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.designation})
                    </option>
                  ))}
                </select>
                <select
                  value={staffPayType}
                  onChange={(e) => setStaffPayType(e.target.value as 'advance' | 'salary_paid')}
                  className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="advance">অগ্রিম বেতন</option>
                  <option value="salary_paid">মাসিক বেতন পরিশোধ</option>
                </select>
              </div>
            )}

            {activePreset.actionType === 'supplier_pay' && (
              <select
                value={supSelId}
                onChange={(e) => setSupSelId(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (বাকি পাওনা: {formatBDT(s.balanceDue)})
                  </option>
                ))}
              </select>
            )}

            {activePreset.actionType === 'loan_pay' && (
              <select
                value={loanSelId}
                onChange={(e) => setLoanSelId(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
              >
                {bankLoans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.bankName} (বকেয়া: {formatBDT(Math.max(0, l.totalLoanAmount - l.totalPaid))})
                  </option>
                ))}
              </select>
            )}

            {activePreset.actionType === 'load_unload' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="গাড়ি / পার্টির নাম"
                  value={luParty}
                  onChange={(e) => setLuParty(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="বস্তা / পিস সংখ্যা"
                  value={luQtyInput}
                  onChange={(e) => setLuQtyInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            )}

            <input
              required
              placeholder="খরচের বিবরণ"
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              className="w-full h-10 px-3 border border-slate-300 rounded-lg font-medium"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">টাকার পরিমাণ (৳)</label>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="যেমন: 2000"
                  value={expAmountInput}
                  onChange={(e) => setExpAmountInput(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono font-bold"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">পেমেন্ট মাধ্যম</label>
                <select
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value as PaymentMethod)}
                  className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Cash">Cash (নগদ)</option>
                  <option value="Bank">Bank (ব্যাংক)</option>
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                </select>
              </div>
            </div>

            {expMethod === 'Bank' && (
              <select
                value={expBankName}
                onChange={(e) => setExpBankName(e.target.value)}
                className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
              >
                {BD_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            )}

            <input
              placeholder="বিস্তারিত নোট (ঐচ্ছিক)"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              className="w-full h-9 px-3 border border-slate-300 rounded-lg"
            />

            <button
              type="submit"
              className="w-full h-10 bg-rose-700 hover:bg-rose-800 text-white font-semibold rounded-lg"
            >
              খরচ এন্ট্রি সেভ করুন
            </button>
          </form>
        </div>
      </div>

      {/* Printable & Live Two-Page Daily Khata Ledger Sheet */}
      <div id="print-sheet" className="print-a4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-slate-900 pb-3">
          <div className="flex items-center gap-3">
            <img
              src={LOGO_HORIZONTAL}
              alt="Megal Accessories"
              className="h-10 w-auto object-contain"
            />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {settings.shopNameBn} — প্রতিদিন খাতা (Daily Collection & Expenses)
              </h2>
              <p className="text-[11px] text-slate-600">
                ঠিকানা: {settings.chawkAddress} · মোবাইল:{' '}
                <span className="font-mono">{settings.phone}</span>
              </p>
            </div>
          </div>
          <div className="text-right font-mono text-xs">
            <div className="font-bold text-slate-900">তারিখ: {khataDate}</div>
            <div className="text-slate-500">নিট ক্যাশ: {formatBDT(dayData.netDay)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          {/* Left Ledger Table */}
          <div className="border border-emerald-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-200 flex justify-between font-bold text-emerald-950">
              <span>কালেকশন (Collection)</span>
              <span className="font-mono">+{formatBDT(dayData.totalIn)}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {dayData.collections.length === 0 ? (
                <p className="p-6 text-center text-slate-400">
                  {khataDate} তারিখে কোনো কালেকশন এন্ট্রি নেই।
                </p>
              ) : (
                dayData.collections.map((c) => (
                  <div key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900 block">
                        {c.party} <span className="text-slate-500 font-normal">({c.sourceLabel})</span>
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {c.method}
                        {c.note ? ` · ${c.note}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono font-bold text-emerald-700 whitespace-nowrap">
                      +{formatBDT(c.amount)}
                      {canDelete && c.deletableCashInId && (
                        confirmDel?.id === c.deletableCashInId ? (
                          <span className="no-print inline-flex gap-1 ml-1 font-sans font-normal">
                            <button
                              type="button"
                              onClick={() => {
                                archiveAndDeleteRecord('daily_cash_in', c.deletableCashInId!);
                                setConfirmDel(null);
                              }}
                              className="px-1.5 py-0.5 bg-rose-700 text-white rounded text-[10px]"
                            >
                              হ্যাঁ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDel(null)}
                              className="px-1.5 py-0.5 border border-slate-300 rounded text-[10px]"
                            >
                              না
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDel({ type: 'daily_cash_in', id: c.deletableCashInId! })
                            }
                            className="no-print p-1 text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right Ledger Table */}
          <div className="border border-rose-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-rose-50 border-b border-rose-200 flex justify-between font-bold text-rose-950">
              <span>খরচ (Daily Expenses)</span>
              <span className="font-mono">-{formatBDT(dayData.totalOut)}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {dayData.outflows.length === 0 ? (
                <p className="p-6 text-center text-slate-400">
                  {khataDate} তারিখে কোনো খরচের এন্ট্রি নেই।
                </p>
              ) : (
                dayData.outflows.map((o) => (
                  <div key={o.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900 block">{o.title}</span>
                      <span className="text-[11px] text-slate-500">
                        {o.categoryLabel} · {o.method}
                        {o.note ? ` · ${o.note}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono font-bold text-rose-700 whitespace-nowrap">
                      -{formatBDT(o.amount)}
                      {canDelete && o.deletableExpenseId && (
                        confirmDel?.id === o.deletableExpenseId ? (
                          <span className="no-print inline-flex gap-1 ml-1 font-sans font-normal">
                            <button
                              type="button"
                              onClick={() => {
                                archiveAndDeleteRecord('expense', o.deletableExpenseId!);
                                setConfirmDel(null);
                              }}
                              className="px-1.5 py-0.5 bg-rose-700 text-white rounded text-[10px]"
                            >
                              হ্যাঁ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDel(null)}
                              className="px-1.5 py-0.5 border border-slate-300 rounded text-[10px]"
                            >
                              না
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDel({ type: 'expense', id: o.deletableExpenseId! })
                            }
                            className="no-print p-1 text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
