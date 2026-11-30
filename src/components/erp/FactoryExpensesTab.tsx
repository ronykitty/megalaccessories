import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Cog,
  Edit3,
  Eye,
  EyeOff,
  Factory,
  KeyRound,
  Landmark,
  PackageOpen,
  Plus,
  Printer,
  Trash2,
  Truck,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  BD_BANKS,
  LOAD_UNLOAD_MATERIALS,
  LOGO_ICON_512,
} from '../../data/seedData';
import type {
  BankLoan,
  CustomSuggestionBucket,
  ExpenseCategory,
  KhataProfile,
  KhataProfileGroup,
  PaymentMethod,
  Supplier,
  VanDeliveryLog,
  VanDriver,
} from '../../types';
import {
  compressPhoto,
  formatBDT,
  formatDateTime,
  getThursdayWeekInfo,
  normalizeBdPhone,
  toEnDigits,
  todayBdDate,
  type ThursdayWeekInfo,
} from '../../utils/format';
import { ConfirmModal } from './ConfirmModal';
import { PartyStatementModal, type PartyStatementTarget } from './PartyStatementModal';

interface DriverPortalCred {
  workerType: 'staff' | 'van_driver';
  workerId: string;
  userId: string;
  name: string;
  active: boolean;
  updatedAt: string;
}

const PROFILE_GROUP_LABELS: Record<KhataProfileGroup, string> = {
  workshop: 'ওয়ার্কশপ প্রোফাইল',
  cnc: 'CNC পার্টি প্রোফাইল',
  shaper: 'শেপায়ার্ড প্রোফাইল',
  dice_machine: 'ডাইশ ও মেশিন প্রোফাইল',
  haolat: 'হাওলাদ পার্টি প্রোফাইল',
  load_unload: 'লোড/আনলোড ট্রান্সপোর্ট প্রোফাইল',
  license_vat: 'লাইসেন্স / টিন / ভ্যাট প্রোফাইল',
  utility_bill: 'বিদ্যুৎ / ওয়াশা / ভাড়া প্রোফাইল',
  general_party: 'অন্যান্য / বসের পার্টি প্রোফাইল',
};

export const FactoryExpensesTab: React.FC = () => {
  const {
    rawMaterials,
    suppliers,
    khataProfiles,
    vanDrivers,
    vanLogs,
    loadUnloadLogs,
    expenses,
    bankLoans,
    staffMembers,
    customSuggestions,
    authUser,
    authToken,
    addRawMaterialPurchase,
    addSupplier,
    updateSupplier,
    addKhataProfile,
    addVanDriver,
    updateVanDriver,
    recordVanDelivery,
    updateVanDeliveryLog,
    addLoadUnloadEntry,
    addExpense,
    addBankLoan,
    updateBankLoan,
    recordLoanPayment,
    addCustomSuggestion,
    removeCustomSuggestion,
    archiveAndDeleteRecord,
  } = useStore();

  const canManageWorkerAuth =
    authUser?.role === 'super_admin' ||
    authUser?.role === 'manager' ||
    Boolean(authUser?.permissions?.canManageUsers);

  const canDelete =
    authUser?.role === 'super_admin' ||
    authUser?.role === 'manager' ||
    Boolean(authUser?.permissions?.canDelete);

  const [subTab, setSubTab] = useState<
    'raw' | 'load_unload' | 'workshop' | 'dice_machine' | 'van' | 'monthly' | 'boss'
  >('raw');
  const [feedback, setFeedback] = useState('');
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'delete' | 'weekly_clear';
    entityType?: 'raw_material' | 'load_unload' | 'expense' | 'van_log';
    id?: string;
    drv?: VanDriver;
    unpaid?: number;
    title: string;
    message: string;
    detail?: string;
    confirmLabel: string;
    tone?: 'danger' | 'warning';
  } | null>(null);
  const [statementTarget, setStatementTarget] = useState<PartyStatementTarget | null>(null);

  // 1. Raw Material & Supplier Profile State
  const [rawEntryMode, setRawEntryMode] = useState<'purchase' | 'payment'>('purchase');
  const [matSupplierId, setMatSupplierId] = useState<string>(() => suppliers[0]?.id ?? '__custom__');
  const [selSupFilter, setSelSupFilter] = useState<string>('all');
  const [matName, setMatName] = useState('ভার্জিন পিপি দানা (PP Granules)');
  const [matSup, setMatSup] = useState('');
  const [matKgInput, setMatKgInput] = useState('100');
  const [matRateInput, setMatRateInput] = useState('160');
  const [matPrevDueInput, setMatPrevDueInput] = useState('0');
  const [matPaidInput, setMatPaidInput] = useState('');
  const [matMethod, setMatMethod] = useState<PaymentMethod>('Cash');
  const [matBankName, setMatBankName] = useState(BD_BANKS[0]);
  const [matSenderNum, setMatSenderNum] = useState('');
  const [matTrxId, setMatTrxId] = useState('');
  const [matDate, setMatDate] = useState(() => todayBdDate());
  const [matNote, setMatNote] = useState('');

  // Supplier Add / Edit Profile Modal State
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [supNameInput, setSupNameInput] = useState('');
  const [supContactInput, setSupContactInput] = useState('');
  const [supPhoneInput, setSupPhoneInput] = useState('');
  const [supAddrInput, setSupAddrInput] = useState('');
  const [supSpecInput, setSupSpecInput] = useState('');
  const [supBilledInput, setSupBilledInput] = useState('0');
  const [supPaidAmtInput, setSupPaidAmtInput] = useState('0');
  const [supPhotoInput, setSupPhotoInput] = useState('');
  const [supActiveInput, setSupActiveInput] = useState(true);

  // Quick Khata Profile Creator Modal / Inline State
  const [selectedProfileByGroup, setSelectedProfileByGroup] = useState<Record<string, string>>({});
  const [quickProfileGroup, setQuickProfileGroup] = useState<KhataProfileGroup | null>(null);
  const [qpName, setQpName] = useState('');
  const [qpPhone, setQpPhone] = useState('');
  const [qpAddr, setQpAddr] = useState('');
  const [qpSpec, setQpSpec] = useState('');
  const [qpDefaultAmt, setQpDefaultAmt] = useState('');

  // 2. Load / Unload Labor State
  const [luMode, setLuMode] = useState<'load' | 'unload'>('unload');
  const [luParty, setLuParty] = useState('');
  const [luMatPreset, setLuMatPreset] = useState<string>(LOAD_UNLOAD_MATERIALS[0]);
  const [luCustomMat, setLuCustomMat] = useState('');
  const [luQtyInput, setLuQtyInput] = useState('');
  const [luRateInput, setLuRateInput] = useState('5');
  const [luMethod, setLuMethod] = useState<PaymentMethod>('Cash');
  const [luBankName, setLuBankName] = useState(BD_BANKS[0]);
  const [luStaffIds, setLuStaffIds] = useState<string[]>([]);
  const [luManualHelpers, setLuManualHelpers] = useState('');
  const [luDate, setLuDate] = useState(() => todayBdDate());
  const [luNote, setLuNote] = useState('');

  // 3 & 4 & 6 & 7. Expenses State (Workshop / Dice-CNC-Shaper / Monthly / License-VAT / Boss)
  const [wsShopName, setWsShopName] = useState('');
  const [dmMode, setDmMode] = useState<'cnc' | 'shaper' | 'dice_machine'>('cnc');
  const [dmWorkName, setDmWorkName] = useState('');
  const [expCat, setExpCat] = useState<ExpenseCategory>('বিদ্যুৎ বিল');
  const [expTitle, setExpTitle] = useState('');
  const [expAmountInput, setExpAmountInput] = useState('');
  const [expPayMethod, setExpPayMethod] = useState<PaymentMethod>('Cash');
  const [expBankName, setExpBankName] = useState(BD_BANKS[0]);
  const [expDate, setExpDate] = useState(() => todayBdDate());
  const [expNote, setExpNote] = useState('');

  // License, Yearly TIN & Monthly VAT State
  const [licTitle, setLicTitle] = useState('ট্রেড লাইসেন্স ইয়ারলি রিনিউ ফি');
  const [licAmountInput, setLicAmountInput] = useState('');
  const [licDate, setLicDate] = useState(() => todayBdDate());
  const [licMethod, setLicMethod] = useState<PaymentMethod>('Cash');
  const [licBankName, setLicBankName] = useState(BD_BANKS[0]);
  const [licNote, setLicNote] = useState('');

  // 5. Van Driver Delivery & Per-Product Rate State
  const [selDriverId, setSelDriverId] = useState(vanDrivers[0]?.id ?? '');
  const [vanEntryType, setVanEntryType] = useState<'delivery' | 'advance'>('delivery');
  const [vanDate, setVanDate] = useState(() => todayBdDate());
  const [vanDoubleInput, setVanDoubleInput] = useState('');
  const [vanSingleInput, setVanSingleInput] = useState('');
  const [van7InchInput, setVan7InchInput] = useState('');
  const [van4InchInput, setVan4InchInput] = useState('');
  const [vanOtherName, setVanOtherName] = useState('');
  const [vanOtherQtyInput, setVanOtherQtyInput] = useState('');
  const [vanOtherRateInput, setVanOtherRateInput] = useState('');
  const [vanCourierLoc, setVanCourierLoc] = useState('');
  const [vanPaidInput, setVanPaidInput] = useState('');
  const [vanNote, setVanNote] = useState('');

  // Edit Van Driver Profile & Rates
  const [editingDriver, setEditingDriver] = useState<VanDriver | null>(null);
  const [drvNameInput, setDrvNameInput] = useState('');
  const [drvPhoneInput, setDrvPhoneInput] = useState('');
  const [drvAddressInput, setDrvAddressInput] = useState('');
  const [drvActiveInput, setDrvActiveInput] = useState(true);
  const [drvPhotoInput, setDrvPhotoInput] = useState('');
  const [drvDoubleRate, setDrvDoubleRate] = useState('');
  const [drvSingleRate, setDrvSingleRate] = useState('');
  const [drv7Rate, setDrv7Rate] = useState('');
  const [drv4Rate, setDrv4Rate] = useState('');

  // Add Van Driver
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');
  const [newDriverRateInput, setNewDriverRateInput] = useState('2.5');
  const [newDriverPhoto, setNewDriverPhoto] = useState('');

  // Bank Loan Payment & Installment Setup State
  const [loanPayDrafts, setLoanPayDrafts] = useState<
    Record<string, { amount: string; date: string; method: 'Bank' | 'Cash'; note: string }>
  >({});
  const [editingLoan, setEditingLoan] = useState<BankLoan | null>(null);
  const [editLoanAccountNo, setEditLoanAccountNo] = useState('');
  const [editLoanTotal, setEditLoanTotal] = useState('');
  const [editLoanPaidAmt, setEditLoanPaidAmt] = useState('');
  const [editLoanEmi, setEditLoanEmi] = useState('');
  const [editLoanPaidInst, setEditLoanPaidInst] = useState('');
  const [editLoanRemInst, setEditLoanRemInst] = useState('');
  const [editLoanNextDate, setEditLoanNextDate] = useState('');
  const [editLoanNote, setEditLoanNote] = useState('');
  const [newBankName, setNewBankName] = useState('');
  const [newLoanTotal, setNewLoanTotal] = useState('');
  const [newLoanEmi, setNewLoanEmi] = useState('');
  const [newLoanInstCount, setNewLoanInstCount] = useState('');
  const [newLoanNextDate, setNewLoanNextDate] = useState('');

  // Thursday Weekly Cycle & Van Driver Portal Login State
  const currentWeekInfo = useMemo(() => getThursdayWeekInfo(todayBdDate()), []);
  const [vanWeekFilter, setVanWeekFilter] = useState<string>('all');
  const [vanDriverFilter, setVanDriverFilter] = useState<string>('all');
  const [driverAccounts, setDriverAccounts] = useState<Map<string, DriverPortalCred>>(new Map());
  const [credModalDriver, setCredModalDriver] = useState<VanDriver | null>(null);
  const [drvCredUserId, setDrvCredUserId] = useState('');
  const [drvCredPassword, setDrvCredPassword] = useState('');
  const [drvCredActive, setDrvCredActive] = useState(true);
  const [drvCredShowPass, setDrvCredShowPass] = useState(false);
  const [drvCredSaving, setDrvCredSaving] = useState(false);
  const [drvCredError, setDrvCredError] = useState('');
  const [editingVanLog, setEditingVanLog] = useState<VanDeliveryLog | null>(null);
  const [editVanPaidInput, setEditVanPaidInput] = useState('');
  const [editVanDateInput, setEditVanDateInput] = useState('');
  const [editVanCourierInput, setEditVanCourierInput] = useState('');
  const [editVanNoteInput, setEditVanNoteInput] = useState('');

  const loadDriverAccounts = useCallback(async () => {
    if (!canManageWorkerAuth || !authToken) return;
    try {
      const res = await fetch('/api/worker/accounts', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { accounts?: DriverPortalCred[] };
      const map = new Map<string, DriverPortalCred>();
      (data.accounts ?? [])
        .filter((a) => a.workerType === 'van_driver')
        .forEach((a) => map.set(a.workerId, a));
      setDriverAccounts(map);
    } catch {
      // ignore offline
    }
  }, [authToken, canManageWorkerAuth]);

  useEffect(() => {
    loadDriverAccounts();
  }, [loadDriverAccounts]);

  useEffect(() => {
    if (vanDrivers.length > 0 && !vanDrivers.some((d) => d.id === selDriverId)) {
      setSelDriverId(vanDrivers[0].id);
    }
  }, [vanDrivers, selDriverId]);

  useEffect(() => {
    if (
      matSupplierId !== '__custom__' &&
      suppliers.length > 0 &&
      !suppliers.some((s) => s.id === matSupplierId)
    ) {
      setMatSupplierId(suppliers[0].id);
    }
  }, [suppliers, matSupplierId]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3200);
  };

  const selectedSupplier = useMemo(
    () => (matSupplierId !== '__custom__' ? suppliers.find((s) => s.id === matSupplierId) : undefined),
    [matSupplierId, suppliers]
  );

  const filteredRawMaterials = useMemo(() => {
    if (selSupFilter === 'all') return rawMaterials;
    const filterSup = suppliers.find((s) => s.id === selSupFilter);
    const filterName = (filterSup?.name || '').trim().toLowerCase();
    return rawMaterials.filter(
      (r) =>
        r.supplierId === selSupFilter ||
        (filterName && (r.supplierName || '').trim().toLowerCase() === filterName)
    );
  }, [rawMaterials, selSupFilter, suppliers]);

  const rawFilteredTotals = useMemo(() => {
    const billed = filteredRawMaterials.reduce(
      (s, r) => s + (r.entryType === 'payment' ? 0 : Math.max(0, r.totalCost)),
      0
    );
    const paid = filteredRawMaterials.reduce((s, r) => s + Math.max(0, r.paidAmount), 0);
    return {
      billed,
      paid,
      due: Math.max(0, billed - paid),
      advance: Math.max(0, paid - billed),
    };
  }, [filteredRawMaterials]);

  const openAddSupplierModal = () => {
    setEditingSupplier(null);
    setSupNameInput('');
    setSupContactInput('');
    setSupPhoneInput('');
    setSupAddrInput('');
    setSupSpecInput('ভার্জিন পিপি দানা / পাউডার');
    setSupBilledInput('0');
    setSupPaidAmtInput('0');
    setSupPhotoInput('');
    setSupActiveInput(true);
    setSupModalOpen(true);
  };

  const openEditSupplierModal = (sup: Supplier) => {
    setEditingSupplier(sup);
    setSupNameInput(sup.name);
    setSupContactInput(sup.contactPerson || '');
    setSupPhoneInput(sup.phone || '');
    setSupAddrInput(sup.address || '');
    setSupSpecInput(sup.materialSpecialty || '');
    setSupBilledInput(String(sup.totalBilled || 0));
    setSupPaidAmtInput(String(sup.totalPaid || 0));
    setSupPhotoInput(sup.photoUrl || '');
    setSupActiveInput(sup.active ?? true);
    setSupModalOpen(true);
  };

  const handleSaveSupplierProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supNameInput.trim()) return;
    const billedNum = Math.max(0, Number(toEnDigits(supBilledInput)) || 0);
    const paidNum = Math.max(0, Number(toEnDigits(supPaidAmtInput)) || 0);
    if (editingSupplier) {
      updateSupplier(editingSupplier.id, {
        name: supNameInput.trim(),
        contactPerson: supContactInput.trim(),
        phone: normalizeBdPhone(supPhoneInput) || supPhoneInput.trim(),
        address: supAddrInput.trim(),
        materialSpecialty: supSpecInput.trim() || undefined,
        totalBilled: billedNum,
        totalPaid: paidNum,
        photoUrl: supPhotoInput || editingSupplier.photoUrl,
        active: supActiveInput,
      });
      showToast(`${supNameInput.trim()} সাপ্লায়ার প্রোফাইল আপডেট হয়েছে।`);
    } else {
      const created = addSupplier({
        name: supNameInput.trim(),
        contactPerson: supContactInput.trim(),
        phone: normalizeBdPhone(supPhoneInput) || supPhoneInput.trim(),
        address: supAddrInput.trim(),
        materialSpecialty: supSpecInput.trim() || undefined,
        photoUrl: supPhotoInput || LOGO_ICON_512,
        openingDue: billedNum,
        active: supActiveInput,
        totalBilled: billedNum,
        totalPaid: paidNum,
        balanceDue: Math.max(0, billedNum - paidNum),
      });
      setMatSupplierId(created.id);
      setMatSup(created.name);
      showToast(`${created.name} সাপ্লায়ার প্রোফাইল সেভ হয়েছে।`);
    }
    setSupModalOpen(false);
  };

  // Raw Material calculations
  const matKg = Math.max(0, Number(toEnDigits(matKgInput)) || 0);
  const matRate = Math.max(0, Number(toEnDigits(matRateInput)) || 0);
  const matPrevDue = Math.max(0, Number(toEnDigits(matPrevDueInput)) || 0);
  const matPaid = Math.max(0, Number(toEnDigits(matPaidInput)) || 0);
  const matSubtotal = Math.round(matKg * matRate);
  const matTotal = rawEntryMode === 'payment' ? 0 : matSubtotal + matPrevDue;
  const matDue = rawEntryMode === 'payment' ? 0 : Math.max(0, matTotal - matPaid);

  const handleRawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSupName = selectedSupplier?.name ?? (matSup.trim() || 'স্থানীয় সাপ্লায়ার');
    if (rawEntryMode === 'payment') {
      if (matPaid <= 0) return;
      addRawMaterialPurchase({
        entryType: 'payment',
        supplierId: selectedSupplier?.id,
        supplierName: resolvedSupName,
        materialName: matName.trim() || 'বকেয়া / তাগাদা জমা',
        qtyKg: 0,
        ratePerKg: 0,
        previousDue: 0,
        totalCost: 0,
        paidAmount: matPaid,
        dueAmount: 0,
        paymentMethod: matMethod,
        bankName: matMethod === 'Bank' ? matBankName : undefined,
        senderNumber:
          matMethod === 'bKash' || matMethod === 'Nagad' || matMethod === 'Rocket'
            ? normalizeBdPhone(matSenderNum) || matSenderNum.trim() || undefined
            : undefined,
        trxId: matTrxId.trim() || undefined,
        date: matDate,
        note: matNote.trim() || 'সাপ্লায়ার তাগাদা / বকেয়া পরিশোধ',
      });
      setMatPaidInput('');
      setMatSenderNum('');
      setMatTrxId('');
      setMatNote('');
      showToast(`${resolvedSupName}-কে ${formatBDT(matPaid)} জমা সাপ্লায়ার খাতায় সমন্বয় হয়েছে।`);
      return;
    }

    if (!matName.trim() || matKg <= 0) return;
    addCustomSuggestion('raw_material', matName.trim());
    addRawMaterialPurchase({
      entryType: 'purchase',
      supplierId: selectedSupplier?.id,
      materialName: matName.trim(),
      supplierName: resolvedSupName,
      qtyKg: matKg,
      ratePerKg: matRate,
      previousDue: matPrevDue,
      totalCost: matTotal,
      paidAmount: matPaid,
      dueAmount: matDue,
      paymentMethod: matMethod,
      bankName: matMethod === 'Bank' ? matBankName : undefined,
      senderNumber:
        matMethod === 'bKash' || matMethod === 'Nagad' || matMethod === 'Rocket'
          ? normalizeBdPhone(matSenderNum) || matSenderNum.trim() || undefined
          : undefined,
      trxId: matTrxId.trim() || undefined,
      date: matDate,
      note: matNote.trim(),
    });
    setMatPrevDueInput('0');
    setMatPaidInput('');
    setMatSenderNum('');
    setMatTrxId('');
    setMatNote('');
    showToast(`${resolvedSupName} — কাঁচামাল/পাউডার ক্রয় হিসাব সেভ করা হয়েছে।`);
  };

  // Load/Unload calculations
  const luQty = Math.max(0, Number(toEnDigits(luQtyInput)) || 0);
  const luRate = Math.max(0, Number(toEnDigits(luRateInput)) || 0);
  const luTotalWage = Math.round(luQty * luRate);
  const luPerStaff = luStaffIds.length > 0 ? Math.round(luTotalWage / luStaffIds.length) : 0;

  const toggleLuStaff = (id: string) => {
    setLuStaffIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleLoadUnloadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const material = luMatPreset === '__custom__' ? luCustomMat.trim() : luMatPreset;
    if (!luParty.trim() || !material || luQty <= 0) return;
    const selectedNames = staffMembers
      .filter((s) => luStaffIds.includes(s.id))
      .map((s) => s.name);

    addLoadUnloadEntry({
      profileId: selectedProfileByGroup.load_unload || undefined,
      mode: luMode,
      partyName: luParty.trim(),
      materialType: material,
      qty: luQty,
      ratePerUnit: luRate,
      totalWage: luTotalWage,
      paymentMethod: luMethod,
      bankName: luMethod === 'Bank' ? luBankName : undefined,
      staffIds: luStaffIds,
      staffNames: selectedNames,
      manualHelpers: luManualHelpers.trim() || undefined,
      date: luDate,
      note: luNote.trim(),
    });
    setLuParty('');
    setLuQtyInput('');
    setLuStaffIds([]);
    setLuManualHelpers('');
    setLuNote('');
    showToast(
      `গাড়ি ${luMode === 'load' ? 'লোড' : 'আনলোড'} মজুরি (${formatBDT(luTotalWage)}) সংরক্ষণ হয়েছে।`
    );
  };

  // Van Driver Calculations
  const selectedDriver = vanDrivers.find((d) => d.id === selDriverId) ?? vanDrivers[0];
  const dQty = Math.max(0, Number(toEnDigits(vanDoubleInput)) || 0);
  const sQty = Math.max(0, Number(toEnDigits(vanSingleInput)) || 0);
  const sevenQty = Math.max(0, Number(toEnDigits(van7InchInput)) || 0);
  const fourQty = Math.max(0, Number(toEnDigits(van4InchInput)) || 0);
  const oQty = Math.max(0, Number(toEnDigits(vanOtherQtyInput)) || 0);
  const oRate = Math.max(0, Number(toEnDigits(vanOtherRateInput)) || 0);
  const totalVanPieces = dQty + sQty + sevenQty + fourQty + oQty;

  const rDouble = selectedDriver?.rateDouble ?? selectedDriver?.ratePerPiece ?? 3;
  const rSingle = selectedDriver?.rateSingle ?? selectedDriver?.ratePerPiece ?? 2.5;
  const r7 = selectedDriver?.rate7Inch ?? selectedDriver?.ratePerPiece ?? 2;
  const r4 = selectedDriver?.rate4Inch ?? selectedDriver?.ratePerPiece ?? 1.5;

  const calcVanWage =
    vanEntryType === 'advance'
      ? 0
      : Math.round(dQty * rDouble + sQty * rSingle + sevenQty * r7 + fourQty * r4 + oQty * oRate);

  const vanDriverBalances = useMemo(() => {
    const map = new Map<
      string,
      { pieces: number; earned: number; advanceTotal: number; paid: number; unpaid: number }
    >();
    vanDrivers.forEach((d) => {
      const logs = vanLogs.filter((l) => l.driverId === d.id);
      const pieces = logs.reduce((s, l) => s + l.piecesDelivered, 0);
      const earned = logs.reduce((s, l) => s + l.totalWage, 0);
      const advanceTotal = logs
        .filter((l) => l.entryType === 'advance')
        .reduce((s, l) => s + l.paidAmount, 0);
      const paid = logs.reduce((s, l) => s + l.paidAmount, 0);
      map.set(d.id, { pieces, earned, advanceTotal, paid, unpaid: earned - paid });
    });
    return map;
  }, [vanDrivers, vanLogs]);

  const thursdayWeeksSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        info: ThursdayWeekInfo;
        pieces: number;
        earned: number;
        paid: number;
        unpaid: number;
        logCount: number;
      }
    >();
    const seedCurrent = currentWeekInfo;
    map.set(seedCurrent.weekKey, {
      info: seedCurrent,
      pieces: 0,
      earned: 0,
      paid: 0,
      unpaid: 0,
      logCount: 0,
    });
    vanLogs.forEach((l) => {
      if (vanDriverFilter !== 'all' && l.driverId !== vanDriverFilter) return;
      const w = getThursdayWeekInfo(l.date);
      const prev = map.get(w.weekKey) ?? {
        info: w,
        pieces: 0,
        earned: 0,
        paid: 0,
        unpaid: 0,
        logCount: 0,
      };
      const earned = prev.earned + l.totalWage;
      const paid = prev.paid + l.paidAmount;
      map.set(w.weekKey, {
        info: w,
        pieces: prev.pieces + l.piecesDelivered,
        earned,
        paid,
        unpaid: earned - paid,
        logCount: prev.logCount + 1,
      });
    });
    return Array.from(map.values()).sort((a, b) => b.info.weekKey.localeCompare(a.info.weekKey));
  }, [currentWeekInfo, vanDriverFilter, vanLogs]);

  const filteredVanLogs = useMemo(() => {
    return vanLogs.filter((l) => {
      if (vanDriverFilter !== 'all' && l.driverId !== vanDriverFilter) return false;
      if (vanWeekFilter !== 'all' && getThursdayWeekInfo(l.date).weekKey !== vanWeekFilter) {
        return false;
      }
      return true;
    });
  }, [vanDriverFilter, vanLogs, vanWeekFilter]);

  const handleVanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDriver) return;
    if (vanEntryType === 'advance') {
      const adv = Math.max(0, Number(toEnDigits(vanPaidInput)) || 0);
      if (adv <= 0) return;
      recordVanDelivery({
        driverId: selectedDriver.id,
        driverName: selectedDriver.name,
        entryType: 'advance',
        date: vanDate,
        piecesDelivered: 0,
        ratePerPiece: selectedDriver.ratePerPiece,
        totalWage: 0,
        paidAmount: adv,
        courierLocation: vanCourierLoc.trim() || undefined,
        note: vanNote.trim() || 'অগ্রিম টাকা গ্রহণ',
      });
      setVanPaidInput('');
      setVanNote('');
      showToast(`${selectedDriver.name}-এর নামে ${formatBDT(adv)} অগ্রিম যুক্ত হয়েছে।`);
      return;
    }

    if (totalVanPieces <= 0) return;
    const paidNum =
      vanPaidInput.trim() === ''
        ? 0
        : Math.max(0, Number(toEnDigits(vanPaidInput)) || 0);
    recordVanDelivery({
      driverId: selectedDriver.id,
      driverName: selectedDriver.name,
      entryType: 'delivery',
      date: vanDate,
      piecesDelivered: totalVanPieces,
      doubleQty: dQty || undefined,
      singleQty: sQty || undefined,
      sevenInchQty: sevenQty || undefined,
      fourInchQty: fourQty || undefined,
      otherItemName: vanOtherName.trim() || undefined,
      otherQty: oQty || undefined,
      otherRate: oRate || undefined,
      courierLocation: vanCourierLoc.trim() || undefined,
      ratePerPiece: selectedDriver.ratePerPiece,
      totalWage: calcVanWage,
      paidAmount: paidNum,
      note: vanNote.trim() || 'দৈনিক মাল ডেলিভারি',
    });
    setVanDoubleInput('');
    setVanSingleInput('');
    setVan7InchInput('');
    setVan4InchInput('');
    setVanOtherName('');
    setVanOtherQtyInput('');
    setVanOtherRateInput('');
    setVanCourierLoc('');
    setVanPaidInput('');
    setVanNote('');
    showToast(`${selectedDriver.name}-এর ডেলিভারি হিসাব সংরক্ষিত হয়েছে।`);
  };

  const handleWeeklyClearConfirm = (
    drv: VanDriver,
    bal: { earned: number; paid: number; unpaid: number }
  ) => {
    if (bal.unpaid <= 0) return;
    setConfirmAction({
      kind: 'weekly_clear',
      drv,
      unpaid: bal.unpaid,
      title: 'সাপ্তাহিক ভ্যান বিল ক্লিয়ার করবেন?',
      message: `${drv.name}-এর কাজের মোট আয় (${formatBDT(bal.earned)}) থেকে অগ্রিম/পরিশোধ (${formatBDT(bal.paid)}) মাইনাস করে নিট পাওনা ${formatBDT(bal.unpaid)} পরিশোধ করা হবে এবং পাওনা ব্যালেন্স ৳0 হয়ে যাবে।`,
      detail: `নিট ক্লিয়ার: ${formatBDT(bal.unpaid)} · তারিখ: ${todayBdDate()}`,
      confirmLabel: `হ্যাঁ, ${formatBDT(bal.unpaid)} ক্লিয়ার করুন`,
      tone: 'warning',
    });
  };

  const executeWeeklyClear = (drv: VanDriver, unpaid: number, weekDate?: string, weekLabel?: string) => {
    if (unpaid <= 0) return;
    recordVanDelivery({
      driverId: drv.id,
      driverName: drv.name,
      entryType: 'weekly_clear',
      date: weekDate || todayBdDate(),
      piecesDelivered: 0,
      ratePerPiece: drv.ratePerPiece,
      totalWage: 0,
      paidAmount: unpaid,
      note: weekLabel ? `${weekLabel} — বৃহস্পতিবার বিল ক্লিয়ার` : 'বৃহস্পতিবার সাপ্তাহিক বিল ক্লিয়ার',
    });
    showToast(`${drv.name}-এর বকেয়া ${formatBDT(unpaid)} ক্লিয়ার করা হয়েছে।`);
  };

  const openDriverCredModal = (drv: VanDriver) => {
    const existing = driverAccounts.get(drv.id);
    const suggestedId =
      existing?.userId ||
      drv.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 10) ||
      `van_${drv.phone.slice(-4)}`;
    setCredModalDriver(drv);
    setDrvCredUserId(suggestedId);
    setDrvCredPassword('');
    setDrvCredActive(existing ? existing.active : true);
    setDrvCredShowPass(false);
    setDrvCredError('');
  };

  const handleSaveDriverCred = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credModalDriver || !authToken) return;
    setDrvCredError('');
    setDrvCredSaving(true);
    try {
      const res = await fetch('/api/worker/manage-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          workerType: 'van_driver',
          workerId: credModalDriver.id,
          name: credModalDriver.name,
          userId: drvCredUserId.trim(),
          password: drvCredPassword.trim() || undefined,
          active: drvCredActive,
        }),
      });
      const data = (await res.json()) as { error?: string; account?: DriverPortalCred };
      if (!res.ok) {
        setDrvCredError(data.error ?? 'লগইন তথ্য সেভ করা যায়নি।');
      } else {
        await loadDriverAccounts();
        setCredModalDriver(null);
        showToast(
          `${credModalDriver.name}-এর পোর্টাল ইউজার আইডি (${data.account?.userId || drvCredUserId}) সেভ হয়েছে।`
        );
      }
    } catch {
      setDrvCredError('সার্ভারের সাথে সংযোগ পাওয়া যায়নি।');
    } finally {
      setDrvCredSaving(false);
    }
  };

  const handleSaveDriverRates = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDriver) return;
    updateVanDriver(editingDriver.id, {
      name: drvNameInput.trim() || editingDriver.name,
      phone: normalizeBdPhone(drvPhoneInput) || drvPhoneInput.trim() || editingDriver.phone,
      address: drvAddressInput.trim(),
      active: drvActiveInput,
      photoUrl: drvPhotoInput || editingDriver.photoUrl,
      rateDouble: Number(toEnDigits(drvDoubleRate)) || editingDriver.ratePerPiece,
      rateSingle: Number(toEnDigits(drvSingleRate)) || editingDriver.ratePerPiece,
      rate7Inch: Number(toEnDigits(drv7Rate)) || editingDriver.ratePerPiece,
      rate4Inch: Number(toEnDigits(drv4Rate)) || editingDriver.ratePerPiece,
    });
    setEditingDriver(null);
    showToast('ভ্যান ড্রাইভারের প্রোফাইল ও পিস রেট আপডেট হয়েছে।');
  };

  const handleAddDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriverName.trim() || !newDriverPhone.trim()) return;
    const baseRate = Number(toEnDigits(newDriverRateInput)) || 2.5;
    addVanDriver({
      name: newDriverName.trim(),
      phone: normalizeBdPhone(newDriverPhone) || newDriverPhone.trim(),
      address: 'ঢাকা',
      ratePerPiece: baseRate,
      rateDouble: baseRate + 0.5,
      rateSingle: baseRate,
      rate7Inch: Math.max(1, baseRate - 0.5),
      rate4Inch: Math.max(1, baseRate - 1),
      photoUrl: newDriverPhoto || LOGO_ICON_512,
      active: true,
    });
    setNewDriverName('');
    setNewDriverPhone('');
    setNewDriverPhoto('');
    showToast('নতুন ভ্যান চালক যুক্ত হয়েছে।');
  };

  const openQuickProfileModal = (group: KhataProfileGroup) => {
    setQuickProfileGroup(group);
    setQpName('');
    setQpPhone('');
    setQpAddr('');
    setQpSpec('');
    setQpDefaultAmt('');
  };

  const handleSaveQuickProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickProfileGroup || !qpName.trim()) return;
    const created = addKhataProfile({
      group: quickProfileGroup,
      name: qpName.trim(),
      phone: normalizeBdPhone(qpPhone) || qpPhone.trim() || undefined,
      address: qpAddr.trim() || undefined,
      specialty: qpSpec.trim() || undefined,
      defaultAmount: Math.max(0, Number(toEnDigits(qpDefaultAmt)) || 0) || undefined,
      active: true,
    });
    applySavedKhataProfile(quickProfileGroup, created);
    setQuickProfileGroup(null);
    showToast(`${created.name} প্রোফাইল সেভ হয়েছে।`);
  };

  const applySavedKhataProfile = (group: KhataProfileGroup, profile: KhataProfile | null) => {
    setSelectedProfileByGroup((prev) => ({
      ...prev,
      [group]: profile?.id ?? '',
    }));
    if (!profile) return;
    if (group === 'workshop') {
      setWsShopName(profile.name);
      if (profile.defaultAmount) setExpAmountInput(String(profile.defaultAmount));
    } else if (group === 'cnc' || group === 'shaper' || group === 'dice_machine') {
      setDmWorkName(profile.name);
      if (!expTitle.trim() && profile.specialty) setExpTitle(profile.specialty);
      if (profile.defaultAmount) setExpAmountInput(String(profile.defaultAmount));
    } else if (group === 'load_unload') {
      setLuParty(profile.name);
      if (profile.defaultAmount) setLuRateInput(String(profile.defaultAmount));
    } else if (group === 'license_vat') {
      setLicTitle(profile.name);
      if (profile.defaultAmount) setLicAmountInput(String(profile.defaultAmount));
    } else if (group === 'utility_bill' || group === 'general_party') {
      setExpTitle(profile.name);
      if (profile.defaultAmount) setExpAmountInput(String(profile.defaultAmount));
    }
  };

  const renderSavedProfilePicker = (group: KhataProfileGroup) => {
    const groupProfiles = khataProfiles.filter((p) => p.group === group && p.active !== false);
    const activeId = selectedProfileByGroup[group] ?? '';
    return (
      <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-700">
            সেভ করা {PROFILE_GROUP_LABELS[group]} ({groupProfiles.length})
          </span>
          <div className="flex items-center gap-1.5">
            {activeId && (
              <button
                type="button"
                onClick={() =>
                  setStatementTarget({
                    kind: 'khata_profile',
                    profileId: activeId,
                  })
                }
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-semibold inline-flex items-center gap-1"
              >
                <Printer className="w-3 h-3" /> স্টেটমেন্ট PDF
              </button>
            )}
            <button
              type="button"
              onClick={() => openQuickProfileModal(group)}
              className="px-2 py-1 rounded bg-blue-900 text-white text-[10px] font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> নতুন প্রোফাইল সেভ
            </button>
          </div>
        </div>
        {groupProfiles.length > 0 ? (
          <>
            <select
              value={activeId}
              onChange={(e) => {
                const found = groupProfiles.find((p) => p.id === e.target.value) ?? null;
                applySavedKhataProfile(group, found);
              }}
              className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="">-- প্রোফাইল থেকে বেছে নিন (অথবা নিচে লিখুন) --</option>
              {groupProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.phone ? ` (${p.phone})` : ''}
                  {p.defaultAmount ? ` — ${formatBDT(p.defaultAmount)}` : ''}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {groupProfiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applySavedKhataProfile(group, p)}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                    activeId === p.id
                      ? 'bg-blue-900 text-white border-blue-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="text-[11px] text-slate-500">
            ভেতরে প্রোফাইল সেভ করে রাখলে পরবর্তীতে এক ক্লিকেই নাম ও বিবরণ বসে যাবে।
          </p>
        )}
      </div>
    );
  };

  const handleExpenseSubmit = (
    category: ExpenseCategory,
    subTypeVal: string | undefined,
    e: React.FormEvent,
    suggestionBucket?: CustomSuggestionBucket,
    customSaveValue?: string,
    profileGroup?: KhataProfileGroup
  ) => {
    e.preventDefault();
    const amt = Number(toEnDigits(expAmountInput));
    if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    if (suggestionBucket) {
      const valToSave = (customSaveValue ?? expTitle).trim();
      if (valToSave) addCustomSuggestion(suggestionBucket, valToSave);
    }
    const selPid = profileGroup ? selectedProfileByGroup[profileGroup] : undefined;
    const selProf = selPid ? khataProfiles.find((p) => p.id === selPid) : undefined;
    addExpense({
      profileId: selProf?.id,
      profileName: selProf?.name,
      category,
      subType: subTypeVal,
      title: expTitle.trim(),
      amount: amt,
      paymentMethod: expPayMethod,
      bankName: expPayMethod === 'Bank' ? expBankName : undefined,
      date: expDate,
      note: expNote.trim(),
    });
    setExpTitle('');
    setExpAmountInput('');
    setExpNote('');
    showToast(`${category} খাতে ${formatBDT(amt)} খরচ সংরক্ষণ হয়েছে।`);
  };

  const handleLicenseVatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(toEnDigits(licAmountInput));
    if (!licTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addCustomSuggestion('license_vat', licTitle.trim());
    const selPid = selectedProfileByGroup.license_vat;
    const selProf = selPid ? khataProfiles.find((p) => p.id === selPid) : undefined;
    addExpense({
      profileId: selProf?.id,
      profileName: selProf?.name,
      category: 'লাইসেন্স ও বাৎসরিক কর',
      subType: licTitle.trim(),
      title: licTitle.trim(),
      amount: amt,
      paymentMethod: licMethod,
      bankName: licMethod === 'Bank' ? licBankName : undefined,
      date: licDate,
      note: licNote.trim(),
    });
    setLicAmountInput('');
    setLicNote('');
    showToast(`${licTitle.trim()} (${formatBDT(amt)}) সংরক্ষণ হয়েছে।`);
  };

  const activeStaff = staffMembers.filter((s) => s.active);

  const renderDeleteButton = (
    entityType: 'raw_material' | 'load_unload' | 'expense' | 'van_log',
    id: string,
    detailLabel?: string
  ) => {
    if (!canDelete) return null;
    const titleMap = {
      raw_material: 'কাঁচামাল ক্রয় এন্ট্রি মুছবেন?',
      load_unload: 'লোড/আনলোড এন্ট্রি মুছবেন?',
      expense: 'কারখানা খরচের এন্ট্রি মুছবেন?',
      van_log: 'ভ্যান ড্রাইভার এন্ট্রি মুছবেন?',
    };
    return (
      <button
        type="button"
        onClick={() =>
          setConfirmAction({
            kind: 'delete',
            entityType,
            id,
            title: titleMap[entityType],
            message: 'ডিলিট করলে এই এন্ট্রি হিসাব থেকে বাদ যাবে এবং রিকভারি আর্কাইভে জমা থাকবে।',
            detail: detailLabel,
            confirmLabel: 'হ্যাঁ, ডিলিট করুন',
            tone: 'danger',
          })
        }
        title="আর্কাইভ ডিলিট"
        className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex ml-1.5"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">কারখানা, ভ্যানগাড়ি ও ব্যয় হিসাব</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          কাঁচামাল/পাউডার (পূর্বের বাকি সহ), গাড়ি লোড-আনলোড (৳৫), ওয়ার্কশপ, ডাইশ ও মেশিন, ভ্যান চালক, মাসিক বিল, ব্যাংক লোন ও বসের খরচ
        </p>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit overflow-x-auto max-w-full">
        {(
          [
            { id: 'raw', label: 'কাঁচামাল / পাউডার', icon: <Factory className="w-3.5 h-3.5" /> },
            { id: 'load_unload', label: 'গাড়ি লোড/আনলোড (৳৫)', icon: <PackageOpen className="w-3.5 h-3.5" /> },
            { id: 'workshop', label: 'ওয়ার্কশপ (কাস্টম)', icon: <Wrench className="w-3.5 h-3.5" /> },
            { id: 'dice_machine', label: 'CNC, শেপায়ার্ড ও ডাইশ', icon: <Cog className="w-3.5 h-3.5" /> },
            { id: 'van', label: 'ভ্যানগাড়ির ৩ ড্রাইভার', icon: <Truck className="w-3.5 h-3.5" /> },
            { id: 'monthly', label: 'লোন, বিদ্যুৎ, ভাড়া ও লাইসেন্স/ভ্যাট', icon: <Landmark className="w-3.5 h-3.5" /> },
            { id: 'boss', label: 'বসের খরচ', icon: <User className="w-3.5 h-3.5" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id);
              if (t.id === 'monthly') setExpCat('বিদ্যুৎ বিল');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* 1. Raw Materials & Powder + Individual Supplier Profiles */}
      {subTab === 'raw' && (
        <div className="space-y-5">
          {/* Supplier Profiles Horizontal Scroll Strip (Like Staff / Van Driver Profiles) */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  কাঁচামাল / পাউডার সাপ্লায়ার প্রোফাইল ({suppliers.length} জন)
                </h2>
                <p className="text-[11px] text-slate-500">
                  যে কোনো সাপ্লায়ার কার্ডে ক্লিক করলে এন্ট্রি ফর্ম ও নিচের হিসাব ফিল্টার হবে; নতুন প্রোফাইল বা এডিট ভেতর থেকে করুন
                </p>
              </div>
              <div className="flex items-center gap-2">
                {selSupFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelSupFilter('all')}
                    className="h-9 px-3 border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded-lg text-xs font-semibold text-slate-700"
                  >
                    সব সাপ্লায়ার দেখুন
                  </button>
                )}
                <button
                  type="button"
                  onClick={openAddSupplierModal}
                  className="h-9 px-3.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> নতুন সাপ্লায়ার প্রোফাইল
                </button>
              </div>
            </div>

            {suppliers.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                এখনো কোনো সাপ্লায়ার প্রোফাইল নেই। "+ নতুন সাপ্লায়ার প্রোফাইল" বাটনে ক্লিক করে যোগ করুন।
              </p>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                {suppliers.map((sup) => {
                  const netDiff = sup.totalBilled - sup.totalPaid;
                  const isSelected = matSupplierId === sup.id;
                  const isFiltered = selSupFilter === sup.id;
                  return (
                    <div
                      key={sup.id}
                      onClick={() => {
                        setMatSupplierId(sup.id);
                        setMatSup(sup.name);
                        setSelSupFilter(isFiltered ? 'all' : sup.id);
                      }}
                      className={`min-w-[250px] max-w-[270px] shrink-0 snap-start border rounded-xl p-3.5 cursor-pointer transition-colors space-y-2.5 ${
                        isSelected || isFiltered
                          ? 'border-blue-900 bg-blue-50/40'
                          : 'border-slate-200 bg-white hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={sup.photoUrl || LOGO_ICON_512}
                          alt={sup.name}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                        />
                        <div className="min-w-0 flex-1 text-xs">
                          <span className="font-bold text-slate-900 block truncate">{sup.name}</span>
                          <span className="font-mono text-[11px] text-slate-500 block truncate">
                            {sup.phone || sup.contactPerson || 'ফোন যুক্ত নেই'}
                          </span>
                          {sup.materialSpecialty && (
                            <span className="text-[10px] text-blue-800 block truncate">
                              {sup.materialSpecialty}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setStatementTarget({ kind: 'supplier', supplierId: sup.id });
                            }}
                            title="সাপ্লায়ার স্টেটমেন্ট PDF / প্রিন্ট"
                            className="p-1.5 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg text-blue-900 shrink-0"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditSupplierModal(sup);
                            }}
                            title="সাপ্লায়ার প্রোফাইল এডিট"
                            className="p-1.5 border border-slate-300 rounded-lg hover:bg-white text-slate-700 shrink-0"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px] pt-2 border-t border-slate-100">
                        <div className="bg-slate-50 rounded-lg p-1.5">
                          <span className="text-[10px] text-slate-500 block">মোট বিল</span>
                          <span className="font-mono font-bold text-slate-900">
                            {formatBDT(sup.totalBilled)}
                          </span>
                        </div>
                        <div className="bg-emerald-50 rounded-lg p-1.5">
                          <span className="text-[10px] text-slate-500 block">মোট জমা</span>
                          <span className="font-mono font-bold text-emerald-700">
                            {formatBDT(sup.totalPaid)}
                          </span>
                        </div>
                        <div
                          className={`rounded-lg p-1.5 ${
                            netDiff > 0
                              ? 'bg-rose-50'
                              : netDiff < 0
                                ? 'bg-amber-50'
                                : 'bg-emerald-50'
                          }`}
                        >
                          <span className="text-[10px] text-slate-600 block">
                            {netDiff < 0 ? 'অগ্রিম জমা' : 'বাকি পাওনা'}
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              netDiff > 0
                                ? 'text-rose-700'
                                : netDiff < 0
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {netDiff > 0
                              ? formatBDT(netDiff)
                              : netDiff < 0
                                ? formatBDT(Math.abs(netDiff))
                                : '৳0'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {rawEntryMode === 'payment'
                    ? 'সাপ্লায়ার টাকা জমা / তাগাদা পরিশোধ'
                    : 'কাঁচামাল ও পাউডার ক্রয় এন্ট্রি'}
                </h2>
              </div>

              {/* 2-Mode Toggle: Purchase vs Deposit Only */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setRawEntryMode('purchase')}
                  className={`h-9 rounded-md font-semibold ${
                    rawEntryMode === 'purchase'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  কাঁচামাল ক্রয় (Purchase)
                </button>
                <button
                  type="button"
                  onClick={() => setRawEntryMode('payment')}
                  className={`h-9 rounded-md font-semibold ${
                    rawEntryMode === 'payment'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  শুধু টাকা জমা (তাগাদা)
                </button>
              </div>

              <form onSubmit={handleRawSubmit} className="space-y-2.5 text-xs">
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">
                    সাপ্লায়ার / পার্টি নির্বাচন করুন
                  </span>
                  <select
                    value={matSupplierId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMatSupplierId(val);
                      const found = suppliers.find((s) => s.id === val);
                      if (found) setMatSup(found.name);
                    }}
                    className="w-full h-10 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} — বাকি: {formatBDT(s.balanceDue)}
                      </option>
                    ))}
                    <option value="__custom__">+ নতুন সাপ্লায়ারের নাম লিখুন</option>
                  </select>
                </div>

                {matSupplierId === '__custom__' && (
                  <input
                    required
                    placeholder="নতুন সাপ্লায়ার / পার্টির নাম (অটো প্রোফাইল হবে)"
                    value={matSup}
                    onChange={(e) => setMatSup(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                )}

                {selectedSupplier && (
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="text-slate-600">
                      মোট বিল: <strong>{formatBDT(selectedSupplier.totalBilled)}</strong> · জমা:{' '}
                      <strong className="text-emerald-700">
                        {formatBDT(selectedSupplier.totalPaid)}
                      </strong>
                    </span>
                    <span
                      className={
                        selectedSupplier.balanceDue > 0
                          ? 'text-rose-700 font-bold'
                          : 'text-emerald-700 font-bold'
                      }
                    >
                      বর্তমান বাকি: {formatBDT(selectedSupplier.balanceDue)}
                    </span>
                  </div>
                )}

                {rawEntryMode === 'purchase' && (
                  <>
                    <div className="flex flex-wrap gap-1.5">
                      {(customSuggestions.raw_material ?? []).map((rmSuggest) => (
                        <button
                          key={rmSuggest}
                          type="button"
                          onClick={() => setMatName(rmSuggest)}
                          className={`px-2 py-1 rounded text-[11px] border ${
                            matName === rmSuggest
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {rmSuggest}
                        </button>
                      ))}
                    </div>
                    <input
                      required
                      list="rm-suggest-list"
                      placeholder="কাঁচামাল / পাউডারের নাম (যেমন: পিপি দানা / পাউডার)"
                      value={matName}
                      onChange={(e) => setMatName(e.target.value)}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                    />
                    <datalist id="rm-suggest-list">
                      {(customSuggestions.raw_material ?? []).map((item) => (
                        <option key={item} value={item} />
                      ))}
                    </datalist>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-slate-500 block">পরিমাণ (কেজি)</span>
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          required
                          value={matKgInput}
                          onChange={(e) => setMatKgInput(e.target.value)}
                          className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">দর / কেজি (৳)</span>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          required
                          value={matRateInput}
                          onChange={(e) => setMatRateInput(e.target.value)}
                          className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">আজকের মাল</span>
                        <div className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center font-mono font-bold">
                          {formatBDT(matSubtotal)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-slate-500 block">
                          অতিরিক্ত পূর্বের বাকি যোগ (ঐচ্ছিক)
                        </span>
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={matPrevDueInput}
                          onChange={(e) => setMatPrevDueInput(e.target.value)}
                          className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">সর্বমোট বিল</span>
                        <div className="h-9 px-2.5 bg-blue-50 border border-blue-200 text-blue-950 rounded-lg flex items-center font-mono font-bold">
                          {formatBDT(matTotal)}
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">নগদ/ব্যাংক জমা</span>
                        <input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={matPaidInput}
                          onChange={(e) => setMatPaidInput(e.target.value)}
                          className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                  </>
                )}

                {rawEntryMode === 'payment' && (
                  <div className="space-y-2.5">
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-1">
                        জমার বিবরণ / তাগাদা খাত (ঐচ্ছিক)
                      </span>
                      <input
                        placeholder="বকেয়া / তাগাদা পরিশোধ"
                        value={matName}
                        onChange={(e) => setMatName(e.target.value)}
                        className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block mb-1">
                        জমার পরিমাণ (৳) — ০ কেজি দিয়ে সরাসরি টাকা জমা হবে
                      </span>
                      <input
                        type="number"
                        min={1}
                        required
                        placeholder="যেমন: 1000000"
                        value={matPaidInput}
                        onChange={(e) => setMatPaidInput(e.target.value)}
                        className="w-full h-11 px-3 border border-emerald-400 rounded-lg font-mono font-bold text-emerald-900"
                      />
                    </div>
                    {selectedSupplier && (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex justify-between font-mono text-[11px] text-emerald-950">
                        <span>জমার পর অবশিষ্ট বাকি:</span>
                        <strong>
                          {formatBDT(
                            Math.max(
                              0,
                              selectedSupplier.totalBilled -
                                (selectedSupplier.totalPaid + matPaid)
                            )
                          )}
                        </strong>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block">পেমেন্ট মাধ্যম</span>
                    <select
                      value={matMethod}
                      onChange={(e) => setMatMethod(e.target.value as PaymentMethod)}
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Bank">Bank</option>
                      <option value="bKash">bKash</option>
                      <option value="Nagad">Nagad</option>
                      <option value="Rocket">Rocket</option>
                    </select>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">তারিখ</span>
                    <input
                      type="date"
                      value={matDate}
                      onChange={(e) => setMatDate(e.target.value)}
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">
                      {rawEntryMode === 'payment' ? 'জমা হচ্ছে' : 'এই বিল বাকি'}
                    </span>
                    <div
                      className={`h-9 px-2.5 rounded-lg flex items-center font-mono font-bold border ${
                        rawEntryMode === 'payment'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border-rose-200 text-rose-800'
                      }`}
                    >
                      {rawEntryMode === 'payment' ? formatBDT(matPaid) : formatBDT(matDue)}
                    </div>
                  </div>
                </div>

                {selectedSupplier && rawEntryMode === 'purchase' && (
                  <div className="p-2 bg-blue-50/70 border border-blue-200 rounded-lg flex justify-between font-mono text-[11px] text-blue-950">
                    <span>এই ক্রয়ের পর সাপ্লায়ারের মোট বাকি:</span>
                    <strong>
                      {formatBDT(
                        Math.max(
                          0,
                          selectedSupplier.totalBilled +
                            matTotal -
                            (selectedSupplier.totalPaid + matPaid)
                        )
                      )}
                    </strong>
                  </div>
                )}

                {matMethod === 'Bank' && (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={matBankName}
                      onChange={(e) => setMatBankName(e.target.value)}
                      className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                    >
                      {BD_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <input
                      placeholder="চেক / রেফারেন্স নং"
                      value={matTrxId}
                      onChange={(e) => setMatTrxId(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                )}

                {(matMethod === 'bKash' || matMethod === 'Nagad' || matMethod === 'Rocket') && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder={`${matMethod} নাম্বার`}
                      value={matSenderNum}
                      onChange={(e) => setMatSenderNum(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                    <input
                      placeholder="TrxID"
                      value={matTrxId}
                      onChange={(e) => setMatTrxId(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono uppercase"
                    />
                  </div>
                )}

                <input
                  placeholder="নোট (বস্তা সংখ্যা বা ভাউচার/তাগাদা বিবরণ)"
                  value={matNote}
                  onChange={(e) => setMatNote(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className={`w-full h-10 text-white font-semibold rounded-lg ${
                    rawEntryMode === 'payment'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-blue-900 hover:bg-blue-950'
                  }`}
                >
                  {rawEntryMode === 'payment'
                    ? 'সাপ্লায়ার টাকা জমা সেভ করুন'
                    : 'ক্রয় হিসাব সেভ করুন'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              {/* Ledger Summary & Supplier Filter Bar */}
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3 font-mono">
                  <span>
                    বিল: <strong className="text-slate-900">{formatBDT(rawFilteredTotals.billed)}</strong>
                  </span>
                  <span>
                    মোট জমা:{' '}
                    <strong className="text-emerald-700">{formatBDT(rawFilteredTotals.paid)}</strong>
                  </span>
                  <span>
                    {rawFilteredTotals.advance > 0 ? 'অগ্রিম:' : 'অবশিষ্ট বাকি:'}{' '}
                    <strong
                      className={
                        rawFilteredTotals.due > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }
                    >
                      {rawFilteredTotals.advance > 0
                        ? formatBDT(rawFilteredTotals.advance)
                        : formatBDT(rawFilteredTotals.due)}
                    </strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {selSupFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() =>
                        setStatementTarget({ kind: 'supplier', supplierId: selSupFilter })
                      }
                      className="h-8 px-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Printer className="w-3 h-3" /> স্টেটমেন্ট PDF
                    </button>
                  )}
                  <select
                    value={selSupFilter}
                    onChange={(e) => setSelSupFilter(e.target.value)}
                    className="h-8 px-2.5 border border-slate-300 rounded-lg bg-white text-[11px] font-semibold"
                  >
                    <option value="all">সব সাপ্লায়ার ({rawMaterials.length})</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-3 px-4">তারিখ ও কাঁচামাল</th>
                      <th className="py-3 px-3 text-right">কেজি × দর / ধরন</th>
                      <th className="py-3 px-3 text-right">মোট বিল</th>
                      <th className="py-3 px-4 text-right">জমা / বাকি</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRawMaterials.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          এই সাপ্লায়ারের কোনো লেনদেন এখনো নেই।
                        </td>
                      </tr>
                    ) : (
                      filteredRawMaterials.map((rm) => {
                        const isPay = rm.entryType === 'payment';
                        return (
                          <tr
                            key={rm.id}
                            className={`border-b border-slate-100 ${
                              isPay ? 'bg-emerald-50/30' : ''
                            }`}
                          >
                            <td className="py-3 px-4">
                              <span className="font-semibold text-slate-900 block">
                                {rm.materialName}
                              </span>
                              <span className="text-[11px] text-slate-500 block">
                                {rm.createdAt ? formatDateTime(rm.createdAt) : rm.date} ·{' '}
                                {rm.supplierName}
                              </span>
                              <span className="text-[10px] text-slate-500">
                                মাধ্যম: {rm.paymentMethod}
                                {rm.bankName ? ` (${rm.bankName})` : ''}
                                {rm.trxId ? ` · Trx: ${rm.trxId}` : ''}
                                {rm.note ? ` · ${rm.note}` : ''}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-mono">
                              {isPay ? (
                                <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  টাকা জমা (তাগাদা)
                                </span>
                              ) : (
                                <>
                                  {rm.qtyKg} kg × ৳{rm.ratePerKg}
                                  {rm.previousDue > 0 && (
                                    <span className="block text-[10px] text-amber-700">
                                      +পূর্বের বাকি: {formatBDT(rm.previousDue)}
                                    </span>
                                  )}
                                </>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-bold">
                              {isPay ? '—' : formatBDT(rm.totalCost)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono whitespace-nowrap">
                              <span className="text-emerald-700 font-bold block">
                                {isPay ? `+জমা: ${formatBDT(rm.paidAmount)}` : `জমা: ${formatBDT(rm.paidAmount)}`}
                              </span>
                              {!isPay && rm.dueAmount > 0 && (
                                <span className="text-rose-700 font-bold">
                                  বাকি: {formatBDT(rm.dueAmount)}
                                </span>
                              )}
                              <div className="mt-1">{renderDeleteButton('raw_material', rm.id)}</div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Car Load / Unload Labor (৳5 default) */}
      {subTab === 'load_unload' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">
              গাড়ি লোড / আনলোড মজুরি এন্ট্রি (স্টাফদের বেতনে যুক্ত হবে)
            </h2>
            {renderSavedProfilePicker('load_unload')}
            <form onSubmit={handleLoadUnloadSubmit} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLuMode('unload')}
                  className={`h-8 rounded-md font-semibold ${
                    luMode === 'unload' ? 'bg-blue-900 text-white' : 'text-slate-600'
                  }`}
                >
                  গাড়ি আনলোড (Unload)
                </button>
                <button
                  type="button"
                  onClick={() => setLuMode('load')}
                  className={`h-8 rounded-md font-semibold ${
                    luMode === 'load' ? 'bg-blue-900 text-white' : 'text-slate-600'
                  }`}
                >
                  গাড়ি লোড (Load)
                </button>
              </div>

              <input
                required
                placeholder="পার্টি / গাড়ির নাম (যেমন: ঢাকা ট্রান্সপোর্ট)"
                value={luParty}
                onChange={(e) => setLuParty(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />

              <div>
                <span className="text-[10px] text-slate-500 block">মালের ধরন</span>
                <select
                  value={luMatPreset}
                  onChange={(e) => setLuMatPreset(e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  {LOAD_UNLOAD_MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                  <option value="__custom__">+ কাস্টম মালের নাম লিখুন</option>
                </select>
                {luMatPreset === '__custom__' && (
                  <input
                    required
                    placeholder="মালের নাম লিখুন"
                    value={luCustomMat}
                    onChange={(e) => setLuCustomMat(e.target.value)}
                    className="w-full h-9 px-2.5 mt-1.5 border border-slate-300 rounded-lg"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">পরিমাণ (বস্তা/পিস)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="0"
                    value={luQtyInput}
                    onChange={(e) => setLuQtyInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">রেট / ইউনিট (৳)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    required
                    value={luRateInput}
                    onChange={(e) => setLuRateInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মোট মজুরি</span>
                  <div className="h-9 px-2.5 bg-blue-50 border border-blue-200 text-blue-950 rounded-lg flex items-center font-mono font-bold">
                    {formatBDT(luTotalWage)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">পেমেন্ট মাধ্যম</span>
                  <select
                    value={luMethod}
                    onChange={(e) => setLuMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">তারিখ</span>
                  <input
                    type="date"
                    value={luDate}
                    onChange={(e) => setLuDate(e.target.value)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>

              {luMethod === 'Bank' && (
                <select
                  value={luBankName}
                  onChange={(e) => setLuBankName(e.target.value)}
                  className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                >
                  {BD_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              )}

              {/* Multi-select Staff Checkboxes */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    যারা কাজ করেছে ({luStaffIds.length} জন) — জনপ্রতি:{' '}
                    <span className="font-mono text-emerald-700">{formatBDT(luPerStaff)}</span>
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLuStaffIds(activeStaff.map((s) => s.id))}
                      className="text-blue-800 hover:underline font-medium"
                    >
                      সবাই
                    </button>
                    <button
                      type="button"
                      onClick={() => setLuStaffIds([])}
                      className="text-slate-500 hover:underline"
                    >
                      ক্লিয়ার
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                  {activeStaff.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-1.5 text-[11px] bg-white px-2 py-1 rounded border border-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={luStaffIds.includes(s.id)}
                        onChange={() => toggleLuStaff(s.id)}
                      />
                      <span className="truncate">{s.name}</span>
                    </label>
                  ))}
                </div>
                <input
                  placeholder="বাইরের লেবার থাকলে নাম (ঐচ্ছিক)"
                  value={luManualHelpers}
                  onChange={(e) => setLuManualHelpers(e.target.value)}
                  className="w-full h-8 px-2.5 border border-slate-300 rounded bg-white"
                />
              </div>

              <input
                placeholder="নোট"
                value={luNote}
                onChange={(e) => setLuNote(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />

              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                লোড/আনলোড মজুরি সেভ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 font-bold text-xs text-slate-800">
              গাড়ি লোড ও আনলোড তালিকা ({loadUnloadLogs.length} টি)
            </div>
            <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">তারিখ ও পার্টি</th>
                    <th className="py-2.5 px-3">মাল ও স্টাফ অংশগ্রহণ</th>
                    <th className="py-2.5 px-4 text-right">মজুরি ও অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {loadUnloadLogs.map((l) => (
                    <tr key={l.id} className="border-b border-slate-100">
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-900 block">
                          [{l.mode === 'load' ? 'লোড' : 'আনলোড'}] {l.partyName}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {l.date} · {l.paymentMethod}
                          {l.bankName ? ` (${l.bankName})` : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-medium text-slate-800 block">
                          {l.materialType} — {l.qty} × ৳{l.ratePerUnit}
                        </span>
                        <span className="text-[11px] text-emerald-700 block">
                          {l.staffNames.length > 0
                            ? `${l.staffNames.join(', ')} (জনপ্রতি ${formatBDT(Math.round(l.totalWage / l.staffNames.length))})`
                            : l.manualHelpers || 'বাহিরের লেবার'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-slate-900 mr-1">
                          {formatBDT(l.totalWage)}
                        </span>
                        {renderDeleteButton('load_unload', l.id)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Dedicated Workshop Tab — Direct Custom Input + Saved Profiles */}
      {subTab === 'workshop' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-900" />
              ওয়ার্কশপ কাস্টম এন্ট্রি (অনেক ওয়ার্কশপ — অটো সেভ হবে)
            </h2>

            {renderSavedProfilePicker('workshop')}

            {(customSuggestions.workshop ?? []).length > 0 && (
              <div className="space-y-1.5 text-xs">
                <span className="text-[11px] font-semibold text-slate-600 block">
                  সেভ করা ওয়ার্কশপ / কাজের নাম (১-ট্যাপে বসান):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(customSuggestions.workshop ?? []).map((item) => (
                    <div
                      key={item}
                      className={`inline-flex items-center rounded-lg border text-[11px] font-medium ${
                        wsShopName === item
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setWsShopName(item)}
                        className="px-2.5 py-1.5 text-left"
                      >
                        {item}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCustomSuggestion('workshop', item)}
                        className="pr-2 pl-0.5 py-1.5 opacity-60 hover:opacity-100"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                const wsName = wsShopName.trim() || 'কাস্টম ওয়ার্কশপ';
                handleExpenseSubmit('ওয়ার্কশপ', wsName, e, 'workshop', wsName, 'workshop');
              }}
              className="space-y-2.5 text-xs"
            >
              <div>
                <span className="text-[10px] text-slate-500 block mb-1">
                  ওয়ার্কশপের নাম / কাজের ধরন (কাস্টম লিখুন — একবার লিখলে অটো সেভ হবে)
                </span>
                <input
                  required
                  list="ws-custom-suggest"
                  placeholder="যেমন: আল-আমিন ইঞ্জিনিয়ারিং ওয়ার্কশপ / লেদ কাটিং"
                  value={wsShopName}
                  onChange={(e) => setWsShopName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-medium"
                />
                <datalist id="ws-custom-suggest">
                  {(customSuggestions.workshop ?? []).map((w) => (
                    <option key={w} value={w} />
                  ))}
                </datalist>
              </div>

              <input
                required
                placeholder="বিস্তারিত বিবরণ (যেমন: লেদ কাটিং, নজেল ফিটিং)"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="টাকা (৳)"
                  value={expAmountInput}
                  onChange={(e) => setExpAmountInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={expPayMethod}
                  onChange={(e) => setExpPayMethod(e.target.value as PaymentMethod)}
                  className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                </select>
                <input
                  placeholder="নোট"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>

              {expPayMethod === 'Bank' && (
                <select
                  value={expBankName}
                  onChange={(e) => setExpBankName(e.target.value)}
                  className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                >
                  {BD_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="submit"
                className="w-full h-10 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> ওয়ার্কশপ খরচ সেভ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4">তারিখ ও ওয়ার্কশপ</th>
                    <th className="py-3 px-3">বিবরণ</th>
                    <th className="py-3 px-4 text-right">টাকা ও অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses
                    .filter((x) => x.category === 'ওয়ার্কশপ' || x.category === 'ওয়ার্কশপ ও গোডাউন')
                    .map((ex) => (
                      <tr key={ex.id} className="border-b border-slate-100">
                        <td className="py-3 px-4">
                          <span className="font-semibold text-slate-900 block">
                            {ex.subType || ex.category}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {ex.date} · {ex.paymentMethod || 'Cash'}
                            {ex.bankName ? ` (${ex.bankName})` : ''}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-700">{ex.title}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          {formatBDT(ex.amount)}
                          {renderDeleteButton('expense', ex.id)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. Separated CNC, Shaper (শেপায়ার্ড) & Dice/Machine Tab */}
      {subTab === 'dice_machine' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Cog className="w-4 h-4 text-blue-900" />
              CNC, শেপায়ার্ড (Shaper) ও ডাইশ-মেশিন (আলাদা কাস্টম এন্ট্রি)
            </h2>

            {/* Separated Mode Switcher */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => {
                  setDmMode('cnc');
                  setDmWorkName('');
                }}
                className={`h-9 rounded-md font-semibold ${
                  dmMode === 'cnc' ? 'bg-blue-900 text-white' : 'text-slate-700'
                }`}
              >
                CNC কাস্টম
              </button>
              <button
                type="button"
                onClick={() => {
                  setDmMode('shaper');
                  setDmWorkName('');
                }}
                className={`h-9 rounded-md font-semibold ${
                  dmMode === 'shaper' ? 'bg-blue-900 text-white' : 'text-slate-700'
                }`}
              >
                শেপায়ার্ড আলাদা
              </button>
              <button
                type="button"
                onClick={() => {
                  setDmMode('dice_machine');
                  setDmWorkName('');
                }}
                className={`h-9 rounded-md font-semibold ${
                  dmMode === 'dice_machine' ? 'bg-blue-900 text-white' : 'text-slate-700'
                }`}
              >
                ডাইশ ও মেশিন
              </button>
            </div>

            {renderSavedProfilePicker(dmMode)}

            {(customSuggestions[dmMode] ?? []).length > 0 && (
              <div className="space-y-1.5 text-xs">
                <span className="text-[11px] font-semibold text-slate-600 block">
                  আগের সেভ করা{' '}
                  {dmMode === 'cnc'
                    ? 'CNC'
                    : dmMode === 'shaper'
                      ? 'শেপায়ার্ড'
                      : 'ডাইশ ও মেশিন'}{' '}
                  তালিকা:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {(customSuggestions[dmMode] ?? []).map((item) => (
                    <div
                      key={item}
                      className={`inline-flex items-center rounded-lg border text-[11px] font-medium ${
                        dmWorkName === item
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setDmWorkName(item);
                          if (!expTitle.trim()) setExpTitle(item);
                        }}
                        className="px-2.5 py-1.5 text-left"
                      >
                        {item}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCustomSuggestion(dmMode, item)}
                        className="pr-2 pl-0.5 py-1.5 opacity-60 hover:opacity-100"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                const subLabel =
                  dmMode === 'cnc'
                    ? `CNC কাজ${dmWorkName.trim() ? ` — ${dmWorkName.trim()}` : ''}`
                    : dmMode === 'shaper'
                      ? `শেপায়ার্ড${dmWorkName.trim() ? ` — ${dmWorkName.trim()}` : ''}`
                      : dmWorkName.trim() || 'ডাইশ ও মেশিন';
                handleExpenseSubmit(
                  'ডাইশ ও মেশিন',
                  subLabel,
                  e,
                  dmMode,
                  dmWorkName.trim() || expTitle.trim(),
                  dmMode
                );
                setDmWorkName('');
              }}
              className="space-y-2.5 text-xs"
            >
              <div>
                <span className="text-[10px] text-slate-500 block mb-1">
                  {dmMode === 'cnc'
                    ? 'CNC পার্টির নাম / কাজের ধরন (কাস্টম — অটো সেভ হবে)'
                    : dmMode === 'shaper'
                      ? 'শেপায়ার্ড পার্টির নাম / কাজের ধরন (কাস্টম — অটো সেভ হবে)'
                      : 'ডাইশ / মেশিন খাত (কাস্টম — অটো সেভ হবে)'}
                </span>
                <input
                  required
                  list={`dm-suggest-${dmMode}`}
                  placeholder={
                    dmMode === 'cnc'
                      ? 'যেমন: ডাইশ CNC কাটিং / পার্টি নাম'
                      : dmMode === 'shaper'
                        ? 'যেমন: মেশিন শেপায়ার্ড কাজ / পার্টি নাম'
                        : 'যেমন: নতুন ডাইশ বানানো / মেরামত'
                  }
                  value={dmWorkName}
                  onChange={(e) => setDmWorkName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-medium"
                />
                <datalist id={`dm-suggest-${dmMode}`}>
                  {(customSuggestions[dmMode] ?? []).map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>

              <input
                required
                placeholder="বিস্তারিত বিবরণ (যেমন: ৪ ইঞ্চি ট্রে ডাইশ / জব বিবরণ)"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="টাকা (৳)"
                  value={expAmountInput}
                  onChange={(e) => setExpAmountInput(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={expPayMethod}
                  onChange={(e) => setExpPayMethod(e.target.value as PaymentMethod)}
                  className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Cash">Cash</option>
                  <option value="Bank">Bank</option>
                </select>
                <input
                  placeholder="নোট"
                  value={expNote}
                  onChange={(e) => setExpNote(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>

              {expPayMethod === 'Bank' && (
                <select
                  value={expBankName}
                  onChange={(e) => setExpBankName(e.target.value)}
                  className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                >
                  {BD_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {dmMode === 'cnc'
                  ? 'CNC খরচ সেভ করুন'
                  : dmMode === 'shaper'
                    ? 'শেপায়ার্ড খরচ সেভ করুন'
                    : 'ডাইশ ও মেশিন খরচ সেভ করুন'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4">তারিখ ও খাত</th>
                    <th className="py-3 px-3">বিবরণ</th>
                    <th className="py-3 px-4 text-right">টাকা ও অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses
                    .filter((x) => x.category === 'ডাইশ ও মেশিন')
                    .map((ex) => (
                      <tr key={ex.id} className="border-b border-slate-100">
                        <td className="py-3 px-4">
                          <span className="font-semibold text-blue-950 block">
                            {ex.subType || ex.category}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {ex.date} · {ex.paymentMethod || 'Cash'}
                            {ex.bankName ? ` (${ex.bankName})` : ''}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-700">{ex.title}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          {formatBDT(ex.amount)}
                          {renderDeleteButton('expense', ex.id)}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. Van Drivers 3 Drivers Itemized Delivery, Courier & Thursday Weekly Clear */}
      {subTab === 'van' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {vanDrivers.map((drv) => {
              const bal = vanDriverBalances.get(drv.id) ?? {
                pieces: 0,
                earned: 0,
                advanceTotal: 0,
                paid: 0,
                unpaid: 0,
              };
              const drvCred = driverAccounts.get(drv.id);
              return (
                <div
                  key={drv.id}
                  onClick={() => setSelDriverId(drv.id)}
                  className={`bg-white border rounded-xl p-4 cursor-pointer transition-colors space-y-2.5 ${
                    selectedDriver?.id === drv.id
                      ? 'border-blue-900 bg-blue-50/40'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={drv.photoUrl || LOGO_ICON_512}
                      alt={drv.name}
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1 text-xs">
                      <span className="font-bold text-slate-900 block truncate">{drv.name}</span>
                      <span className="font-mono text-slate-500 block">{drv.phone}</span>
                      {drvCred && (
                        <span className="text-[10px] font-mono text-blue-800 block">
                          ID: {drvCred.userId} {!drvCred.active ? '(বন্ধ)' : ''}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStatementTarget({ kind: 'van_driver', driverId: drv.id });
                        }}
                        title="ড্রাইভার স্টেটমেন্ট PDF / প্রিন্ট"
                        className="p-1.5 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg text-slate-800"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {canManageWorkerAuth && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openDriverCredModal(drv);
                          }}
                          title="ড্রাইভার লগইন আইডি ও পাসওয়ার্ড সেট"
                          className="p-1.5 border border-blue-200 bg-blue-50 hover:bg-blue-100 rounded-lg text-blue-900"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingDriver(drv);
                          setDrvNameInput(drv.name);
                          setDrvPhoneInput(drv.phone);
                          setDrvAddressInput(drv.address || '');
                          setDrvActiveInput(drv.active);
                          setDrvPhotoInput(drv.photoUrl || '');
                          setDrvDoubleRate(String(drv.rateDouble ?? drv.ratePerPiece));
                          setDrvSingleRate(String(drv.rateSingle ?? drv.ratePerPiece));
                          setDrv7Rate(String(drv.rate7Inch ?? drv.ratePerPiece));
                          setDrv4Rate(String(drv.rate4Inch ?? drv.ratePerPiece));
                        }}
                        title="ড্রাইভার প্রোফাইল ও পিস রেট এডিট"
                        className="p-1.5 border border-slate-300 rounded-lg hover:bg-white text-slate-700"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-[11px] font-mono text-slate-600 grid grid-cols-2 gap-1 bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <span>ডাবল: ৳{drv.rateDouble ?? drv.ratePerPiece}</span>
                    <span>সিঙ্গেল: ৳{drv.rateSingle ?? drv.ratePerPiece}</span>
                    <span>৭": ৳{drv.rate7Inch ?? drv.ratePerPiece}</span>
                    <span>৪" ট্রে: ৳{drv.rate4Inch ?? drv.ratePerPiece}</span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[11px] pt-2 border-t border-slate-100">
                    <div className="bg-slate-50 rounded-lg p-2">
                      <span className="text-[10px] text-slate-500 block">
                        কাজ ({bal.pieces} পিস)
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {formatBDT(bal.earned)}
                      </span>
                    </div>
                    <div className="bg-amber-50/70 rounded-lg p-2">
                      <span className="text-[10px] text-slate-500 block">অগ্রিম/পরিশোধ</span>
                      <span className="font-mono font-bold text-amber-800">
                        -{formatBDT(bal.paid)}
                      </span>
                    </div>
                    <div
                      className={`rounded-lg p-2 ${
                        bal.unpaid > 0
                          ? 'bg-rose-50'
                          : bal.unpaid < 0
                            ? 'bg-amber-50'
                            : 'bg-emerald-50'
                      }`}
                    >
                      <span className="text-[10px] text-slate-600 block">
                        {bal.unpaid < 0 ? 'অগ্রিম বেশি' : 'নিট পাওনা'}
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          bal.unpaid > 0
                            ? 'text-rose-700'
                            : bal.unpaid < 0
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {bal.unpaid > 0
                          ? formatBDT(bal.unpaid)
                          : bal.unpaid < 0
                            ? formatBDT(Math.abs(bal.unpaid))
                            : '৳0 (ক্লিয়ার)'}
                      </span>
                    </div>
                  </div>

                  {bal.unpaid > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleWeeklyClearConfirm(drv, bal);
                      }}
                      className="w-full h-9 bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold rounded-lg"
                    >
                      বিল ক্লিয়ার করুন — নিট পাওনা {formatBDT(bal.unpaid)}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Thursday-to-Thursday Weekly Cycle Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-blue-900" />
                <div>
                  <h3 className="text-xs font-bold text-slate-900">
                    বৃহস্পতিবার সাপ্তাহিক হিসাব চক্র (শুক্রবার → বৃহস্পতিবার ক্লোজিং)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    চলতি সপ্তাহ: {currentWeekInfo.startDateStr} থেকে {currentWeekInfo.thuDateStr} (বৃহস্পতিবার)
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {vanDriverFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() =>
                      setStatementTarget({ kind: 'van_driver', driverId: vanDriverFilter })
                    }
                    className="h-8 px-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg font-semibold inline-flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" /> ড্রাইভার স্টেটমেন্ট PDF
                  </button>
                )}
                <select
                  value={vanDriverFilter}
                  onChange={(e) => setVanDriverFilter(e.target.value)}
                  className="h-8 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="all">সব ড্রাইভার</option>
                  {vanDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  value={vanWeekFilter}
                  onChange={(e) => setVanWeekFilter(e.target.value)}
                  className="h-8 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                >
                  <option value="all">সকল সপ্তাহ</option>
                  {thursdayWeeksSummary.map((w) => (
                    <option key={w.info.weekKey} value={w.info.weekKey}>
                      বৃহ. {w.info.thuDateStr} ({w.info.startDateStr}→)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {thursdayWeeksSummary.slice(0, 4).map((w) => {
                const isSelected = vanWeekFilter === w.info.weekKey;
                return (
                  <button
                    key={w.info.weekKey}
                    type="button"
                    onClick={() =>
                      setVanWeekFilter(isSelected ? 'all' : w.info.weekKey)
                    }
                    className={`text-left p-3 rounded-lg border text-xs transition-colors ${
                      isSelected
                        ? 'border-blue-900 bg-blue-50/70'
                        : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    <div className="font-bold text-slate-900 flex items-center justify-between gap-1">
                      <span>{w.info.labelBn}</span>
                      {w.info.weekKey === currentWeekInfo.weekKey && (
                        <span className="text-[10px] font-semibold text-blue-800">চলতি</span>
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                      {w.info.startDateStr} → {w.info.thuDateStr}
                    </div>
                    <div className="flex justify-between font-mono text-[11px] mt-2 pt-1.5 border-t border-slate-200 gap-2">
                      <span className="text-slate-600">
                        {w.pieces} পিস · আয় {formatBDT(w.earned)}
                      </span>
                      <span
                        className={
                          w.unpaid > 0
                            ? 'text-rose-700 font-bold'
                            : w.unpaid < 0
                              ? 'text-amber-700 font-bold'
                              : 'text-emerald-700 font-bold'
                        }
                      >
                        {w.unpaid > 0
                          ? `পাওনা ${formatBDT(w.unpaid)}`
                          : w.unpaid < 0
                            ? `অগ্রিম ${formatBDT(Math.abs(w.unpaid))}`
                            : 'ক্লিয়ার ৳0'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {editingDriver && (
            <form
              onSubmit={handleSaveDriverRates}
              className="bg-white border border-blue-900 rounded-xl p-4 space-y-3 text-xs"
            >
              <div className="font-bold text-slate-900">
                {editingDriver.name} — প্রোফাইল ও প্রোডাক্ট অনুযায়ী পিস রেট আপডেট
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <span className="text-[10px] text-slate-500 block">নাম</span>
                  <input
                    required
                    value={drvNameInput}
                    onChange={(e) => setDrvNameInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মোবাইল</span>
                  <input
                    required
                    value={drvPhoneInput}
                    onChange={(e) => setDrvPhoneInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">ঠিকানা</span>
                  <input
                    value={drvAddressInput}
                    onChange={(e) => setDrvAddressInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <span className="text-[10px] text-slate-500 block">ডাবল ক্যাসিং (৳)</span>
                  <input
                    type="number"
                    step="0.25"
                    value={drvDoubleRate}
                    onChange={(e) => setDrvDoubleRate(e.target.value)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">সিঙ্গেল ক্যাসিং (৳)</span>
                  <input
                    type="number"
                    step="0.25"
                    value={drvSingleRate}
                    onChange={(e) => setDrvSingleRate(e.target.value)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">৭" ৩ কোয়ার্টার (৳)</span>
                  <input
                    type="number"
                    step="0.25"
                    value={drv7Rate}
                    onChange={(e) => setDrv7Rate(e.target.value)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">৪" ট্রে (৳)</span>
                  <input
                    type="number"
                    step="0.25"
                    value={drv4Rate}
                    onChange={(e) => setDrv4Rate(e.target.value)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={drvActiveInput}
                      onChange={(e) => setDrvActiveInput(e.target.checked)}
                    />
                    <span>সক্রিয় ড্রাইভার</span>
                  </label>
                  <label className="h-9 px-3 border border-slate-300 rounded-lg inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" /> ছবি পরিবর্তন
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            setDrvPhotoInput(await compressPhoto(file));
                          } catch {
                            // ignore
                          }
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingDriver(null)}
                    className="h-9 px-3 border border-slate-300 rounded-lg"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-4 bg-blue-900 text-white font-semibold rounded-lg"
                  >
                    প্রোফাইল ও রেট সেভ
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  দৈনিক ডেলিভারি / অগ্রিম ও কুরিয়ার হিসাব
                </h2>
                <form onSubmit={handleVanSubmit} className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setVanEntryType('delivery')}
                      className={`h-8 rounded-md font-semibold ${
                        vanEntryType === 'delivery' ? 'bg-blue-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      ডেলিভারি হিসাব
                    </button>
                    <button
                      type="button"
                      onClick={() => setVanEntryType('advance')}
                      className={`h-8 rounded-md font-semibold ${
                        vanEntryType === 'advance' ? 'bg-blue-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      অগ্রিম টাকা (Advance)
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selDriverId}
                      onChange={(e) => setSelDriverId(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                    >
                      {vanDrivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={vanDate}
                      onChange={(e) => setVanDate(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>

                  {vanEntryType === 'delivery' && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="text-[10px] text-slate-500 block">
                            ডাবল ক্যাসিং (৳{rDouble})
                          </span>
                          <input
                            type="number"
                            min={0}
                            placeholder="পিস"
                            value={vanDoubleInput}
                            onChange={(e) => setVanDoubleInput(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">
                            সিঙ্গেল ক্যাসিং (৳{rSingle})
                          </span>
                          <input
                            type="number"
                            min={0}
                            placeholder="পিস"
                            value={vanSingleInput}
                            onChange={(e) => setVanSingleInput(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">
                            ৭ ইঞ্চি ৩ কোয়ার্টার (৳{r7})
                          </span>
                          <input
                            type="number"
                            min={0}
                            placeholder="পিস"
                            value={van7InchInput}
                            onChange={(e) => setVan7InchInput(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-500 block">
                            ৪ ইঞ্চি ট্রে (৳{r4})
                          </span>
                          <input
                            type="number"
                            min={0}
                            placeholder="পিস"
                            value={van4InchInput}
                            onChange={(e) => setVan4InchInput(e.target.value)}
                            className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2 bg-slate-50 border border-slate-200 rounded-lg">
                        <input
                          placeholder="আদার্স পণ্যের নাম"
                          value={vanOtherName}
                          onChange={(e) => setVanOtherName(e.target.value)}
                          className="h-9 px-2 border border-slate-300 rounded bg-white"
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="পিস"
                          value={vanOtherQtyInput}
                          onChange={(e) => setVanOtherQtyInput(e.target.value)}
                          className="h-9 px-2 border border-slate-300 rounded bg-white font-mono"
                        />
                        <input
                          type="number"
                          min={0}
                          step="0.25"
                          placeholder="রেট (৳)"
                          value={vanOtherRateInput}
                          onChange={(e) => setVanOtherRateInput(e.target.value)}
                          className="h-9 px-2 border border-slate-300 rounded bg-white font-mono"
                        />
                      </div>

                      <input
                        placeholder="কোন কুরিয়ারে / কোথায় ডেলিভারি (যেমন: বাবুবাজার সুন্দরবন)"
                        value={vanCourierLoc}
                        onChange={(e) => setVanCourierLoc(e.target.value)}
                        className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                      />

                      <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg flex justify-between font-mono font-bold">
                        <span>মোট ({totalVanPieces} পিস) বিল:</span>
                        <span className="text-blue-950">{formatBDT(calcVanWage)}</span>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="text-[11px] font-medium text-slate-600 block mb-1">
                      {vanEntryType === 'advance'
                        ? 'অগ্রিম টাকার পরিমাণ (৳)'
                        : 'তাৎক্ষণিক নগদ পরিশোধ (ঐচ্ছিক — খালি রাখলে বকেয়া বিলে যোগ হবে)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      required={vanEntryType === 'advance'}
                      placeholder={
                        vanEntryType === 'advance'
                          ? 'যেমন: 500'
                          : 'খালি রাখলে ৳0 পরিশোধ (সাপ্তাহিক বিলে যোগ হবে)'
                      }
                      value={vanPaidInput}
                      onChange={(e) => setVanPaidInput(e.target.value)}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <input
                    placeholder="নোট"
                    value={vanNote}
                    onChange={(e) => setVanNote(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                  >
                    {vanEntryType === 'advance' ? 'অগ্রিম এন্ট্রি করুন' : 'ডেলিভারি হিসাব সেভ করুন'}
                  </button>
                </form>
              </div>

              {/* Add New Van Driver */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5 text-xs">
                <h3 className="font-bold text-slate-900">নতুন ভ্যান চালক যোগ করুন</h3>
                <form onSubmit={handleAddDriver} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      placeholder="চালকের নাম"
                      value={newDriverName}
                      onChange={(e) => setNewDriverName(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg"
                    />
                    <input
                      required
                      placeholder="মোবাইল নাম্বার"
                      value={newDriverPhone}
                      onChange={(e) => setNewDriverPhone(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 items-center">
                    <input
                      type="number"
                      step="0.5"
                      placeholder="গড় রেট/পিস (৳)"
                      value={newDriverRateInput}
                      onChange={(e) => setNewDriverRateInput(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                    <label className="h-9 px-2.5 border border-slate-300 rounded-lg flex items-center gap-1.5 cursor-pointer text-slate-600">
                      <Camera className="w-3.5 h-3.5" /> ছবি আপলোড
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            setNewDriverPhoto(await compressPhoto(file));
                          } catch {
                            // ignore
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="h-9 px-4 bg-slate-900 text-white font-semibold rounded-lg"
                  >
                    চালক যুক্ত করুন
                  </button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 font-bold text-xs text-slate-800 flex items-center justify-between">
                <span>ভ্যানগাড়ি ডেলিভারি, কুরিয়ার ও বৃহস্পতিবার সাপ্তাহিক তালিকা ({filteredVanLogs.length} টি)</span>
                {(vanWeekFilter !== 'all' || vanDriverFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setVanWeekFilter('all');
                      setVanDriverFilter('all');
                    }}
                    className="text-[11px] text-blue-800 hover:underline font-medium"
                  >
                    ফিল্টার রিসেট
                  </button>
                )}
              </div>
              <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-4">তারিখ ও চালক</th>
                      <th className="py-2.5 px-3">আইটেম ও কুরিয়ার</th>
                      <th className="py-2.5 px-3 text-right">মজুরি</th>
                      <th className="py-2.5 px-4 text-right">পরিশোধ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredVanLogs.map((l) => {
                      const wk = getThursdayWeekInfo(l.date);
                      return (
                        <tr key={l.id} className="border-b border-slate-100">
                          <td className="py-2.5 px-4">
                            <span className="font-semibold text-slate-900 block">{l.driverName}</span>
                            <span className="text-[11px] font-mono text-slate-500 block">{l.date}</span>
                            <span className="text-[10px] text-blue-800 block">
                              বৃহ. ক্লোজিং: {wk.thuDateStr}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            {l.entryType === 'advance' ? (
                              <span className="text-amber-700 font-semibold">অগ্রিম টাকা</span>
                            ) : l.entryType === 'weekly_clear' ? (
                              <span className="text-emerald-700 font-semibold">সাপ্তাহিক বিল ক্লিয়ার</span>
                            ) : (
                              <span className="block text-slate-800">
                                {l.piecesDelivered} পিস{' '}
                                {l.doubleQty ? `(ডাবল ${l.doubleQty}) ` : ''}
                                {l.singleQty ? `(সিঙ্গেল ${l.singleQty}) ` : ''}
                                {l.sevenInchQty ? `(৭" ${l.sevenInchQty}) ` : ''}
                                {l.fourInchQty ? `(৪" ${l.fourInchQty}) ` : ''}
                                {l.otherQty ? `(${l.otherItemName || 'আদার্স'} ${l.otherQty})` : ''}
                              </span>
                            )}
                            <span className="text-[11px] text-slate-500">
                              {l.courierLocation ? `${l.courierLocation} · ` : ''}
                              {l.note}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold">
                            {l.entryType === 'delivery' ? formatBDT(l.totalWage) : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold whitespace-nowrap">
                            <span
                              className={
                                l.entryType === 'advance'
                                  ? 'text-amber-700'
                                  : l.paidAmount > 0
                                    ? 'text-emerald-700'
                                    : 'text-slate-500'
                              }
                            >
                              {l.entryType === 'advance'
                                ? `-${formatBDT(l.paidAmount)} (অগ্রিম)`
                                : l.entryType === 'weekly_clear'
                                  ? `${formatBDT(l.paidAmount)} (ক্লিয়ার)`
                                  : l.paidAmount > 0
                                    ? formatBDT(l.paidAmount)
                                    : 'বকেয়া (৳0)'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVanLog(l);
                                setEditVanPaidInput(String(l.paidAmount));
                                setEditVanDateInput(l.date);
                                setEditVanCourierInput(l.courierLocation || '');
                                setEditVanNoteInput(l.note || '');
                              }}
                              title="পরিশোধ বা নোট সংশোধন করুন"
                              className="inline-flex items-center justify-center ml-2 p-1 text-slate-400 hover:text-blue-700 rounded"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {renderDeleteButton('van_log', l.id)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Edit Van Delivery Log Modal */}
          {editingVanLog && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
              onClick={() => setEditingVanLog(null)}
            >
              <div
                className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-5 space-y-3 my-auto text-xs"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">ভ্যান হিসাব সংশোধন করুন</h3>
                    <p className="text-[11px] text-slate-500">
                      {editingVanLog.driverName} ·{' '}
                      {editingVanLog.entryType === 'advance'
                        ? 'অগ্রিম গ্রহণ'
                        : editingVanLog.entryType === 'weekly_clear'
                          ? 'বিল ক্লিয়ার'
                          : `ডেলিভারি ${editingVanLog.piecesDelivered} পিস (আয় ${formatBDT(editingVanLog.totalWage)})`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingVanLog(null)}
                    className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nextPaid = Math.max(0, Number(toEnDigits(editVanPaidInput)) || 0);
                    updateVanDeliveryLog(editingVanLog.id, {
                      paidAmount: nextPaid,
                      date: editVanDateInput || editingVanLog.date,
                      courierLocation: editVanCourierInput.trim() || undefined,
                      note: editVanNoteInput.trim(),
                    });
                    setEditingVanLog(null);
                    showToast('ভ্যান হিসাব আপডেট করা হয়েছে।');
                  }}
                  className="space-y-2.5"
                >
                  <div>
                    <label className="text-slate-600 font-medium block mb-1">
                      {editingVanLog.entryType === 'advance'
                        ? 'অগ্রিম টাকার পরিমাণ (৳)'
                        : 'নগদ পরিশোধ / গ্রহণ (বকেয়া রাখতে 0 লিখুন)'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        value={editVanPaidInput}
                        onChange={(e) => setEditVanPaidInput(e.target.value)}
                        className="flex-1 h-9 px-3 border border-slate-300 rounded-lg font-mono"
                      />
                      {editingVanLog.entryType === 'delivery' && (
                        <button
                          type="button"
                          onClick={() => setEditVanPaidInput('0')}
                          className="h-9 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg"
                        >
                          বকেয়া (৳0) করুন
                        </button>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-600 font-medium block mb-1">তারিখ</label>
                    <input
                      type="date"
                      value={editVanDateInput}
                      onChange={(e) => setEditVanDateInput(e.target.value)}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  {editingVanLog.entryType === 'delivery' && (
                    <div>
                      <label className="text-slate-600 font-medium block mb-1">কুরিয়ার / স্থান</label>
                      <input
                        value={editVanCourierInput}
                        onChange={(e) => setEditVanCourierInput(e.target.value)}
                        className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                      />
                    </div>
                  )}
                  <div>
                    <label className="text-slate-600 font-medium block mb-1">নোট</label>
                    <input
                      value={editVanNoteInput}
                      onChange={(e) => setEditVanNoteInput(e.target.value)}
                      className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingVanLog(null)}
                      className="h-9 px-3 border border-slate-300 rounded-lg"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      className="h-9 px-4 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                    >
                      আপডেট সেভ করুন
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Van Driver Portal Login ID & Password Modal */}
          {credModalDriver && canManageWorkerAuth && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
              onClick={() => setCredModalDriver(null)}
            >
              <div
                className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4 my-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      ভ্যান ড্রাইভার পোর্টাল লগইন সেট করুন
                    </h3>
                    <p className="text-xs text-slate-500">
                      {credModalDriver.name} · পোর্টাল: <span className="font-mono">/staff</span> বা <span className="font-mono">/স্টাফ</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCredModalDriver(null)}
                    className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {drvCredError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
                    {drvCredError}
                  </div>
                )}

                <form onSubmit={handleSaveDriverCred} className="space-y-3 text-xs">
                  <div>
                    <label className="text-slate-600 font-medium block mb-1">
                      ইউজার আইডি (User ID — ইংরেজি অক্ষর/সংখ্যা)
                    </label>
                    <input
                      required
                      minLength={3}
                      maxLength={32}
                      placeholder="যেমন: kamal_van1"
                      value={drvCredUserId}
                      onChange={(e) => setDrvCredUserId(e.target.value)}
                      className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-slate-600 font-medium block mb-1">
                      পাসওয়ার্ড{' '}
                      {driverAccounts.has(credModalDriver.id)
                        ? '(পরিবর্তন না করলে খালি রাখুন)'
                        : '(সর্বনিম্ন ৪ অক্ষর)'}
                    </label>
                    <div className="relative">
                      <input
                        type={drvCredShowPass ? 'text' : 'password'}
                        required={!driverAccounts.has(credModalDriver.id)}
                        minLength={4}
                        placeholder="ড্রাইভারের লগইন পাসওয়ার্ড দিন"
                        value={drvCredPassword}
                        onChange={(e) => setDrvCredPassword(e.target.value)}
                        className="w-full h-10 px-3 pr-10 border border-slate-300 rounded-lg font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setDrvCredShowPass((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      >
                        {drvCredShowPass ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={drvCredActive}
                      onChange={(e) => setDrvCredActive(e.target.checked)}
                    />
                    <span>লগইন এক্সেস চালু রাখুন (Active)</span>
                  </label>
                  <button
                    type="submit"
                    disabled={drvCredSaving}
                    className="w-full h-10 bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white font-semibold rounded-lg"
                  >
                    {drvCredSaving ? 'সংরক্ষণ হচ্ছে...' : 'লগইন তথ্য সেভ করুন'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Monthly Fixed Bills, Bank Loans (IDLC & BRAC), Trade License, TIN Return & Monthly VAT */}
      {subTab === 'monthly' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bank Loan Cards (IDLC & BRAC) */}
            <div className="lg:col-span-7 space-y-4">
              {bankLoans.map((loan) => {
                const remaining = Math.max(0, loan.totalLoanAmount - loan.totalPaid);
                const pct =
                  loan.totalLoanAmount > 0
                    ? Math.min(100, Math.round((loan.totalPaid / loan.totalLoanAmount) * 100))
                    : 0;
                const draft = loanPayDrafts[loan.id] ?? {
                  amount: '',
                  date: expDate || todayBdDate(),
                  method: 'Bank' as const,
                  note: '',
                };
                const setDraft = (patch: Partial<typeof draft>) =>
                  setLoanPayDrafts((prev) => ({
                    ...prev,
                    [loan.id]: { ...draft, ...patch },
                  }));

                return (
                  <div
                    key={loan.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-blue-900" />
                          {loan.bankName}
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          A/C: {loan.accountNo} · মাসিক কিস্তি: {formatBDT(loan.monthlyInstallment)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-rose-700">
                          বকেয়া: {formatBDT(remaining)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setStatementTarget({ kind: 'bank_loan', loanId: loan.id })
                          }
                          className="h-8 px-2.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" /> স্টেটমেন্ট PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLoan(loan);
                            setEditLoanAccountNo(loan.accountNo || '');
                            setEditLoanTotal(String(loan.totalLoanAmount || 0));
                            setEditLoanPaidAmt(String(loan.totalPaid || 0));
                            setEditLoanEmi(String(loan.monthlyInstallment || 0));
                            setEditLoanPaidInst(String(loan.paidInstallments ?? 0));
                            setEditLoanRemInst(String(loan.remainingInstallments ?? 0));
                            setEditLoanNextDate(loan.nextInstallmentDate || '');
                            setEditLoanNote(loan.note || '');
                          }}
                          className="h-8 px-2.5 border border-slate-300 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" /> কিস্তি ও হিসাব সেটআপ
                        </button>
                      </div>
                    </div>

                    {/* Installment Tracking Metrics */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                        <span className="text-slate-600 block">কিস্তি গেছে</span>
                        <strong className="font-mono text-emerald-800 text-xs">
                          {loan.paidInstallments ?? 0} টি
                        </strong>
                      </div>
                      <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg">
                        <span className="text-slate-600 block">কিস্তি বাকি</span>
                        <strong className="font-mono text-rose-800 text-xs">
                          {loan.remainingInstallments ?? 0} টি
                        </strong>
                      </div>
                      <div className="p-2 bg-blue-50 border border-blue-200 rounded-lg">
                        <span className="text-slate-600 block">কিস্তি জমার তারিখ</span>
                        <strong className="font-mono text-blue-950 text-xs">
                          {loan.nextInstallmentDate || 'সেট করুন'}
                        </strong>
                      </div>
                      <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">
                        <span className="text-slate-600 block">সর্বশেষ জমা</span>
                        <strong className="font-mono text-slate-800 text-xs">
                          {loan.lastPaidDate || 'এখনো হয়নি'}
                        </strong>
                      </div>
                    </div>

                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-900" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex justify-between text-xs font-mono text-slate-600">
                      <span>মোট লোন: {formatBDT(loan.totalLoanAmount)}</span>
                      <span className="text-emerald-700 font-semibold">
                        পরিশোধিত: {formatBDT(loan.totalPaid)} ({pct}%)
                      </span>
                    </div>

                    <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                      <input
                        type="number"
                        placeholder={`কিস্তি (৳${loan.monthlyInstallment})`}
                        value={draft.amount}
                        onChange={(e) => setDraft({ amount: e.target.value })}
                        className="sm:col-span-3 h-9 px-3 border border-slate-300 rounded-lg font-mono"
                      />
                      <input
                        type="date"
                        value={draft.date}
                        onChange={(e) => setDraft({ date: e.target.value })}
                        title="কিস্তি জমার তারিখ"
                        className="sm:col-span-3 h-9 px-2 border border-slate-300 rounded-lg font-mono"
                      />
                      <select
                        value={draft.method}
                        onChange={(e) => setDraft({ method: e.target.value as 'Bank' | 'Cash' })}
                        className="sm:col-span-2 h-9 px-2 border border-slate-300 rounded-lg bg-white font-medium"
                      >
                        <option value="Bank">Bank</option>
                        <option value="Cash">Cash</option>
                      </select>
                      <input
                        type="text"
                        placeholder="নোট / কিস্তি নং"
                        value={draft.note}
                        onChange={(e) => setDraft({ note: e.target.value })}
                        className="sm:col-span-4 h-9 px-3 border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const amt =
                            Number(toEnDigits(draft.amount)) || loan.monthlyInstallment;
                          if (amt <= 0) return;
                          recordLoanPayment(
                            loan.id,
                            amt,
                            draft.date || todayBdDate(),
                            draft.note,
                            draft.method,
                            loan.bankName
                          );
                          setDraft({ amount: '', note: '' });
                          showToast(
                            `${loan.bankName}-এ ${formatBDT(amt)} (${draft.method}) কিস্তি জমা হয়েছে।`
                          );
                        }}
                        className="sm:col-span-12 h-9 px-4 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                      >
                        কিস্তি জমা দিন ({draft.date || todayBdDate()})
                      </button>
                    </div>
                  </div>
                );
              })}

              {editingLoan && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    updateBankLoan(editingLoan.id, {
                      accountNo: editLoanAccountNo.trim() || editingLoan.accountNo,
                      totalLoanAmount: Math.max(0, Number(toEnDigits(editLoanTotal)) || 0),
                      totalPaid: Math.max(0, Number(toEnDigits(editLoanPaidAmt)) || 0),
                      monthlyInstallment: Math.max(0, Number(toEnDigits(editLoanEmi)) || 0),
                      paidInstallments: Math.max(0, Number(toEnDigits(editLoanPaidInst)) || 0),
                      remainingInstallments: Math.max(0, Number(toEnDigits(editLoanRemInst)) || 0),
                      nextInstallmentDate: editLoanNextDate,
                      note: editLoanNote.trim(),
                    });
                    setEditingLoan(null);
                    showToast(`${editingLoan.bankName}-এর কিস্তি ও হিসাব আপডেট হয়েছে।`);
                  }}
                  className="bg-white border border-blue-900 rounded-xl p-4 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="font-bold text-slate-900">
                      {editingLoan.bankName} — লোন, কিস্তি সংখ্যা ও তারিখ সেটআপ
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingLoan(null)}
                      className="text-slate-500 hover:text-slate-900"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div>
                      <span className="text-[10px] text-slate-500 block">অ্যাকাউন্ট / লোন নং</span>
                      <input
                        value={editLoanAccountNo}
                        onChange={(e) => setEditLoanAccountNo(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">মোট লোন (৳)</span>
                      <input
                        type="number"
                        min={0}
                        value={editLoanTotal}
                        onChange={(e) => setEditLoanTotal(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">এখন পর্যন্ত জমা (৳)</span>
                      <input
                        type="number"
                        min={0}
                        value={editLoanPaidAmt}
                        onChange={(e) => setEditLoanPaidAmt(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">মাসিক কিস্তির টাকা (৳)</span>
                      <input
                        type="number"
                        min={0}
                        value={editLoanEmi}
                        onChange={(e) => setEditLoanEmi(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">কয়টা কিস্তি গেছে</span>
                      <input
                        type="number"
                        min={0}
                        value={editLoanPaidInst}
                        onChange={(e) => setEditLoanPaidInst(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono font-bold text-emerald-800"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">কয়টা কিস্তি বাকি</span>
                      <input
                        type="number"
                        min={0}
                        value={editLoanRemInst}
                        onChange={(e) => setEditLoanRemInst(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono font-bold text-rose-800"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <span className="text-[10px] text-slate-500 block">কিস্তি জমার তারিখ</span>
                      <input
                        type="date"
                        value={editLoanNextDate}
                        onChange={(e) => setEditLoanNextDate(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">নোট</span>
                      <input
                        value={editLoanNote}
                        onChange={(e) => setEditLoanNote(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingLoan(null)}
                      className="h-9 px-3 border border-slate-300 rounded-lg"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      className="h-9 px-4 bg-blue-900 text-white font-semibold rounded-lg"
                    >
                      লোন সেটআপ সেভ করুন
                    </button>
                  </div>
                </form>
              )}

              {/* Add another bank loan */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                <h3 className="font-bold text-slate-900">নতুন ব্যাংক লোন যোগ</h3>
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                  <input
                    placeholder="ব্যাংকের নাম"
                    value={newBankName}
                    onChange={(e) => setNewBankName(e.target.value)}
                    className="sm:col-span-2 h-9 px-3 border border-slate-300 rounded-lg"
                  />
                  <input
                    type="number"
                    placeholder="মোট লোন (৳)"
                    value={newLoanTotal}
                    onChange={(e) => setNewLoanTotal(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="number"
                    placeholder="মাসিক কিস্তি"
                    value={newLoanEmi}
                    onChange={(e) => setNewLoanEmi(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="number"
                    placeholder="মোট কিস্তি সংখ্যা"
                    value={newLoanInstCount}
                    onChange={(e) => setNewLoanInstCount(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="date"
                    title="কিস্তি জমার তারিখ"
                    value={newLoanNextDate}
                    onChange={(e) => setNewLoanNextDate(e.target.value)}
                    className="h-9 px-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const totalAmt = Number(toEnDigits(newLoanTotal));
                    if (!newBankName.trim() || !Number.isFinite(totalAmt) || totalAmt <= 0)
                      return;
                    const remInst = Math.max(0, Number(toEnDigits(newLoanInstCount)) || 0);
                    addBankLoan({
                      bankName: newBankName.trim(),
                      accountNo: 'New Loan',
                      totalLoanAmount: totalAmt,
                      totalPaid: 0,
                      monthlyInstallment: Number(toEnDigits(newLoanEmi)) || 10000,
                      paidInstallments: 0,
                      remainingInstallments: remInst,
                      nextInstallmentDate: newLoanNextDate || '',
                      note: '',
                    });
                    setNewBankName('');
                    setNewLoanTotal('');
                    setNewLoanEmi('');
                    setNewLoanInstCount('');
                    setNewLoanNextDate('');
                    showToast('নতুন ব্যাংক লোন যুক্ত হয়েছে।');
                  }}
                  className="h-9 px-4 bg-slate-900 text-white font-semibold rounded-lg"
                >
                  যোগ করুন
                </button>
              </div>
            </div>

            {/* Right Column: License / Yearly TIN / Monthly VAT + Monthly Fixed Bills */}
            <div className="lg:col-span-5 space-y-5">
              {/* Dedicated Trade License, Yearly TIN Return & Monthly VAT Card */}
              <div className="bg-white border border-blue-200 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-blue-950">
                  লাইসেন্স, ইয়ারলি টিন (TIN) রিটার্ন ও মাসিক ভ্যাট (VAT)
                </h2>
                {renderSavedProfilePicker('license_vat')}
                <div className="flex flex-wrap gap-1.5">
                  {(customSuggestions.license_vat ?? []).map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setLicTitle(item)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        licTitle === item
                          ? 'bg-blue-900 text-white border-blue-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleLicenseVatSubmit} className="space-y-2.5 text-xs">
                  <input
                    required
                    list="license-vat-suggest"
                    placeholder="ট্রেড লাইসেন্স / ইয়ারলি টিন রিটার্ন / মাসিক ভ্যাট (কাস্টম লিখুন)"
                    value={licTitle}
                    onChange={(e) => setLicTitle(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-medium"
                  />
                  <datalist id="license-vat-suggest">
                    {(customSuggestions.license_vat ?? []).map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="টাকা (৳)"
                      value={licAmountInput}
                      onChange={(e) => setLicAmountInput(e.target.value)}
                      className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                    <input
                      type="date"
                      value={licDate}
                      onChange={(e) => setLicDate(e.target.value)}
                      className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={licMethod}
                      onChange={(e) => setLicMethod(e.target.value as PaymentMethod)}
                      className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Cash">Cash (নগদ)</option>
                      <option value="Bank">Bank (ব্যাংক)</option>
                    </select>
                    <input
                      placeholder="নোট / চালান নং"
                      value={licNote}
                      onChange={(e) => setLicNote(e.target.value)}
                      className="h-9 px-3 border border-slate-300 rounded-lg"
                    />
                  </div>
                  {licMethod === 'Bank' && (
                    <select
                      value={licBankName}
                      onChange={(e) => setLicBankName(e.target.value)}
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                    >
                      {BD_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="submit"
                    className="w-full h-9 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                  >
                    লাইসেন্স / টিন / ভ্যাট এন্ট্রি সেভ করুন
                  </button>
                </form>

                <div className="pt-2 border-t border-slate-100 space-y-1.5 max-h-40 overflow-y-auto">
                  {expenses
                    .filter((x) => x.category === 'লাইসেন্স ও বাৎসরিক কর')
                    .map((ex) => (
                      <div
                        key={ex.id}
                        className="flex justify-between items-center text-xs border-b border-slate-100 pb-1"
                      >
                        <div>
                          <span className="font-semibold block">{ex.title}</span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {ex.date} · {ex.paymentMethod || 'Cash'}
                            {ex.note ? ` · ${ex.note}` : ''}
                          </span>
                        </div>
                        <span className="font-mono font-bold tabular-nums whitespace-nowrap">
                          {formatBDT(ex.amount)}
                          {renderDeleteButton('expense', ex.id)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Electricity, Rent & Tea Expense Form */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <h2 className="text-sm font-bold text-slate-900">
                  বিদ্যুৎ বিল, ঘর ভাড়া ও চা-নাস্তা এন্ট্রি
                </h2>
                {renderSavedProfilePicker('utility_bill')}
                <form
                  onSubmit={(e) =>
                    handleExpenseSubmit(
                      expCat,
                      undefined,
                      e,
                      'general_expense',
                      expTitle,
                      'utility_bill'
                    )
                  }
                  className="space-y-2.5 text-xs"
                >
                  <select
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="বিদ্যুৎ বিল">বিদ্যুৎ বিল (Electricity)</option>
                    <option value="ওয়াশা পানি ও গ্যাস বিল">ওয়াশা পানি ও গ্যাস বিল</option>
                    <option value="ঘর ভাড়া">ঘর / কারখানা ভাড়া (Rent)</option>
                    <option value="চা-নাস্তা আপ্যায়ন">দৈনিক চা-নাস্তা ও আপ্যায়ন</option>
                    <option value="পরিবহন ও লেবার">পরিবহন ও লেবার</option>
                  </select>
                  <input
                    required
                    list="monthly-general-suggest"
                    placeholder="বিবরণ (যেমন: ডিসেম্বর মাসের বিদ্যুৎ বিল)"
                    value={expTitle}
                    onChange={(e) => setExpTitle(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                  <datalist id="monthly-general-suggest">
                    {(customSuggestions.general_expense ?? []).map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      required
                      min={1}
                      placeholder="টাকা (৳)"
                      value={expAmountInput}
                      onChange={(e) => setExpAmountInput(e.target.value)}
                      className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                    <input
                      type="date"
                      value={expDate}
                      onChange={(e) => setExpDate(e.target.value)}
                      className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <select
                    value={expPayMethod}
                    onChange={(e) => setExpPayMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Cash">Cash (নগদ)</option>
                    <option value="Bank">Bank (ব্যাংক)</option>
                  </select>
                  {expPayMethod === 'Bank' && (
                    <select
                      value={expBankName}
                      onChange={(e) => setExpBankName(e.target.value)}
                      className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                    >
                      {BD_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="submit"
                    className="w-full h-9 bg-slate-900 text-white font-semibold rounded-lg"
                  >
                    বিল / খরচ সেভ করুন
                  </button>
                </form>

                <div className="pt-3 border-t border-slate-200 space-y-2 max-h-56 overflow-y-auto">
                  {expenses
                    .filter(
                      (x) =>
                        x.category === 'বিদ্যুৎ বিল' ||
                        x.category === 'ওয়াশা পানি ও গ্যাস বিল' ||
                        x.category === 'ঘর ভাড়া' ||
                        x.category === 'চা-নাস্তা আপ্যায়ন' ||
                        x.category === 'পরিবহন ও লেবার' ||
                        x.category === 'ব্যাংক লোন কিস্তি'
                    )
                    .map((ex) => (
                      <div
                        key={ex.id}
                        className="flex justify-between items-center text-xs border-b border-slate-100 pb-1.5"
                      >
                        <div>
                          <span className="font-semibold block">{ex.title}</span>
                          <span className="text-[11px] text-slate-500">
                            {ex.date} · {ex.category} · {ex.paymentMethod || 'Cash'}
                          </span>
                        </div>
                        <span className="font-mono font-bold tabular-nums whitespace-nowrap">
                          {formatBDT(ex.amount)}
                          {renderDeleteButton('expense', ex.id)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. Boss Daily / Monthly Expense */}
      {subTab === 'boss' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">বসের দৈনিক ও মাসিক খরচ</h2>
            {renderSavedProfilePicker('general_party')}
            <form
              onSubmit={(e) =>
                handleExpenseSubmit('বসের খরচ', undefined, e, undefined, undefined, 'general_party')
              }
              className="space-y-3 text-xs"
            >
              <input
                required
                placeholder="খরচের বিবরণ (যেমন: বসের হাত খরচ / যাতায়াত)"
                value={expTitle}
                onChange={(e) => setExpTitle(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="টাকা (৳)"
                  value={expAmountInput}
                  onChange={(e) => setExpAmountInput(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <select
                value={expPayMethod}
                onChange={(e) => setExpPayMethod(e.target.value as PaymentMethod)}
                className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="Cash">Cash (নগদ)</option>
                <option value="Bank">Bank (ব্যাংক)</option>
              </select>
              {expPayMethod === 'Bank' && (
                <select
                  value={expBankName}
                  onChange={(e) => setExpBankName(e.target.value)}
                  className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                >
                  {BD_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                বসের খরচ যোগ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-3">বিবরণ</th>
                  <th className="py-3 px-4 text-right">টাকা ও অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {expenses
                  .filter((x) => x.category === 'বসের খরচ')
                  .map((ex) => (
                    <tr key={ex.id} className="border-b border-slate-100">
                      <td className="py-3 px-4 font-mono text-slate-500">
                        {ex.date} · {ex.paymentMethod || 'Cash'}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900">{ex.title}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap">
                        {formatBDT(ex.amount)}
                        {renderDeleteButton('expense', ex.id)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            </div>
          </div>
        </div>
      )}
      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction?.title ?? 'নিশ্চিত করুন'}
        message={confirmAction?.message ?? ''}
        detail={confirmAction?.detail}
        confirmLabel={confirmAction?.confirmLabel ?? 'নিশ্চিত'}
        tone={confirmAction?.tone ?? 'danger'}
        onConfirm={() => {
          if (confirmAction?.kind === 'delete' && confirmAction.entityType && confirmAction.id) {
            archiveAndDeleteRecord(confirmAction.entityType, confirmAction.id);
          } else if (
            confirmAction?.kind === 'weekly_clear' &&
            confirmAction.drv &&
            confirmAction.unpaid
          ) {
            executeWeeklyClear(confirmAction.drv, confirmAction.unpaid);
          }
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />

      {/* Supplier Add / Edit Profile Modal */}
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
                {editingSupplier ? 'সাপ্লায়ার প্রোফাইল এডিট' : 'নতুন সাপ্লায়ার প্রোফাইল'}
              </h3>
              <button
                type="button"
                onClick={() => setSupModalOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSupplierProfile} className="space-y-2.5">
              <div>
                <span className="text-[10px] text-slate-500 block mb-1">
                  সাপ্লায়ার / প্রতিষ্ঠানের নাম *
                </span>
                <input
                  required
                  placeholder="যেমন: A R ENTERPRISE"
                  value={supNameInput}
                  onChange={(e) => setSupNameInput(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-semibold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">দায়িত্বপ্রাপ্ত ব্যক্তি</span>
                  <input
                    placeholder="যোগাযোগের নাম"
                    value={supContactInput}
                    onChange={(e) => setSupContactInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">মোবাইল নাম্বার</span>
                  <input
                    placeholder="017..."
                    value={supPhoneInput}
                    onChange={(e) => setSupPhoneInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">ঠিকানা / বাজার</span>
                  <input
                    placeholder="চকবাজার / সাভার / ঢাকা"
                    value={supAddrInput}
                    onChange={(e) => setSupAddrInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">কাঁচামাল / পাউডার ধরন</span>
                  <input
                    placeholder="ভার্জিন পিপি দানা / পাউডার"
                    value={supSpecInput}
                    onChange={(e) => setSupSpecInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">মোট বিল / প্রারম্ভিক বাকি (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={supBilledInput}
                    onChange={(e) => setSupBilledInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block mb-1">এ পর্যন্ত মোট জমা (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={supPaidAmtInput}
                    onChange={(e) => setSupPaidAmtInput(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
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
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={supActiveInput}
                    onChange={(e) => setSupActiveInput(e.target.checked)}
                  />
                  <span>সক্রিয় সাপ্লায়ার</span>
                </label>
              </div>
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
                  প্রোফাইল সেভ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Khata Profile Save Modal */}
      {quickProfileGroup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          onClick={() => setQuickProfileGroup(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-5 space-y-3 my-auto text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                নতুন {PROFILE_GROUP_LABELS[quickProfileGroup]}
              </h3>
              <button
                type="button"
                onClick={() => setQuickProfileGroup(null)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuickProfile} className="space-y-2.5">
              <input
                required
                placeholder="নাম / প্রতিষ্ঠানের নাম *"
                value={qpName}
                onChange={(e) => setQpName(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg font-semibold"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="মোবাইল নাম্বার (ঐচ্ছিক)"
                  value={qpPhone}
                  onChange={(e) => setQpPhone(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="ডিফল্ট টাকা/রেট (ঐচ্ছিক)"
                  value={qpDefaultAmt}
                  onChange={(e) => setQpDefaultAmt(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <input
                placeholder="কাজের ধরন / স্পেশালিটি (ঐচ্ছিক)"
                value={qpSpec}
                onChange={(e) => setQpSpec(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <input
                placeholder="ঠিকানা (ঐচ্ছিক)"
                value={qpAddr}
                onChange={(e) => setQpAddr(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickProfileGroup(null)}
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

      <PartyStatementModal
        target={statementTarget}
        onClose={() => setStatementTarget(null)}
      />
    </div>
  );
};
