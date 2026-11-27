import React, { useMemo, useState } from 'react';
import {
  Camera,
  Coffee,
  Edit3,
  MessageCircle,
  Plus,
  Printer,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_FULL_TRANSPARENT } from '../../data/seedData';
import type { StaffLedgerType, StaffMember } from '../../types';
import { formatBDT } from '../../utils/format';

export const StaffPayrollTab: React.FC = () => {
  const {
    staffMembers,
    staffLedger,
    settings,
    addStaffMember,
    updateStaffMember,
    recordStaffLedgerEntry,
    generateDailyTiffinForAll,
  } = useStore();

  const [selectedStaffId, setSelectedStaffId] = useState<string>(staffMembers[0]?.id ?? '');
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [tiffinDate, setTiffinDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [tiffinToast, setTiffinToast] = useState('');

  // Quick Entry Form
  const [entryType, setEntryType] = useState<StaffLedgerType>('overtime');
  const [entryUnitsInput, setEntryUnitsInput] = useState<string>('1');
  const [entryAmount, setEntryAmount] = useState<string>('');
  const [entryDate, setEntryDate] = useState(() => new Date().toISOString().slice(0, 10));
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

  // Printable Salary Slip Modal
  const [printStaff, setPrintStaff] = useState<StaffMember | null>(null);

  const selectedStaff = staffMembers.find((s) => s.id === selectedStaffId) ?? staffMembers[0];

  const getStaffMonthSummary = (staff: StaffMember) => {
    const entries = staffLedger.filter(
      (e) => e.staffId === staff.id && e.date.startsWith(selectedMonth)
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
    const loadUnloadTotal = entries
      .filter((e) => e.type === 'load_unload')
      .reduce((s, e) => s + e.amount, 0);
    const loadUnloadCount = entries.filter((e) => e.type === 'load_unload').length;
    const advanceEntries = entries.filter((e) => e.type === 'advance');
    const advanceTotal = advanceEntries.reduce((s, e) => s + e.amount, 0);
    const paidTotal = entries
      .filter((e) => e.type === 'salary_paid')
      .reduce((s, e) => s + e.amount, 0);

    const grossEarnings =
      staff.basicSalary + tiffinTotal + overtimeTotal + extraOtTotal + loadUnloadTotal;
    const netPayable = grossEarnings - advanceTotal - paidTotal;
    const twoHaziraRate = Math.round((staff.basicSalary / 30) * 2);

    return {
      entries,
      tiffinTotal,
      tiffinDays,
      overtimeTotal,
      overtimeCount,
      extraOtTotal,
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
    () => (selectedStaff ? getStaffMonthSummary(selectedStaff) : null),
    [selectedStaff, staffLedger, selectedMonth]
  );

  const compressPhoto = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const size = 240;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas error'));
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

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
      basicSalary: Math.max(0, Number(editSalaryInput) || 0),
      dailyTiffinRate: Math.max(0, Number(editTiffinInput) || 0),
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

  const entryUnitsNum = Math.max(1, Number(entryUnitsInput) || 1);

  const handleRecordEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStaff) return;

    const twoHazira = Math.round((selectedStaff.basicSalary / 30) * 2);
    let finalAmount = Number(entryAmount) || 0;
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
      basicSalary: Math.max(0, Number(newSalaryInput) || 0),
      dailyTiffinRate: Math.max(0, Number(newTiffinInput) || 10),
      photoUrl: newPhoto || LOGO_FULL_TRANSPARENT,
      active: true,
      joinedAt: new Date().toISOString().slice(0, 10),
    });
    setAddOpen(false);
    setNewName('');
    setNewPhone('');
    setNewAddress('');
    setNewPhoto('');
  };

  const getSalaryWhatsAppHref = (staff: StaffMember) => {
    const sum = getStaffMonthSummary(staff);
    const cleanPhone = staff.phone.replace(/[^0-9]/g, '');
    const waPhone = cleanPhone.startsWith('88') ? cleanPhone : `88${cleanPhone}`;
    const msg = `*${settings.shopName} — মাসিক বেতন বিবরণী (${selectedMonth})*\nনাম: ${staff.name}\nপদবী: ${staff.designation}\n\nমূল বেতন: ${formatBDT(staff.basicSalary)}\nনাস্তা (${sum.tiffinDays} দিন): +${formatBDT(sum.tiffinTotal)}\nওভারটাইম (${sum.overtimeCount}টি × ২ হাজিরা): +${formatBDT(sum.overtimeTotal)}\nএক্সট্রা ওভারটাইম: +${formatBDT(sum.extraOtTotal)}\nলোড/আনলোড মজুরি (${sum.loadUnloadCount} বার): +${formatBDT(sum.loadUnloadTotal)}\nমোট প্রাপ্য: ${formatBDT(sum.grossEarnings)}\nঅগ্রিম গ্রহণ (${sum.advanceCount} বার): -${formatBDT(sum.advanceTotal)}\nপরিশোধিত: -${formatBDT(sum.paidTotal)}\n*মাস শেষে নিট বকেয়া: ${formatBDT(sum.netPayable)}*`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            স্টাফ ও বেতন ব্যবস্থাপনা ({staffMembers.length} জন)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            দৈনিক নাস্তা (৳১০), ২ হাজিরার ওভারটাইম, এক্সট্রা ওভারটাইম, লোড/আনলোড মজুরি, অগ্রিম, পদবী এডিট ও ছবিসহ স্যালারি প্রিন্ট
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-10 px-3 text-xs border border-slate-300 rounded-lg bg-white font-mono"
          />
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

      {/* Auto Daily Tiffin Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              প্রতি স্টাফ দৈনিক নাস্তার টাকা (৳১০/দিন) অটো-এন্ট্রি
            </h2>
            <p className="text-xs text-slate-500">
              এক ক্লিকে সব সক্রিয় স্টাফের নামে আজকের ৳১০ নাস্তা ভাতা মূল বেতনের সাথে যুক্ত করুন।
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={tiffinDate}
            onChange={(e) => setTiffinDate(e.target.value)}
            className="h-9 px-3 text-xs border border-slate-300 rounded-lg font-mono"
          />
          <button
            type="button"
            onClick={handleAutoTiffin}
            className="h-9 px-4 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            সবার নাস্তা (৳১০) যোগ করুন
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
              সকল স্টাফ ও {selectedMonth} মাসের বেতন সারসংক্ষেপ
            </h3>
            <span className="text-[11px] text-slate-500">হিসাব দেখতে নামের উপর ক্লিক করুন</span>
          </div>
          <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">স্টাফ</th>
                  <th className="py-2.5 px-2 text-right">মূল বেতন</th>
                  <th className="py-2.5 px-2 text-right">নাস্তা+OT+লোড</th>
                  <th className="py-2.5 px-2 text-right">অগ্রিম</th>
                  <th className="py-2.5 px-3 text-right">বকেয়া প্রাপ্য</th>
                  <th className="py-2.5 px-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {staffMembers.map((staff) => {
                  const sum = getStaffMonthSummary(staff);
                  const active = selectedStaff?.id === staff.id;
                  const totalExtras =
                    sum.tiffinTotal + sum.overtimeTotal + sum.extraOtTotal + sum.loadUnloadTotal;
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
                            <span className="text-[11px] text-slate-500">
                              {staff.designation} · {staff.phone}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatBDT(staff.basicSalary)}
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

              {/* Monthly Breakdown */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <span className="text-slate-500 block">মূল বেতন</span>
                  <span className="font-mono font-bold text-slate-900">
                    {formatBDT(selectedStaff.basicSalary)}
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
                    লোড-আনলোড মজুরি ({selectedSummary.loadUnloadCount} বার)
                  </span>
                  <span className="font-mono font-bold text-teal-900">
                    +{formatBDT(selectedSummary.loadUnloadTotal)}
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
                <span className="font-semibold">মাস শেষে নিট প্রাপ্য বেতন:</span>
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
                  ওভারটাইম / অগ্রিম / নাস্তা / লোড-আনলোড / বেতন এন্ট্রি
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as StaffLedgerType)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-medium"
                  >
                    <option value="overtime">ওভারটাইম (+ ২ হাজিরার সমান)</option>
                    <option value="extra_ot">এক্সট্রা ওভারটাইম (+)</option>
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
                        className="p-2.5 border border-slate-200 rounded-lg flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 block">{item.note}</span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {item.date} · {item.recordedBy}
                          </span>
                        </div>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            isDeduction ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {isDeduction ? '-' : '+'}
                          {formatBDT(item.amount)}
                        </span>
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
            <div className="no-print px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                মাসিক স্যালারি ভাউচার প্রিভিউ ({selectedMonth})
              </span>
              <div className="flex items-center gap-2">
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

            <div className="p-6 bg-slate-100">
              {(() => {
                const sum = getStaffMonthSummary(printStaff);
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
                        <div className="font-mono text-slate-600">মাস: {selectedMonth}</div>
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
                          <td className="py-2 text-right">মাসিক</td>
                          <td className="py-2 text-right font-semibold">
                            {formatBDT(printStaff.basicSalary)}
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
                          <td className="py-2 text-right">বোনাস / অতিরিক্ত</td>
                          <td className="py-2 text-right text-emerald-800">
                            +{formatBDT(sum.extraOtTotal)}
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
                            মাস শেষে নিট বকেয়া বেতন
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
    </div>
  );
};
