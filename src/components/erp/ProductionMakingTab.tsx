import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Cog,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BD_BANKS, DIE_TYPES, MACHINE_LIST } from '../../data/seedData';
import type { MakingOrder, PaymentMethod, ProductionShift } from '../../types';
import { formatBDT, normalizeBdPhone, toEnDigits } from '../../utils/format';

const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Bank', 'bKash', 'Nagad', 'Rocket'];

export const ProductionMakingTab: React.FC = () => {
  const {
    products,
    staffMembers,
    customers,
    productionLogs,
    makingOrders,
    returnDamages,
    authUser,
    addProductionEntry,
    addMakingOrder,
    recordMakingPayment,
    updateMakingOrderStatus,
    addReturnDamageEntry,
    archiveAndDeleteRecord,
  } = useStore();

  const canDelete =
    authUser?.role === 'super_admin' ||
    authUser?.role === 'manager' ||
    Boolean(authUser?.permissions?.canDelete);

  const [subTab, setSubTab] = useState<'production' | 'making' | 'returns'>('production');
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // 1. Daily Production State
  const [prodDate, setProdDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [machineName, setMachineName] = useState<string>(MACHINE_LIST[0]);
  const [shift, setShift] = useState<ProductionShift>('day');
  const [customShiftLabel, setCustomShiftLabel] = useState('');
  const [overtimeMode, setOvertimeMode] = useState<'none' | 'standard' | 'custom'>('none');
  const [overtimeAmountInput, setOvertimeAmountInput] = useState('');
  const [overtimeNote, setOvertimeNote] = useState('');
  const [addOvertimeToOperators, setAddOvertimeToOperators] = useState(true);
  const [diePreset, setDiePreset] = useState<string>(DIE_TYPES[0]);
  const [customDie, setCustomDie] = useState('');
  const [operator1, setOperator1] = useState(staffMembers[0]?.name ?? '');
  const [operator2, setOperator2] = useState(staffMembers[4]?.name ?? '');
  const [goodQtyInput, setGoodQtyInput] = useState('');
  const [badQtyInput, setBadQtyInput] = useState('0');
  const [linkedProductId, setLinkedProductId] = useState(products[0]?.id ?? '');
  const [syncToStock, setSyncToStock] = useState(false);
  const [prodNote, setProdNote] = useState('');

  // 2. Making Orders State
  const [mkCompany, setMkCompany] = useState('');
  const [mkAddress, setMkAddress] = useState('');
  const [mkPhone, setMkPhone] = useState('');
  const [mkDesc, setMkDesc] = useState('');
  const [mkQtyInput, setMkQtyInput] = useState('');
  const [mkRateInput, setMkRateInput] = useState('');
  const [mkPaidInput, setMkPaidInput] = useState('');
  const [mkPayMethod, setMkPayMethod] = useState<PaymentMethod>('Cash');
  const [mkBankName, setMkBankName] = useState(BD_BANKS[0]);
  const [mkSenderNumber, setMkSenderNumber] = useState('');
  const [mkTrxId, setMkTrxId] = useState('');
  const [mkDate, setMkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mkNote, setMkNote] = useState('');

  // Inline Making Order Payment Collect
  const [payOrderId, setPayOrderId] = useState<string | null>(null);
  const [payAmtInput, setPayAmtInput] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payBankName, setPayBankName] = useState(BD_BANKS[0]);
  const [paySenderNumber, setPaySenderNumber] = useState('');
  const [payTrxId, setPayTrxId] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payNote, setPayNote] = useState('');

  // 3. Return / Damage State
  const [rdCustId, setRdCustId] = useState('');
  const [rdPartyName, setRdPartyName] = useState('');
  const [rdPartyAddress, setRdPartyAddress] = useState('');
  const [rdPartyPhone, setRdPartyPhone] = useState('');
  const [rdOrderCode, setRdOrderCode] = useState('');
  const [rdProductId, setRdProductId] = useState(products[0]?.id ?? '');
  const [rdDesc, setRdDesc] = useState(products[0]?.name ?? '');
  const [rdQtyInput, setRdQtyInput] = useState('');
  const [rdRateInput, setRdRateInput] = useState(String(products[0]?.retailPrice ?? 90));
  const [rdMode, setRdMode] = useState<'money_less' | 'replacement'>('money_less');
  const [rdDate, setRdDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rdNote, setRdNote] = useState('');

  const todayIso = new Date().toISOString().slice(0, 10);

  const formatShiftLabel = (s: ProductionShift, custom?: string) => {
    if (s === 'day') return 'দিন শিফট';
    if (s === 'night') return 'রাত শিফট';
    if (s === 'both') return 'দিন + রাত (২ শিফট)';
    if (s === 'sick_leave') return 'অসুস্থ / ছুটি';
    return custom?.trim() || 'কাস্টম শিফট';
  };

  const machineSummaries = useMemo(() => {
    return MACHINE_LIST.map((mName) => {
      const mLogs = productionLogs.filter((l) => l.machineName === mName);
      const latest = mLogs[0];
      const todayLogs = mLogs.filter((l) => l.date === todayIso);
      const todayGood = todayLogs.reduce((s, l) => s + l.goodQty, 0);
      const todayBad = todayLogs.reduce((s, l) => s + l.badQty, 0);
      const todayNet = todayLogs.reduce((s, l) => s + l.netGoodQty, 0);
      return {
        machineName: mName,
        runningDie: latest?.dieName || 'কোনো ডাইশ চলমান নেই',
        lastShift: latest ? formatShiftLabel(latest.shift, latest.customShiftLabel) : '—',
        todayGood,
        todayBad,
        todayNet,
      };
    });
  }, [productionLogs, todayIso]);

  const goodNum = Math.max(0, Number(toEnDigits(goodQtyInput)) || 0);
  const badNum = Math.max(0, Number(toEnDigits(badQtyInput)) || 0);
  const netGoodPreview = Math.max(0, goodNum - badNum);

  const showSuccess = (msg: string) => {
    setErrorMsg('');
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3200);
  };

  const handleProductionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dieName = diePreset === '__custom__' ? customDie.trim() : diePreset;
    if (!dieName) return;
    if (shift !== 'sick_leave' && goodNum <= 0) return;

    const customOtAmt =
      overtimeMode === 'custom' ? Math.max(0, Number(toEnDigits(overtimeAmountInput)) || 0) : undefined;

    addProductionEntry({
      date: prodDate,
      machineName,
      shift,
      customShiftLabel: shift === 'custom' ? customShiftLabel.trim() : undefined,
      overtimeMode,
      overtimeAmount: customOtAmt,
      overtimeNote: overtimeMode !== 'none' ? overtimeNote.trim() || undefined : undefined,
      dieName,
      operator1: operator1.trim() || 'অপারেটর ১',
      operator2: operator2.trim() || 'অপারেটর ২',
      goodQty: goodNum,
      badQty: badNum,
      linkedProductId: linkedProductId || undefined,
      syncToStock,
      addOvertimeToOperators: overtimeMode !== 'none' && addOvertimeToOperators,
      note: prodNote.trim(),
    });
    setGoodQtyInput('');
    setBadQtyInput('0');
    setCustomShiftLabel('');
    setOvertimeMode('none');
    setOvertimeAmountInput('');
    setOvertimeNote('');
    setProdNote('');
    showSuccess(
      `${machineName}-এর উৎপাদন হিসাব (${netGoodPreview} পিস নিট ভালো মাল) সংরক্ষণ করা হয়েছে।`
    );
  };

  const mkQty = Math.max(0, Number(toEnDigits(mkQtyInput)) || 0);
  const mkRate = Math.max(0, Number(toEnDigits(mkRateInput)) || 0);
  const mkPaid = Math.max(0, Number(toEnDigits(mkPaidInput)) || 0);
  const mkTotal = Math.round(mkQty * mkRate);
  const mkDue = Math.max(0, mkTotal - mkPaid);

  const handleMakingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mkCompany.trim() || !mkPhone.trim() || !mkDesc.trim() || mkQty <= 0) return;
    addMakingOrder({
      companyName: mkCompany.trim(),
      address: mkAddress.trim(),
      phone: normalizeBdPhone(mkPhone) || mkPhone.trim(),
      productDescription: mkDesc.trim(),
      qty: mkQty,
      rate: mkRate,
      initialPaidAmount: mkPaid,
      paymentMethod: mkPayMethod,
      bankName: mkPayMethod === 'Bank' ? mkBankName : undefined,
      senderNumber:
        mkPayMethod === 'bKash' || mkPayMethod === 'Nagad' || mkPayMethod === 'Rocket'
          ? normalizeBdPhone(mkSenderNumber) || mkSenderNumber.trim() || undefined
          : undefined,
      trxId: mkTrxId.trim() || undefined,
      date: mkDate,
      note: mkNote.trim(),
    });
    setMkCompany('');
    setMkAddress('');
    setMkPhone('');
    setMkDesc('');
    setMkQtyInput('');
    setMkRateInput('');
    setMkPaidInput('');
    setMkSenderNumber('');
    setMkTrxId('');
    setMkNote('');
    showSuccess('নতুন মেকিং অর্ডার যুক্ত করা হয়েছে।');
  };

  const handleMakingCollectSubmit = (e: React.FormEvent, orderId: string) => {
    e.preventDefault();
    const amt = Number(toEnDigits(payAmtInput));
    if (!Number.isFinite(amt) || amt <= 0) return;
    recordMakingPayment({
      orderId,
      amount: amt,
      paymentMethod: payMethod,
      bankName: payMethod === 'Bank' ? payBankName : undefined,
      senderNumber:
        payMethod === 'bKash' || payMethod === 'Nagad' || payMethod === 'Rocket'
          ? normalizeBdPhone(paySenderNumber) || paySenderNumber.trim() || undefined
          : undefined,
      trxId: payTrxId.trim() || undefined,
      date: payDate,
      note: payNote.trim() || 'মেকিং অর্ডার পেমেন্ট জমা',
    });
    setPayOrderId(null);
    setPayAmtInput('');
    setPaySenderNumber('');
    setPayTrxId('');
    setPayNote('');
    showSuccess(`মেকিং অর্ডারে ${formatBDT(amt)} জমা হয়েছে।`);
  };

  const rdQty = Math.max(0, Number(toEnDigits(rdQtyInput)) || 0);
  const rdRate = Math.max(0, Number(toEnDigits(rdRateInput)) || 0);
  const rdTotal = Math.round(rdQty * rdRate);

  const handleSelectReturnCustomer = (custId: string) => {
    setRdCustId(custId);
    const c = customers.find((x) => x.id === custId);
    if (c) {
      setRdPartyName(c.name);
      setRdPartyAddress(c.address);
      setRdPartyPhone(c.phone);
    }
  };

  const handleReturnSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!rdPartyName.trim() || !rdDesc.trim() || rdQty <= 0) return;
    const res = addReturnDamageEntry({
      customerId: rdCustId || undefined,
      partyName: rdPartyName.trim(),
      partyAddress: rdPartyAddress.trim(),
      partyPhone: normalizeBdPhone(rdPartyPhone) || rdPartyPhone.trim(),
      orderCode: rdOrderCode.trim() || undefined,
      productId: rdProductId || undefined,
      productDescription: rdDesc.trim(),
      qty: rdQty,
      rate: rdRate,
      totalAmount: rdTotal,
      mode: rdMode,
      date: rdDate,
      note: rdNote.trim(),
    });
    if (!res.ok) {
      setErrorMsg(res.error ?? 'এন্ট্রি করা যায়নি।');
      return;
    }
    setRdQtyInput('');
    setRdOrderCode('');
    setRdNote('');
    showSuccess(
      rdMode === 'money_less'
        ? `রিটার্ন/ড্যামেজ (${formatBDT(rdTotal)}) পার্টির বাকি থেকে লেস করা হয়েছে।`
        : `রিপ্লেসমেন্ট হিসেবে ভালো স্টক থেকে ${rdQty} পিস সমন্বয় করা হয়েছে।`
    );
  };

  const activeStaff = staffMembers.filter((s) => s.active);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          দৈনিক প্রোডাকশন (৩ মেশিন), মেকিং অর্ডার ও রিটার্ন/ড্যামেজ
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          ৭০, ৪০ ও ২৫ আউন্স মেশিনের দিন/রাত শিফট উৎপাদন, কাস্টম মেকিং অর্ডার ও রিটার্ন ক্যাসিং সমন্বয়
        </p>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit overflow-x-auto max-w-full">
        <button
          type="button"
          onClick={() => setSubTab('production')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'production' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Cog className="w-3.5 h-3.5" /> দৈনিক প্রোডাকশন (৩ মেশিন)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('making')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'making' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5" /> মেকিং অর্ডার ({makingOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('returns')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'returns' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" /> রিটার্ন ক্যাসিং ও ড্যামেজ ({returnDamages.length})
        </button>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 font-medium">
          {errorMsg}
        </div>
      )}

      {/* 1. Daily Production (70oz / 40oz / 25oz) */}
      {subTab === 'production' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {machineSummaries.map((m) => (
              <div
                key={m.machineName}
                onClick={() => setMachineName(m.machineName)}
                className={`bg-white border rounded-xl p-4 cursor-pointer transition-colors space-y-2 ${
                  machineName === m.machineName ? 'border-blue-900 bg-blue-50/30' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{m.machineName}</span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {m.lastShift}
                  </span>
                </div>
                <p className="text-xs text-blue-900 font-semibold">চলমান ডাইশ: {m.runningDie}</p>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] font-mono">
                  <div>
                    <span className="text-slate-500 block font-sans">আজ ভালো</span>
                    <strong className="text-emerald-700">{m.todayGood}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">কাটা/খারাপ</span>
                    <strong className="text-rose-700">{m.todayBad}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500 block font-sans">নিট ভালো</span>
                    <strong className="text-blue-950">{m.todayNet}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">দৈনিক মেশিন প্রোডাকশন এন্ট্রি</h2>
              <form onSubmit={handleProductionSubmit} className="space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block">তারিখ</span>
                    <input
                      type="date"
                      value={prodDate}
                      onChange={(e) => setProdDate(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">শিফট</span>
                    <select
                      value={shift}
                      onChange={(e) => setShift(e.target.value as ProductionShift)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                    >
                      <option value="day">দিন শিফট (Day)</option>
                      <option value="night">রাত শিফট (Night)</option>
                      <option value="both">দিন + রাত উভয় শিফট</option>
                      <option value="sick_leave">অসুস্থ / ছুটি (মেশিন বন্ধ/ছুটি)</option>
                      <option value="custom">+ কাস্টম শিফট</option>
                    </select>
                  </div>
                </div>
                {shift === 'custom' && (
                  <input
                    required
                    placeholder="কাস্টম শিফটের নাম লিখুন (যেমন: অর্ধেক রাত শিফট)"
                    value={customShiftLabel}
                    onChange={(e) => setCustomShiftLabel(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                  />
                )}

                <div>
                  <span className="text-[10px] text-slate-500 block">মেশিন নির্বাচন</span>
                  <select
                    value={machineName}
                    onChange={(e) => setMachineName(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    {MACHINE_LIST.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 block">চলমান ডাইশ</span>
                  <select
                    value={diePreset}
                    onChange={(e) => setDiePreset(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {DIE_TYPES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                    <option value="__custom__">+ কাস্টম ডাইশ নাম লিখুন</option>
                  </select>
                  {diePreset === '__custom__' && (
                    <input
                      required
                      placeholder="ডাইশের নাম লিখুন"
                      value={customDie}
                      onChange={(e) => setCustomDie(e.target.value)}
                      className="w-full h-9 px-2.5 mt-1.5 border border-slate-300 rounded-lg"
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block">অপারেটর ১</span>
                    <input
                      list="staff-operators-list"
                      placeholder="অপারেটর ১ নাম"
                      value={operator1}
                      onChange={(e) => setOperator1(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">অপারেটর ২ / হেল্পার</span>
                    <input
                      list="staff-operators-list"
                      placeholder="অপারেটর ২ নাম"
                      value={operator2}
                      onChange={(e) => setOperator2(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <datalist id="staff-operators-list">
                    {activeStaff.map((s) => (
                      <option key={s.id} value={s.name} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-slate-500 block">ভালো মাল (পিস)</span>
                    <input
                      type="number"
                      min={shift === 'sick_leave' ? 0 : 1}
                      required={shift !== 'sick_leave'}
                      placeholder="0"
                      value={goodQtyInput}
                      onChange={(e) => setGoodQtyInput(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">খারাপ/কাটা (পিস)</span>
                    <input
                      type="number"
                      min={0}
                      placeholder="0"
                      value={badQtyInput}
                      onChange={(e) => setBadQtyInput(e.target.value)}
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block">নিট ভালো মাল</span>
                    <div className="h-9 px-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg flex items-center font-mono font-bold">
                      {netGoodPreview} পিস
                    </div>
                  </div>
                </div>

                {/* Machine Overtime Section */}
                <div className="p-2.5 bg-blue-50/60 border border-blue-200 rounded-lg space-y-2">
                  <span className="text-[11px] font-bold text-blue-950 block">
                    ওভারটাইম হিসাব (অপারেটরদের বেতনে অটো যুক্ত হবে)
                  </span>
                  <select
                    value={overtimeMode}
                    onChange={(e) =>
                      setOvertimeMode(e.target.value as 'none' | 'standard' | 'custom')
                    }
                    className="w-full h-8 px-2 border border-slate-300 rounded bg-white font-medium"
                  >
                    <option value="none">কোনো ওভারটাইম নেই</option>
                    <option value="standard">স্ট্যান্ডার্ড ২ হাজিরা ওভারটাইম (২× দৈনিক বেতন)</option>
                    <option value="custom">কাস্টম ওভারটাইম (নির্দিষ্ট টাকা)</option>
                  </select>
                  {overtimeMode !== 'none' && (
                    <div className="space-y-1.5">
                      {overtimeMode === 'custom' && (
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="জনপ্রতি কাস্টম ওভারটাইম (৳)"
                          value={overtimeAmountInput}
                          onChange={(e) => setOvertimeAmountInput(e.target.value)}
                          className="w-full h-8 px-2.5 border border-slate-300 rounded bg-white font-mono"
                        />
                      )}
                      <input
                        placeholder="ওভারটাইম নোট (যেমন: ৪ ঘন্টা অতিরিক্ত)"
                        value={overtimeNote}
                        onChange={(e) => setOvertimeNote(e.target.value)}
                        className="w-full h-8 px-2.5 border border-slate-300 rounded bg-white"
                      />
                      <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-700">
                        <input
                          type="checkbox"
                          checked={addOvertimeToOperators}
                          onChange={(e) => setAddOvertimeToOperators(e.target.checked)}
                        />
                        <span>অপারেটর ১ ও ২-এর স্টাফ খাতায় ওভারটাইম টাকা যোগ করুন</span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={syncToStock}
                      onChange={(e) => setSyncToStock(e.target.checked)}
                    />
                    <span>নিট ভালো মাল অটো ইনভেন্টরি স্টকে যোগ করুন</span>
                  </label>
                  {syncToStock && (
                    <select
                      value={linkedProductId}
                      onChange={(e) => setLinkedProductId(e.target.value)}
                      className="w-full h-8 px-2 border border-slate-300 rounded bg-white"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} (বর্তমান স্টক: {p.stockQty})
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <input
                  placeholder="নোট (যেমন: রঙ বা ব্যাচ বিবরণ)"
                  value={prodNote}
                  onChange={(e) => setProdNote(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />

                <button
                  type="submit"
                  className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> প্রোডাকশন এন্ট্রি সেভ করুন
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 font-bold text-xs text-slate-800">
                দৈনিক প্রোডাকশন লগ ({productionLogs.length} টি)
              </div>
              <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-4">তারিখ ও মেশিন</th>
                      <th className="py-2.5 px-3">ডাইশ ও অপারেটর</th>
                      <th className="py-2.5 px-3 text-right">ভালো / কাটা</th>
                      <th className="py-2.5 px-4 text-right">নিট ও অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productionLogs.map((log) => (
                      <tr key={log.id} className="border-b border-slate-100">
                        <td className="py-2.5 px-4">
                          <span className="font-semibold text-slate-900 block">
                            {log.machineName}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 block">
                            {log.date} · {formatShiftLabel(log.shift, log.customShiftLabel)}
                          </span>
                          {log.overtimeMode && log.overtimeMode !== 'none' && (
                            <span className="text-[10px] text-blue-800 font-semibold block">
                              OT:{' '}
                              {log.overtimeMode === 'standard'
                                ? '২ হাজিরা'
                                : `কাস্টম ৳${log.overtimeAmount || 0}`}
                              {log.overtimeNote ? ` (${log.overtimeNote})` : ''}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-blue-900 block">{log.dieName}</span>
                          <span className="text-[11px] text-slate-500">
                            {log.operator1}, {log.operator2}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          <span className="text-emerald-700 font-semibold">{log.goodQty}</span> /{' '}
                          <span className="text-rose-700">{log.badQty}</span>
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <span className="font-mono font-bold text-slate-900 mr-2">
                            {log.netGoodQty} পিস
                          </span>
                          {canDelete &&
                            (confirmDeleteId === log.id ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    archiveAndDeleteRecord('production', log.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-0.5 bg-rose-700 text-white rounded text-[10px]"
                                >
                                  নিশ্চিত
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-0.5 border border-slate-300 rounded text-[10px]"
                                >
                                  না
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(log.id)}
                                className="p-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Making Orders */}
      {subTab === 'making' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">নতুন মেকিং অর্ডার এন্ট্রি</h2>
            <form onSubmit={handleMakingSubmit} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="কোম্পানি / পার্টির নাম"
                  value={mkCompany}
                  onChange={(e) => setMkCompany(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  required
                  type="tel"
                  placeholder="মোবাইল নাম্বার"
                  value={mkPhone}
                  onChange={(e) => setMkPhone(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <input
                placeholder="ঠিকানা"
                value={mkAddress}
                onChange={(e) => setMkAddress(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <input
                required
                placeholder="পণ্য / মোল্ড / কাজের বিবরণ"
                value={mkDesc}
                onChange={(e) => setMkDesc(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">পরিমাণ</span>
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="Qty"
                    value={mkQtyInput}
                    onChange={(e) => setMkQtyInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">রেট (৳)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    placeholder="Rate"
                    value={mkRateInput}
                    onChange={(e) => setMkRateInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মোট বিল</span>
                  <div className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center font-mono font-bold">
                    {formatBDT(mkTotal)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">অ্যাডভান্স জমা (৳)</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={mkPaidInput}
                    onChange={(e) => setMkPaidInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মাধ্যম</span>
                  <select
                    value={mkPayMethod}
                    onChange={(e) => setMkPayMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">বাকি থাকবে</span>
                  <div className="h-9 px-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center font-mono font-bold">
                    {formatBDT(mkDue)}
                  </div>
                </div>
              </div>

              {mkPayMethod === 'Bank' && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={mkBankName}
                    onChange={(e) => setMkBankName(e.target.value)}
                    className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {BD_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="রেফারেন্স নং"
                    value={mkTrxId}
                    onChange={(e) => setMkTrxId(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              )}

              {(mkPayMethod === 'bKash' || mkPayMethod === 'Nagad' || mkPayMethod === 'Rocket') && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder={`${mkPayMethod} নাম্বার`}
                    value={mkSenderNumber}
                    onChange={(e) => setMkSenderNumber(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                  <input
                    placeholder="TrxID"
                    value={mkTrxId}
                    onChange={(e) => setMkTrxId(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono uppercase"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={mkDate}
                  onChange={(e) => setMkDate(e.target.value)}
                  className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  placeholder="নোট (ডেলিভারি সময় ইত্যাদি)"
                  value={mkNote}
                  onChange={(e) => setMkNote(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> মেকিং অর্ডার তৈরি করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {makingOrders.map((mo) => (
              <div
                key={mo.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{mo.companyName}</h3>
                    <p className="text-slate-500 font-mono text-[11px]">
                      {mo.phone} · {mo.address} · তারিখ: {mo.date}
                    </p>
                    <p className="text-slate-800 font-medium mt-1">{mo.productDescription}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={mo.status}
                      onChange={(e) =>
                        updateMakingOrderStatus(mo.id, e.target.value as MakingOrder['status'])
                      }
                      className="h-8 px-2 border border-slate-300 rounded-lg bg-slate-50 font-semibold text-[11px]"
                    >
                      <option value="Pending">Pending</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Delivered">Delivered</option>
                    </select>
                    {canDelete &&
                      (confirmDeleteId === mo.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              archiveAndDeleteRecord('making_order', mo.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 bg-rose-700 text-white rounded text-[10px]"
                          >
                            নিশ্চিত
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 border border-slate-300 rounded text-[10px]"
                          >
                            না
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(mo.id)}
                          className="p-1.5 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono">
                  <div>
                    <span className="text-[10px] text-slate-500 block font-sans">
                      মোট ({mo.qty} × ৳{mo.rate})
                    </span>
                    <strong className="text-slate-900">{formatBDT(mo.totalAmount)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block font-sans">জমা হয়েছে</span>
                    <strong className="text-emerald-700">{formatBDT(mo.paidAmount)}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500 block font-sans">বাকি পাওনা</span>
                    <strong className={mo.dueAmount > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                      {formatBDT(mo.dueAmount)}
                    </strong>
                  </div>
                </div>

                {mo.payments.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 block">
                      পেমেন্ট হিস্ট্রি:
                    </span>
                    {mo.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex justify-between text-[11px] text-slate-600 border-b border-slate-100 pb-1"
                      >
                        <span>
                          {p.date} · {p.paymentMethod}
                          {p.bankName ? ` (${p.bankName})` : ''}
                          {p.senderNumber ? ` · ${p.senderNumber}` : ''}
                          {p.trxId ? ` · Trx: ${p.trxId}` : ''}
                        </span>
                        <span className="font-mono font-semibold text-emerald-700">
                          +{formatBDT(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {mo.dueAmount > 0 &&
                  (payOrderId === mo.id ? (
                    <form
                      onSubmit={(e) => handleMakingCollectSubmit(e, mo.id)}
                      className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-lg space-y-2"
                    >
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="জমা টাকা (৳)"
                          value={payAmtInput}
                          onChange={(e) => setPayAmtInput(e.target.value)}
                          className="h-8 px-2.5 border border-slate-300 rounded bg-white font-mono"
                        />
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                          className="h-8 px-2 border border-slate-300 rounded bg-white"
                        >
                          {PAYMENT_METHODS.map((pm) => (
                            <option key={pm} value={pm}>
                              {pm}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={payDate}
                          onChange={(e) => setPayDate(e.target.value)}
                          className="h-8 px-2 border border-slate-300 rounded bg-white font-mono"
                        />
                      </div>
                      {payMethod === 'Bank' && (
                        <select
                          value={payBankName}
                          onChange={(e) => setPayBankName(e.target.value)}
                          className="w-full h-8 px-2 border border-slate-300 rounded bg-white"
                        >
                          {BD_BANKS.map((b) => (
                            <option key={b} value={b}>
                              {b}
                            </option>
                          ))}
                        </select>
                      )}
                      {(payMethod === 'bKash' || payMethod === 'Nagad' || payMethod === 'Rocket') && (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            placeholder="প্রেরক নাম্বার"
                            value={paySenderNumber}
                            onChange={(e) => setPaySenderNumber(e.target.value)}
                            className="h-8 px-2 border border-slate-300 rounded bg-white font-mono"
                          />
                          <input
                            placeholder="TrxID"
                            value={payTrxId}
                            onChange={(e) => setPayTrxId(e.target.value)}
                            className="h-8 px-2 border border-slate-300 rounded bg-white font-mono uppercase"
                          />
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          placeholder="নোট"
                          value={payNote}
                          onChange={(e) => setPayNote(e.target.value)}
                          className="flex-1 h-8 px-2.5 border border-slate-300 rounded bg-white"
                        />
                        <button
                          type="submit"
                          className="h-8 px-3 bg-emerald-700 text-white font-semibold rounded"
                        >
                          জমা নিন
                        </button>
                        <button
                          type="button"
                          onClick={() => setPayOrderId(null)}
                          className="h-8 px-2.5 border border-slate-300 bg-white rounded"
                        >
                          বাতিল
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setPayOrderId(mo.id);
                        setPayAmtInput(String(mo.dueAmount));
                      }}
                      className="h-8 px-3 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Wallet className="w-3.5 h-3.5" /> পেমেন্ট জমা নিন
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Return Casing & Damage */}
      {subTab === 'returns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">রিটার্ন ক্যাসিং ও ড্যামেজ সমন্বয়</h2>
            <form onSubmit={handleReturnSubmit} className="space-y-2.5 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 block">
                  কাস্টমার তালিকা থেকে বেছে নিন (ঐচ্ছিক)
                </span>
                <select
                  value={rdCustId}
                  onChange={(e) => handleSelectReturnCustomer(e.target.value)}
                  className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- ম্যানুয়ালি পার্টির নাম লিখুন --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone}) · বাকি: {formatBDT(c.bakiBalance)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="পার্টি / দোকানের নাম"
                  value={rdPartyName}
                  onChange={(e) => setRdPartyName(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  type="tel"
                  placeholder="মোবাইল নাম্বার"
                  value={rdPartyPhone}
                  onChange={(e) => setRdPartyPhone(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  placeholder="ঠিকানা"
                  value={rdPartyAddress}
                  onChange={(e) => setRdPartyAddress(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
                <input
                  placeholder="চালান / অর্ডার নং (ঐচ্ছিক)"
                  value={rdOrderCode}
                  onChange={(e) => setRdOrderCode(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">পণ্য নির্বাচন (স্টক লিংক)</span>
                  <select
                    value={rdProductId}
                    onChange={(e) => {
                      const p = products.find((x) => x.id === e.target.value);
                      setRdProductId(e.target.value);
                      if (p) {
                        setRdDesc(p.name);
                        setRdRateInput(String(p.retailPrice));
                      }
                    }}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- কাস্টম বিবরণ --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (স্টক: {p.stockQty})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">সমন্বয়ের ধরন</span>
                  <select
                    value={rdMode}
                    onChange={(e) => setRdMode(e.target.value as 'money_less' | 'replacement')}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="money_less">কাস্টমারের বাকি থেকে টাকা লেস</option>
                    <option value="replacement">ভালো স্টক থেকে নতুন মাল রিপ্লেস</option>
                  </select>
                </div>
              </div>

              <input
                required
                placeholder="রিটার্ন/ড্যামেজ মালের বিবরণ"
                value={rdDesc}
                onChange={(e) => setRdDesc(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">পরিমাণ (পিস)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="0"
                    value={rdQtyInput}
                    onChange={(e) => setRdQtyInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">দর (৳)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={rdRateInput}
                    onChange={(e) => setRdRateInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মোট টাকা</span>
                  <div className="h-9 px-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center font-mono font-bold">
                    {formatBDT(rdTotal)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={rdDate}
                  onChange={(e) => setRdDate(e.target.value)}
                  className="h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  placeholder="কারণ / নোট"
                  value={rdNote}
                  onChange={(e) => setRdNote(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                রিটার্ন / ড্যামেজ সেভ করুন
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 font-bold text-xs text-slate-800">
              রিটার্ন ক্যাসিং ও ড্যামেজ তালিকা ({returnDamages.length} টি)
            </div>
            <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">তারিখ ও পার্টি</th>
                    <th className="py-2.5 px-3">পণ্য ও ধরন</th>
                    <th className="py-2.5 px-3 text-right">পরিমাণ</th>
                    <th className="py-2.5 px-4 text-right">টাকা ও অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {returnDamages.map((rd) => (
                    <tr key={rd.id} className="border-b border-slate-100">
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-900 block">{rd.partyName}</span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {rd.date} {rd.orderCode ? `· ${rd.orderCode}` : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-medium text-slate-800 block">
                          {rd.productDescription}
                        </span>
                        <span
                          className={`text-[10px] font-semibold ${
                            rd.mode === 'money_less' ? 'text-amber-700' : 'text-blue-800'
                          }`}
                        >
                          {rd.mode === 'money_less' ? 'বাকি থেকে টাকা লেস' : 'ভালো স্টক রিপ্লেস'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{rd.qty} পিস</td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span className="font-mono font-bold text-rose-700 mr-2">
                          {formatBDT(rd.totalAmount)}
                        </span>
                        {canDelete &&
                          (confirmDeleteId === rd.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  archiveAndDeleteRecord('return_damage', rd.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-0.5 bg-rose-700 text-white rounded text-[10px]"
                              >
                                নিশ্চিত
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-1.5 py-0.5 border border-slate-300 rounded text-[10px]"
                              >
                                না
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rd.id)}
                              className="p-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
