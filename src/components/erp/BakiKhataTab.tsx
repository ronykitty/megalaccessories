import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Plus, Printer, Search, Trash2, Wallet } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { BD_BANKS } from '../../data/seedData';
import type { BakiTransaction, PaymentMethod } from '../../types';
import { formatBDT, normalizeBdPhone, toEnDigits, todayBdDate } from '../../utils/format';
import { ConfirmModal } from './ConfirmModal';
import { PartyStatementModal, type PartyStatementTarget } from './PartyStatementModal';

const PAYMENT_CHANNELS: PaymentMethod[] = [
  'Cash',
  'bKash',
  'Nagad',
  'Rocket',
  'Bank',
  'Cheque',
];

export const BakiKhataTab: React.FC = () => {
  const {
    customers,
    bakiTransactions,
    authUser,
    addBakiEntry,
    recordBakiPayment,
    archiveAndDeleteRecord,
  } = useStore();

  const canDelete =
    authUser?.role === 'super_admin' ||
    authUser?.role === 'manager' ||
    Boolean(authUser?.permissions?.canDelete);

  const [search, setSearch] = useState('');
  const [selectedCustId, setSelectedCustId] = useState<string>(customers[0]?.id ?? '');

  // New Baki Entry Form (string-backed numeric inputs for effortless editing)
  const [custPhone, setCustPhone] = useState('');
  const [custName, setCustName] = useState('');
  const [custAddr, setCustAddr] = useState('');
  const [desc, setDesc] = useState('');
  const [qtyInput, setQtyInput] = useState<string>('');
  const [rateInput, setRateInput] = useState<string>('90');
  const [paidInput, setPaidInput] = useState<string>('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [bankName, setBankName] = useState(BD_BANKS[0]);
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => todayBdDate());
  const [feedback, setFeedback] = useState('');

  // Collect Baki Form
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState<PaymentMethod>('Cash');
  const [collectBankName, setCollectBankName] = useState(BD_BANKS[0]);
  const [collectSenderNumber, setCollectSenderNumber] = useState('');
  const [collectTrxId, setCollectTrxId] = useState('');
  const [collectNote, setCollectNote] = useState('');
  const [collectDate, setCollectDate] = useState(() => todayBdDate());
  const [confirmDeleteTxn, setConfirmDeleteTxn] = useState<BakiTransaction | null>(null);
  const [statementTarget, setStatementTarget] = useState<PartyStatementTarget | null>(null);

  useEffect(() => {
    if (customers.length > 0 && !customers.some((c) => c.id === selectedCustId)) {
      setSelectedCustId(customers[0].id);
    }
  }, [customers, selectedCustId]);

  const totalMarketBaki = useMemo(
    () => customers.reduce((s, c) => s + c.bakiBalance, 0),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...customers]
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
      )
      .sort((a, b) => b.bakiBalance - a.bakiBalance);
  }, [customers, search]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustId) ?? filteredCustomers[0];
  const selectedTxns = useMemo(
    () =>
      selectedCustomer
        ? bakiTransactions.filter(
            (t) =>
              t.customerId === selectedCustomer.id ||
              normalizeBdPhone(t.customerPhone) === normalizeBdPhone(selectedCustomer.phone)
          )
        : [],
    [bakiTransactions, selectedCustomer]
  );

  const handlePhoneLookup = (phoneVal: string) => {
    setCustPhone(phoneVal);
    const clean = normalizeBdPhone(phoneVal);
    if (!clean) return;
    const found = customers.find((c) => normalizeBdPhone(c.phone) === clean);
    if (found) {
      setCustName(found.name);
      setCustAddr(found.address);
    }
  };

  const qtyNum = Math.max(0, Number(toEnDigits(qtyInput)) || 0);
  const rateNum = Math.max(0, Number(toEnDigits(rateInput)) || 0);
  const paidNum = Math.max(0, Number(toEnDigits(paidInput)) || 0);
  const computedTotal = Math.round(qtyNum * rateNum);
  const computedDue = Math.max(0, computedTotal - paidNum);

  const isNewBank = payMethod === 'Bank' || payMethod === 'Cheque';
  const isNewMfs = payMethod === 'bKash' || payMethod === 'Nagad' || payMethod === 'Rocket';
  const isCollectBank = collectMethod === 'Bank' || collectMethod === 'Cheque';
  const isCollectMfs =
    collectMethod === 'bKash' || collectMethod === 'Nagad' || collectMethod === 'Rocket';

  const handleCreateBaki = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim() || !desc.trim() || qtyNum <= 0) return;
    addBakiEntry({
      customerName: custName.trim(),
      customerPhone: normalizeBdPhone(custPhone) || custPhone.trim(),
      customerAddress: custAddr.trim(),
      description: desc.trim(),
      qty: qtyNum,
      rate: rateNum,
      paidAmount: paidNum,
      paymentMethod: payMethod,
      bankName: isNewBank ? bankName : undefined,
      senderNumber: isNewMfs
        ? normalizeBdPhone(senderNumber) || senderNumber.trim() || undefined
        : undefined,
      trxId: isNewMfs || isNewBank ? trxId.trim() || undefined : undefined,
      note: note.trim(),
      date,
    });
    setFeedback('বাকি খাতায় এন্ট্রি ও কাস্টমার রেজিস্ট্রেশন সম্পন্ন হয়েছে।');
    setDesc('');
    setQtyInput('');
    setPaidInput('');
    setSenderNumber('');
    setTrxId('');
    setNote('');
    setTimeout(() => setFeedback(''), 3000);
  };

  const handleCollectBaki = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    const amt = Number(toEnDigits(collectAmount));
    if (!Number.isFinite(amt) || amt <= 0) return;
    recordBakiPayment({
      customerId: selectedCustomer.id,
      amount: amt,
      paymentMethod: collectMethod,
      bankName: isCollectBank ? collectBankName : undefined,
      senderNumber: isCollectMfs
        ? normalizeBdPhone(collectSenderNumber) || collectSenderNumber.trim() || undefined
        : undefined,
      trxId: isCollectMfs || isCollectBank ? collectTrxId.trim() || undefined : undefined,
      note: collectNote.trim(),
      date: collectDate,
    });
    setCollectAmount('');
    setCollectSenderNumber('');
    setCollectTrxId('');
    setCollectNote('');
    setFeedback(
      `${selectedCustomer.name}-এর কাছ থেকে ${formatBDT(amt)} (${collectMethod}) জমা হয়েছে।`
    );
    setTimeout(() => setFeedback(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">বাকি খাতা ও কাস্টমার পাওনা হিসাব</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            মোবাইল নাম্বার ভিত্তিক স্থায়ী রেজিস্ট্রেশন, বাকি বিক্রি, ব্যাংক/চেক/বিকাশ/নগদ/রকেট/ক্যাশ জমা ও হিস্ট্রি
          </p>
        </div>

        <div className="px-4 py-2.5 bg-rose-50 border border-rose-200 rounded-xl text-right">
          <span className="text-[11px] text-rose-800 block">মোট মার্কেট পাওনা (Total Baki)</span>
          <span className="text-lg font-bold font-mono tabular-nums text-rose-700">
            {formatBDT(totalMarketBaki)}
          </span>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Add New Baki Sale Form */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-900" />
              নতুন বাকি খাতা এন্ট্রি
            </h2>
            <form onSubmit={handleCreateBaki} className="space-y-2.5 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="tel"
                  required
                  placeholder="মোবাইল নাম্বার (অটোফিল)"
                  value={custPhone}
                  onChange={(e) => handlePhoneLookup(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="ক্রেতা / দোকানের নাম"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <input
                type="text"
                placeholder="ঠিকানা / মার্কেটের নাম"
                value={custAddr}
                onChange={(e) => setCustAddr(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="বিবরণ (যেমন: ডাবল ক্যাসিং ৫০ পিস)"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">কোয়ান্টিটি</span>
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="পরিমাণ"
                    value={qtyInput}
                    onChange={(e) => setQtyInput(e.target.value)}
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
                    placeholder="দর"
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মোট টাকা</span>
                  <div className="h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center font-mono font-bold">
                    {formatBDT(computedTotal)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 block">জমা (৳)</span>
                  <input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={paidInput}
                    onChange={(e) => setPaidInput(e.target.value)}
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">মাধ্যম</span>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 block">বাকি থাকবে</span>
                  <div className="h-9 px-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center font-mono font-bold">
                    {formatBDT(computedDue)}
                  </div>
                </div>
              </div>

              {isNewBank && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    {BD_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="চেক / রেফারেন্স নং"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
              )}

              {isNewMfs && (
                <div className="grid grid-cols-2 gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <input
                    type="tel"
                    placeholder={`${payMethod} সেন্ডার নাম্বার`}
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                  <input
                    type="text"
                    placeholder="TrxID (ট্রানজেকশন আইডি)"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono uppercase"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  placeholder="নোট / কুরিয়ার বিবরণ"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> বাকি খাতায় যুক্ত করুন
              </button>
            </form>
          </div>
        </div>

        {/* Right: Customer Baki List + Payment Collection + History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="নাম বা মোবাইল নাম্বার দিয়ে খুঁজুন..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-9 pl-9 pr-3 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-4">ক্রেতা ও মোবাইল</th>
                    <th className="py-2.5 px-3 text-right">মোট কেনাকাটা</th>
                    <th className="py-2.5 px-4 text-right">বর্তমান বাকি</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCustomers.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedCustId(c.id)}
                      className={`border-b border-slate-100 cursor-pointer ${
                        selectedCustomer?.id === c.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <span className="font-semibold text-slate-900 block">{c.name}</span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {c.phone} · {c.address}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatBDT(c.totalSpent)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-bold tabular-nums ${
                          c.bakiBalance > 0 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatBDT(c.bakiBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selectedCustomer && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{selectedCustomer.name}</h3>
                  <p className="text-xs font-mono text-slate-500">
                    {selectedCustomer.phone} · {selectedCustomer.address}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setStatementTarget({
                        kind: 'customer',
                        customerId: selectedCustomer.id,
                      })
                    }
                    className="h-9 px-3 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" /> স্টেটমেন্ট PDF / প্রিন্ট
                  </button>
                  <div className="text-right">
                    <span className="text-[11px] text-slate-500 block">বর্তমান পাওনা</span>
                    <span className="text-base font-bold font-mono text-rose-700">
                      {formatBDT(selectedCustomer.bakiBalance)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Payment Collection Form */}
              <form
                onSubmit={handleCollectBaki}
                className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5 text-xs"
              >
                <p className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-emerald-700" />
                  বাকি টাকা জমা / আদায় করুন
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="জমার পরিমাণ (৳)"
                    value={collectAmount}
                    onChange={(e) => setCollectAmount(e.target.value)}
                    className="h-9 px-3 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                  <select
                    value={collectMethod}
                    onChange={(e) => setCollectMethod(e.target.value as PaymentMethod)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white"
                  >
                    {PAYMENT_CHANNELS.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch} (মাধ্যম)
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={collectDate}
                    onChange={(e) => setCollectDate(e.target.value)}
                    className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>

                {isCollectBank && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={collectBankName}
                      onChange={(e) => setCollectBankName(e.target.value)}
                      className="h-9 px-2 border border-slate-300 rounded-lg bg-white"
                    >
                      {BD_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="চেক / ব্যাংক রেফারেন্স নং"
                      value={collectTrxId}
                      onChange={(e) => setCollectTrxId(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                    />
                  </div>
                )}

                {isCollectMfs && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      placeholder={`${collectMethod} নাম্বার`}
                      value={collectSenderNumber}
                      onChange={(e) => setCollectSenderNumber(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="text"
                      placeholder="TrxID (ট্রানজেকশন আইডি)"
                      value={collectTrxId}
                      onChange={(e) => setCollectTrxId(e.target.value)}
                      className="h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono uppercase"
                    />
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="নোট (যেমন: রশিদ নং / মন্তব্য)"
                    value={collectNote}
                    onChange={(e) => setCollectNote(e.target.value)}
                    className="flex-1 h-9 px-3 border border-slate-300 rounded-lg bg-white"
                  />
                  <button
                    type="submit"
                    className="h-9 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg whitespace-nowrap"
                  >
                    জমা নিন
                  </button>
                </div>
              </form>

              {/* Transaction History */}
              <div className="space-y-2 max-h-64 overflow-y-auto">
                <h4 className="text-xs font-bold text-slate-800">লেনদেন ও পেমেন্ট হিস্ট্রি</h4>
                {selectedTxns.map((t) => (
                  <div
                    key={t.id}
                    className="p-2.5 border border-slate-200 rounded-lg flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 block">{t.description}</span>
                      <span className="text-[11px] text-slate-500 block">
                        {t.date} · মাধ্যম: {t.paymentMethod}
                        {t.bankName ? ` (${t.bankName})` : ''}
                        {t.senderNumber ? ` · প্রেরক: ${t.senderNumber}` : ''}
                        {t.trxId ? ` · TrxID: ${t.trxId}` : ''}
                        {t.note ? ` · ${t.note}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono tabular-nums">
                        {t.type === 'sale_due' ? (
                          <>
                            <span className="block text-slate-900 font-semibold">
                              মোট: {formatBDT(t.totalAmount)}
                            </span>
                            <span className="text-[11px] text-emerald-700">
                              জমা: {formatBDT(t.paidAmount)}
                            </span>
                          </>
                        ) : (
                          <span className="font-bold text-emerald-700">
                            +{formatBDT(t.paidAmount)} আদায়
                          </span>
                        )}
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTxn(t)}
                          title="আর্কাইভ ডিলিট"
                          className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={Boolean(confirmDeleteTxn)}
        title="বাকি খাতার লেনদেন ডিলিট করবেন?"
        message="ডিলিট করলে এই লেনদেন এবং কাস্টমারের বকেয়া হিসাব সমন্বয় হবে এবং রিকভারি আর্কাইভে জমা থাকবে।"
        detail={
          confirmDeleteTxn
            ? `${confirmDeleteTxn.customerName} · ${confirmDeleteTxn.description} (${formatBDT(confirmDeleteTxn.type === 'sale_due' ? confirmDeleteTxn.totalAmount : confirmDeleteTxn.paidAmount)})`
            : undefined
        }
        confirmLabel="হ্যাঁ, ডিলিট করুন"
        tone="danger"
        onConfirm={() => {
          if (confirmDeleteTxn) {
            archiveAndDeleteRecord('baki_txn', confirmDeleteTxn.id);
          }
          setConfirmDeleteTxn(null);
        }}
        onCancel={() => setConfirmDeleteTxn(null)}
      />

      <PartyStatementModal
        target={statementTarget}
        onClose={() => setStatementTarget(null)}
      />
    </div>
  );
};
