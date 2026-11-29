import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Coffee,
  Edit3,
  Eye,
  EyeOff,
  KeyRound,
  MessageCircle,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_FULL_TRANSPARENT } from '../../data/seedData';
import type { StaffLedgerEntry, StaffLedgerType, StaffMember } from '../../types';
import {
  compressPhoto,
  currentBdMonth,
  currentBdYear,
  formatBDT,
  formatWhatsAppHref,
  getActiveMonthsCountForStaff,
  getDaysInMonth,
  toBnDigits,
  toEnDigits,
  todayBdDate,
} from '../../utils/format';
import { ConfirmModal } from './ConfirmModal';

interface WorkerAccountInfo {
  workerType: 'staff' | 'van_driver';
  workerId: string;
  userId: string;
  name: string;
  active: boolean;
  updatedAt: string;
}

export const StaffPayrollTab: React.FC = () => {
  const {
    staffMembers,
    staffLedger,
    settings,
    authUser,
    authToken,
    addStaffMember,
    updateStaffMember,
    recordStaffLedgerEntry,
    generateDailyTiffinForAll,
    generateMonthlyTiffinForAll,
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

  const [selectedStaffId, setSelectedStaffId] = useState<string>(staffMembers[0]?.id ?? '');
  const [periodMode, setPeriodMode] = useState<'month' | 'year'>('month');
  const [selectedMonth, setSelectedMonth] = useState(() => currentBdMonth());
  const [selectedYear, setSelectedYear] = useState(() => currentBdYear());
  const [tiffinDate, setTiffinDate] = useState(() => todayBdDate());
  const [tiffinToast, setTiffinToast] = useState('');
  const [deleteTargetEntry, setDeleteTargetEntry] = useState<StaffLedgerEntry | null>(null);

  // Quick Entry Form
  const [entryType, setEntryType] = useState<StaffLedgerType>('overtime');
  const [entryUnitsInput, setEntryUnitsInput] = useState<string>('1');
  const [entryAmount, setEntryAmount] = useState<string>('');
  const [entryDate, setEntryDate] = useState(() => todayBdDate());
  const [entryNote, setEntryNote] = useState('');

  // Add Staff Modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesig, setNewDesig] = useState('মোল্ডিং অপারেটর');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newSalaryInput, setNewSalaryInput] = useState('12000');
  const [newTiffinInput, setNewTiffinInput] = useState('10');
  const [newPhoto, setNewPhoto] = useState('');

  // Edit Existing Staff Profile Modal
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesig, setEditDesig] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editSalaryInput, setEditSalaryInput] = useState('');
  const [editTiffinInput, setEditTiffinInput] = useState('');
  const [editActive, setEditActive] = useState(true);
  const [editPhoto, setEditPhoto] = useState('');

  // Staff Self-Service Portal Credential Modal
  const [workerAccounts, setWorkerAccounts] = useState<Map<string, WorkerAccountInfo>>(new Map());
  const [credModalStaff, setCredModalStaff] = useState<StaffMember | null>(null);
  const [credUserId, setCredUserId] = useState('');
  const [credPassword, setCredPassword] = useState('');
  const [credActive, setCredActive] = useState(true);
  const [credShowPass, setCredShowPass] = useState(false);
  const [credSaving, setCredSaving] = useState(false);
  const [credError, setCredError] = useState('');

  // Printable Salary Slip Modal
  const [printStaff, setPrintStaff] = useState<StaffMember | null>(null);

  const loadWorkerAccounts = useCallback(async () => {
    if (!canManageWorkerAuth || !authToken) return;
    try {
      const res = await fetch('/api/worker/accounts', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { accounts?: WorkerAccountInfo[] };
      const map = new Map<string, WorkerAccountInfo>();
      (data.accounts ?? [])
        .filter((a) => a.workerType === 'staff')
        .forEach((a) => map.set(a.workerId, a));
      setWorkerAccounts(map);
    } catch {
      // ignore offline
    }
  }, [authToken, canManageWorkerAuth]);

  useEffect(() => {
    loadWorkerAccounts();
  }, [loadWorkerAccounts]);

  useEffect(() => {
    if (staffMembers.length > 0 && !staffMembers.some((s) => s.id === selectedStaffId)) {
      setSelectedStaffId(staffMembers[0].id);
    }
  }, [staffMembers, selectedStaffId]);

  const selectedStaff = staffMembers.find((s) => s.id === selectedStaffId) ?? staffMembers[0];
  const monthDaysCount = useMemo(() => getDaysInMonth(selectedMonth), [selectedMonth]);

  const yearOptions = useMemo(() => {
    const bdYear = Number(currentBdYear());
    const yrs = new Set<string>([
      String(bdYear - 1),
      String(bdYear),
      String(bdYear + 1),
      selectedMonth.slice(0, 4),
    ]);
    staffLedger.forEach((l) => {
      if (/^\d{4}-/.test(l.date)) yrs.add(l.date.slice(0, 4));
    });
    return Array.from(yrs).sort().reverse();
  }, [selectedMonth, staffLedger]);

  const periodPrefix = periodMode === 'month' ? selectedMonth : selectedYear;
  const periodLabel = periodMode === 'month' ? selectedMonth : `${selectedYear} (বার্ষিক)`;

  const getStaffSummary = (staff: StaffMember) => {
    const entries = staffLedger.filter(
      (e) => e.staffId === staff.id && e.date.startsWith(periodPrefix)
    );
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

    const activeMonthsInYear = getActiveMonthsCountForStaff(entries, selectedYear, staff.joinedAt);
    const baseSalaryTotal =
      periodMode === 'month' ? staff.basicSalary : staff.basicSalary * activeMonthsInYear;

    const grossEarnings =
      baseSalaryTotal +
      tiffinTotal +
      overtimeTotal +
      extraOtTotal +
      bonusTotal +
      loadUnloadTotal;
    const netPayable = grossEarnings - advanceTotal - paidTotal;
    const twoHaziraRate = Math.round((staff.basicSalary / 30) * 2);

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
  };

  const selectedSummary = useMemo(
    () => (selectedStaff ? getStaffSummary(selectedStaff) : null),
    [selectedStaff, staffLedger, periodPrefix, periodMode, selectedYear]
  );

  const handlePhotoUploadForStaff = async (staffId: string, file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await compressPhoto(file);
      updateStaffMember(staffId, { photoUrl: dataUrl });
    } catch {
      // ignore
    }
  };

  const openEditStaff = (staff: StaffMember) => {
    setEditingStaff(staff);
    setEditName(staff.name);
    setEditDesig(staff.designation);
    setEditPhone(staff.phone);
    setEditAddress(staff.address);
    setEditSalaryInput(String(staff.basicSalary));
    setEditTiffinInput(String(staff.dailyTiffinRate));
    setEditActive(staff.active);
    setEditPhoto(staff.photoUrl || '');
  };

  const handleSaveEditStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff || !editName.trim() || !editPhone.trim()) return;
    updateStaffMember(editingStaff.id, {
      name: editName.trim(),
      designation: editDesig.trim() || editingStaff.designation,
      phone: editPhone.trim(),
      address: editAddress.trim(),
      basicSalary: Math.max(0, Number(toEnDigits(editSalaryInput)) || 0),
      dailyTiffinRate: Math.max(0, Number(toEnDigits(editTiffinInput)) || 0),
      active: editActive,
      photoUrl: editPhoto || editingStaff.photoUrl,
    });
    setEditingStaff(null);
    setTiffinToast(`${editName.trim()}-এর প্রোফাইল ও পদবী আপডেট হয়েছে।`);
    setTimeout(() => setTiffinToast(''), 3000);
  };

  const handleAutoTiffin = () => {
    const count = generateDailyTiffinForAll(tiffinDate);
    setTiffinToast(
      count > 0
        ? `${tiffinDate} তারিখে ${count} জন স্টাফের নাস্তার টাকা (৳১০) যোগ করা হয়েছে।`
        : `${tiffinDate} তারিখের নাস্তা ইতিমধ্যে সবার নামে যোগ করা আছে।`
    );
    setTimeout(() => setTiffinToast(''), 3500);
  };

  const handleAutoMonthlyTiffin = () => {
    const count = generateMonthlyTiffinForAll(selectedMonth);
    setTiffinToast(
      count > 0
        ? `${selectedMonth} (${toBnDigits(monthDaysCount)} দিন) মাসের জন্য নতুন ${count} দিন-এন্ট্রি সবার নাস্তা খাতায় যোগ হয়েছে।`
        : `${selectedMonth} মাসের সব সক্রিয় স্টাফের পুরো মাসের নাস্তা ইতিমধ্যে যোগ করা আছে।`
    );
    setTimeout(() => setTiffinToast(''), 4000);
  };

  const openCredModal = (staff: StaffMember) => {
    const existing = workerAccounts.get(staff.id);
    const suggestedId =
      existing?.userId ||
      staff.name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 10) ||
      `staff_${staff.phone.slice(-4)}`;
    setCredModalStaff(staff);
    setCredUserId(suggestedId);
    setCredPassword('');
    setCredActive(existing ? existing.active : true);
    setCredShowPass(false);
    setCredError('');
  };

  const handleSaveWorkerCred = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!credModalStaff || !authToken) return;
    setCredError('');
    setCredSaving(true);
    try {
      const res = await fetch('/api/worker/manage-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          workerType: 'staff',
          workerId: credModalStaff.id,
          name: credModalStaff.name,
          userId: credUserId.trim(),
          password: credPassword.trim() || undefined,
          active: credActive,
        }),
      });
      const data = (await res.json()) as { error?: string; account?: WorkerAccountInfo };
      if (!res.ok) {
        setCredError(data.error ?? 'লগইন তথ্য সেভ করা যায়নি।');
      } else {
        await loadWorkerAccounts();
        setCredModalStaff(null);
        setTiffinToast(
          `${credModalStaff.name}-এর পোর্টাল ইউজার আইডি (${data.account?.userId || credUserId}) সেভ হয়েছে।`
        );
        setTimeout(() => setTiffinToast(''), 3500);
      }
    } catch {
      setCredError('সার্ভারের সাথে সংযোগ পাওয়া যায়নি।');
    } finally {
      setCredSaving(false);
    }
  };

  const entryUnitsNum = Math.max(1, Number(toEnDigits(entryUnitsInput)) || 1);

  const handleRecordEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    const twoHazira = Math.round((selectedStaff.basicSalary / 30) * 2);
    let finalAmount = Number(toEnDigits(entryAmount)) || 0;
    if (entryType === 'overtime' && !entryAmount) {
      finalAmount = twoHazira * entryUnitsNum;
    } else if (entryType === 'tiffin' && !entryAmount) {
      finalAmount = (selectedStaff.dailyTiffinRate || 10) * entryUnitsNum;
    }

    if (finalAmount <= 0) return;

    const defaultNoteMap: Record<StaffLedgerType, string> = {
      tiffin: 'দৈনিক নাস্তা ভাতা',
      overtime: `${entryUnitsNum}টি ওভারটাইম (২ হাজিরার সমান)`,
      extra_ot: 'এক্সট্রা ওভারটাইম বেতন',
      bonus: 'বোনাস / উৎসব ভাতা',
      load_unload: 'গাড়ি লোড/আনলোড মজুরি',
      advance: 'অগ্রিম বেতন গ্রহণ',
      salary_paid: 'মাসিক বেতন পরিশোধ',
    };

    recordStaffLedgerEntry({
      staffId: selectedStaff.id,
      type: entryType,
      units: entryUnitsNum,
      amount: finalAmount,
      date: entryDate,
      note: entryNote.trim() || defaultNoteMap[entryType],
    });
    setEntryAmount('');
    setEntryNote('');
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    addStaffMember({
      name: newName.trim(),
      designation: newDesig.trim(),
      phone: newPhone.trim(),
      address: newAddress.trim(),
      basicSalary: Math.max(0, Number(toEnDigits(newSalaryInput)) || 0),
      dailyTiffinRate: Math.max(0, Number(toEnDigits(newTiffinInput)) || 10),
      photoUrl: newPhoto || LOGO_FULL_TRANSPARENT,
      active: true,
      joinedAt: todayBdDate(),
    });
    setAddOpen(false);
    setNewName('');
    setNewPhone('');
    setNewAddress('');
    setNewPhoto('');
  };

  const getSalaryWhatsAppHref = (staff: StaffMember) => {
    const sum = getStaffSummary(staff);
    const msg = `*${settings.shopName} — বেতন বিবরণী (${periodLabel})*\nনাম: ${staff.name}\nপদবী: ${staff.designation}\n\nমূল বেতন: ${formatBDT(sum.baseSalaryTotal)}\nনাস্তা (${sum.tiffinDays} দিন): +${formatBDT(sum.tiffinTotal)}\nওভারটাইম (${sum.overtimeCount}টি × ২ হাজিরা): +${formatBDT(sum.overtimeTotal)}\nএক্সট্রা ওভারটাইম: +${formatBDT(sum.extraOtTotal)}\nবোনাস/ভাতা: +${formatBDT(sum.bonusTotal)}\nলোড/আনলোড মজুরি (${sum.loadUnloadCount} বার): +${formatBDT(sum.loadUnloadTotal)}\nমোট প্রাপ্য: ${formatBDT(sum.grossEarnings)}\nঅগ্রিম গ্রহণ (${sum.advanceCount} বার): -${formatBDT(sum.advanceTotal)}\nপরিশোধিত: -${formatBDT(sum.paidTotal)}\n*নিট বকেয়া: ${formatBDT(sum.netPayable)}*`;
    return formatWhatsAppHref(staff.phone, msg);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            স্টাফ ও বেতন ব্যবস্থাপনা ({staffMembers.length} জন)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            দৈনিক ও পুরো মাসের নাস্তা (৳১০), ২ হাজিরার OT, বোনাস, লোড/আনলোড মজুরি, স্টাফ লগইন পাসওয়ার্ড ও ছবিসহ মাসিক/বার্ষিক স্যালারি প্রিন্ট
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setPeriodMode('month')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                periodMode === 'month' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              মাস অনুযায়ী
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('year')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                periodMode === 'year' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              পুরো বছর
            </button>
          </div>
          {periodMode === 'month' ? (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white font-mono"
            />
          ) : (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white font-mono font-semibold"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y} সাল
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="h-10 px-4 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            নতুন স্টাফ যোগ
          </button>
        </div>
      </div>

      {/* Auto Daily & Full Month Tiffin Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              দৈনিক ও পুরো মাসের নাস্তার টাকা (৳১০/দিন) অটো-এন্ট্রি
            </h2>
            <p className="text-xs text-slate-500">
              এক ক্লিকে আজকের নাস্তা অথবা পুরো {selectedMonth} মাসের ({toBnDigits(monthDaysCount)} দিন = ৳{toBnDigits(monthDaysCount * 10)}/জন) নাস্তা যোগ করুন।
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={tiffinDate}
            onChange={(e) => setTiffinDate(e.target.value)}
            className="h-9 px-3 text-xs border border-slate-300 rounded-lg font-mono"
          />
          <button
            type="button"
            onClick={handleAutoTiffin}
            className="h-9 px-3.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            আজকের নাস্তা (৳১০)
          </button>
          <button
            type="button"
            onClick={handleAutoMonthlyTiffin}
            className="h-9 px-3.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            পুরো মাসের নাস্তা ({toBnDigits(monthDaysCount)} দিন) যোগ
          </button>
        </div>
      </div>

      {tiffinToast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium">
          {tiffinToast}
        </div>
      )}

      {/* Main Split: Staff Table + Selected Staff Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800">
              সকল স্টাফ ও {periodLabel} বেতন সারসংক্ষেপ
            </h3>
            <span className="text-[11px] text-slate-500">হিসাব দেখতে নামের উপর ক্লিক করুন</span>
          </div>
          <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">স্টাফ</th>
                  <th className="py-2.5 px-2 text-right">মূল বেতন</th>
                  <th className="py-2.5 px-2 text-right">নাস্তা+OT+বোনাস</th>
                  <th className="py-2.5 px-2 text-right">অগ্রিম</th>
                  <th className="py-2.5 px-3 text-right">বকেয়া প্রাপ্য</th>
                  <th className="py-2.5 px-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {staffMembers.map((staff) => {
                  const sum = getStaffSummary(staff);
                  const active = selectedStaff?.id === staff.id;
                  const cred = workerAccounts.get(staff.id);
                  const totalExtras =
                    sum.tiffinTotal +
                    sum.overtimeTotal +
                    sum.extraOtTotal +
                    sum.bonusTotal +
                    sum.loadUnloadTotal;
                  return (
                    <tr
                      key={staff.id}
                      onClick={() => setSelectedStaffId(staff.id)}
                      className={`border-b border-slate-100 cursor-pointer transition-colors ${
                        active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={staff.photoUrl || LOGO_FULL_TRANSPARENT}
                            alt={staff.name}
                            className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0 bg-white"
                          />
                          <div>
                            <span className="font-semibold text-slate-900 block">
                              {staff.name}
                              {!staff.active && (
                                <span className="ml-1.5 text-[10px] text-rose-600 font-normal">
                                  (নিষ্ক্রিয়)
                                </span>
                              )}
                            </span>
                            <span className="text-[11px] text-slate-500 block">
                              {staff.designation} · {staff.phone}
                            </span>
                            {cred && (
                              <span className="text-[10px] font-mono text-blue-800 block">
                                ID: {cred.userId} {!cred.active ? '(বন্ধ)' : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatBDT(sum.baseSalaryTotal)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700">
                        +{formatBDT(totalExtras)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-rose-700">
                        -{formatBDT(sum.advanceTotal)}
                        <span className="block text-[10px] text-slate-400">
                          ({sum.advanceCount} বার)
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {formatBDT(sum.netPayable)}
                      </td>
                      <td
                        className="py-2.5 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canManageWorkerAuth && (
                          <button
                            type="button"
                            onClick={() => openCredModal(staff)}
                            title="লগইন ইউজার আইডি ও পাসওয়ার্ড সেট"
                            className="p-1.5 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 mr-1"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditStaff(staff)}
                          title="প্রোফাইল ও পদবী এডিট"
                          className="p-1.5 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 mr-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrintStaff(staff)}
                          title="ছবিসহ স্যালারি শিট প্রিন্ট"
                          className="p-1.5 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 mr-1"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={getSalaryWhatsAppHref(staff)}
                          target="_blank"
                          rel="noreferrer"
                          title="WhatsApp-এ পাঠান"
                          className="p-1.5 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 inline-flex items-center"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Selected Staff Profile, Ledger Entry & Full History */}
        {selectedStaff && selectedSummary && (
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <label className="relative cursor-pointer group">
                    <img
                      src={selectedStaff.photoUrl || LOGO_FULL_TRANSPARENT}
                      alt={selectedStaff.name}
                      className="w-14 h-14 rounded-full object-cover border-2 border-blue-900/20 bg-white"
                    />
                    <span className="absolute -bottom-1 -right-1 w-6 h-6 bg-slate-900 text-white rounded-full flex items-center justify-center">
                      <Camera className="w-3 h-3" />
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handlePhotoUploadForStaff(selectedStaff.id, e.target.files?.[0])
                      }
                      className="hidden"
                    />
                  </label>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{selectedStaff.name}</h3>
                    <p className="text-xs text-slate-600">{selectedStaff.designation}</p>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {selectedStaff.phone} · {selectedStaff.address}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  {canManageWorkerAuth && (
                    <button
                      type="button"
                      onClick={() => openCredModal(selectedStaff)}
                      className="h-8 px-2.5 border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-[11px] font-semibold rounded-lg inline-flex items-center justify-center gap-1"
                    >
                      <KeyRound className="w-3 h-3" /> লগইন আইডি / পাস
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditStaff(selectedStaff)}
                    className="h-8 px-2.5 border border-slate-300 hover:bg-slate-50 text-slate-800 text-[11px] font-semibold rounded-lg inline-flex items-center justify-center gap-1"
                  >
                    <Edit3 className="w-3 h-3" /> পদবী / প্রোফাইল এডিট
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintStaff(selectedStaff)}
                    className="h-8 px-2.5 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold rounded-lg inline-flex items-center justify-center gap-1"
                  >
                    <Printer className="w-3 h-3" /> স্যালারি প্রিন্ট
                  </button>
                </div>
              </div>

              {/* Monthly or Yearly Breakdown */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-slate-500 block">
                    মূল বেতন ({periodMode === 'month' ? 'মাসিক' : `${selectedSummary.activeMonthsInYear} মাস`})
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatBDT(selectedSummary.baseSalaryTotal)}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-slate-500 block">১টি ওভারটাইম (২ হাজিরা)</span>
                  <span className="font-mono font-bold text-blue-900">
                    {formatBDT(selectedSummary.twoHaziraRate)}
                  </span>
                </div>
                <div className="p-2.5 bg-emerald-50/60 border border-emerald-200 rounded-lg">
                  <span className="text-emerald-800 block">
                    নাস্তা ({selectedSummary.tiffinDays} দিন) + OT + Extra
                  </span>
                  <span className="font-mono font-bold text-emerald-900">
                    +
                    {formatBDT(
                      selectedSummary.tiffinTotal +
                        selectedSummary.overtimeTotal +
                        selectedSummary.extraOtTotal
                    )}
                  </span>
                </div>
                <div className="p-2.5 bg-teal-50/70 border border-teal-200 rounded-lg">
                  <span className="text-teal-800 block">
                    বোনাস ({formatBDT(selectedSummary.bonusTotal)}) + লোড ({selectedSummary.loadUnloadCount})
                  </span>
                  <span className="font-mono font-bold text-teal-900">
                    +{formatBDT(selectedSummary.bonusTotal + selectedSummary.loadUnloadTotal)}
                  </span>
                </div>
                <div className="col-span-2 p-2.5 bg-rose-50/60 border border-rose-200 rounded-lg flex items-center justify-between">
                  <span className="text-rose-800">
                    অগ্রিম ({selectedSummary.advanceCount} বার) + বেতন পরিশোধ
                  </span>
                  <span className="font-mono font-bold text-rose-900">
                    -{formatBDT(selectedSummary.advanceTotal + selectedSummary.paidTotal)}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-blue-950 text-white rounded-lg flex items-center justify-between text-sm">
                <span className="font-semibold">
                  {periodMode === 'month' ? 'মাস শেষে নিট প্রাপ্য বেতন:' : `${selectedYear} সালের নিট প্রাপ্য:`}
                </span>
                <span className="font-mono font-bold text-lg tabular-nums">
                  {formatBDT(selectedSummary.netPayable)}
                </span>
              </div>

              {/* Add Entry Form */}
              <form
                onSubmit={handleRecordEntry}
                className="space-y-2.5 pt-2 border-t border-slate-200 text-xs"
              >
                <p className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-blue-900" />
                  ওভারটাইম / বোনাস / অগ্রিম / নাস্তা / লোড-আনলোড / বেতন এন্ট্রি
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as StaffLedgerType)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-medium"
                  >
                    <option value="overtime">ওভারটাইম (+ ২ হাজিরার সমান)</option>
                    <option value="extra_ot">এক্সট্রা ওভারটাইম (+)</option>
                    <option value="bonus">বোনাস / ঈদ-উৎসব ভাতা (+)</option>
                    <option value="load_unload">লোড-আনলোড মজুরি (+)</option>
                    <option value="advance">অগ্রিম টাকা (-)</option>
                    <option value="tiffin">নাস্তার টাকা (+৳১০)</option>
                    <option value="salary_paid">বেতন পরিশোধ (-)</option>
                  </select>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(entryType === 'overtime' || entryType === 'tiffin') && (
                    <div>
                      <span className="text-[10px] text-slate-500 block">
                        সংখ্যা ({entryType === 'overtime' ? 'কতটি OT' : 'কত দিন'})
                      </span>
                      <input
                        type="number"
                        min={1}
                        value={entryUnitsInput}
                        onChange={(e) => setEntryUnitsInput(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  )}
                  <div
                    className={
                      entryType === 'overtime' || entryType === 'tiffin' ? '' : 'col-span-2'
                    }
                  >
                    <span className="text-[10px] text-slate-500 block">
                      টাকার পরিমাণ (৳){' '}
                      {entryType === 'overtime'
                        ? `— খালি রাখলে অটো ৳${selectedSummary.twoHaziraRate * entryUnitsNum}`
                        : entryType === 'tiffin'
                          ? `— অটো ৳${(selectedStaff.dailyTiffinRate || 10) * entryUnitsNum}`
                          : ''}
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder={
                        entryType === 'overtime'
                          ? String(selectedSummary.twoHaziraRate * entryUnitsNum)
                          : entryType === 'tiffin'
                            ? String((selectedStaff.dailyTiffinRate || 10) * entryUnitsNum)
                            : 'টাকা লিখুন (যেমন ২০০০)'
                      }
                      value={entryAmount}
                      onChange={(e) => setEntryAmount(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <input
                  type="text"
                  placeholder="বিবরণ / নোট (ঐচ্ছিক)"
                  value={entryNote}
                  onChange={(e) => setEntryNote(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />

                <button
                  type="submit"
                  className="w-full h-9 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> এন্ট্রি যুক্ত করুন
                </button>
              </form>
            </div>

            {/* Staff History */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-slate-900">
                লেনদেনের সম্পূর্ণ হিস্ট্রি ({selectedSummary.entries.length} টি)
              </h4>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {selectedSummary.entries.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">এই মাসে কোনো এন্ট্রি নেই।</p>
                ) : (
                  selectedSummary.entries.map((item) => {
                    const isDeduction = item.type === 'advance' || item.type === 'salary_paid';
                    return (
                      <div
                        key={item.id}
                        className="p-2.5 border border-slate-200 rounded-lg flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-slate-900 block truncate">{item.note}</span>
                          <span className="text-[11px] font-mono text-slate-500 block truncate">
                            {item.date} · {item.recordedBy}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              isDeduction ? 'text-rose-700' : 'text-emerald-700'
                            }`}
                          >
                            {isDeduction ? '-' : '+'}
                            {formatBDT(item.amount)}
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTargetEntry(item)}
                              title="এন্ট্রি রিমুভ করুন"
                              aria-label="এন্ট্রি রিমুভ করুন"
                              className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add New Staff Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          onClick={() => setAddOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">নতুন স্টাফ প্রোফাইল যোগ</h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddStaff} className="space-y-3 text-xs">
              <input
                required
                placeholder="স্টাফের পুরো নাম"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  placeholder="পদবী (যেমন: অপারেটর)"
                  value={newDesig}
                  onChange={(e) => setNewDesig(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  required
                  placeholder="মোবাইল নাম্বার"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <input
                placeholder="ঠিকানা"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-slate-600 block mb-1">মূল বেতন (৳)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={newSalaryInput}
                    onChange={(e) => setNewSalaryInput(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1">দৈনিক নাস্তা (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={newTiffinInput}
                    onChange={(e) => setNewTiffinInput(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="text-slate-600 block mb-1">প্রোফাইল ছবি আপলোড</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setNewPhoto(await compressPhoto(f));
                  }}
                  className="w-full text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                স্টাফ প্রোফাইল সেভ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Existing Staff Profile & Designation Modal */}
      {editingStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          onClick={() => setEditingStaff(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">স্টাফ প্রোফাইল ও পদবী আপডেট</h3>
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEditStaff} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-600 block mb-1">স্টাফের নাম</label>
                <input
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-slate-600 block mb-1">পদবী (Designation)</label>
                  <input
                    required
                    value={editDesig}
                    onChange={(e) => setEditDesig(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1">মোবাইল নাম্বার</label>
                  <input
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="text-slate-600 block mb-1">ঠিকানা</label>
                <input
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-slate-600 block mb-1">মূল বেতন (৳)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editSalaryInput}
                    onChange={(e) => setEditSalaryInput(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1">দৈনিক নাস্তা (৳)</label>
                  <input
                    type="number"
                    min={0}
                    value={editTiffinInput}
                    onChange={(e) => setEditTiffinInput(e.target.value)}
                    className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                  />
                  <span>সক্রিয় স্টাফ (অটো নাস্তা পাবে)</span>
                </label>
                <label className="px-3 py-1.5 border border-slate-300 rounded-lg cursor-pointer inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> নতুন ছবি
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setEditPhoto(await compressPhoto(f));
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                পরিবর্তন সেভ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Photo Salary Slip Modal */}
      {printStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
          onClick={() => setPrintStaff(null)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="no-print px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                স্যালারি ভাউচার প্রিভিউ ({periodLabel})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={getSalaryWhatsAppHref(printStaff)}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 px-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp-এ পাঠান
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="h-9 px-4 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> প্রিন্ট করুন
                </button>
                <button
                  type="button"
                  onClick={() => setPrintStaff(null)}
                  className="w-9 h-9 border border-slate-300 rounded-lg flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3 sm:p-6 bg-slate-100 overflow-x-auto">
              {(() => {
                const sum = getStaffSummary(printStaff);
                return (
                  <div
                    id="print-sheet"
                    className="print-a4 bg-white border border-slate-300 p-7 text-slate-900 space-y-5"
                  >
                    <div className="flex items-center justify-between border-b-2 border-blue-950 pb-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={LOGO_FULL_TRANSPARENT}
                          alt="Megal Accessories"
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
                        <div className="font-bold text-sm">বেতন বিবরণী (Salary Slip)</div>
                        <div className="font-mono text-slate-600">সময়কাল: {periodLabel}</div>
                        <div className="font-mono text-slate-500">
                          প্রিন্ট: {new Date().toLocaleString('bn-BD')}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg">
                      <img
                        src={printStaff.photoUrl || LOGO_FULL_TRANSPARENT}
                        alt={printStaff.name}
                        className="w-20 h-20 rounded-lg object-cover border border-slate-300 bg-white shrink-0"
                      />
                      <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs flex-1">
                        <div>
                          <span className="text-slate-500">নাম:</span>{' '}
                          <strong className="text-sm">{printStaff.name}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">পদবী:</span>{' '}
                          <strong>{printStaff.designation}</strong>
                        </div>
                        <div>
                          <span className="text-slate-500">মোবাইল:</span>{' '}
                          <span className="font-mono">{printStaff.phone}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">ঠিকানা:</span> {printStaff.address}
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
                      <tbody className="divide-y divide-slate-200 font-mono">
                        <tr>
                          <td className="py-2 font-sans font-medium">মূল বেতন (Basic Salary)</td>
                          <td className="py-2 text-right">
                            {periodMode === 'month' ? 'মাসিক' : `${sum.activeMonthsInYear} মাস`}
                          </td>
                          <td className="py-2 text-right font-semibold">
                            {formatBDT(sum.baseSalaryTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 font-sans">দৈনিক নাস্তার টাকা</td>
                          <td className="py-2 text-right">
                            {sum.tiffinDays} দিন × ৳{printStaff.dailyTiffinRate || 10}
                          </td>
                          <td className="py-2 text-right text-emerald-800">
                            +{formatBDT(sum.tiffinTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 font-sans">ওভারটাইম (২ হাজিরার সমান)</td>
                          <td className="py-2 text-right">
                            {sum.overtimeCount}টি × {formatBDT(sum.twoHaziraRate)}
                          </td>
                          <td className="py-2 text-right text-emerald-800">
                            +{formatBDT(sum.overtimeTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 font-sans">এক্সট্রা ওভারটাইম</td>
                          <td className="py-2 text-right">অতিরিক্ত হাজিরা / ঘন্টা</td>
                          <td className="py-2 text-right text-emerald-800">
                            +{formatBDT(sum.extraOtTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 font-sans">বোনাস ও উৎসব ভাতা</td>
                          <td className="py-2 text-right">বোনাস / ইনসেনটিভ</td>
                          <td className="py-2 text-right text-emerald-800">
                            +{formatBDT(sum.bonusTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 font-sans">গাড়ি লোড-আনলোড মজুরি</td>
                          <td className="py-2 text-right">{sum.loadUnloadCount} বার</td>
                          <td className="py-2 text-right text-emerald-800">
                            +{formatBDT(sum.loadUnloadTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 font-sans">অগ্রিম গ্রহণ (Advance)</td>
                          <td className="py-2 text-right">{sum.advanceCount} বার নিয়েছে</td>
                          <td className="py-2 text-right text-rose-700">
                            -{formatBDT(sum.advanceTotal)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2 font-sans">ইতিমধ্যে পরিশোধিত</td>
                          <td className="py-2 text-right">ক্যাশ / ব্যাংক</td>
                          <td className="py-2 text-right text-rose-700">
                            -{formatBDT(sum.paidTotal)}
                          </td>
                        </tr>
                        <tr className="border-t-2 border-slate-900 text-sm font-bold">
                          <td className="py-3 font-sans" colSpan={2}>
                            {periodMode === 'month'
                              ? 'মাস শেষে নিট বকেয়া বেতন'
                              : `${selectedYear} সালের নিট বকেয়া বেতন`}
                          </td>
                          <td className="py-3 text-right">{formatBDT(sum.netPayable)}</td>
                        </tr>
                      </tbody>
                    </table>

                    <div className="pt-10 grid grid-cols-2 gap-12 text-xs">
                      <div className="border-t border-slate-400 pt-1.5 w-44">স্টাফের স্বাক্ষর</div>
                      <div className="border-t border-slate-400 pt-1.5 w-44 ml-auto text-right">
                        ম্যানেজার / কর্তৃপক্ষের স্বাক্ষর
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Staff Login ID & Password Modal (Super Admin / Manager Only) */}
      {credModalStaff && canManageWorkerAuth && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
          onClick={() => setCredModalStaff(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-6 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  স্টাফ পোর্টাল লগইন সেট করুন
                </h3>
                <p className="text-xs text-slate-500">
                  {credModalStaff.name} · পোর্টাল ঠিকানা: <span className="font-mono">/staff</span> বা <span className="font-mono">/স্টাফ</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCredModalStaff(null)}
                className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {credError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
                {credError}
              </div>
            )}

            <form onSubmit={handleSaveWorkerCred} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-600 font-medium block mb-1">
                  ইউজার আইডি (User ID — ইংরেজি অক্ষর/সংখ্যা)
                </label>
                <input
                  required
                  minLength={3}
                  maxLength={32}
                  placeholder="যেমন: rahim_op1"
                  value={credUserId}
                  onChange={(e) => setCredUserId(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="text-slate-600 font-medium block mb-1">
                  পাসওয়ার্ড{' '}
                  {workerAccounts.has(credModalStaff.id)
                    ? '(পরিবর্তন না করলে খালি রাখুন)'
                    : '(সর্বনিম্ন ৪ অক্ষর)'}
                </label>
                <div className="relative">
                  <input
                    type={credShowPass ? 'text' : 'password'}
                    required={!workerAccounts.has(credModalStaff.id)}
                    minLength={4}
                    placeholder="স্টাফের লগইন পাসওয়ার্ড দিন"
                    value={credPassword}
                    onChange={(e) => setCredPassword(e.target.value)}
                    className="w-full h-10 px-3 pr-10 border border-slate-300 rounded-lg font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setCredShowPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {credShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={credActive}
                  onChange={(e) => setCredActive(e.target.checked)}
                />
                <span>লগইন এক্সেস চালু রাখুন (Active)</span>
              </label>

              <button
                type="submit"
                disabled={credSaving}
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 disabled:opacity-60 text-white font-semibold rounded-lg"
              >
                {credSaving ? 'সংরক্ষণ হচ্ছে...' : 'লগইন তথ্য সেভ করুন'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Confirm Delete Staff Ledger Entry Modal */}
      <ConfirmModal
        open={Boolean(deleteTargetEntry)}
        title="স্টাফ বেতন / লেনদেন এন্ট্রি মুছবেন?"
        message="ভুল এন্ট্রি রিমুভ করলে তা স্টাফের হিসাব থেকে বাদ যাবে এবং রিকভারি আর্কাইভে জমা থাকবে।"
        detail={
          deleteTargetEntry
            ? `${selectedStaff?.name ?? ''} · ${deleteTargetEntry.date} · ${deleteTargetEntry.note} · ${formatBDT(deleteTargetEntry.amount)}`
            : undefined
        }
        confirmLabel="হ্যাঁ, এন্ট্রি রিমুভ করুন"
        onConfirm={() => {
          if (deleteTargetEntry) {
            archiveAndDeleteRecord('staff_ledger', deleteTargetEntry.id);
            setTiffinToast('ভুল এন্ট্রি সফলভাবে রিমুভ করা হয়েছে (আর্কাইভ থেকে পুনরুদ্ধারযোগ্য)।');
            setTimeout(() => setTiffinToast(''), 3500);
          }
          setDeleteTargetEntry(null);
        }}
        onCancel={() => setDeleteTargetEntry(null)}
      />
    </div>
  );
};
