import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Download,
  FileText,
  MessageCircle,
  Printer,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_FULL_TRANSPARENT, LOGO_ICON_512 } from '../../data/seedData';
import type { ExpenseCategory, KhataProfileGroup } from '../../types';
import {
  currentBdMonth,
  formatBDT,
  formatWhatsAppHref,
  isoToBdDate,
  isValidBdPhone,
  normalizeBdPhone,
  toBnDigits,
  todayBdDate,
} from '../../utils/format';

export type PartyStatementTarget =
  | { kind: 'customer'; customerId: string }
  | { kind: 'supplier'; supplierId: string }
  | { kind: 'van_driver'; driverId: string }
  | { kind: 'making_party'; companyName: string; phone?: string }
  | { kind: 'khata_profile'; profileId: string }
  | { kind: 'bank_loan'; loanId: string }
  | { kind: 'expense_party'; title: string; category?: ExpenseCategory }
  | { kind: 'staff'; staffId: string };

interface StatementRow {
  id: string;
  date: string;
  sortKey: string;
  description: string;
  methodOrNote: string;
  debit: number; // Bill / Earned / Taken / Expense
  credit: number; // Paid / Repaid / Received
  runningBalance?: number;
}

interface PartyStatementModalProps {
  target: PartyStatementTarget | null;
  onClose: () => void;
}

const PROFILE_GROUP_TITLE: Record<KhataProfileGroup, string> = {
  workshop: 'ওয়ার্কশপ পার্টি স্টেটমেন্ট',
  cnc: 'CNC জব পার্টি স্টেটমেন্ট',
  shaper: 'শেপায়ার্ড পার্টি স্টেটমেন্ট',
  dice_machine: 'ডাইশ ও মেশিন স্টেটমেন্ট',
  haolat: 'হাওলাদ ও নগদ পার্টি স্টেটমেন্ট',
  load_unload: 'গাড়ি লোড/আনলোড পার্টি স্টেটমেন্ট',
  license_vat: 'লাইসেন্স, TIN ও ভ্যাট স্টেটমেন্ট',
  utility_bill: 'বিদ্যুৎ, পানি, গ্যাস ও ভাড়া স্টেটমেন্ট',
  general_party: 'অফিস / বসের পার্টি স্টেটমেন্ট',
};

const norm = (v?: string) => (v || '').trim().toLowerCase();

function downloadStatementCSV(
  filename: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((r) => r.map(escape).join(',')),
  ].join('\n');
  // UTF-8 BOM ensures Excel/Sheets render Bengali properly
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export const PartyStatementModal: React.FC<PartyStatementModalProps> = ({
  target,
  onClose,
}) => {
  const {
    settings,
    customers,
    bakiTransactions,
    orders,
    suppliers,
    rawMaterials,
    movements,
    expenses,
    vanDrivers,
    vanLogs,
    makingOrders,
    khataProfiles,
    dailyCashIns,
    loadUnloadLogs,
    bankLoans,
    staffMembers,
    staffLedger,
  } = useStore();

  const [rangeMode, setRangeMode] = useState<'all' | 'month' | 'custom'>('all');
  const [fromDate, setFromDate] = useState(() => `${currentBdMonth()}-01`);
  const [toDate, setToDate] = useState(() => todayBdDate());

  useEffect(() => {
    setRangeMode('all');
    setFromDate(`${currentBdMonth()}-01`);
    setToDate(todayBdDate());
  }, [target]);

  useEffect(() => {
    const handleAfterPrint = () => {
      document.body.classList.remove('printing-party-statement');
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('afterprint', handleAfterPrint);
      document.body.classList.remove('printing-party-statement');
    };
  }, []);

  const statement = useMemo(() => {
    if (!target) return null;

    let sectionTitle = 'পার্টি লেনদেন স্টেটমেন্ট';
    let partyName = '';
    let partySub = '';
    let partyPhone = '';
    let partyAddress = '';
    let partyPhoto = LOGO_ICON_512;
    let debitColLabel = 'বিল / আয় / খরচ (৳)';
    let creditColLabel = 'জমা / পরিশোধ (৳)';
    let balanceColLabel = 'চলমান ব্যালেন্স';
    let showCreditCol = true;
    let showBalanceCol = true;
    let summaryPrimaryLabel = 'মোট হিসাব';
    let summarySecondaryLabel = 'মোট পরিশোধ / জমা';
    let summaryBalanceLabel = 'নিট ব্যালেন্স';
    let officialBalanceOverride: number | null = null;
    let extraInfoBanner = '';

    const rawRows: StatementRow[] = [];

    if (target.kind === 'customer') {
      const cust = customers.find((c) => c.id === target.customerId);
      if (!cust) return null;
      sectionTitle = 'কাস্টমার বাকি ও লেনদেন স্টেটমেন্ট';
      partyName = cust.name;
      partyPhone = cust.phone;
      partyAddress = cust.address || cust.factoryName || '';
      partySub = cust.factoryName ? `প্রতিষ্ঠান: ${cust.factoryName}` : 'মার্কেট কাস্টমার / ডিলার';
      debitColLabel = 'মোট বিল / বিক্রি (৳)';
      creditColLabel = 'নগদ / ব্যাংক আদায় (৳)';
      balanceColLabel = 'বকেয়া স্থিতি';
      summaryPrimaryLabel = 'মোট বিক্রি ও বিল';
      summarySecondaryLabel = 'মোট আদায় / জমা';
      summaryBalanceLabel = 'বর্তমান নিট বাকি';
      officialBalanceOverride = cust.bakiBalance;

      const custPhoneClean = normalizeBdPhone(cust.phone);
      const txns = bakiTransactions.filter(
        (t) =>
          t.customerId === cust.id ||
          (custPhoneClean && normalizeBdPhone(t.customerPhone) === custPhoneClean)
      );

      const trackedOrderCodes = new Set<string>();
      txns.forEach((t) => {
        const matchCode = (t.note || '').match(/MGL-\d+/i);
        if (matchCode) trackedOrderCodes.add(matchCode[0].toUpperCase());
        const methodParts = [
          t.paymentMethod,
          t.bankName ? `(${t.bankName})` : '',
          t.senderNumber ? `প্রেরক: ${t.senderNumber}` : '',
          t.trxId ? `Trx: ${t.trxId}` : '',
          t.note || '',
        ].filter(Boolean);

        rawRows.push({
          id: `bk-${t.id}`,
          date: isoToBdDate(t.date),
          sortKey: t.createdAt || `${t.date}T12:00:00`,
          description: t.description,
          methodOrNote: methodParts.join(' · '),
          debit: t.type === 'sale_due' ? t.totalAmount : 0,
          credit: t.paidAmount,
        });
      });

      // Include fully-paid POS/Online orders not already duplicated in bakiTransactions
      orders
        .filter(
          (o) =>
            o.status !== 'Cancelled' &&
            o.status !== 'Returned' &&
            (o.customerId === cust.id ||
              (custPhoneClean && normalizeBdPhone(o.customerPhone) === custPhoneClean)) &&
            !trackedOrderCodes.has(o.orderCode.toUpperCase())
        )
        .forEach((o) => {
          const d = isoToBdDate(o.createdAt);
          rawRows.push({
            id: `ord-${o.id}`,
            date: d,
            sortKey: o.createdAt,
            description: `চালান ${o.orderCode} (${o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')})`,
            methodOrNote: `${o.paymentMethod}${o.bankName ? ` (${o.bankName})` : ''}${o.notes ? ` · ${o.notes}` : ''}`,
            debit: o.netTotal,
            credit: o.paidAmount,
          });
        });
    } else if (target.kind === 'supplier') {
      const sup = suppliers.find((s) => s.id === target.supplierId);
      if (!sup) return null;
      sectionTitle = 'সাপ্লায়ার লেনদেন স্টেটমেন্ট (কাঁচামাল ও তাগাদা)';
      partyName = sup.name;
      partyPhone = sup.phone;
      partyAddress = sup.address;
      partyPhoto = sup.photoUrl || LOGO_ICON_512;
      partySub = [sup.contactPerson, sup.materialSpecialty].filter(Boolean).join(' · ') || 'কাঁচামাল / পাউডার সাপ্লায়ার';
      debitColLabel = 'ক্রয় বিল (৳)';
      creditColLabel = 'পরিশোধ / তাগাদা জমা (৳)';
      balanceColLabel = 'বাকি পাওনা';
      summaryPrimaryLabel = 'সর্বমোট বিল';
      summarySecondaryLabel = 'সর্বমোট জমা';
      const netSup = sup.totalBilled - sup.totalPaid;
      summaryBalanceLabel = netSup < 0 ? 'অগ্রিম জমা' : 'বর্তমান বাকি পাওনা';
      officialBalanceOverride = netSup;

      const supNorm = norm(sup.name);
      const rmMatches = rawMaterials.filter(
        (r) => r.supplierId === sup.id || norm(r.supplierName) === supNorm
      );

      rmMatches.forEach((r) => {
        const isPay = r.entryType === 'payment';
        const desc = isPay
          ? `টাকা জমা / তাগাদা (${r.materialName})`
          : `${r.materialName} (${r.qtyKg} kg × ${formatBDT(r.ratePerKg)})${
              r.previousDue > 0 ? ` + পূর্বের বাকি ${formatBDT(r.previousDue)}` : ''
            }`;
        const noteParts = [
          r.paymentMethod,
          r.bankName ? `(${r.bankName})` : '',
          r.senderNumber ? `নং: ${r.senderNumber}` : '',
          r.trxId ? `Trx: ${r.trxId}` : '',
          r.note || '',
        ].filter(Boolean);

        rawRows.push({
          id: `rm-${r.id}`,
          date: isoToBdDate(r.date),
          sortKey: r.createdAt || `${r.date}T12:00:00`,
          description: desc,
          methodOrNote: noteParts.join(' · '),
          debit: isPay ? 0 : r.totalCost,
          credit: r.paidAmount,
        });
      });

      // Include legacy supplier due payments stored in expenses if not already in rawMaterials
      expenses
        .filter(
          (e) =>
            e.category === 'সাপ্লায়ার বকেয়া পরিশোধ' &&
            (norm(e.profileName) === supNorm || norm(e.title).includes(supNorm))
        )
        .forEach((e) => {
          const d = isoToBdDate(e.date);
          const alreadyInRm = rmMatches.some(
            (r) =>
              r.entryType === 'payment' &&
              isoToBdDate(r.date) === d &&
              Math.round(r.paidAmount) === Math.round(e.amount)
          );
          if (!alreadyInRm) {
            rawRows.push({
              id: `exp-sup-${e.id}`,
              date: d,
              sortKey: e.createdAt || `${d}T12:00:00`,
              description: e.title || 'সাপ্লায়ার বকেয়া পরিশোধ',
              methodOrNote: `${e.paymentMethod || 'Cash'}${e.bankName ? ` (${e.bankName})` : ''}${e.note ? ` · ${e.note}` : ''}`,
              debit: 0,
              credit: e.amount,
            });
          }
        });

      // Include stock-in movements linked to this supplier
      movements
        .filter((m) => m.type === 'in' && (m.supplierId === sup.id || norm(m.supplierName) === supNorm))
        .forEach((m) => {
          const total = Math.round(m.qtyDelta * m.unitCost);
          rawRows.push({
            id: `mov-sup-${m.id}`,
            date: isoToBdDate(m.createdAt),
            sortKey: m.createdAt,
            description: `স্টক ইন: ${m.productName} (${m.qtyDelta} পিস × ${formatBDT(m.unitCost)})`,
            methodOrNote: m.invoiceNo ? `ইনভয়েস: ${m.invoiceNo} · ${m.note}` : m.note,
            debit: total,
            credit: m.paidAmount ?? 0,
          });
        });
    } else if (target.kind === 'van_driver') {
      const drv = vanDrivers.find((d) => d.id === target.driverId);
      if (!drv) return null;
      sectionTitle = 'ভ্যান ড্রাইভার ডেলিভারি ও আয় স্টেটমেন্ট';
      partyName = drv.name;
      partyPhone = drv.phone;
      partyAddress = drv.address;
      partyPhoto = drv.photoUrl || LOGO_ICON_512;
      partySub = `রেট — ডাবল: ৳${drv.rateDouble ?? drv.ratePerPiece}, সিঙ্গেল: ৳${drv.rateSingle ?? drv.ratePerPiece}, ৭": ৳${drv.rate7Inch ?? drv.ratePerPiece}, ৪" ট্রে: ৳${drv.rate4Inch ?? drv.ratePerPiece}`;
      debitColLabel = 'কাজের বিল / আয় (৳)';
      creditColLabel = 'অগ্রিম / পরিশোধ (৳)';
      balanceColLabel = 'নিট প্রাপ্য';
      summaryPrimaryLabel = 'মোট কাজের আয়';
      summarySecondaryLabel = 'অগ্রিম ও পরিশোধ';

      const logs = vanLogs.filter((l) => l.driverId === drv.id);
      const totalEarned = logs.reduce((s, l) => s + l.totalWage, 0);
      const totalPaid = logs.reduce((s, l) => s + l.paidAmount, 0);
      const netUnpaid = totalEarned - totalPaid;
      summaryBalanceLabel = netUnpaid < 0 ? 'অগ্রিম বেশি নেয়া' : 'নিট পাওনা';
      officialBalanceOverride = netUnpaid;

      logs.forEach((l) => {
        let desc = '';
        if (l.entryType === 'advance') {
          desc = 'অগ্রিম টাকা গ্রহণ (Advance)';
        } else if (l.entryType === 'weekly_clear') {
          desc = 'বৃহস্পতিবার সাপ্তাহিক বিল ক্লিয়ার';
        } else {
          const parts = [
            l.doubleQty ? `ডাবল ${l.doubleQty}` : '',
            l.singleQty ? `সিঙ্গেল ${l.singleQty}` : '',
            l.sevenInchQty ? `৭" ${l.sevenInchQty}` : '',
            l.fourInchQty ? `৪" ${l.fourInchQty}` : '',
            l.otherQty ? `${l.otherItemName || 'আদার্স'} ${l.otherQty}` : '',
          ].filter(Boolean);
          desc = `ডেলিভারি: ${l.piecesDelivered} পিস${parts.length ? ` (${parts.join(', ')})` : ''}`;
        }
        rawRows.push({
          id: `van-${l.id}`,
          date: isoToBdDate(l.date),
          sortKey: l.createdAt || `${l.date}T12:00:00`,
          description: desc,
          methodOrNote: [l.courierLocation, l.note].filter(Boolean).join(' · ') || '—',
          debit: l.totalWage,
          credit: l.paidAmount,
        });
      });
    } else if (target.kind === 'making_party') {
      const targetNorm = norm(target.companyName);
      const matched = makingOrders.filter(
        (m) =>
          norm(m.companyName) === targetNorm ||
          (target.phone && normalizeBdPhone(m.phone) === normalizeBdPhone(target.phone))
      );
      if (matched.length === 0) return null;
      const first = matched[0];
      sectionTitle = 'মেকিং অর্ডার পার্টি স্টেটমেন্ট';
      partyName = first.companyName;
      partyPhone = first.phone;
      partyAddress = first.address;
      partySub = `মোট ${matched.length} টি মেকিং অর্ডার`;
      debitColLabel = 'অর্ডার বিল (৳)';
      creditColLabel = 'জমা / অ্যাডভান্স (৳)';
      balanceColLabel = 'বকেয়া স্থিতি';
      summaryPrimaryLabel = 'মোট মেকিং বিল';
      summarySecondaryLabel = 'মোট জমা';
      summaryBalanceLabel = 'বর্তমান বকেয়া';

      matched.forEach((mo) => {
        rawRows.push({
          id: `mk-ord-${mo.id}`,
          date: isoToBdDate(mo.date),
          sortKey: mo.createdAt || `${mo.date}T09:00:00`,
          description: `অর্ডার: ${mo.productDescription} (${mo.qty} × ${formatBDT(mo.rate)}) [${mo.status}]`,
          methodOrNote: mo.note || 'অর্ডার এন্ট্রি',
          debit: mo.totalAmount,
          credit: 0,
        });
        mo.payments.forEach((p, idx) => {
          rawRows.push({
            id: `mk-pay-${mo.id}-${p.id}-${idx}`,
            date: isoToBdDate(p.date),
            sortKey: `${p.date}T12:${String(idx).padStart(2, '0')}:00`,
            description: `পেমেন্ট জমা (${mo.productDescription})`,
            methodOrNote: [
              p.paymentMethod,
              p.bankName ? `(${p.bankName})` : '',
              p.senderNumber || '',
              p.trxId ? `Trx: ${p.trxId}` : '',
              p.note || '',
            ]
              .filter(Boolean)
              .join(' · '),
            debit: 0,
            credit: p.amount,
          });
        });
      });
    } else if (target.kind === 'khata_profile') {
      const prof = khataProfiles.find((p) => p.id === target.profileId);
      if (!prof) return null;
      const profNorm = norm(prof.name);
      sectionTitle = PROFILE_GROUP_TITLE[prof.group] || 'পার্টি লেনদেন স্টেটমেন্ট';
      partyName = prof.name;
      partyPhone = prof.phone || '';
      partyAddress = prof.address || '';
      partyPhoto = prof.photoUrl || LOGO_ICON_512;
      partySub = prof.specialty || prof.note || 'নিবন্ধিত প্রোফাইল';

      if (prof.group === 'haolat') {
        debitColLabel = 'হাওলাদ নেয়া / জমা (৳)';
        creditColLabel = 'হাওলাদ পরিশোধ / ফেরত (৳)';
        balanceColLabel = 'অবশিষ্ট দেনা';
        summaryPrimaryLabel = 'মোট হাওলাদ গ্রহণ';
        summarySecondaryLabel = 'মোট পরিশোধ';
        summaryBalanceLabel = 'অবশিষ্ট ব্যালেন্স';

        if (prof.openingBalance && prof.openingBalance > 0) {
          rawRows.push({
            id: `hl-open-${prof.id}`,
            date: isoToBdDate(prof.createdAt),
            sortKey: '1970-01-01T00:00:00',
            description: 'পূর্বের স্থিতি (Opening Balance)',
            methodOrNote: prof.note || 'পূর্বের হিসাব',
            debit: prof.openingBalance,
            credit: 0,
          });
        }

        dailyCashIns
          .filter(
            (d) =>
              (d.type === 'haolat_in' || d.type === 'other_in') &&
              (d.profileId === prof.id || norm(d.partyName) === profNorm)
          )
          .forEach((d) => {
            rawRows.push({
              id: `hl-in-${d.id}`,
              date: isoToBdDate(d.date),
              sortKey: d.createdAt || `${d.date}T12:00:00`,
              description: d.type === 'haolat_in' ? `হাওলাদ গ্রহণ (${d.partyName})` : `নগদ জমা (${d.partyName})`,
              methodOrNote: `${d.paymentMethod}${d.bankName ? ` (${d.bankName})` : ''}${d.note ? ` · ${d.note}` : ''}`,
              debit: d.amount,
              credit: 0,
            });
          });

        expenses
          .filter(
            (e) =>
              e.category === 'হাওলাদ ও দেনা পরিশোধ' &&
              (e.profileId === prof.id ||
                norm(e.profileName) === profNorm ||
                norm(e.title).includes(profNorm))
          )
          .forEach((e) => {
            rawRows.push({
              id: `hl-out-${e.id}`,
              date: isoToBdDate(e.date),
              sortKey: e.createdAt || `${e.date}T12:00:00`,
              description: e.title || `হাওলাদ পরিশোধ (${prof.name})`,
              methodOrNote: `${e.paymentMethod || 'Cash'}${e.bankName ? ` (${e.bankName})` : ''}${e.note ? ` · ${e.note}` : ''}`,
              debit: 0,
              credit: e.amount,
            });
          });
      } else if (prof.group === 'load_unload') {
        debitColLabel = 'মজুরি / বিল (৳)';
        showCreditCol = false;
        balanceColLabel = 'ক্রমযোজিত মোট';
        summaryPrimaryLabel = 'সর্বমোট বিল / মজুরি';
        summarySecondaryLabel = 'মোট ট্রিপ / এন্ট্রি';
        summaryBalanceLabel = 'মোট খরচ';

        loadUnloadLogs
          .filter((l) => l.profileId === prof.id || norm(l.partyName) === profNorm)
          .forEach((l) => {
            const helpers = [
              ...l.staffNames,
              l.manualHelpers || '',
            ]
              .filter(Boolean)
              .join(', ');
            rawRows.push({
              id: `lu-${l.id}`,
              date: isoToBdDate(l.date),
              sortKey: l.createdAt || `${l.date}T12:00:00`,
              description: `${l.mode === 'load' ? 'গাড়ি লোড' : 'গাড়ি আনলোড'}: ${l.materialType} (${l.qty} × ${formatBDT(l.ratePerUnit)})`,
              methodOrNote: [
                l.paymentMethod,
                l.bankName ? `(${l.bankName})` : '',
                helpers ? `লেবার: ${helpers}` : '',
                l.note || '',
              ]
                .filter(Boolean)
                .join(' · '),
              debit: l.totalWage,
              credit: 0,
            });
          });
      } else {
        debitColLabel = 'বিল / খরচের টাকা (৳)';
        showCreditCol = false;
        balanceColLabel = 'ক্রমযোজিত মোট';
        summaryPrimaryLabel = 'সর্বমোট খরচ / বিল';
        summarySecondaryLabel = 'মোট লেনদেন সংখ্যা';
        summaryBalanceLabel = 'মোট পরিশোধ';

        expenses
          .filter(
            (e) =>
              e.profileId === prof.id ||
              norm(e.profileName) === profNorm ||
              norm(e.title) === profNorm ||
              (e.subType && norm(e.subType).includes(profNorm))
          )
          .forEach((e) => {
            rawRows.push({
              id: `kp-exp-${e.id}`,
              date: isoToBdDate(e.date),
              sortKey: e.createdAt || `${e.date}T12:00:00`,
              description: e.subType ? `${e.subType} — ${e.title}` : `${e.category} — ${e.title}`,
              methodOrNote: `${e.paymentMethod || 'Cash'}${e.bankName ? ` (${e.bankName})` : ''}${e.note ? ` · ${e.note}` : ''}`,
              debit: e.amount,
              credit: 0,
            });
          });
      }
    } else if (target.kind === 'bank_loan') {
      const loan = bankLoans.find((l) => l.id === target.loanId);
      if (!loan) return null;
      sectionTitle = 'ব্যাংক লোন ও কিস্তি স্টেটমেন্ট';
      partyName = loan.bankName;
      partySub = `অ্যাকাউন্ট নং: ${loan.accountNo} · মাসিক কিস্তি: ${formatBDT(loan.monthlyInstallment)}`;
      debitColLabel = 'লোন / কিস্তি জমা (৳)';
      showCreditCol = false;
      balanceColLabel = 'ক্রমযোজিত জমা';
      summaryPrimaryLabel = 'মোট পরিশোধিত কিস্তি';
      summarySecondaryLabel = 'মোট কিস্তি জমা (সংখ্যা)';
      const remLoan = Math.max(0, loan.totalLoanAmount - loan.totalPaid);
      summaryBalanceLabel = 'বর্তমান লোন বাকি';
      officialBalanceOverride = remLoan;
      extraInfoBanner = `মোট লোন: ${formatBDT(loan.totalLoanAmount)} · কিস্তি গেছে: ${loan.paidInstallments ?? 0} টি · বাকি: ${loan.remainingInstallments ?? 0} টি · পরবর্তী তারিখ: ${loan.nextInstallmentDate || '—'}`;

      const keyword = loan.bankName.toLowerCase().includes('idlc')
        ? 'idlc'
        : loan.bankName.toLowerCase().includes('brac')
          ? 'brac'
          : norm(loan.bankName);

      expenses
        .filter(
          (e) =>
            e.category === 'ব্যাংক লোন কিস্তি' &&
            (norm(e.title).includes(keyword) ||
              norm(e.subType).includes(keyword) ||
              norm(e.note).includes(keyword) ||
              norm(e.bankName).includes(keyword))
        )
        .forEach((e) => {
          rawRows.push({
            id: `loan-exp-${e.id}`,
            date: isoToBdDate(e.date),
            sortKey: e.createdAt || `${e.date}T12:00:00`,
            description: e.title,
            methodOrNote: `${e.paymentMethod || 'Bank'}${e.bankName ? ` (${e.bankName})` : ''}${e.note ? ` · ${e.note}` : ''}`,
            debit: e.amount,
            credit: 0,
          });
        });
    } else if (target.kind === 'expense_party') {
      const tNorm = norm(target.title);
      sectionTitle = target.category
        ? `${target.category} — পার্টি স্টেটমেন্ট`
        : 'খরচ / পার্টি লেনদেন স্টেটমেন্ট';
      partyName = target.title;
      partySub = target.category || 'কাস্টম পার্টি / খাত';
      debitColLabel = 'টাকার পরিমাণ (৳)';
      showCreditCol = false;
      balanceColLabel = 'ক্রমযোজিত মোট';
      summaryPrimaryLabel = 'সর্বমোট বিল / খরচ';
      summarySecondaryLabel = 'মোট এন্ট্রি';
      summaryBalanceLabel = 'মোট পরিশোধ';

      expenses
        .filter(
          (e) =>
            (!target.category || e.category === target.category) &&
            (norm(e.title) === tNorm ||
              norm(e.profileName) === tNorm ||
              (e.subType && norm(e.subType) === tNorm))
        )
        .forEach((e) => {
          rawRows.push({
            id: `ep-${e.id}`,
            date: isoToBdDate(e.date),
            sortKey: e.createdAt || `${e.date}T12:00:00`,
            description: e.subType ? `${e.subType} — ${e.title}` : e.title,
            methodOrNote: `${e.paymentMethod || 'Cash'}${e.bankName ? ` (${e.bankName})` : ''}${e.note ? ` · ${e.note}` : ''}`,
            debit: e.amount,
            credit: 0,
          });
        });
    } else if (target.kind === 'staff') {
      const st = staffMembers.find((s) => s.id === target.staffId);
      if (!st) return null;
      sectionTitle = 'স্টাফ বেতন, ভাতা ও অগ্রিম স্টেটমেন্ট';
      partyName = st.name;
      partyPhone = st.phone;
      partyAddress = st.address;
      partyPhoto = st.photoUrl || LOGO_ICON_512;
      partySub = `${st.designation} · মূল বেতন: ${formatBDT(st.basicSalary)}`;
      debitColLabel = 'অর্জিত (ভাতা/ওটি/বোনাস)';
      creditColLabel = 'গ্রহণ (অগ্রিম/বেতন)';
      balanceColLabel = 'চলমান নিট';
      summaryPrimaryLabel = 'মোট অর্জিত ভাতা/বোনাস';
      summarySecondaryLabel = 'মোট অগ্রিম ও বেতন গ্রহণ';
      summaryBalanceLabel = 'হিসাবের পার্থক্য';

      const TYPE_LABEL: Record<string, string> = {
        tiffin: 'দৈনিক নাস্তা ভাতা',
        overtime: 'ওভারটাইম (২ হাজিরা)',
        extra_ot: 'অতিরিক্ত ওভারটাইম',
        bonus: 'বোনাস / ইনসেনটিভ',
        load_unload: 'লোড/আনলোড মজুরি',
        advance: 'অগ্রিম বেতন (Advance)',
        salary_paid: 'বেতন পরিশোধ',
      };

      staffLedger
        .filter((l) => l.staffId === st.id)
        .forEach((l) => {
          const isOut = l.type === 'advance' || l.type === 'salary_paid';
          rawRows.push({
            id: `stf-${l.id}`,
            date: isoToBdDate(l.date),
            sortKey: l.createdAt || `${l.date}T12:00:00`,
            description: `${TYPE_LABEL[l.type] || l.type}${l.units > 1 ? ` (${l.units} ইউনিট)` : ''}`,
            methodOrNote: l.note || `এন্ট্রি: ${l.recordedBy}`,
            debit: isOut ? 0 : l.amount,
            credit: isOut ? l.amount : 0,
          });
        });
    }

    // Sort chronologically ascending for running ledger
    rawRows.sort((a, b) => a.date.localeCompare(b.date) || a.sortKey.localeCompare(b.sortKey));

    // Apply Date Filter
    const monthPrefix = currentBdMonth();
    const filtered = rawRows.filter((r) => {
      if (rangeMode === 'month') return r.date.startsWith(monthPrefix);
      if (rangeMode === 'custom') {
        if (fromDate && r.date < fromDate) return false;
        if (toDate && r.date > toDate) return false;
      }
      return true;
    });

    // Compute running balances
    let running = 0;
    const rows = filtered.map((r) => {
      running += showCreditCol ? r.debit - r.credit : r.debit;
      return { ...r, runningBalance: running };
    });

    const sumDebit = rows.reduce((s, r) => s + r.debit, 0);
    const sumCredit = rows.reduce((s, r) => s + r.credit, 0);
    const computedNet = showCreditCol ? sumDebit - sumCredit : sumDebit;

    return {
      sectionTitle,
      partyName,
      partySub,
      partyPhone,
      partyAddress,
      partyPhoto,
      debitColLabel,
      creditColLabel,
      balanceColLabel,
      showCreditCol,
      showBalanceCol,
      summaryPrimaryLabel,
      summarySecondaryLabel,
      summaryBalanceLabel,
      sumDebit,
      sumCredit,
      computedNet,
      finalBalance:
        rangeMode === 'all' && officialBalanceOverride !== null
          ? officialBalanceOverride
          : computedNet,
      extraInfoBanner,
      rows,
    };
  }, [
    target,
    customers,
    bakiTransactions,
    orders,
    suppliers,
    rawMaterials,
    movements,
    expenses,
    vanDrivers,
    vanLogs,
    makingOrders,
    khataProfiles,
    dailyCashIns,
    loadUnloadLogs,
    bankLoans,
    staffMembers,
    staffLedger,
    rangeMode,
    fromDate,
    toDate,
  ]);

  if (!target || !statement) return null;

  const periodLabel =
    rangeMode === 'all'
      ? 'সর্বমোট (শুরু থেকে আজ পর্যন্ত)'
      : rangeMode === 'month'
        ? `চলতি মাস (${currentBdMonth()})`
        : `${fromDate || 'শুরু'} থেকে ${toDate || 'আজ'}`;

  const handlePrintPdf = () => {
    const prevTitle = document.title;
    const safeName = statement.partyName
      .replace(/[^\u0980-\u09FFa-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    document.title = `Megal_Statement_${safeName || 'Party'}_${todayBdDate()}`;
    document.body.classList.add('printing-party-statement');

    const cleanup = () => {
      document.body.classList.remove('printing-party-statement');
      document.title = prevTitle;
    };

    window.addEventListener('afterprint', cleanup, { once: true });
    setTimeout(() => {
      window.print();
    }, 60);
    setTimeout(cleanup, 3000);
  };

  const handleDownloadCsv = () => {
    const safeSlug =
      statement.partyName
        .replace(/[^a-zA-Z0-9\u0980-\u09FF_-]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'party';
    const headers = statement.showCreditCol
      ? ['তারিখ', 'বিবরণ', 'মাধ্যম / নোট', statement.debitColLabel, statement.creditColLabel, statement.balanceColLabel]
      : ['তারিখ', 'বিবরণ', 'মাধ্যম / নোট', statement.debitColLabel, statement.balanceColLabel];
    const rows = statement.rows.map((r) =>
      statement.showCreditCol
        ? [r.date, r.description, r.methodOrNote, r.debit, r.credit, r.runningBalance ?? 0]
        : [r.date, r.description, r.methodOrNote, r.debit, r.runningBalance ?? 0]
    );
    downloadStatementCSV(
      `megal-statement-${safeSlug}-${todayBdDate()}.csv`,
      headers,
      rows
    );
  };

  const whatsappText = [
    `*${settings.shopName}* — ${statement.sectionTitle}`,
    `পার্টি: ${statement.partyName}`,
    `সময়কাল: ${periodLabel}`,
    `${statement.summaryPrimaryLabel}: ${formatBDT(statement.sumDebit)}`,
    statement.showCreditCol
      ? `${statement.summarySecondaryLabel}: ${formatBDT(statement.sumCredit)}`
      : `মোট লেনদেন: ${toBnDigits(statement.rows.length)} টি`,
    `${statement.summaryBalanceLabel}: ${formatBDT(Math.abs(statement.finalBalance))}${
      statement.finalBalance < 0 ? ' (অগ্রিম)' : ''
    }`,
    `ধন্যবাদ — ম্যানেজার: ${settings.managerPhone}`,
  ].join('\n');

  const hasValidPhone = Boolean(statement.partyPhone && isValidBdPhone(statement.partyPhone));

  const content = (
    <div
      id="party-statement-portal"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/65 p-2 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action & Date Filter Bar (Hidden when printing) */}
        <div className="no-print px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-blue-900 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                  {statement.sectionTitle} — {statement.partyName}
                </h3>
                <p className="text-[11px] text-slate-500">
                  পিডিএফ হিসেবে সেভ করতে "PDF সেভ / প্রিন্ট" ক্লিক করে Destination থেকে Save as PDF বেছে নিন
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {hasValidPhone && (
                <a
                  href={formatWhatsAppHref(statement.partyPhone, whatsappText)}
                  target="_blank"
                  rel="noreferrer"
                  className="h-9 px-3 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="h-9 px-3 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> CSV / এক্সেল
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="h-9 px-3.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> PDF সেভ / প্রিন্ট
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="বন্ধ করুন"
                className="w-9 h-9 rounded-lg border border-slate-300 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80 text-xs">
            <span className="text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> সময়কাল ফিল্টার:
            </span>
            {(
              [
                { id: 'all', label: 'সব সময়' },
                { id: 'month', label: 'চলতি মাস' },
                { id: 'custom', label: 'তারিখ অনুযায়ী' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRangeMode(opt.id)}
                className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                  rangeMode === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}

            {rangeMode === 'custom' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-8 px-2 border border-slate-300 rounded bg-white font-mono text-[11px]"
                />
                <span className="text-slate-500">থেকে</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-8 px-2 border border-slate-300 rounded bg-white font-mono text-[11px]"
                />
              </div>
            )}
          </div>
        </div>

        {/* Printable A4 Statement Preview */}
        <div className="p-3 sm:p-6 bg-slate-100 overflow-x-auto">
          <div
            id="party-statement-sheet"
            className="bg-white border border-slate-300 p-5 sm:p-8 text-slate-900 space-y-5 max-w-[210mm] mx-auto"
          >
            {/* Company Letterhead */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-blue-950 pb-4">
              <div className="flex items-start gap-3">
                <img
                  src={LOGO_FULL_TRANSPARENT}
                  alt={settings.shopName}
                  className="h-14 w-auto object-contain shrink-0"
                />
                <div>
                  <h2 className="text-lg font-bold text-slate-900 leading-tight">
                    {settings.shopName} ({settings.shopNameBn})
                  </h2>
                  <p className="text-[11px] text-slate-600">{settings.tagline}</p>
                  <p className="text-[11px] text-slate-700 mt-0.5">
                    ঠিকানা: {settings.chawkAddress} · অফিস:{' '}
                    <span className="font-mono font-semibold">{settings.phone}</span> · ম্যানেজার:{' '}
                    <span className="font-mono font-semibold">{settings.managerPhone}</span>
                  </p>
                </div>
              </div>
              <div className="text-right text-xs">
                <span className="inline-block px-2.5 py-1 rounded bg-blue-950 text-white font-bold text-[11px]">
                  {statement.sectionTitle}
                </span>
                <span className="block text-[11px] text-slate-500 mt-1.5 font-mono">
                  প্রিন্ট তারিখ: {todayBdDate()}
                </span>
                <span className="block text-[11px] text-slate-600 font-medium">
                  সময়কাল: {periodLabel}
                </span>
              </div>
            </div>

            {/* Party Details Box */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={statement.partyPhoto}
                  alt={statement.partyName}
                  className="w-12 h-12 rounded-full object-cover border border-slate-300 bg-white shrink-0"
                />
                <div className="min-w-0">
                  <h4 className="text-base font-bold text-slate-900">{statement.partyName}</h4>
                  <p className="text-xs text-slate-600">{statement.partySub}</p>
                  {(statement.partyPhone || statement.partyAddress) && (
                    <p className="text-[11px] text-slate-600 font-mono mt-0.5">
                      {[statement.partyPhone, statement.partyAddress].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right text-xs">
                <span className="text-[11px] text-slate-500 block">মোট লেনদেন</span>
                <strong className="font-mono text-sm text-slate-900">
                  {toBnDigits(statement.rows.length)} টি এন্ট্রি
                </strong>
              </div>
            </div>

            {statement.extraInfoBanner && (
              <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-950 font-mono">
                {statement.extraInfoBanner}
              </div>
            )}

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 border border-slate-200 rounded-lg bg-slate-50/70">
                <span className="text-[11px] text-slate-600 block">
                  {statement.summaryPrimaryLabel}
                </span>
                <strong className="text-base font-mono font-bold text-slate-900 mt-0.5 block">
                  {formatBDT(statement.sumDebit)}
                </strong>
              </div>

              <div className="p-3 border border-emerald-200 rounded-lg bg-emerald-50/50">
                <span className="text-[11px] text-emerald-800 block">
                  {statement.summarySecondaryLabel}
                </span>
                <strong className="text-base font-mono font-bold text-emerald-800 mt-0.5 block">
                  {statement.showCreditCol
                    ? formatBDT(statement.sumCredit)
                    : `${toBnDigits(statement.rows.length)} বার`}
                </strong>
              </div>

              <div
                className={`p-3 border rounded-lg ${
                  statement.finalBalance > 0
                    ? 'border-rose-200 bg-rose-50/60'
                    : 'border-blue-200 bg-blue-50/60'
                }`}
              >
                <span className="text-[11px] text-slate-700 block">
                  {statement.summaryBalanceLabel}
                </span>
                <strong
                  className={`text-base font-mono font-bold mt-0.5 block ${
                    statement.finalBalance > 0 ? 'text-rose-700' : 'text-blue-900'
                  }`}
                >
                  {formatBDT(Math.abs(statement.finalBalance))}
                  {statement.finalBalance < 0 ? ' (অগ্রিম)' : ''}
                </strong>
              </div>
            </div>

            {/* Transaction Ledger Table */}
            <div className="border border-slate-300 rounded-lg overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 border-b border-slate-300 text-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-bold w-24">তারিখ</th>
                    <th className="py-2.5 px-3 font-bold">বিবরণ ও রেফারেন্স</th>
                    <th className="py-2.5 px-3 font-bold">মাধ্যম / নোট</th>
                    <th className="py-2.5 px-3 font-bold text-right">
                      {statement.debitColLabel}
                    </th>
                    {statement.showCreditCol && (
                      <th className="py-2.5 px-3 font-bold text-right">
                        {statement.creditColLabel}
                      </th>
                    )}
                    {statement.showBalanceCol && (
                      <th className="py-2.5 px-3 font-bold text-right">
                        {statement.balanceColLabel}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {statement.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={
                          3 +
                          1 +
                          (statement.showCreditCol ? 1 : 0) +
                          (statement.showBalanceCol ? 1 : 0)
                        }
                        className="py-8 text-center text-slate-500"
                      >
                        নির্বাচিত সময়কালে কোনো লেনদেন রেকর্ড পাওয়া যায়নি।
                      </td>
                    </tr>
                  ) : (
                    statement.rows.map((r) => (
                      <tr key={r.id} className="border-b border-slate-200 last:border-b-0">
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap align-top">
                          {r.date}
                        </td>
                        <td className="py-2 px-3 text-slate-900 font-medium align-top">
                          {r.description}
                        </td>
                        <td className="py-2 px-3 text-[11px] text-slate-600 align-top">
                          {r.methodOrNote || '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap align-top">
                          {r.debit > 0 ? formatBDT(r.debit) : '—'}
                        </td>
                        {statement.showCreditCol && (
                          <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-700 whitespace-nowrap align-top">
                            {r.credit > 0 ? formatBDT(r.credit) : '—'}
                          </td>
                        )}
                        {statement.showBalanceCol && (
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap align-top">
                            {formatBDT(r.runningBalance ?? 0)}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
                {statement.rows.length > 0 && (
                  <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                    <tr>
                      <td colSpan={3} className="py-2.5 px-3 text-right">
                        সর্বমোট হিসাব:
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                        {formatBDT(statement.sumDebit)}
                      </td>
                      {statement.showCreditCol && (
                        <td className="py-2.5 px-3 text-right font-mono text-emerald-800 whitespace-nowrap">
                          {formatBDT(statement.sumCredit)}
                        </td>
                      )}
                      {statement.showBalanceCol && (
                        <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                          {formatBDT(statement.computedNet)}
                        </td>
                      )}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Official Signature Footer */}
            <div className="pt-8 grid grid-cols-3 gap-6 text-center text-[11px] text-slate-600">
              <div className="border-t border-slate-400 pt-1.5">
                হিসাব প্রস্তুতকারী / ম্যানেজার
              </div>
              <div className="border-t border-slate-400 pt-1.5">
                পার্টি / ক্লায়েন্টের স্বাক্ষর
              </div>
              <div className="border-t border-slate-400 pt-1.5">
                কর্তৃপক্ষ — {settings.shopName}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};

// Universal Party Statement Directory Modal (Pick ANY section & ANY party at any time)
interface PartyStatementDirectoryModalProps {
  open: boolean;
  onClose: () => void;
  onSelectParty: (target: PartyStatementTarget) => void;
}

type DirectoryGroup =
  | 'all'
  | 'customer'
  | 'supplier'
  | 'van_driver'
  | 'making_party'
  | 'khata_profile'
  | 'bank_loan'
  | 'staff'
  | 'adhoc_expense';

const DIRECTORY_TABS: Array<{ id: DirectoryGroup; label: string }> = [
  { id: 'all', label: 'সব সেকশন' },
  { id: 'customer', label: 'কাস্টমার বাকি' },
  { id: 'supplier', label: 'সাপ্লায়ার' },
  { id: 'khata_profile', label: 'খাতা / কারখানা প্রোফাইল' },
  { id: 'van_driver', label: 'ভ্যান ড্রাইভার' },
  { id: 'making_party', label: 'মেকিং পার্টি' },
  { id: 'bank_loan', label: 'ব্যাংক লোন' },
  { id: 'staff', label: 'স্টাফ ও বেতন' },
  { id: 'adhoc_expense', label: 'অন্যান্য খরচ নাম' },
];

export const PartyStatementDirectoryModal: React.FC<PartyStatementDirectoryModalProps> = ({
  open,
  onClose,
  onSelectParty,
}) => {
  const {
    customers,
    suppliers,
    vanDrivers,
    makingOrders,
    khataProfiles,
    bankLoans,
    staffMembers,
    expenses,
  } = useStore();

  const [group, setGroup] = useState<DirectoryGroup>('all');
  const [search, setSearch] = useState('');

  const items = useMemo(() => {
    const list: Array<{
      key: string;
      group: Exclude<DirectoryGroup, 'all'>;
      badge: string;
      title: string;
      subtitle: string;
      metric: string;
      target: PartyStatementTarget;
    }> = [];

    customers.forEach((c) => {
      list.push({
        key: `cust-${c.id}`,
        group: 'customer',
        badge: 'কাস্টমার বাকি',
        title: c.name,
        subtitle: [c.phone, c.address].filter(Boolean).join(' · ') || 'মার্কেট কাস্টমার',
        metric: `বাকি: ${formatBDT(c.bakiBalance)}`,
        target: { kind: 'customer', customerId: c.id },
      });
    });

    suppliers.forEach((s) => {
      list.push({
        key: `sup-${s.id}`,
        group: 'supplier',
        badge: 'সাপ্লায়ার',
        title: s.name,
        subtitle: [s.phone, s.materialSpecialty].filter(Boolean).join(' · ') || 'কাঁচামাল সাপ্লায়ার',
        metric: `বাকি: ${formatBDT(s.balanceDue)}`,
        target: { kind: 'supplier', supplierId: s.id },
      });
    });

    khataProfiles.forEach((kp) => {
      list.push({
        key: `kp-${kp.id}`,
        group: 'khata_profile',
        badge: PROFILE_GROUP_TITLE[kp.group].replace(' স্টেটমেন্ট', ''),
        title: kp.name,
        subtitle: [kp.phone, kp.specialty || kp.address].filter(Boolean).join(' · ') || 'সংরক্ষিত প্রোফাইল',
        metric: kp.defaultAmount ? `ডিফল্ট: ${formatBDT(kp.defaultAmount)}` : 'স্টেটমেন্ট দেখুন',
        target: { kind: 'khata_profile', profileId: kp.id },
      });
    });

    vanDrivers.forEach((d) => {
      list.push({
        key: `van-${d.id}`,
        group: 'van_driver',
        badge: 'ভ্যান ড্রাইভার',
        title: d.name,
        subtitle: d.phone,
        metric: `গড় রেট: ${formatBDT(d.ratePerPiece)}`,
        target: { kind: 'van_driver', driverId: d.id },
      });
    });

    // Unique making order companies
    const seenMaking = new Set<string>();
    makingOrders.forEach((mo) => {
      const k = norm(mo.companyName);
      if (!k || seenMaking.has(k)) return;
      seenMaking.add(k);
      const allForCompany = makingOrders.filter((m) => norm(m.companyName) === k);
      const due = allForCompany.reduce((s, m) => s + m.dueAmount, 0);
      list.push({
        key: `mk-${k}`,
        group: 'making_party',
        badge: 'মেকিং পার্টি',
        title: mo.companyName,
        subtitle: `${mo.phone} · ${allForCompany.length} টি অর্ডার`,
        metric: `বাকি: ${formatBDT(due)}`,
        target: { kind: 'making_party', companyName: mo.companyName, phone: mo.phone },
      });
    });

    bankLoans.forEach((l) => {
      list.push({
        key: `loan-${l.id}`,
        group: 'bank_loan',
        badge: 'ব্যাংক লোন',
        title: l.bankName,
        subtitle: `A/C: ${l.accountNo} · বাকি কিস্তি: ${l.remainingInstallments ?? 0} টি`,
        metric: `বাকি: ${formatBDT(Math.max(0, l.totalLoanAmount - l.totalPaid))}`,
        target: { kind: 'bank_loan', loanId: l.id },
      });
    });

    staffMembers.forEach((st) => {
      list.push({
        key: `stf-${st.id}`,
        group: 'staff',
        badge: 'স্টাফ',
        title: st.name,
        subtitle: `${st.designation} · ${st.phone}`,
        metric: `বেতন: ${formatBDT(st.basicSalary)}`,
        target: { kind: 'staff', staffId: st.id },
      });
    });

    // Unique ad-hoc expense titles not covered by saved khataProfiles
    const profileNames = new Set(khataProfiles.map((p) => norm(p.name)));
    const seenExpenseTitles = new Set<string>();
    expenses.forEach((e) => {
      const tNorm = norm(e.title);
      if (!tNorm || profileNames.has(tNorm)) return;
      const key = `${e.category}::${tNorm}`;
      if (seenExpenseTitles.has(key)) return;
      seenExpenseTitles.add(key);
      const totalAmt = expenses
        .filter((x) => x.category === e.category && norm(x.title) === tNorm)
        .reduce((s, x) => s + x.amount, 0);
      list.push({
        key: `adhoc-${key}`,
        group: 'adhoc_expense',
        badge: e.category,
        title: e.title,
        subtitle: e.subType || 'খরচের লেনদেন',
        metric: `মোট: ${formatBDT(totalAmt)}`,
        target: { kind: 'expense_party', title: e.title, category: e.category },
      });
    });

    const q = search.trim().toLowerCase();
    return list.filter((item) => {
      if (group !== 'all' && item.group !== group) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.badge.toLowerCase().includes(q)
      );
    });
  }, [
    customers,
    suppliers,
    khataProfiles,
    vanDrivers,
    makingOrders,
    bankLoans,
    staffMembers,
    expenses,
    group,
    search,
  ]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-900" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                সকল সেকশনের পার্টি লেনদেন স্টেটমেন্ট (PDF / প্রিন্ট)
              </h3>
              <p className="text-[11px] text-slate-500">
                যেকোনো সেকশনের পার্টি বা খাত বেছে নিয়ে তাৎক্ষণিক লেজার স্টেটমেন্ট PDF সেভ বা প্রিন্ট করুন
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-slate-300 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="পার্টির নাম, মোবাইল বা খাত লিখে খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {DIRECTORY_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setGroup(t.id)}
                className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                  group === t.id
                    ? 'bg-blue-950 text-white border-blue-950'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="max-h-[55vh] overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                কোনো পার্টি বা লেনদেন খুঁজে পাওয়া যায়নি।
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.key}
                  className="p-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-900 text-[10px] font-bold">
                        {item.badge}
                      </span>
                      <span className="font-bold text-slate-900 truncate">{item.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{item.subtitle}</p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono font-bold text-slate-800">{item.metric}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelectParty(item.target);
                      }}
                      className="h-8 px-3 bg-blue-900 hover:bg-blue-950 text-white text-[11px] font-semibold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" /> স্টেটমেন্ট PDF
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
