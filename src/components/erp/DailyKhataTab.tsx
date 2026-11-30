import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Camera,
  CheckCircle2,
  Edit3,
  FileText,
  Plus,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BD_BANKS, LOGO_HORIZONTAL, LOGO_ICON_512, MACHINE_LIST } from '../../data/seedData';
import type {
  CustomSuggestionBucket,
  ExpenseCategory,
  KhataProfile,
  KhataProfileGroup,
  PaymentMethod,
  Supplier,
} from '../../types';
import {
  compressPhoto,
  formatBDT,
  isoToBdDate,
  normalizeBdPhone,
  toEnDigits,
  todayBdDate,
} from '../../utils/format';
import { ConfirmModal } from './ConfirmModal';
import {
  PartyStatementDirectoryModal,
  PartyStatementModal,
  type PartyStatementTarget,
} from './PartyStatementModal';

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
  profileGroup?: KhataProfileGroup;
  placeholder?: string;
}

const PROFILE_GROUPS: Array<{ id: KhataProfileGroup | 'suppliers'; label: string }> = [
  { id: 'suppliers', label: 'কাঁচামাল সাপ্লায়ার' },
  { id: 'workshop', label: 'ওয়ার্কশপ' },
  { id: 'cnc', label: 'CNC পার্টি' },
  { id: 'shaper', label: 'শেপায়ার্ড' },
  { id: 'dice_machine', label: 'ডাইশ ও মেশিন' },
  { id: 'haolat', label: 'হাওলাদ পার্টি' },
  { id: 'load_unload', label: 'গাড়ি লোড/আনলোড' },
  { id: 'license_vat', label: 'লাইসেন্স/টিন/ভ্যাট' },
  { id: 'utility_bill', label: 'বিদ্যুৎ/ওয়াশা/ভাড়া' },
  { id: 'general_party', label: 'অন্যান্য/বসের পার্টি' },
];

const EXPENSE_PRESETS: ExpensePreset[] = [
  {
    id: 'workshop',
    label: 'ওয়ার্কশপ (কাস্টম)',
    actionType: 'general_expense',
    category: 'ওয়ার্কশপ',
    defaultTitle: '',
    suggestionBucket: 'workshop',
    profileGroup: 'workshop',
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
    profileGroup: 'cnc',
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
    profileGroup: 'shaper',
    placeholder: 'শেপায়ার্ড কাজের নাম/বিবরণ লিখুন (অটো সেভ হবে)',
  },
  {
    id: 'dice_machine',
    label: 'ডাইশ ও মেশিন',
    actionType: 'general_expense',
    category: 'ডাইশ ও মেশিন',
    defaultTitle: '',
    suggestionBucket: 'dice_machine',
    profileGroup: 'dice_machine',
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
    profileGroup: 'license_vat',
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
    profileGroup: 'general_party',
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
    profileGroup: 'load_unload',
  },
  {
    id: 'wasa_gas',
    label: 'ওয়াশা পানি / গ্যাস বিল',
    actionType: 'general_expense',
    category: 'ওয়াশা পানি ও গ্যাস বিল',
    defaultTitle: 'ওয়াশা পানি ও গ্যাস বিল',
    profileGroup: 'utility_bill',
  },
  {
    id: 'electricity',
    label: 'বিদ্যুৎ বিল',
    actionType: 'general_expense',
    category: 'বিদ্যুৎ বিল',
    defaultTitle: 'কারখানা / অফিস বিদ্যুৎ বিল',
    profileGroup: 'utility_bill',
  },
  {
    id: 'office_den',
    label: 'কারেন্ট / অফিস ডেন',
    actionType: 'general_expense',
    category: 'চা-নাস্তা আপ্যায়ন',
    subType: 'অফিস ডেন ও কারেন্ট খরচ',
    defaultTitle: 'অফিস ডেন / কারেন্ট খরচ',
    profileGroup: 'utility_bill',
  },
  {
    id: 'rickshaw',
    label: 'যাতায়াত / রিক্সা ভাড়া',
    actionType: 'general_expense',
    category: 'পরিবহন ও লেবার',
    subType: 'যাতায়াত ও রিক্সা ভাড়া',
    defaultTitle: 'যাতায়াত ও রিক্সা ভাড়া',
    profileGroup: 'general_party',
  },
  {
    id: 'hospitality',
    label: 'আপ্যায়ন খরচ',
    actionType: 'general_expense',
    category: 'চা-নাস্তা আপ্যায়ন',
    defaultTitle: 'আপ্যায়ন ও চা-নাস্তা',
    profileGroup: 'general_party',
  },
  {
    id: 'van_rent',
    label: 'ভ্যান ভাড়া',
    actionType: 'general_expense',
    category: 'পরিবহন ও লেবার',
    subType: 'ভ্যান ভাড়া',
    defaultTitle: 'ভ্যান ভাড়া',
    profileGroup: 'general_party',
  },
  {
    id: 'boss_adv',
    label: 'অগ্রিম বসের খরচ',
    actionType: 'general_expense',
    category: 'বসের খরচ',
    defaultTitle: 'অগ্রিম বসের খরচ',
    profileGroup: 'general_party',
  },
  {
    id: 'molding_wage',
    label: 'মোল্ডিং মজুরি',
    actionType: 'general_expense',
    category: 'অন্যান্য',
    subType: 'মোল্ডিং মজুরি',
    defaultTitle: 'মোল্ডিং কাজ মজুরি',
    profileGroup: 'general_party',
  },
  {
    id: 'haolat_pay',
    label: 'হাওলাদ-দান জমা',
    actionType: 'general_expense',
    category: 'হাওলাদ ও দেনা পরিশোধ',
    defaultTitle: 'হাওলাদ ও দেনা পরিশোধ',
    profileGroup: 'haolat',
  },
  {
    id: 'house_rent',
    label: 'ঘর ভাড়া',
    actionType: 'general_expense',
    category: 'ঘর ভাড়া',
    defaultTitle: 'কারখানা / গোডাউন ঘর ভাড়া',
    profileGroup: 'utility_bill',
  },
  {
    id: 'leave_staff',
    label: 'ছুটি ও স্টাফ খরচ',
    actionType: 'general_expense',
    category: 'অন্যান্য',
    subType: 'ছুটি ও স্টাফ খরচ',
    defaultTitle: 'ছুটি ও স্টাফ সংক্রান্ত খরচ',
    profileGroup: 'general_party',
  },
  {
    id: 'custom_other',
    label: 'কাস্টম / অন্যান্য খরচ',
    actionType: 'general_expense',
    category: 'অন্যান্য',
    defaultTitle: '',
    suggestionBucket: 'general_expense',
    profileGroup: 'general_party',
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
    khataProfiles,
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
    addSupplier,
    updateSupplier,
    addKhataProfile,
    updateKhataProfile,
    deleteKhataProfile,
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

  const [viewMode, setViewMode] = useState<'entry' | 'profiles'>('entry');
  const [profileTab, setProfileTab] = useState<KhataProfileGroup | 'suppliers'>('suppliers');
  const [khataDate, setKhataDate] = useState(() => todayBdDate());
  const [feedback, setFeedback] = useState('');
  const [statementTarget, setStatementTarget] = useState<PartyStatementTarget | null>(null);
  const [statementDirOpen, setStatementDirOpen] = useState(false);
  const [confirmDel, setConfirmDel] = useState<{
    type: 'daily_cash_in' | 'expense' | 'raw_material' | 'khata_profile';
    id: string;
    label: string;
  } | null>(null);

  // Left: Collection State
  const [colMode, setColMode] = useState<CollectionMode>('baki_party');
  const [colPartySearch, setColPartySearch] = useState('');
  const [colPartyId, setColPartyId] = useState(() => customers[0]?.id ?? '');
  const [colMakingId, setColMakingId] = useState(() => makingOrders[0]?.id ?? '');
  const [colHaolatProfileId, setColHaolatProfileId] = useState('');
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

  const [selKhataProfileId, setSelKhataProfileId] = useState('');
  const [expTitle, setExpTitle] = useState(EXPENSE_PRESETS[0].defaultTitle);
  const [expMachine, setExpMachine] = useState<string>(MACHINE_LIST[0]);
  const [expAmountInput, setExpAmountInput] = useState('');
  const [expMethod, setExpMethod] = useState<PaymentMethod>('Cash');
  const [expBankName, setExpBankName] = useState(BD_BANKS[0]);
  const [expNote, setExpNote] = useState('');

  // Special linked dropdown states
  const [rmMode, setRmMode] = useState<'purchase' | 'payment'>('purchase');
  const [rmSupplierId, setRmSupplierId] = useState(() => suppliers[0]?.id ?? '__custom__');
  const [rmSupplierName, setRmSupplierName] = useState('');
  const [rmKgInput, setRmKgInput] = useState('50');
  const [rmExtraDueInput, setRmExtraDueInput] = useState('0');
  const [staffSelId, setStaffSelId] = useState(() => staffMembers[0]?.id ?? '');
  const [staffPayType, setStaffPayType] = useState<'advance' | 'salary_paid'>('advance');
  const [supSelId, setSupSelId] = useState(() => suppliers[0]?.id ?? '');
  const [loanSelId, setLoanSelId] = useState(() => bankLoans[0]?.id ?? '');
  const [luParty, setLuParty] = useState('');
  const [luQtyInput, setLuQtyInput] = useState('100');
  const [vanSelId, setVanSelId] = useState(() => vanDrivers[0]?.id ?? '');
  const [vanMode, setVanMode] = useState<'advance' | 'delivery'>('advance');
  const [vanPiecesInput, setVanPiecesInput] = useState('');

  // Individual Profile Manager Form / Modal State
  const [kpModalOpen, setKpModalOpen] = useState(false);
  const [editingKp, setEditingKp] = useState<KhataProfile | null>(null);
  const [kpGroupInput, setKpGroupInput] = useState<KhataProfileGroup>('workshop');
  const [kpNameInput, setKpNameInput] = useState('');
  const [kpPhoneInput, setKpPhoneInput] = useState('');
  const [kpAddrInput, setKpAddrInput] = useState('');
  const [kpSpecInput, setKpSpecInput] = useState('');
  const [kpDefaultAmtInput, setKpDefaultAmtInput] = useState('');
  const [kpOpeningBalInput, setKpOpeningBalInput] = useState('0');
  const [kpNoteInput, setKpNoteInput] = useState('');
  const [kpPhotoInput, setKpPhotoInput] = useState('');

  // Supplier Quick Add/Edit Modal inside DailyKhataTab
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);
  const [supNameInput, setSupNameInput] = useState('');
  const [supPersonInput, setSupPersonInput] = useState('');
  const [supPhoneInput, setSupPhoneInput] = useState('');
  const [supAddrInput, setSupAddrInput] = useState('');
  const [supSpecInput, setSupSpecInput] = useState('');
  const [supBilledInput, setSupBilledInput] = useState('0');
  const [supPaidInput, setSupPaidInput] = useState('0');
  const [supPhotoInput, setSupPhotoInput] = useState('');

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
    if (
      rmSupplierId !== '__custom__' &&
      suppliers.length > 0 &&
      !suppliers.some((s) => s.id === rmSupplierId)
    ) {
      setRmSupplierId(suppliers[0].id);
    }
  }, [suppliers, rmSupplierId]);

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

  const selectedRmSupplier = useMemo(
    () => (rmSupplierId !== '__custom__' ? suppliers.find((s) => s.id === rmSupplierId) : undefined),
    [rmSupplierId, suppliers]
  );

  const selectedTagadaSupplier = useMemo(
    () => suppliers.find((s) => s.id === supSelId) ?? suppliers[0],
    [supSelId, suppliers]
  );

  const haolatSummaryById = useMemo(() => {
    const map = new Map<string, { taken: number; repaid: number; net: number }>();
    khataProfiles
      .filter((p) => p.group === 'haolat')
      .forEach((p) => {
        const cleanName = p.name.trim().toLowerCase();
        const taken = dailyCashIns
          .filter(
            (d) =>
              d.profileId === p.id ||
              (cleanName && d.partyName.trim().toLowerCase() === cleanName)
          )
          .reduce((s, d) => s + d.amount, 0);
        const repaid = expenses
          .filter(
            (e) =>
              e.category === 'হাওলাদ ও দেনা পরিশোধ' &&
              (e.profileId === p.id ||
                (cleanName &&
                  ((e.profileName ?? '').trim().toLowerCase() === cleanName ||
                    e.title.trim().toLowerCase() === cleanName)))
          )
          .reduce((s, e) => s + e.amount, 0);
        const open = p.openingBalance || 0;
        map.set(p.id, { taken, repaid, net: open + taken - repaid });
      });
    return map;
  }, [dailyCashIns, expenses, khataProfiles]);

  const khataProfileExpenseTotals = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>();
    khataProfiles.forEach((p) => {
      const cleanName = p.name.trim().toLowerCase();
      let count = 0;
      let total = 0;
      expenses.forEach((e) => {
        if (
          e.profileId === p.id ||
          (cleanName &&
            ((e.profileName ?? '').trim().toLowerCase() === cleanName ||
              (e.subType ?? '').trim().toLowerCase() === cleanName ||
              e.title.trim().toLowerCase() === cleanName))
        ) {
          count += 1;
          total += e.amount;
        }
      });
      loadUnloadLogs.forEach((l) => {
        if (l.profileId === p.id || (cleanName && l.partyName.trim().toLowerCase() === cleanName)) {
          count += 1;
          total += l.totalWage;
        }
      });
      map.set(p.id, { count, total });
    });
    return map;
  }, [expenses, khataProfiles, loadUnloadLogs]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const selectPreset = (preset: ExpensePreset) => {
    setActivePresetId(preset.id);
    setSelKhataProfileId('');
    setExpTitle(preset.defaultTitle);
    if (preset.actionType === 'loan_pay' && selectedLoan) {
      setExpMethod('Bank');
      if (selectedLoan.monthlyInstallment > 0) {
        setExpAmountInput(String(selectedLoan.monthlyInstallment));
      }
    }
  };

  const openNewKhataProfileModal = (group: KhataProfileGroup) => {
    setEditingKp(null);
    setKpGroupInput(group);
    setKpNameInput('');
    setKpPhoneInput('');
    setKpAddrInput('');
    setKpSpecInput('');
    setKpDefaultAmtInput('');
    setKpOpeningBalInput('0');
    setKpNoteInput('');
    setKpPhotoInput('');
    setKpModalOpen(true);
  };

  const openEditKhataProfileModal = (prof: KhataProfile) => {
    setEditingKp(prof);
    setKpGroupInput(prof.group);
    setKpNameInput(prof.name);
    setKpPhoneInput(prof.phone || '');
    setKpAddrInput(prof.address || '');
    setKpSpecInput(prof.specialty || '');
    setKpDefaultAmtInput(prof.defaultAmount ? String(prof.defaultAmount) : '');
    setKpOpeningBalInput(String(prof.openingBalance || 0));
    setKpNoteInput(prof.note || '');
    setKpPhotoInput(prof.photoUrl || '');
    setKpModalOpen(true);
  };

  const handleSaveKhataProfileModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!kpNameInput.trim()) return;
    const defAmt = Math.max(0, Number(toEnDigits(kpDefaultAmtInput)) || 0) || undefined;
    const openBal = Math.max(0, Number(toEnDigits(kpOpeningBalInput)) || 0) || 0;
    if (editingKp) {
      updateKhataProfile(editingKp.id, {
        group: kpGroupInput,
        name: kpNameInput.trim(),
        phone: normalizeBdPhone(kpPhoneInput) || kpPhoneInput.trim() || undefined,
        address: kpAddrInput.trim() || undefined,
        specialty: kpSpecInput.trim() || undefined,
        defaultAmount: defAmt,
        openingBalance: openBal,
        note: kpNoteInput.trim() || undefined,
        photoUrl: kpPhotoInput || editingKp.photoUrl,
      });
      showToast(`${kpNameInput.trim()} প্রোফাইল আপডেট হয়েছে।`);
    } else {
      const created = addKhataProfile({
        group: kpGroupInput,
        name: kpNameInput.trim(),
        phone: normalizeBdPhone(kpPhoneInput) || kpPhoneInput.trim() || undefined,
        address: kpAddrInput.trim() || undefined,
        specialty: kpSpecInput.trim() || undefined,
        defaultAmount: defAmt,
        openingBalance: openBal,
        note: kpNoteInput.trim() || undefined,
        photoUrl: kpPhotoInput || LOGO_ICON_512,
        active: true,
      });
      if (kpGroupInput === 'haolat' && colMode === 'haolat_in') {
        setColHaolatProfileId(created.id);
        setColPartyName(created.name);
      } else if (activePreset.profileGroup === kpGroupInput) {
        setSelKhataProfileId(created.id);
        if (activePreset.actionType === 'load_unload') {
          setLuParty(created.name);
        } else {
          setExpTitle(created.name);
        }
        if (created.defaultAmount) setExpAmountInput(String(created.defaultAmount));
      }
      showToast(`${created.name} প্রোফাইল সেভ হয়েছে।`);
    }
    setKpModalOpen(false);
  };

  const openNewSupModal = () => {
    setEditingSup(null);
    setSupNameInput('');
    setSupPersonInput('');
    setSupPhoneInput('');
    setSupAddrInput('');
    setSupSpecInput('ভার্জিন পিপি দানা / পাউডার');
    setSupBilledInput('0');
    setSupPaidInput('0');
    setSupPhotoInput('');
    setSupModalOpen(true);
  };

  const openEditSupModal = (sup: Supplier) => {
    setEditingSup(sup);
    setSupNameInput(sup.name);
    setSupPersonInput(sup.contactPerson || '');
    setSupPhoneInput(sup.phone || '');
    setSupAddrInput(sup.address || '');
    setSupSpecInput(sup.materialSpecialty || '');
    setSupBilledInput(String(sup.totalBilled || 0));
    setSupPaidInput(String(sup.totalPaid || 0));
    setSupPhotoInput(sup.photoUrl || '');
    setSupModalOpen(true);
  };

  const handleSaveSupModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supNameInput.trim()) return;
    const billed = Math.max(0, Number(toEnDigits(supBilledInput)) || 0);
    const paid = Math.max(0, Number(toEnDigits(supPaidInput)) || 0);
    if (editingSup) {
      updateSupplier(editingSup.id, {
        name: supNameInput.trim(),
        contactPerson: supPersonInput.trim(),
        phone: normalizeBdPhone(supPhoneInput) || supPhoneInput.trim(),
        address: supAddrInput.trim(),
        materialSpecialty: supSpecInput.trim() || undefined,
        totalBilled: billed,
        totalPaid: paid,
        photoUrl: supPhotoInput || editingSup.photoUrl,
      });
      showToast(`${supNameInput.trim()} সাপ্লায়ার প্রোফাইল আপডেট হয়েছে।`);
    } else {
      const created = addSupplier({
        name: supNameInput.trim(),
        contactPerson: supPersonInput.trim(),
        phone: normalizeBdPhone(supPhoneInput) || supPhoneInput.trim(),
        address: supAddrInput.trim(),
        materialSpecialty: supSpecInput.trim() || undefined,
        photoUrl: supPhotoInput || LOGO_ICON_512,
        openingDue: billed,
        active: true,
        totalBilled: billed,
        totalPaid: paid,
        balanceDue: Math.max(0, billed - paid),
      });
      setRmSupplierId(created.id);
      setRmSupplierName(created.name);
      setSupSelId(created.id);
      showToast(`${created.name} সাপ্লায়ার প্রোফাইল সেভ হয়েছে।`);
    }
    setSupModalOpen(false);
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
      const selectedHaolat = colHaolatProfileId
        ? khataProfiles.find((p) => p.id === colHaolatProfileId)
        : undefined;
      const party = selectedHaolat?.name || colPartyName.trim() || 'হাওলাদ / নগদ ক্যাশ ইন';
      addDailyCashIn({
        profileId: selectedHaolat?.id,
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
    const extraDue = Math.max(0, Number(toEnDigits(rmExtraDueInput)) || 0);
    if (amt <= 0 && !(activePreset.actionType === 'raw_material' && rmMode === 'purchase' && extraDue > 0)) {
      return;
    }

    const cleanTitle = expTitle.trim() || activePreset.defaultTitle || activePreset.label;
    if (activePreset.suggestionBucket && expTitle.trim()) {
      addCustomSuggestion(activePreset.suggestionBucket, expTitle.trim());
    }
    const selProf = selKhataProfileId
      ? khataProfiles.find((p) => p.id === selKhataProfileId)
      : undefined;

    if (activePreset.actionType === 'raw_material') {
      const resolvedSupName =
        selectedRmSupplier?.name ?? (rmSupplierName.trim() || 'স্থানীয় সাপ্লায়ার');
      if (rmMode === 'payment') {
        if (amt <= 0) return;
        addRawMaterialPurchase({
          entryType: 'payment',
          supplierId: selectedRmSupplier?.id,
          supplierName: resolvedSupName,
          materialName: cleanTitle || 'বকেয়া / তাগাদা জমা',
          qtyKg: 0,
          ratePerKg: 0,
          previousDue: 0,
          totalCost: 0,
          paidAmount: amt,
          dueAmount: 0,
          paymentMethod: expMethod,
          bankName: expMethod === 'Bank' ? expBankName : undefined,
          date: khataDate,
          note: expNote.trim() || 'প্রতিদিন খাতা থেকে টাকা জমা',
        });
      } else {
        const kg = Math.max(0.01, Number(toEnDigits(rmKgInput)) || 1);
        const totalBill = amt + extraDue;
        addRawMaterialPurchase({
          entryType: 'purchase',
          supplierId: selectedRmSupplier?.id,
          materialName: cleanTitle,
          supplierName: resolvedSupName,
          qtyKg: kg,
          ratePerKg: Math.round((totalBill / kg) * 100) / 100,
          previousDue: 0,
          totalCost: totalBill,
          paidAmount: amt,
          dueAmount: extraDue,
          paymentMethod: expMethod,
          bankName: expMethod === 'Bank' ? expBankName : undefined,
          date: khataDate,
          note: expNote.trim() || 'প্রতিদিন খাতা থেকে ক্রয়',
        });
      }
      setRmExtraDueInput('0');
    } else if (activePreset.actionType === 'staff_payout') {
      if (!staffSelId || amt <= 0) return;
      recordStaffLedgerEntry({
        staffId: staffSelId,
        type: staffPayType,
        units: 1,
        amount: amt,
        date: khataDate,
        note: expNote.trim() || cleanTitle,
      });
    } else if (activePreset.actionType === 'supplier_pay') {
      if (!supSelId || amt <= 0) return;
      recordSupplierPayment(
        supSelId,
        amt,
        expNote.trim() || cleanTitle,
        expMethod,
        expMethod === 'Bank' ? expBankName : undefined,
        khataDate,
        cleanTitle
      );
    } else if (activePreset.actionType === 'loan_pay') {
      if (!loanSelId || amt <= 0) return;
      recordLoanPayment(
        loanSelId,
        amt,
        khataDate,
        expNote.trim() || cleanTitle,
        expMethod,
        expMethod === 'Bank' ? expBankName : undefined
      );
    } else if (activePreset.actionType === 'load_unload') {
      if (amt <= 0) return;
      const qty = Math.max(1, Number(toEnDigits(luQtyInput)) || 1);
      addLoadUnloadEntry({
        profileId: selProf?.id,
        mode: 'unload',
        partyName: selProf?.name || luParty.trim() || 'কারখানা গাড়ি',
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
      if (!drv || amt <= 0) return;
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
      if (amt <= 0) return;
      const cat: ExpenseCategory = activePreset.category ?? 'অন্যান্য';
      const subType =
        activePreset.actionType === 'machine_minor'
          ? expMachine
          : selProf?.name
            ? activePreset.subType
              ? `${activePreset.subType} — ${selProf.name}`
              : selProf.name
            : activePreset.subType;
      addExpense({
        profileId: selProf?.id,
        profileName: selProf?.name,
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
    if (activePreset.suggestionBucket && !selProf) {
      setExpTitle(activePreset.defaultTitle);
    }
    showToast(`${cleanTitle} (${formatBDT(amt || extraDue)}) সেভ এবং সব রিপোর্টে সিঙ্ক হয়েছে।`);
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
      deletableRawId?: string;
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
        const isPay = r.entryType === 'payment';
        outflows.push({
          id: `out-rm-${r.id}`,
          categoryLabel: isPay ? 'সাপ্লায়ার / পাওনাদার জমা' : 'র মেটেরিয়াল / পাউডার',
          title: isPay
            ? `${r.supplierName} — ${r.materialName}`
            : `${r.materialName} (${r.qtyKg} kg) — ${r.supplierName}`,
          method: r.paymentMethod,
          amount: r.paidAmount,
          note: r.note,
          deletableRawId: r.id,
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

  const haolatProfiles = useMemo(
    () => khataProfiles.filter((p) => p.group === 'haolat' && p.active !== false),
    [khataProfiles]
  );

  const presetProfiles = useMemo(() => {
    if (!activePreset.profileGroup) return [];
    return khataProfiles.filter((p) => p.group === activePreset.profileGroup && p.active !== false);
  }, [activePreset.profileGroup, khataProfiles]);

  const selectedHaolatParty = useMemo(
    () => haolatProfiles.find((p) => p.id === colHaolatProfileId),
    [colHaolatProfileId, haolatProfiles]
  );

  return (
    <div className="space-y-6">
      {/* Header + View Switcher + Date Selector + Print */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            প্রতিদিন খাতা — অল-ইন-ওয়ান দৈনিক এন্ট্রি (Daily Khata Hub)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            বাম পাশে মার্কেট কালেকশন/বাকি বিল ও ডান পাশে ফ্যাক্টরির সকল খরচ এক পেজে এন্ট্রি করুন; প্রতিটি খাতের আলাদা প্রোফাইল ভেতর থেকে সেভ করে সহজে ব্যবহার করুন
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('entry')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                viewMode === 'entry' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              দৈনিক এন্ট্রি
            </button>
            <button
              type="button"
              onClick={() => setViewMode('profiles')}
              className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 ${
                viewMode === 'profiles' ? 'bg-blue-900 text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              সব অপশনের প্রোফাইল ({suppliers.length + khataProfiles.length})
            </button>
          </div>

          <input
            type="date"
            value={khataDate}
            onChange={(e) => setKhataDate(e.target.value)}
            className="h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white font-mono font-semibold"
          />
          <button
            type="button"
            onClick={() => setStatementDirOpen(true)}
            className="h-10 px-3.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileText className="w-4 h-4" /> পার্টি স্টেটমেন্ট (PDF)
          </button>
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

      {/* INDIVIDUAL PROFILE MANAGER VIEW FOR ALL DAILY KHATA OPTIONS */}
      {viewMode === 'profiles' && (
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                সকল খাতের আলাদা প্রোফাইল ম্যানেজার (সাপ্লায়ার, ওয়ার্কশপ, CNC, শেপায়ার্ড, হাওলাদ ও অন্যান্য)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                এখানে প্রোফাইল সেভ করলে প্রতিদিন খাতার সামনে নাম সিলেক্ট বা স্ক্রল করেই দ্রুত এন্ট্রি করতে পারবেন
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                profileTab === 'suppliers'
                  ? openNewSupModal()
                  : openNewKhataProfileModal(profileTab)
              }
              className="h-9 px-3.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {profileTab === 'suppliers'
                ? 'নতুন সাপ্লায়ার প্রোফাইল'
                : 'নতুন প্রোফাইল যোগ করুন'}
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {PROFILE_GROUPS.map((g) => {
              const count =
                g.id === 'suppliers'
                  ? suppliers.length
                  : khataProfiles.filter((p) => p.group === g.id).length;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setProfileTab(g.id)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                    profileTab === g.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {g.label} ({count})
                </button>
              );
            })}
          </div>

          {profileTab === 'suppliers' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {suppliers.length === 0 ? (
                <p className="text-xs text-slate-500 col-span-full py-6 text-center">
                  কোনো সাপ্লায়ার প্রোফাইল নেই। "+ নতুন সাপ্লায়ার প্রোফাইল" বাটনে ক্লিক করে যোগ করুন।
                </p>
              ) : (
                suppliers.map((sup) => {
                  const netDiff = sup.totalBilled - sup.totalPaid;
                  return (
                    <div
                      key={sup.id}
                      className="border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs bg-white"
                    >
                      <div className="flex items-center gap-3">
                        <img
                          src={sup.photoUrl || LOGO_ICON_512}
                          alt={sup.name}
                          className="w-11 h-11 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="font-bold text-slate-900 block truncate">{sup.name}</span>
                          <span className="font-mono text-[11px] text-slate-500 block">
                            {sup.phone || sup.contactPerson || 'ফোন যুক্ত নেই'}
                          </span>
                          {sup.materialSpecialty && (
                            <span className="text-[10px] text-blue-800 block truncate">
                              {sup.materialSpecialty}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditSupModal(sup)}
                          className="p-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700"
                          title="এডিট"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 font-mono text-[11px]">
                        <div className="bg-slate-50 rounded-lg p-2">
                          <span className="text-[10px] text-slate-500 block">মোট বিল</span>
                          <strong>{formatBDT(sup.totalBilled)}</strong>
                        </div>
                        <div className="bg-emerald-50 rounded-lg p-2">
                          <span className="text-[10px] text-slate-500 block">মোট জমা</span>
                          <strong className="text-emerald-700">{formatBDT(sup.totalPaid)}</strong>
                        </div>
                        <div
                          className={`rounded-lg p-2 ${
                            netDiff > 0 ? 'bg-rose-50' : 'bg-emerald-50'
                          }`}
                        >
                          <span className="text-[10px] text-slate-600 block">
                            {netDiff < 0 ? 'অগ্রিম' : 'বাকি পাওনা'}
                          </span>
                          <strong className={netDiff > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                            {formatBDT(Math.abs(netDiff))}
                          </strong>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setViewMode('entry');
                            setActivePresetId('supplier_tagada');
                            setSupSelId(sup.id);
                          }}
                          className="h-8 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg text-[11px]"
                        >
                          টাকা জমা / এন্ট্রি
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setStatementTarget({ kind: 'supplier', supplierId: sup.id })
                          }
                          className="h-8 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg text-[11px] inline-flex items-center justify-center gap-1"
                        >
                          <Printer className="w-3 h-3" /> স্টেটমেন্ট PDF
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {khataProfiles.filter((p) => p.group === profileTab).length === 0 ? (
                <p className="text-xs text-slate-500 col-span-full py-6 text-center">
                  এই ক্যাটাগরিতে এখনো কোনো প্রোফাইল নেই। উপরের "+ নতুন প্রোফাইল যোগ করুন" বাটনে ক্লিক করুন।
                </p>
              ) : (
                khataProfiles
                  .filter((p) => p.group === profileTab)
                  .map((prof) => {
                    const stats = khataProfileExpenseTotals.get(prof.id) ?? { count: 0, total: 0 };
                    const hStats = prof.group === 'haolat' ? haolatSummaryById.get(prof.id) : undefined;
                    return (
                      <div
                        key={prof.id}
                        className="border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs bg-white"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={prof.photoUrl || LOGO_ICON_512}
                            alt={prof.name}
                            className="w-10 h-10 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="font-bold text-slate-900 block truncate">
                              {prof.name}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 block">
                              {prof.phone || prof.address || 'মোবাইল/ঠিকানা নেই'}
                            </span>
                            {prof.specialty && (
                              <span className="text-[10px] text-blue-800 block truncate">
                                {prof.specialty}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditKhataProfileModal(prof)}
                              className="p-1.5 border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-700"
                              title="এডিট"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDel({
                                    type: 'khata_profile',
                                    id: prof.id,
                                    label: prof.name,
                                  })
                                }
                                className="p-1.5 border border-rose-200 rounded-lg text-rose-700 hover:bg-rose-50"
                                title="ডিলিট"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {hStats ? (
                          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 font-mono text-[11px]">
                            <div className="bg-emerald-50 rounded-lg p-1.5">
                              <span className="text-[10px] text-slate-500 block">নেয়া/জমা</span>
                              <strong className="text-emerald-700">{formatBDT(hStats.taken)}</strong>
                            </div>
                            <div className="bg-blue-50 rounded-lg p-1.5">
                              <span className="text-[10px] text-slate-500 block">পরিশোধ</span>
                              <strong className="text-blue-800">{formatBDT(hStats.repaid)}</strong>
                            </div>
                            <div className="bg-rose-50 rounded-lg p-1.5">
                              <span className="text-[10px] text-slate-600 block">অবশিষ্ট</span>
                              <strong className="text-rose-700">{formatBDT(hStats.net)}</strong>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 font-mono text-[11px]">
                            <span className="text-slate-600">
                              লেনদেন: <strong>{stats.count} বার</strong>
                            </span>
                            <span className="text-slate-900 font-bold">
                              মোট: {formatBDT(stats.total)}
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setStatementTarget({ kind: 'khata_profile', profileId: prof.id })
                          }
                          className="w-full h-8 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg text-[11px] inline-flex items-center justify-center gap-1.5"
                        >
                          <Printer className="w-3 h-3" /> লেনদেন স্টেটমেন্ট PDF / প্রিন্ট
                        </button>
                      </div>
                    );
                  })
              )}
            </div>
          )}
        </div>
      )}

      {/* Two-Column Input Forms */}
      {viewMode === 'entry' && (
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
                      <div className="p-2.5 bg-emerald-50/60 border border-emerald-200 rounded-lg flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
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
                        <button
                          type="button"
                          onClick={() =>
                            setStatementTarget({
                              kind: 'customer',
                              customerId: selectedBakiCustomer.id,
                            })
                          }
                          className="px-2 py-1 rounded bg-blue-900 hover:bg-blue-950 text-white font-sans text-[10px] font-semibold inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" /> স্টেটমেন্ট PDF
                        </button>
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
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-semibold text-slate-700">
                    হাওলাদ পার্টি প্রোফাইল নির্বাচন করুন
                  </label>
                  <button
                    type="button"
                    onClick={() => openNewKhataProfileModal('haolat')}
                    className="px-2 py-1 rounded bg-emerald-700 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> নতুন হাওলাদ প্রোফাইল
                  </button>
                </div>

                {haolatProfiles.length > 0 && (
                  <>
                    <div className="flex gap-1.5 overflow-x-auto pb-1">
                      {haolatProfiles.map((hp) => (
                        <button
                          key={hp.id}
                          type="button"
                          onClick={() => {
                            setColHaolatProfileId(hp.id);
                            setColPartyName(hp.name);
                          }}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                            colHaolatProfileId === hp.id
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {hp.name}
                        </button>
                      ))}
                    </div>
                    <select
                      value={colHaolatProfileId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setColHaolatProfileId(val);
                        const found = haolatProfiles.find((p) => p.id === val);
                        if (found) setColPartyName(found.name);
                        else setColPartyName('');
                      }}
                      className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                    >
                      <option value="">-- প্রোফাইল থেকে বেছে নিন (অথবা নিচে লিখুন) --</option>
                      {haolatProfiles.map((hp) => {
                        const hs = haolatSummaryById.get(hp.id);
                        return (
                          <option key={hp.id} value={hp.id}>
                            {hp.name}
                            {hp.phone ? ` (${hp.phone})` : ''} — ব্যালেন্স:{' '}
                            {formatBDT(hs?.net ?? 0)}
                          </option>
                        );
                      })}
                    </select>
                  </>
                )}

                {selectedHaolatParty && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-emerald-950">
                    <span>
                      নেয়া: <strong>{formatBDT(haolatSummaryById.get(selectedHaolatParty.id)?.taken ?? 0)}</strong> ·
                      পরিশোধ: <strong>{formatBDT(haolatSummaryById.get(selectedHaolatParty.id)?.repaid ?? 0)}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <span>
                        অবশিষ্ট: <strong>{formatBDT(haolatSummaryById.get(selectedHaolatParty.id)?.net ?? 0)}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setStatementTarget({
                            kind: 'khata_profile',
                            profileId: selectedHaolatParty.id,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-sans text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> PDF
                      </button>
                    </div>
                  </div>
                )}

                <input
                  required
                  placeholder="যার কাছ থেকে হাওলাদ বা ক্যাশ-ইন নেয়া হলো"
                  value={colPartyName}
                  onChange={(e) => {
                    setColPartyName(e.target.value);
                    setColHaolatProfileId('');
                  }}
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
            {/* Saved Individual Profile Picker for any Profile-Backed Expense Preset */}
            {activePreset.profileGroup && (
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-slate-700">
                    সেভ করা প্রোফাইল থেকে বেছে নিন ({presetProfiles.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    {selKhataProfileId && (
                      <button
                        type="button"
                        onClick={() =>
                          setStatementTarget({
                            kind: 'khata_profile',
                            profileId: selKhataProfileId,
                          })
                        }
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> স্টেটমেন্ট PDF
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openNewKhataProfileModal(activePreset.profileGroup!)}
                      className="px-2 py-1 rounded bg-blue-900 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> প্রোফাইল সেভ
                    </button>
                  </div>
                </div>
                {presetProfiles.length > 0 ? (
                  <>
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                      {presetProfiles.map((prof) => (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => {
                            setSelKhataProfileId(prof.id);
                            if (activePreset.actionType === 'load_unload') {
                              setLuParty(prof.name);
                            } else {
                              setExpTitle(prof.name);
                            }
                            if (prof.defaultAmount) {
                              setExpAmountInput(String(prof.defaultAmount));
                            }
                          }}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                            selKhataProfileId === prof.id
                              ? 'bg-blue-900 text-white border-blue-900'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {prof.name}
                        </button>
                      ))}
                    </div>
                    <select
                      value={selKhataProfileId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setSelKhataProfileId(pid);
                        const found = presetProfiles.find((p) => p.id === pid);
                        if (found) {
                          if (activePreset.actionType === 'load_unload') {
                            setLuParty(found.name);
                          } else {
                            setExpTitle(found.name);
                          }
                          if (found.defaultAmount) {
                            setExpAmountInput(String(found.defaultAmount));
                          }
                        }
                      }}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                    >
                      <option value="">-- প্রোফাইল থেকে নাম সিলেক্ট করুন --</option>
                      {presetProfiles.map((prof) => (
                        <option key={prof.id} value={prof.id}>
                          {prof.name}
                          {prof.phone ? ` (${prof.phone})` : ''}
                          {prof.defaultAmount ? ` — ${formatBDT(prof.defaultAmount)}` : ''}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    ভেতরে প্রোফাইল সেভ করে রাখলে পরবর্তীতে এক ক্লিকেই নাম ও তথ্য বসে যাবে।
                  </p>
                )}

                {activePreset.id === 'haolat_pay' && selKhataProfileId && (
                  <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg flex justify-between font-mono text-[11px] text-rose-900">
                    <span>বর্তমান হাওলাদ পাওনা:</span>
                    <strong>
                      {formatBDT(haolatSummaryById.get(selKhataProfileId)?.net ?? 0)}
                    </strong>
                  </div>
                )}
              </div>
            )}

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
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/70 rounded-lg text-[11px]">
                    <button
                      type="button"
                      onClick={() => setRmMode('purchase')}
                      className={`px-2.5 py-1 rounded-md font-semibold ${
                        rmMode === 'purchase' ? 'bg-blue-900 text-white' : 'text-slate-700'
                      }`}
                    >
                      কাঁচামাল ক্রয়
                    </button>
                    <button
                      type="button"
                      onClick={() => setRmMode('payment')}
                      className={`px-2.5 py-1 rounded-md font-semibold ${
                        rmMode === 'payment' ? 'bg-emerald-700 text-white' : 'text-slate-700'
                      }`}
                    >
                      শুধু টাকা জমা (০ কেজি)
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={openNewSupModal}
                    className="px-2 py-1 rounded bg-blue-900 text-white text-[10px] font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" /> নতুন সাপ্লায়ার
                  </button>
                </div>

                {suppliers.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {suppliers.map((sup) => (
                      <button
                        key={sup.id}
                        type="button"
                        onClick={() => {
                          setRmSupplierId(sup.id);
                          setRmSupplierName(sup.name);
                        }}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                          rmSupplierId === sup.id
                            ? 'bg-blue-900 text-white border-blue-900'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {sup.name} ({formatBDT(sup.balanceDue)})
                      </button>
                    ))}
                  </div>
                )}

                <select
                  value={rmSupplierId}
                  onChange={(e) => {
                    setRmSupplierId(e.target.value);
                    const found = suppliers.find((s) => s.id === e.target.value);
                    if (found) setRmSupplierName(found.name);
                  }}
                  className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — বর্তমান বাকি: {formatBDT(s.balanceDue)}
                    </option>
                  ))}
                  <option value="__custom__">+ নতুন সাপ্লায়ার নাম লিখুন</option>
                </select>

                {rmSupplierId === '__custom__' && (
                  <input
                    required
                    placeholder="নতুন সাপ্লায়ার / পার্টির নাম (অটো প্রোফাইল হবে)"
                    value={rmSupplierName}
                    onChange={(e) => setRmSupplierName(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white"
                  />
                )}

                {selectedRmSupplier && (
                  <div className="p-2 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="text-slate-600">
                      মোট বাকি: <strong className="text-rose-700">{formatBDT(selectedRmSupplier.balanceDue)}</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-700 font-bold">
                        জমার পর বাকি:{' '}
                        {formatBDT(
                          Math.max(
                            0,
                            selectedRmSupplier.totalBilled +
                              (rmMode === 'purchase'
                                ? (Number(toEnDigits(expAmountInput)) || 0) +
                                  (Number(toEnDigits(rmExtraDueInput)) || 0)
                                : 0) -
                              (selectedRmSupplier.totalPaid +
                                (Number(toEnDigits(expAmountInput)) || 0))
                          )
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setStatementTarget({
                            kind: 'supplier',
                            supplierId: selectedRmSupplier.id,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-sans text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> PDF
                      </button>
                    </div>
                  </div>
                )}

                {rmMode === 'purchase' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-0.5">পরিমাণ (কেজি)</span>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        placeholder="পরিমাণ (কেজি)"
                        value={rmKgInput}
                        onChange={(e) => setRmKgInput(e.target.value)}
                        className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono bg-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-0.5">বাকি থাকলে (৳)</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={rmExtraDueInput}
                        onChange={(e) => setRmExtraDueInput(e.target.value)}
                        className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono bg-white"
                      />
                    </div>
                  </div>
                )}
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
              <div className="space-y-2">
                {suppliers.length > 0 && (
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                    {suppliers.map((sup) => (
                      <button
                        key={sup.id}
                        type="button"
                        onClick={() => setSupSelId(sup.id)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                          supSelId === sup.id
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {sup.name} ({formatBDT(sup.balanceDue)})
                      </button>
                    ))}
                  </div>
                )}
                <select
                  value={supSelId}
                  onChange={(e) => setSupSelId(e.target.value)}
                  className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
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
                {selectedTagadaSupplier && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-emerald-950">
                    <span>বাকি: {formatBDT(selectedTagadaSupplier.balanceDue)}</span>
                    <div className="flex items-center gap-2">
                      <span>
                        জমার পর বাকি:{' '}
                        <strong>
                          {formatBDT(
                            Math.max(
                              0,
                              selectedTagadaSupplier.totalBilled -
                                (selectedTagadaSupplier.totalPaid +
                                  (Number(toEnDigits(expAmountInput)) || 0))
                            )
                          )}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setStatementTarget({
                            kind: 'supplier',
                            supplierId: selectedTagadaSupplier.id,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-sans text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> PDF
                      </button>
                    </div>
                  </div>
                )}
              </div>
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
                    <div className="flex items-center gap-2">
                      <span>
                        জমার তারিখ: <strong>{selectedLoan.nextInstallmentDate || khataDate}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setStatementTarget({
                            kind: 'bank_loan',
                            loanId: selectedLoan.id,
                          })
                        }
                        className="px-2 py-0.5 rounded bg-blue-900 hover:bg-blue-950 text-white font-sans text-[10px] font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> PDF
                      </button>
                    </div>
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
                <label className="text-[11px] text-slate-600 block mb-1">
                  {activePreset.actionType === 'raw_material'
                    ? rmMode === 'payment'
                      ? 'আজকে টাকা জমা (৳)'
                      : 'আজকে নগদ/ব্যাংক জমা (৳)'
                    : 'টাকার পরিমাণ (৳)'}
                </label>
                <input
                  type="number"
                  required={!(activePreset.actionType === 'raw_material' && rmMode === 'purchase')}
                  min={activePreset.actionType === 'raw_material' && rmMode === 'purchase' ? 0 : 1}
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
      )}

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
                      {canDelete && (o.deletableExpenseId || o.deletableRawId) && (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDel({
                              type: o.deletableRawId ? 'raw_material' : 'expense',
                              id: (o.deletableRawId || o.deletableExpenseId)!,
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
            : confirmDel?.type === 'khata_profile'
              ? 'প্রোফাইল মুছবেন?'
              : confirmDel?.type === 'raw_material'
                ? 'কাঁচামাল / সাপ্লায়ার জমা এন্ট্রি মুছবেন?'
                : 'দৈনিক খরচের এন্ট্রি মুছবেন?'
        }
        message={
          confirmDel?.type === 'khata_profile'
            ? 'এই সেভ করা প্রোফাইলটি তালিকা থেকে মুছে যাবে (আগের হিসাব ঠিক থাকবে)।'
            : 'ডিলিট করলে এই এন্ট্রি হিসাব থেকে বাদ যাবে এবং রিকভারি আর্কাইভে জমা থাকবে।'
        }
        detail={confirmDel?.label}
        confirmLabel="হ্যাঁ, ডিলিট করুন"
        tone="danger"
        onConfirm={() => {
          if (confirmDel) {
            if (confirmDel.type === 'khata_profile') {
              deleteKhataProfile(confirmDel.id);
              showToast(`${confirmDel.label} প্রোফাইল মুছে ফেলা হয়েছে।`);
            } else {
              archiveAndDeleteRecord(confirmDel.type, confirmDel.id);
            }
          }
          setConfirmDel(null);
        }}
        onCancel={() => setConfirmDel(null)}
      />

      {/* Add / Edit Individual Khata Profile Modal */}
      {kpModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          onClick={() => setKpModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-5 space-y-3 my-auto text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                {editingKp ? 'প্রোফাইল এডিট করুন' : 'নতুন খাতা প্রোফাইল সেভ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setKpModalOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveKhataProfileModal} className="space-y-2.5">
              <div>
                <span className="text-[10px] text-slate-500 block mb-1">ক্যাটাগরি</span>
                <select
                  value={kpGroupInput}
                  onChange={(e) => setKpGroupInput(e.target.value as KhataProfileGroup)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  {PROFILE_GROUPS.filter((g) => g.id !== 'suppliers').map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                required
                placeholder="নাম / প্রতিষ্ঠানের নাম *"
                value={kpNameInput}
                onChange={(e) => setKpNameInput(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg font-semibold"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="মোবাইল নাম্বার"
                  value={kpPhoneInput}
                  onChange={(e) => setKpPhoneInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="ডিফল্ট টাকা/রেট (৳)"
                  value={kpDefaultAmtInput}
                  onChange={(e) => setKpDefaultAmtInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <input
                placeholder="কাজের ধরন / স্পেশালিটি (ঐচ্ছিক)"
                value={kpSpecInput}
                onChange={(e) => setKpSpecInput(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="ঠিকানা (ঐচ্ছিক)"
                  value={kpAddrInput}
                  onChange={(e) => setKpAddrInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                {kpGroupInput === 'haolat' && (
                  <input
                    type="number"
                    min={0}
                    placeholder="পূর্বের ব্যালেন্স (৳)"
                    value={kpOpeningBalInput}
                    onChange={(e) => setKpOpeningBalInput(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                )}
              </div>
              <input
                placeholder="নোট (ঐচ্ছিক)"
                value={kpNoteInput}
                onChange={(e) => setKpNoteInput(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <label className="h-9 px-3 border border-slate-300 rounded-lg inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                <Camera className="w-3.5 h-3.5" /> ছবি আপলোড (ঐচ্ছিক)
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setKpPhotoInput(await compressPhoto(file));
                    } catch {
                      // ignore
                    }
                  }}
                  className="hidden"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setKpModalOpen(false)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                >
                  প্রোফাইল সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Add / Edit Modal */}
      {supModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          onClick={() => setSupModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-5 space-y-3 my-auto text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                {editingSup ? 'সাপ্লায়ার প্রোফাইল এডিট' : 'নতুন সাপ্লায়ার প্রোফাইল'}
              </h3>
              <button
                type="button"
                onClick={() => setSupModalOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSupModal} className="space-y-2.5">
              <input
                required
                placeholder="সাপ্লায়ার / প্রতিষ্ঠানের নাম *"
                value={supNameInput}
                onChange={(e) => setSupNameInput(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg font-semibold"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="দায়িত্বপ্রাপ্ত ব্যক্তি"
                  value={supPersonInput}
                  onChange={(e) => setSupPersonInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  placeholder="মোবাইল নাম্বার"
                  value={supPhoneInput}
                  onChange={(e) => setSupPhoneInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="ঠিকানা"
                  value={supAddrInput}
                  onChange={(e) => setSupAddrInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  placeholder="কাঁচামাল / পাউডার ধরন"
                  value={supSpecInput}
                  onChange={(e) => setSupSpecInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block mb-0.5">মোট বিল / বাকি (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={supBilledInput}
                    onChange={(e) => setSupBilledInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block mb-0.5">মোট জমা (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={supPaidInput}
                    onChange={(e) => setSupPaidInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <label className="h-9 px-3 border border-slate-300 rounded-lg inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                <Camera className="w-3.5 h-3.5" /> ছবি আপলোড
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setSupPhotoInput(await compressPhoto(file));
                    } catch {
                      // ignore
                    }
                  }}
                  className="hidden"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSupModalOpen(false)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                >
                  সাপ্লায়ার প্রোফাইল সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PartyStatementDirectoryModal
        open={statementDirOpen}
        onClose={() => setStatementDirOpen(false)}
        onSelectParty={(t) => setStatementTarget(t)}
      />

      <PartyStatementModal
        target={statementTarget}
        onClose={() => setStatementTarget(null)}
      />
    </div>
  );
};
