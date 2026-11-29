import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  CheckCircle2,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BD_BANKS, LOGO_HORIZONTAL, MACHINE_LIST } from '../../data/seedData';
import type { CustomSuggestionBucket, ExpenseCategory, PaymentMethod } from '../../types';
import { formatBDT, isoToBdDate, toEnDigits, todayBdDate } from '../../utils/format';
import { ConfirmModal } from './ConfirmModal';

type CollectionMode = 'baki_party' | 'baki_bill' | 'making_party' | 'haolat_in';

type ExpenseActionType =
  | 'general_expense'
  | 'machine_minor'
  | 'raw_material'
  | 'staff_payout'
  | 'supplier_pay'
  | 'loan_pay'
  | 'load_unload'
  | 'van_payout';

interface ExpensePreset {
  id: string;
  label: string;
  actionType: ExpenseActionType;
  category?: ExpenseCategory;
  subType?: string;
  defaultTitle: string;
  suggestionBucket?: CustomSuggestionBucket;
  placeholder?: string;
}

const EXPENSE_PRESETS: ExpensePreset[] = [
  {
    id: 'workshop',
    label: 'ওয়ার্কশপ (কাস্টম)',
    actionType: 'general_expense',
    category: 'ওয়ার্কশপ',
    defaultTitle: '',
    suggestionBucket: 'workshop',
    placeholder: 'ওয়ার্কশপের নাম বা কাজের বিবরণ লিখুন (অটো সেভ হবে)',
  },
  {
    id: 'cnc',
    label: 'CNC কাজ (কাস্টম)',
    actionType: 'general_expense',
    category: 'ডাইশ ও মেশিন',
    subType: 'CNC কাজ',
    defaultTitle: '',
    suggestionBucket: 'cnc',
    placeholder: 'CNC কাজের নাম/বিবরণ লিখুন (অটো সেভ হবে)',
  },
  {
    id: 'shaper',
    label: 'শেপায়ার্ড (কাস্টম)',
    actionType: 'general_expense',
    category: 'ডাইশ ও মেশিন',
    subType: 'শেপায়ার্ড',
    defaultTitle: '',
    suggestionBucket: 'shaper',
    placeholder: 'শেপায়ার্ড কাজের নাম/বিবরণ লিখুন (অটো সেভ হবে)',
  },
  {
    id: 'dice_machine',
    label: 'ডাইশ ও মেশিন',
    actionType: 'general_expense',
    category: 'ডাইশ ও মেশিন',
    defaultTitle: '',
    suggestionBucket: 'dice_machine',
    placeholder: 'ডাইশ/মেশিনের কাজ লিখুন (অটো সেভ হবে)',
  },
  {
    id: 'license_vat',
    label: 'লাইসেন্স / টিন / ভ্যাট',
    actionType: 'general_expense',
    category: 'লাইসেন্স ও বাৎসরিক কর',
    subType: 'লাইসেন্স / টিন / মাসিক ভ্যাট',
    defaultTitle: 'ট্রেড লাইসেন্স ইয়ারলি রিনিউ ফি',
    suggestionBucket: 'license_vat',
    placeholder: 'ট্রেড লাইসেন্স / ইয়ারলি টিন রিটার্ন / মাসিক ভ্যাট লিখুন',
  },
  {
    id: 'bank_loan',
    label: 'ব্যাংক কিস্তি (IDLC/BRAC)',
    actionType: 'loan_pay',
    defaultTitle: 'ব্যাংক লোন কিস্তি জমা',
  },
  {
    id: 'van_payout',
    label: 'ভ্যান ড্রাইভার (অগ্রিম/বিল)',
    actionType: 'van_payout',
    defaultTitle: 'ভ্যান ড্রাইভার অগ্রিম / ডেলিভারি বিল',
  },
  {
    id: 'machine_minor',
    label: 'ফ্যাক্টরি খুচরা (মেশিন)',
    actionType: 'machine_minor',
    category: 'ফ্যাক্টরি খুচরা ও মেশিন খরচ',
    defaultTitle: 'মেশিন খুচরা খরচ',
    suggestionBucket: 'general_expense',
  },
  {
    id: 'raw_mat',
    label: 'র মেটেরিয়াল / পাউডার',
    actionType: 'raw_material',
    defaultTitle: 'ভার্জিন পিপি দানা (PP Granules)',
    suggestionBucket: 'raw_material',
    placeholder: 'দানা/পাউডারের নাম লিখুন (অটো সেভ হবে)',
  },
  {
    id: 'cut_powder',
    label: 'কাটা পাউডার / গুঁড়া',
    actionType: 'raw_material',
    defaultTitle: 'কাটা পাউডার / গুঁড়া মাল ক্রয়',
    suggestionBucket: 'raw_material',
  },
  {
    id: 'staff_pay',
    label: 'স্টাফ বেতন / অগ্রিম',
    actionType: 'staff_payout',
    defaultTitle: 'স্টাফ বেতন / অগ্রিম প্রদান',
  },
  {
    id: 'supplier_tagada',
    label: 'পাওনাদার তাগাদা জমা',
    actionType: 'supplier_pay',
    defaultTitle: 'পাওনাদার / সাপ্লায়ার তাগাদা জমা',
  },
  {
    id: 'load_unload',
    label: 'গাড়ি লোড/আনলোড',
    actionType: 'load_unload',
    defaultTitle: 'গাড়ি লোড/আনলোড মজুরি',
  },
  {
    id: 'wasa_gas',
    label: 'ওয়াশা পানি / গ্যাস বিল',
    actionType: 'general_expense',
    category: 'ওয়াশা পানি ও গ্যাস বিল',
    defaultTitle: 'ওয়াশা পানি ও গ্যাস বিল',
  },
  {
    id: 'electricity',
    label: 'বিদ্যুৎ বিল',
    actionType: 'general_expense',
    category: 'বিদ্যুৎ বিল',
    defaultTitle: 'কারখানা / অফিস বিদ্যুৎ বিল',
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
    id: 'boss_adv',
    label: 'অগ্রিম বসের খরচ',
    actionType: 'general_expense',
    category: 'বসের খরচ',
    defaultTitle: 'অগ্রিম বসের খরচ',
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
    id: 'haolat_pay',
    label: 'হাওলাদ-দান জমা',
    actionType: 'general_expense',
    category: 'হাওলাদ ও দেনা পরিশোধ',
    defaultTitle: 'হাওলাদ ও দেনা পরিশোধ',
  },
  {
    id: 'house_rent',
    label: 'ঘর ভাড়া',
    actionType: 'general_expense',
    category: 'ঘর ভাড়া',
    defaultTitle: 'কারখানা / গোডাউন ঘর ভাড়া',
  },
  {
    id: 'leave_staff',
    label: 'ছুটি ও স্টাফ খরচ',
    actionType: 'general_expense',
    category: 'অন্যান্য',
    subType: 'ছুটি ও স্টাফ খরচ',
    defaultTitle: 'ছুটি ও স্টাফ সংক্রান্ত খরচ',
  },
  {
    id: 'custom_other',
    label: 'কাস্টম / অন্যান্য খরচ',
    actionType: 'general_expense',
    category: 'অন্যান্য',
    defaultTitle: '',
    suggestionBucket: 'general_expense',
    placeholder: 'যেকোনো কাস্টম খরচের নাম লিখুন (অটো সেভ হবে)',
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
    vanDrivers,
    vanLogs,
    staffMembers,
    staffLedger,
    suppliers,
    bankLoans,
    customSuggestions,
    settings,
    authUser,
    addBakiEntry,
    recordBakiPayment,
    recordMakingPayment,
    addDailyCashIn,
    addExpense,
    addRawMaterialPurchase,
    recordStaffLedgerEntry,
    recordSupplierPayment,
    recordLoanPayment,
    addLoadUnloadEntry,
    recordVanDelivery,
    addCustomSuggestion,
    removeCustomSuggestion,
    archiveAndDeleteRecord,
  } = useStore();

  const canDelete =
    authUser?.role === 'super_admin' ||
    authUser?.role === 'manager' ||
    Boolean(authUser?.permissions?.canDelete);

  const [khataDate, setKhataDate] = useState(() => todayBdDate());
  const [feedback, setFeedback] = useState('');
  const [confirmDel, setConfirmDel] = useState<{
    type: 'daily_cash_in' | 'expense';
    id: string;
    label: string;
  } | null>(null);

  // Left: Collection State
  const [colMode, setColMode] = useState<CollectionMode>('baki_party');
  const [colPartySearch, setColPartySearch] = useState('');
  const [colPartyId, setColPartyId] = useState(() => customers[0]?.id ?? '');
  const [colMakingId, setColMakingId] = useState(() => makingOrders[0]?.id ?? '');
  const [colPartyName, setColPartyName] = useState('');
  const [colAmountInput, setColAmountInput] = useState('');
  const [colMethod, setColMethod] = useState<PaymentMethod>('Cash');
  const [colBankName, setColBankName] = useState(BD_BANKS[0]);
  const [colNote, setColNote] = useState('');

  // Left: New Baki Bill linked directly to Customer ID
  const [billCustomerId, setBillCustomerId] = useState('');
  const [billCustName, setBillCustName] = useState('');
  const [billCustPhone, setBillCustPhone] = useState('');
  const [billCustAddr, setBillCustAddr] = useState('');
  const [billDesc, setBillDesc] = useState('');
  const [billTotalInput, setBillTotalInput] = useState('');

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
  const [vanSelId, setVanSelId] = useState(() => vanDrivers[0]?.id ?? '');
  const [vanMode, setVanMode] = useState<'advance' | 'delivery'>('advance');
  const [vanPiecesInput, setVanPiecesInput] = useState('');

  useEffect(() => {
    if (customers.length > 0 && !customers.some((c) => c.id === colPartyId)) {
      setColPartyId(customers[0].id);
    }
  }, [customers, colPartyId]);

  useEffect(() => {
    if (makingOrders.length > 0 && !makingOrders.some((m) => m.id === colMakingId)) {
      setColMakingId(makingOrders[0].id);
    }
  }, [makingOrders, colMakingId]);

  useEffect(() => {
    if (staffMembers.length > 0 && !staffMembers.some((s) => s.id === staffSelId)) {
      setStaffSelId(staffMembers[0].id);
    }
  }, [staffMembers, staffSelId]);

  useEffect(() => {
    if (suppliers.length > 0 && !suppliers.some((s) => s.id === supSelId)) {
      setSupSelId(suppliers[0].id);
    }
  }, [suppliers, supSelId]);

  useEffect(() => {
    if (bankLoans.length > 0 && !bankLoans.some((l) => l.id === loanSelId)) {
      setLoanSelId(bankLoans[0].id);
    }
  }, [bankLoans, loanSelId]);

  useEffect(() => {
    if (vanDrivers.length > 0 && !vanDrivers.some((v) => v.id === vanSelId)) {
      setVanSelId(vanDrivers[0].id);
    }
  }, [vanDrivers, vanSelId]);

  const filteredCustomers = useMemo(() => {
    const q = colPartySearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.factoryName ?? '').toLowerCase().includes(q)
    );
  }, [colPartySearch, customers]);

  const selectedBakiCustomer = useMemo(
    () => customers.find((c) => c.id === colPartyId) ?? filteredCustomers[0],
    [colPartyId, customers, filteredCustomers]
  );

  const selectedLoan = useMemo(
    () => bankLoans.find((l) => l.id === loanSelId) ?? bankLoans[0],
    [bankLoans, loanSelId]
  );

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const selectPreset = (preset: ExpensePreset) => {
    setActivePresetId(preset.id);
    setExpTitle(preset.defaultTitle);
    if (preset.actionType === 'loan_pay' && selectedLoan) {
      setExpMethod('Bank');
      if (selectedLoan.monthlyInstallment > 0) {
        setExpAmountInput(String(selectedLoan.monthlyInstallment));
      }
    }
  };

  const handleCollectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(toEnDigits(colAmountInput)) || 0);

    if (colMode === 'baki_party') {
      if (!selectedBakiCustomer || amt <= 0) return;
      recordBakiPayment({
        customerId: selectedBakiCustomer.id,
        amount: amt,
        paymentMethod: colMethod,
        bankName: colMethod === 'Bank' ? colBankName : undefined,
        note: colNote.trim() || 'প্রতিদিন খাতা — মার্কেট বাকি আদায়',
        date: khataDate,
      });
      showToast(
        `${selectedBakiCustomer.name}-এর বাকি আদায় ${formatBDT(amt)} প্রোফাইলে সমন্বয় হয়েছে।`
      );
      setColAmountInput('');
      setColNote('');
      return;
    }

    if (colMode === 'baki_bill') {
      const totalBill = Math.max(0, Number(toEnDigits(billTotalInput)) || 0);
      if (!billCustName.trim() || totalBill <= 0) return;
      addBakiEntry({
        customerId: billCustomerId || undefined,
        customerName: billCustName.trim(),
        customerPhone: billCustPhone.trim(),
        customerAddress: billCustAddr.trim(),
        description: billDesc.trim() || 'বিক্রয় / বাকি বিল',
        qty: 1,
        rate: totalBill,
        paidAmount: amt,
        paymentMethod: colMethod,
        bankName: colMethod === 'Bank' ? colBankName : undefined,
        note: colNote.trim() || 'প্রতিদিন খাতা থেকে সরাসরি বাকি বিল',
        date: khataDate,
      });
      showToast(
        `${billCustName.trim()}-এর বিল ${formatBDT(totalBill)} (জমা ${formatBDT(amt)}) কাস্টমার প্রোফাইলে যুক্ত হয়েছে।`
      );
      setBillCustomerId('');
      setBillCustName('');
      setBillCustPhone('');
      setBillCustAddr('');
      setBillDesc('');
      setBillTotalInput('');
      setColAmountInput('');
      setColNote('');
      return;
    }

    if (amt <= 0) return;

    if (colMode === 'making_party') {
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
      const party = colPartyName.trim() || 'হাওলাদ / নগদ ক্যাশ ইন';
      addDailyCashIn({
        type: 'haolat_in',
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

    const cleanTitle = expTitle.trim() || activePreset.defaultTitle || activePreset.label;
    if (activePreset.suggestionBucket && expTitle.trim()) {
      addCustomSuggestion(activePreset.suggestionBucket, expTitle.trim());
    }

    if (activePreset.actionType === 'raw_material') {
      const kg = Math.max(1, Number(toEnDigits(rmKgInput)) || 1);
      addRawMaterialPurchase({
        materialName: cleanTitle,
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
        note: expNote.trim() || cleanTitle,
      });
    } else if (activePreset.actionType === 'supplier_pay') {
      if (!supSelId) return;
      recordSupplierPayment(
        supSelId,
        amt,
        expNote.trim() || cleanTitle,
        expMethod,
        expMethod === 'Bank' ? expBankName : undefined
      );
    } else if (activePreset.actionType === 'loan_pay') {
      if (!loanSelId) return;
      recordLoanPayment(
        loanSelId,
        amt,
        khataDate,
        expNote.trim() || cleanTitle,
        expMethod,
        expMethod === 'Bank' ? expBankName : undefined
      );
    } else if (activePreset.actionType === 'load_unload') {
      const qty = Math.max(1, Number(toEnDigits(luQtyInput)) || 1);
      addLoadUnloadEntry({
        mode: 'unload',
        partyName: luParty.trim() || 'কারখানা গাড়ি',
        materialType: cleanTitle,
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
    } else if (activePreset.actionType === 'van_payout') {
      const drv = vanDrivers.find((d) => d.id === vanSelId);
      if (!drv) return;
      const pieces = Math.max(0, Number(toEnDigits(vanPiecesInput)) || 0);
      recordVanDelivery({
        driverId: drv.id,
        driverName: drv.name,
        entryType: vanMode,
        date: khataDate,
        piecesDelivered: vanMode === 'delivery' ? pieces : 0,
        ratePerPiece: drv.ratePerPiece,
        totalWage: vanMode === 'delivery' ? amt : 0,
        paidAmount: vanMode === 'advance' ? amt : 0,
        note: expNote.trim() || cleanTitle,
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
            ? `${expMachine} — ${cleanTitle}`
            : cleanTitle,
        amount: amt,
        paymentMethod: expMethod,
        bankName: expMethod === 'Bank' ? expBankName : undefined,
        date: khataDate,
        note: expNote.trim(),
      });
    }

    setExpAmountInput('');
    setExpNote('');
    setVanPiecesInput('');
    if (activePreset.suggestionBucket) {
      setExpTitle(activePreset.defaultTitle);
    }
    showToast(`${cleanTitle} (${formatBDT(amt)}) সেভ এবং সব রিপোর্টে সিঙ্ক হয়েছে।`);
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
          isoToBdDate(o.createdAt) === khataDate &&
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
      .filter(
        (b) =>
          (b.type === 'payment_received' ||
            (b.type === 'sale_due' && !b.id.startsWith('bk-ord-') && b.paidAmount > 0)) &&
          b.date === khataDate
      )
      .forEach((b) => {
        collections.push({
          id: `col-bk-${b.id}`,
          sourceLabel: b.type === 'sale_due' ? 'বাকি বিল জমা' : 'বাকি আদায়',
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
          sourceLabel: 'হাওলাদ / নগদ জমা',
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
          categoryLabel: v.entryType === 'advance' ? 'ভ্যান ড্রাইভার অগ্রিম' : 'ভ্যান ড্রাইভার বিল',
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

  const bucketSuggestions = activePreset.suggestionBucket
    ? customSuggestions[activePreset.suggestionBucket] ?? []
    : [];

  return (
    <div className="space-y-6">
      {/* Header + Date Selector + Print */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            প্রতিদিন খাতা — অল-ইন-ওয়ান দৈনিক এন্ট্রি (Daily Khata Hub)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            বাম পাশে মার্কেট কালেকশন/বাকি বিল ও ডান পাশে ফ্যাক্টরির সকল খরচ এক পেজে এন্ট্রি করুন; সকল কাস্টমার প্রোফাইল ও রিপোর্টে অটো সিঙ্ক হবে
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
            className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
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
      <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: COLLECTION & DIRECT PARTY BILLING */}
        <div className="lg:col-span-5 bg-white border border-emerald-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-emerald-100 pb-3">
            <h2 className="text-sm font-bold text-emerald-950">
              বাম পাতা: কালেকশন ও পার্টি বাকি (Collection)
            </h2>
            <span className="text-[11px] font-mono text-emerald-700">{khataDate}</span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {(
              [
                { id: 'baki_party', label: 'মার্কেট বাকি আদায়' },
                { id: 'baki_bill', label: 'নতুন বাকি বিল / বকেয়া' },
                { id: 'making_party', label: 'মেকিং পার্টি জমা' },
                { id: 'haolat_in', label: 'হাওলাদ / নগদ জমা' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setColMode(tab.id)}
                className={`min-h-[42px] px-2.5 py-2 rounded-lg font-semibold border transition-colors ${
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
              <div className="space-y-2">
                {customers.length === 0 ? (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 space-y-2">
                    <p>এখনো কোনো মার্কেট পার্টি/ক্রেতা সেভ করা নেই।</p>
                    <button
                      type="button"
                      onClick={() => setColMode('baki_bill')}
                      className="h-9 px-3 bg-emerald-700 text-white rounded-lg font-semibold"
                    >
                      + নতুন পার্টি ও বাকি বিল তৈরি করুন
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        placeholder="পার্টির নাম বা মোবাইল লিখে খুঁজুন..."
                        value={colPartySearch}
                        onChange={(e) => setColPartySearch(e.target.value)}
                        className="w-full h-9 pl-8 pr-3 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <select
                      required
                      value={selectedBakiCustomer?.id ?? ''}
                      onChange={(e) => setColPartyId(e.target.value)}
                      className="w-full h-11 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                    >
                      {filteredCustomers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone}) — বাকি: {formatBDT(c.bakiBalance)}
                        </option>
                      ))}
                    </select>
                    {selectedBakiCustomer && (
                      <div className="p-2.5 bg-emerald-50/60 border border-emerald-200 rounded-lg flex items-center justify-between font-mono text-[11px]">
                        <span className="text-slate-700">
                          মোট বাকি: <strong>{formatBDT(selectedBakiCustomer.bakiBalance)}</strong>
                        </span>
                        <span className="text-emerald-800 font-bold">
                          আদায়ের পর বাকি:{' '}
                          {formatBDT(
                            Math.max(
                              0,
                              selectedBakiCustomer.bakiBalance -
                                (Number(toEnDigits(colAmountInput)) || 0)
                            )
                          )}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {colMode === 'baki_bill' && (
              <div className="space-y-2.5">
                {customers.length > 0 && (
                  <div>
                    <label className="text-[11px] text-slate-600 block mb-1">
                      বিদ্যমান পার্টি আইডি (অথবা নিচে নতুন নাম লিখুন)
                    </label>
                    <select
                      value={billCustomerId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setBillCustomerId(cid);
                        const found = customers.find((c) => c.id === cid);
                        if (found) {
                          setBillCustName(found.name);
                          setBillCustPhone(found.phone);
                          setBillCustAddr(found.address || '');
                        } else {
                          setBillCustName('');
                          setBillCustPhone('');
                          setBillCustAddr('');
                        }
                      }}
                      className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">+ নতুন মার্কেট পার্টি / কাস্টমার তৈরি করুন</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.phone}) · বর্তমান বাকি {formatBDT(c.bakiBalance)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    required
                    placeholder="পার্টি / দোকানের নাম"
                    value={billCustName}
                    onChange={(e) => setBillCustName(e.target.value)}
                    className="h-10 px-3 border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder="মোবাইল নম্বর"
                    value={billCustPhone}
                    onChange={(e) => setBillCustPhone(e.target.value)}
                    className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <input
                  placeholder="ঠিকানা / মার্কেট (ঐচ্ছিক)"
                  value={billCustAddr}
                  onChange={(e) => setBillCustAddr(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  required
                  placeholder="মালের বিবরণ বা পূর্বের বকেয়া বিবরণ"
                  value={billDesc}
                  onChange={(e) => setBillDesc(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">
                    মোট বিলের টাকা (৳)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="মোট বিল যেমন: 25000"
                    value={billTotalInput}
                    onChange={(e) => setBillTotalInput(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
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
                  {makingOrders.length === 0 ? (
                    <option value="">কোনো মেকিং অর্ডার নেই</option>
                  ) : (
                    makingOrders.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.companyName} — {m.productDescription} (বাকি: {formatBDT(m.dueAmount)})
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            {colMode === 'haolat_in' && (
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">
                  হাওলাদ / নগদ জমার উৎস
                </label>
                <input
                  required
                  placeholder="যার কাছ থেকে হাওলাদ বা ক্যাশ-ইন নেয়া হলো"
                  value={colPartyName}
                  onChange={(e) => setColPartyName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-600 block mb-1">
                  {colMode === 'baki_bill' ? 'আজকে নগদ জমা (৳)' : 'জমার পরিমাণ (৳)'}
                </label>
                <input
                  type="number"
                  required={colMode !== 'baki_bill'}
                  min={colMode === 'baki_bill' ? 0 : 1}
                  placeholder={colMode === 'baki_bill' ? '0' : 'যেমন: 5000'}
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

            {colMode === 'baki_bill' && (Number(toEnDigits(billTotalInput)) || 0) > 0 && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex justify-between font-mono text-[11px] text-amber-900">
                <span>কাস্টমার প্রোফাইলে নতুন বকেয়া যুক্ত হবে:</span>
                <strong>
                  {formatBDT(
                    Math.max(
                      0,
                      (Number(toEnDigits(billTotalInput)) || 0) -
                        (Number(toEnDigits(colAmountInput)) || 0)
                    )
                  )}
                </strong>
              </div>
            )}

            {colMethod === 'Bank' && (
              <select
                value={colBankName}
                onChange={(e) => setColBankName(e.target.value)}
                className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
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
              className="w-full h-10 px-3 border border-slate-300 rounded-lg"
            />

            <button
              type="submit"
              className="w-full h-11 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg"
            >
              {colMode === 'baki_bill'
                ? 'বাকি বিল ও কাস্টমার প্রোফাইল সেভ করুন'
                : 'কালেকশন জমা সেভ করুন'}
            </button>
          </form>
        </div>

        {/* RIGHT COLUMN: DAILY EXPENSES — ALL HEADS IN ONE PAGE + AUTO-SAVE CUSTOM MEMORY */}
        <div className="lg:col-span-7 bg-white border border-rose-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-rose-100 pb-3">
            <h2 className="text-sm font-bold text-rose-950">
              ডান পাতা: সকল খরচ খাত (এক পেজে কাস্টম ও অটো-সেভ)
            </h2>
            <span className="text-[11px] font-mono text-rose-700">{khataDate}</span>
          </div>

          {/* Clean Mobile-Friendly Expense Head Selector Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5">
            {EXPENSE_PRESETS.map((preset) => {
              const selected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset)}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors text-left leading-tight ${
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

          <form
            onSubmit={handleExpenseSubmit}
            className="space-y-3 text-xs pt-3 border-t border-slate-100"
          >
            {/* Saved Auto-Memory Quick Buttons for Custom Categories */}
            {activePreset.suggestionBucket && bucketSuggestions.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-600 block">
                  আগের সেভ করা নাম (১-ট্যাপে বসান · নতুন নাম লিখলে অটো সেভ হবে):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {bucketSuggestions.map((item) => (
                    <div
                      key={item}
                      className={`inline-flex items-center rounded-lg border text-[11px] font-medium ${
                        expTitle === item
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setExpTitle(item)}
                        className="px-2.5 py-1.5 text-left"
                      >
                        {item}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          removeCustomSuggestion(activePreset.suggestionBucket!, item)
                        }
                        title="তালিকা থেকে সরান"
                        className="pr-2 pl-0.5 py-1.5 opacity-60 hover:opacity-100"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  placeholder="সাপ্লায়ার / পার্টির নাম"
                  value={rmSupplierName}
                  onChange={(e) => setRmSupplierName(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="পরিমাণ (কেজি)"
                  value={rmKgInput}
                  onChange={(e) => setRmKgInput(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            )}

            {activePreset.actionType === 'staff_payout' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={staffSelId}
                  onChange={(e) => setStaffSelId(e.target.value)}
                  className="h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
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
                  className="h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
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
                className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
              >
                {suppliers.length === 0 ? (
                  <option value="">কোনো সাপ্লায়ার যুক্ত করা হয়নি</option>
                ) : (
                  suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (বাকি পাওনা: {formatBDT(s.balanceDue)})
                    </option>
                  ))
                )}
              </select>
            )}

            {activePreset.actionType === 'loan_pay' && (
              <div className="space-y-2">
                <select
                  value={loanSelId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setLoanSelId(id);
                    const found = bankLoans.find((l) => l.id === id);
                    if (found && found.monthlyInstallment > 0) {
                      setExpAmountInput(String(found.monthlyInstallment));
                    }
                  }}
                  className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  {bankLoans.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.bankName} — কিস্তি গেছে: {l.paidInstallments ?? 0} টি · বাকি:{' '}
                      {l.remainingInstallments ?? 0} টি (বকেয়া:{' '}
                      {formatBDT(Math.max(0, l.totalLoanAmount - l.totalPaid))})
                    </option>
                  ))}
                </select>
                {selectedLoan && (
                  <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-blue-950">
                    <span>
                      কিস্তি গেছে: <strong>{selectedLoan.paidInstallments ?? 0} টি</strong> · বাকি:{' '}
                      <strong>{selectedLoan.remainingInstallments ?? 0} টি</strong>
                    </span>
                    <span>
                      জমার তারিখ: <strong>{selectedLoan.nextInstallmentDate || khataDate}</strong>
                    </span>
                  </div>
                )}
              </div>
            )}

            {activePreset.actionType === 'load_unload' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  placeholder="গাড়ি / পার্টির নাম"
                  value={luParty}
                  onChange={(e) => setLuParty(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  placeholder="বস্তা / পিস সংখ্যা"
                  value={luQtyInput}
                  onChange={(e) => setLuQtyInput(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            )}

            {activePreset.actionType === 'van_payout' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={vanSelId}
                  onChange={(e) => setVanSelId(e.target.value)}
                  className="h-10 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  {vanDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  value={vanMode}
                  onChange={(e) => setVanMode(e.target.value as 'advance' | 'delivery')}
                  className="h-10 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="advance">অগ্রিম টাকা (Advance)</option>
                  <option value="delivery">ডেলিভারি মজুরি বিল</option>
                </select>
                {vanMode === 'delivery' && (
                  <input
                    type="number"
                    min={0}
                    placeholder="ডেলিভারি পিস"
                    value={vanPiecesInput}
                    onChange={(e) => setVanPiecesInput(e.target.value)}
                    className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                )}
              </div>
            )}

            <div>
              <input
                required
                list={`dk-suggest-${activePreset.id}`}
                placeholder={activePreset.placeholder ?? 'খরচের নাম / কাস্টম বিবরণ লিখুন'}
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                className="w-full h-11 px-3 border border-slate-300 rounded-lg font-medium"
              />
              {activePreset.suggestionBucket && (
                <datalist id={`dk-suggest-${activePreset.id}`}>
                  {bucketSuggestions.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              )}
            </div>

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
                className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white"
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
              className="w-full h-10 px-3 border border-slate-300 rounded-lg"
            />

            <button
              type="submit"
              className="w-full h-11 bg-rose-700 hover:bg-rose-800 text-white font-semibold rounded-lg"
            >
              খরচ এন্ট্রি সেভ করুন
            </button>
          </form>
        </div>
      </div>

      {/* Printable & Live Two-Page Daily Khata Ledger Sheet */}
      <div
        id="print-sheet"
        className="print-a4 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5"
      >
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
              <span className="font-mono tabular-nums">+{formatBDT(dayData.totalIn)}</span>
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
                    <div className="flex items-center gap-1.5 font-mono font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                      +{formatBDT(c.amount)}
                      {canDelete && c.deletableCashInId && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDel({
                              type: 'daily_cash_in',
                              id: c.deletableCashInId!,
                              label: `${c.party} (+${formatBDT(c.amount)})`,
                            })
                          }
                          title="আর্কাইভ ডিলিট"
                          className="no-print p-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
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
              <span className="font-mono tabular-nums">-{formatBDT(dayData.totalOut)}</span>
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
                    <div className="flex items-center gap-1.5 font-mono font-bold tabular-nums text-rose-700 whitespace-nowrap">
                      -{formatBDT(o.amount)}
                      {canDelete && o.deletableExpenseId && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDel({
                              type: 'expense',
                              id: o.deletableExpenseId!,
                              label: `${o.title} (-${formatBDT(o.amount)})`,
                            })
                          }
                          title="আর্কাইভ ডিলিট"
                          className="no-print p-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmDel)}
        title={
          confirmDel?.type === 'daily_cash_in'
            ? 'কালেকশন এন্ট্রি মুছবেন?'
            : 'দৈনিক খরচের এন্ট্রি মুছবেন?'
        }
        message="ডিলিট করলে এই এন্ট্রি হিসাব থেকে বাদ যাবে এবং রিকভারি আর্কাইভে জমা থাকবে।"
        detail={confirmDel?.label}
        confirmLabel="হ্যাঁ, ডিলিট করুন"
        tone="danger"
        onConfirm={() => {
          if (confirmDel) {
            archiveAndDeleteRecord(confirmDel.type, confirmDel.id);
          }
          setConfirmDel(null);
        }}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
};
