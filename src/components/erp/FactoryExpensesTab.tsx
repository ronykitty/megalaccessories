import React, { useState } from 'react';
import {
  Building2,
  Camera,
  Coffee,
  Factory,
  Landmark,
  Plus,
  Truck,
  User,
  Wrench,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_ICON_512 } from '../../data/seedData';
import type { ExpenseCategory, PaymentMethod } from '../../types';
import { formatBDT } from '../../utils/format';

export const FactoryExpensesTab: React.FC = () => {
  const {
    rawMaterials,
    vanDrivers,
    vanLogs,
    expenses,
    bankLoans,
    addRawMaterialPurchase,
    addVanDriver,
    recordVanDelivery,
    addExpense,
    addBankLoan,
    recordLoanPayment,
  } = useStore();

  const [subTab, setSubTab] = useState<'raw' | 'van' | 'workshop' | 'monthly' | 'boss'>('raw');

  // Raw Material State
  const [matName, setMatName] = useState('ভার্জিন পিপি দানা (PP Granules)');
  const [matSup, setMatSup] = useState('');
  const [matKg, setMatKg] = useState(100);
  const [matRate, setMatRate] = useState(160);
  const [matPaid, setMatPaid] = useState(0);
  const [matMethod, setMatMethod] = useState<PaymentMethod>('Cash');
  const [matDate, setMatDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [matNote, setMatNote] = useState('');

  // Van Driver Delivery State
  const [selDriverId, setSelDriverId] = useState(vanDrivers[0]?.id ?? '');
  const [vanDate, setVanDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [vanPieces, setVanPieces] = useState(150);
  const [vanPaid, setVanPaid] = useState('');
  const [vanNote, setVanNote] = useState('');
  const [newDriverName, setNewDriverName] = useState('');
  const [newDriverPhone, setNewDriverPhone] = useState('');
  const [newDriverRate, setNewDriverRate] = useState(2.5);
  const [newDriverPhoto, setNewDriverPhoto] = useState('');

  // Workshop / Tea / Monthly / Boss Expense State
  const [expCat, setExpCat] = useState<ExpenseCategory>('ওয়ার্কশপ ও গোডাউন');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expNote, setExpNote] = useState('');

  // Bank Loan Payment State
  const [loanPayAmount, setLoanPayAmount] = useState('');
  const [loanPayNote, setLoanPayNote] = useState('');
  const [newBankName, setNewBankName] = useState('');
  const [newLoanTotal, setNewLoanTotal] = useState('');
  const [newLoanEmi, setNewLoanEmi] = useState('');

  const selectedDriver = vanDrivers.find((d) => d.id === selDriverId) ?? vanDrivers[0];
  const calcVanWage = selectedDriver ? Math.round(vanPieces * selectedDriver.ratePerPiece) : 0;

  const handleRawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Math.round(matKg * matRate);
    addRawMaterialPurchase({
      materialName: matName.trim(),
      supplierName: matSup.trim() || 'স্থানীয় সাপ্লায়ার',
      qtyKg: matKg,
      ratePerKg: matRate,
      totalCost: total,
      paidAmount: matPaid,
      dueAmount: Math.max(0, total - matPaid),
      paymentMethod: matMethod,
      date: matDate,
      note: matNote.trim(),
    });
    setMatNote('');
    setMatPaid(0);
  };

  const handleVanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDriver) return;
    const paidNum = vanPaid === '' ? calcVanWage : Number(vanPaid) || 0;
    recordVanDelivery({
      driverId: selectedDriver.id,
      driverName: selectedDriver.name,
      date: vanDate,
      piecesDelivered: vanPieces,
      ratePerPiece: selectedDriver.ratePerPiece,
      totalWage: calcVanWage,
      paidAmount: paidNum,
      note: vanNote.trim() || 'দৈনিক মাল ডেলিভারি',
    });
    setVanPaid('');
    setVanNote('');
  };

  const handleAddDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDriverName.trim() || !newDriverPhone.trim()) return;
    addVanDriver({
      name: newDriverName.trim(),
      phone: newDriverPhone.trim(),
      address: 'ঢাকা',
      ratePerPiece: Number(newDriverRate) || 2.5,
      photoUrl: newDriverPhoto || LOGO_ICON_512,
      active: true,
    });
    setNewDriverName('');
    setNewDriverPhone('');
    setNewDriverPhoto('');
  };

  const handleExpenseAdd = (category: ExpenseCategory, e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    addExpense({
      category,
      title: expTitle.trim(),
      amount: amt,
      date: expDate,
      note: expNote.trim(),
    });
    setExpTitle('');
    setExpAmount('');
    setExpNote('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">কারখানা, ভ্যানগাড়ি ও ব্যয় হিসাব</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          কাঁচামাল/পাউডার ক্রয়, ৩+ ভ্যান চালকের দৈনিক হিসাব, ওয়ার্কশপ, চা-নাস্তা, বিদ্যুৎ, ভাড়া, ব্যাংক লোন ও বসের খরচ
        </p>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit overflow-x-auto max-w-full">
        {(
          [
            { id: 'raw', label: 'কাঁচামাল / পাউডার', icon: <Factory className="w-3.5 h-3.5" /> },
            { id: 'van', label: 'ভ্যানগাড়ির হিসাব', icon: <Truck className="w-3.5 h-3.5" /> },
            { id: 'workshop', label: 'ওয়ার্কশপ ও চা-নাস্তা', icon: <Wrench className="w-3.5 h-3.5" /> },
            { id: 'monthly', label: 'বিদ্যুৎ, ভাড়া ও ব্যাংক লোন', icon: <Landmark className="w-3.5 h-3.5" /> },
            { id: 'boss', label: 'বসের খরচ', icon: <User className="w-3.5 h-3.5" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id);
              if (t.id === 'workshop') setExpCat('ওয়ার্কশপ ও গোডাউন');
              if (t.id === 'monthly') setExpCat('বিদ্যুৎ বিল');
              if (t.id === 'boss') setExpCat('বসের খরচ');
            }}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
              subTab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Raw Materials & Powder */}
      {subTab === 'raw' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">কাঁচামাল ও পাউডার ক্রয় এন্ট্রি</h2>
            <form onSubmit={handleRawSubmit} className="space-y-2.5 text-xs">
              <input
                required
                placeholder="কাঁচামাল / পাউডারের নাম (যেমন: পিপি দানা / পাউডার)"
                value={matName}
                onChange={(e) => setMatName(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <input
                required
                placeholder="সাপ্লায়ার / পার্টির নাম"
                value={matSup}
                onChange={(e) => setMatSup(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">পরিমাণ (কেজি)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={matKg}
                    onChange={(e) => setMatKg(Number(e.target.value))}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">দর / কেজি (৳)</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={matRate}
                    onChange={(e) => setMatRate(Number(e.target.value))}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মোট বিল</span>
                  <div className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center font-mono font-bold">
                    {formatBDT(matKg * matRate)}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">নগদ জমা (৳)</span>
                  <input
                    type="number"
                    min={0}
                    value={matPaid}
                    onChange={(e) => setMatPaid(Number(e.target.value))}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মাধ্যম</span>
                  <select
                    value={matMethod}
                    onChange={(e) => setMatMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                    <option value="bKash">bKash</option>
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
              </div>
              <input
                placeholder="নোট (বস্তা সংখ্যা বা গাড়ি ভাড়া)"
                value={matNote}
                onChange={(e) => setMatNote(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                ক্রয় হিসাব সেভ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">তারিখ ও কাঁচামাল</th>
                  <th className="py-3 px-3 text-right">কেজি × দর</th>
                  <th className="py-3 px-3 text-right">মোট</th>
                  <th className="py-3 px-4 text-right">জমা / বাকি</th>
                </tr>
              </thead>
              <tbody>
                {rawMaterials.map((rm) => (
                  <tr key={rm.id} className="border-b border-slate-100">
                    <td className="py-3 px-4">
                      <span className="font-semibold text-slate-900 block">{rm.materialName}</span>
                      <span className="text-[11px] text-slate-500">
                        {rm.date} · {rm.supplierName}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      {rm.qtyKg} kg × ৳{rm.ratePerKg}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold">
                      {formatBDT(rm.totalCost)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono">
                      <span className="text-emerald-700 block">জমা: {formatBDT(rm.paidAmount)}</span>
                      {rm.dueAmount > 0 && (
                        <span className="text-rose-700 font-bold">বাকি: {formatBDT(rm.dueAmount)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Van Drivers Daily Delivery Payroll */}
      {subTab === 'van' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {vanDrivers.map((drv) => {
              const logs = vanLogs.filter((l) => l.driverId === drv.id);
              const totalPcs = logs.reduce((s, l) => s + l.piecesDelivered, 0);
              const totalEarned = logs.reduce((s, l) => s + l.totalWage, 0);
              return (
                <div
                  key={drv.id}
                  onClick={() => setSelDriverId(drv.id)}
                  className={`bg-white border rounded-xl p-4 flex items-center gap-3.5 cursor-pointer transition-colors ${
                    selectedDriver?.id === drv.id ? 'border-blue-900 bg-blue-50/40' : 'border-slate-200'
                  }`}
                >
                  <img
                    src={drv.photoUrl || LOGO_ICON_512}
                    alt={drv.name}
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 bg-white shrink-0"
                  />
                  <div className="min-w-0 flex-1 text-xs">
                    <span className="font-bold text-slate-900 block truncate">{drv.name}</span>
                    <span className="font-mono text-slate-500 block">{drv.phone}</span>
                    <span className="text-[11px] text-blue-900 font-semibold mt-0.5 block">
                      রেট: ৳{drv.ratePerPiece}/পিস · মোট {totalPcs} পিস ({formatBDT(totalEarned)})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-slate-900">
                  দৈনিক ডেলিভারি ও রাতের বেতন এন্ট্রি
                </h2>
                <form onSubmit={handleVanSubmit} className="space-y-2.5 text-xs">
                  <select
                    value={selDriverId}
                    onChange={(e) => setSelDriverId(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    {vanDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (৳{d.ratePerPiece}/পিস)
                      </option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-500 block">আজ ডেলিভারি (পিস)</span>
                      <input
                        type="number"
                        min={1}
                        required
                        value={vanPieces}
                        onChange={(e) => setVanPieces(Number(e.target.value))}
                        className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 block">তারিখ</span>
                      <input
                        type="date"
                        value={vanDate}
                        onChange={(e) => setVanDate(e.target.value)}
                        className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                  <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex justify-between font-mono font-bold">
                    <span>রাতের মোট বেতন:</span>
                    <span className="text-blue-900">{formatBDT(calcVanWage)}</span>
                  </div>
                  <input
                    type="number"
                    placeholder={`পরিশোধ (খালি রাখলে ৳${calcVanWage})`}
                    value={vanPaid}
                    onChange={(e) => setVanPaid(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    placeholder="রুট / নোট (যেমন: ধোলাইখাল ডেলিভারি)"
                    value={vanNote}
                    onChange={(e) => setVanNote(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                  >
                    ডেলিভারি বেতন এন্ট্রি করুন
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
                      placeholder="রেট/পিস (৳)"
                      value={newDriverRate}
                      onChange={(e) => setNewDriverRate(Number(e.target.value))}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                    <label className="h-9 px-2.5 border border-slate-300 rounded-lg flex items-center gap-1.5 cursor-pointer text-slate-600">
                      <Camera className="w-3.5 h-3.5" /> ছবি আপলোড
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => setNewDriverPhoto(String(reader.result));
                          reader.readAsDataURL(file);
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
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 font-bold text-xs text-slate-800">
                ভ্যানগাড়ি ডেলিভারি ও দৈনিক মজুরি তালিকা
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4">তারিখ ও চালক</th>
                    <th className="py-2.5 px-3 text-right">পিস</th>
                    <th className="py-2.5 px-3 text-right">মজুরি</th>
                    <th className="py-2.5 px-4 text-right">পরিশোধ</th>
                  </tr>
                </thead>
                <tbody>
                  {vanLogs.map((l) => (
                    <tr key={l.id} className="border-b border-slate-100">
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-900 block">{l.driverName}</span>
                        <span className="text-[11px] text-slate-500">
                          {l.date} · {l.note}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{l.piecesDelivered} পিস</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {formatBDT(l.totalWage)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-emerald-700 font-semibold">
                        {formatBDT(l.paidAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Workshop & Daily Tea/Hospitality */}
      {subTab === 'workshop' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Coffee className="w-4 h-4 text-amber-600" />
              ওয়ার্কশপ, গোডাউন ও চা-নাস্তা খরচ এন্ট্রি
            </h2>
            <form onSubmit={(e) => handleExpenseAdd(expCat, e)} className="space-y-3 text-xs">
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                className="w-full h-10 px-3 border border-slate-300 rounded-lg bg-white font-semibold"
              >
                <option value="ওয়ার্কশপ ও গোডাউন">ওয়ার্কশপ ও গোডাউন মেরামত/তৈরি</option>
                <option value="চা-নাস্তা আপ্যায়ন">দৈনিক চা-নাস্তা ও আপ্যায়ন খরচ</option>
              </select>
              <input
                required
                placeholder="বিবরণ (যেমন: ডাই মেরামত বা সকাল-বিকালের চা-নাস্তা)"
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
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 bg-slate-900 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> খরচ সেভ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-3">খাত</th>
                  <th className="py-3 px-3">বিবরণ</th>
                  <th className="py-3 px-4 text-right">টাকা</th>
                </tr>
              </thead>
              <tbody>
                {expenses
                  .filter((x) => x.category === 'ওয়ার্কশপ ও গোডাউন' || x.category === 'চা-নাস্তা আপ্যায়ন')
                  .map((ex) => (
                    <tr key={ex.id} className="border-b border-slate-100">
                      <td className="py-3 px-4 font-mono text-slate-500">{ex.date}</td>
                      <td className="py-3 px-3 font-medium text-slate-800">{ex.category}</td>
                      <td className="py-3 px-3">{ex.title}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {formatBDT(ex.amount)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Monthly Fixed Bills & Bank Loan */}
      {subTab === 'monthly' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Bank Loan Cards */}
            <div className="lg:col-span-7 space-y-4">
              {bankLoans.map((loan) => {
                const remaining = Math.max(0, loan.totalLoanAmount - loan.totalPaid);
                const pct = Math.min(100, Math.round((loan.totalPaid / Math.max(1, loan.totalLoanAmount)) * 100));
                return (
                  <div key={loan.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-sm font-bold text-slate-900 flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-blue-900" />
                          {loan.bankName}
                        </span>
                        <span className="text-xs font-mono text-slate-500">
                          A/C: {loan.accountNo} · মাসিক কিস্তি: {formatBDT(loan.monthlyInstallment)}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-rose-700">
                        বকেয়া: {formatBDT(remaining)}
                      </span>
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

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2 text-xs">
                      <input
                        type="number"
                        placeholder={`কিস্তি (৳${loan.monthlyInstallment})`}
                        value={loanPayAmount}
                        onChange={(e) => setLoanPayAmount(e.target.value)}
                        className="w-40 h-9 px-3 border border-slate-300 rounded-lg font-mono"
                      />
                      <input
                        type="text"
                        placeholder="নোট / কিস্তি নং"
                        value={loanPayNote}
                        onChange={(e) => setLoanPayNote(e.target.value)}
                        className="flex-1 h-9 px-3 border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const amt = Number(loanPayAmount) || loan.monthlyInstallment;
                          if (amt <= 0) return;
                          recordLoanPayment(loan.id, amt, expDate, loanPayNote);
                          setLoanPayAmount('');
                          setLoanPayNote('');
                        }}
                        className="h-9 px-4 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
                      >
                        কিস্তি জমা দিন
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Add another bank loan */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5 text-xs">
                <h3 className="font-bold text-slate-900">নতুন ব্যাংক লোন যোগ</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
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
                    className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newBankName.trim() || !newLoanTotal) return;
                      addBankLoan({
                        bankName: newBankName.trim(),
                        accountNo: 'New Loan',
                        totalLoanAmount: Number(newLoanTotal),
                        totalPaid: 0,
                        monthlyInstallment: Number(newLoanEmi) || 10000,
                        note: '',
                      });
                      setNewBankName('');
                      setNewLoanTotal('');
                      setNewLoanEmi('');
                    }}
                    className="h-9 bg-slate-900 text-white font-semibold rounded-lg"
                  >
                    যোগ করুন
                  </button>
                </div>
              </div>
            </div>

            {/* Electricity & Rent Expense Form */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">বিদ্যুৎ বিল ও ঘর ভাড়া এন্ট্রি</h2>
              <form onSubmit={(e) => handleExpenseAdd(expCat, e)} className="space-y-2.5 text-xs">
                <select
                  value={expCat}
                  onChange={(e) => setExpCat(e.target.value as ExpenseCategory)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg bg-white font-semibold"
                >
                  <option value="বিদ্যুৎ বিল">বিদ্যুৎ বিল (Electricity)</option>
                  <option value="ঘর ভাড়া">ঘর / কারখানা ভাড়া (Rent)</option>
                  <option value="পরিবহন ও লেবার">পরিবহন ও লেবার</option>
                </select>
                <input
                  required
                  placeholder="বিবরণ (যেমন: নভেম্বর মাসের বিদ্যুৎ বিল)"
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
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-9 bg-slate-900 text-white font-semibold rounded-lg"
                >
                  মাসিক বিল সেভ করুন
                </button>
              </form>

              <div className="pt-3 border-t border-slate-200 space-y-2 max-h-56 overflow-y-auto">
                {expenses
                  .filter((x) => x.category === 'বিদ্যুৎ বিল' || x.category === 'ঘর ভাড়া' || x.category === 'ব্যাংক লোন কিস্তি')
                  .map((ex) => (
                    <div key={ex.id} className="flex justify-between text-xs border-b border-slate-100 pb-1.5">
                      <div>
                        <span className="font-semibold block">{ex.title}</span>
                        <span className="text-[11px] text-slate-500">
                          {ex.date} · {ex.category}
                        </span>
                      </div>
                      <span className="font-mono font-bold">{formatBDT(ex.amount)}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Boss Daily / Monthly Expense */}
      {subTab === 'boss' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">বসের দৈনিক ও মাসিক খরচ</h2>
            <form onSubmit={(e) => handleExpenseAdd('বসের খরচ', e)} className="space-y-3 text-xs">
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
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                বসের খরচ যোগ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-3">বিবরণ</th>
                  <th className="py-3 px-4 text-right">টাকা</th>
                </tr>
              </thead>
              <tbody>
                {expenses
                  .filter((x) => x.category === 'বসের খরচ')
                  .map((ex) => (
                    <tr key={ex.id} className="border-b border-slate-100">
                      <td className="py-3 px-4 font-mono text-slate-500">{ex.date}</td>
                      <td className="py-3 px-3 font-medium text-slate-900">{ex.title}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {formatBDT(ex.amount)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
