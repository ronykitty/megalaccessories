export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳ ${Math.round(safe).toLocaleString('en-BD')}`;
}

export function formatBDTExact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳ ${safe.toLocaleString('en-BD', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatDateShort(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function downloadJSON(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function trackMarketingEvent(
  eventName: string,
  params: Record<string, unknown>,
  gtmId?: string,
  metaPixelId?: string
) {
  if (typeof window === 'undefined') return;
  const w = window as unknown as {
    dataLayer?: Array<Record<string, unknown>>;
    fbq?: (...args: unknown[]) => void;
  };
  if (gtmId) {
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ event: eventName, ...params });
  }
  if (metaPixelId && typeof w.fbq === 'function') {
    w.fbq('track', eventName, params);
  }
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toEnDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

export function toBnDigits(input: number | string): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function normalizeBdPhone(raw: string): string {
  let digits = toEnDigits(raw).replace(/[\s\-()]/g, '');
  if (digits.startsWith('+880')) digits = digits.slice(3);
  else if (digits.startsWith('880')) digits = digits.slice(2);
  else if (digits.startsWith('+')) digits = digits.slice(1);
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  const clean = normalizeBdPhone(raw);
  return /^01[3-9]\d{8}$/.test(clean);
}

const BN_ONES: Record<number, string> = {
  1: 'এক',
  2: 'দুই',
  3: 'তিন',
  4: 'চার',
  5: 'পাঁচ',
  6: 'ছয়',
  7: 'সাত',
  8: 'আট',
  9: 'নয়',
  10: 'দশ',
  11: 'এগারো',
  12: 'বারো',
  13: 'তেরো',
  14: 'চৌদ্দ',
  15: 'পনেরো',
  16: 'ষোলো',
  17: 'সতেরো',
  18: 'আঠারো',
  19: 'উনিশ',
  20: 'বিশ',
  25: 'পঁচিশ',
  30: 'ত্রিশ',
  40: 'চল্লিশ',
  50: 'পঞ্চাশ',
  100: 'একশ',
};

export function formatBundleLabel(bundles?: number): string {
  if (!bundles || bundles <= 0) return '';
  const bnNum = toBnDigits(String(bundles).padStart(2, '0'));
  const word = BN_ONES[bundles];
  return word ? `(${word}) ${bnNum} বান্ডিল` : `${bnNum} বান্ডিল`;
}

export function generateWalkInCashPhone(): string {
  const rand = String(Math.floor(10000000 + Math.random() * 89999999));
  return `010${rand}`;
}

export function isWalkInCashPhone(raw: string): boolean {
  const clean = normalizeBdPhone(raw);
  return /^010\d{8}$/.test(clean);
}

export function isValidOrderPhone(raw: string): boolean {
  return isValidBdPhone(raw) || isWalkInCashPhone(raw);
}

export function getDaysInMonth(yearMonth: string): number {
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    return 30;
  }
  return new Date(year, month, 0).getDate();
}

export interface ThursdayWeekInfo {
  weekKey: string; // Thursday closing date YYYY-MM-DD
  startDateStr: string; // Friday YYYY-MM-DD
  thuDateStr: string; // Thursday YYYY-MM-DD
  monthKey: string; // YYYY-MM of Thursday closing
  weekOfMonth: number;
  labelBn: string;
}

export function getThursdayWeekInfo(dateStr?: string): ThursdayWeekInfo {
  const safe = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : todayBdDate();
  const d = new Date(`${safe}T12:00:00`);
  const day = d.getDay(); // 0=Sun,1=Mon,2=Tue,3=Wed,4=Thu,5=Fri,6=Sat
  // Days until coming Thursday (or 0 if already Thursday):
  // Fri(5)->+6, Sat(6)->+5, Sun(0)->+4, Mon(1)->+3, Tue(2)->+2, Wed(3)->+1, Thu(4)->0
  const daysToThu = (4 - day + 7) % 7;
  const thu = new Date(d);
  thu.setDate(d.getDate() + daysToThu);

  const fri = new Date(thu);
  fri.setDate(thu.getDate() - 6);

  const pad = (n: number) => String(n).padStart(2, '0');
  const fmtIso = (dt: Date) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;

  const thuDateStr = fmtIso(thu);
  const startDateStr = fmtIso(fri);
  const monthKey = thuDateStr.slice(0, 7);
  const weekOfMonth = Math.ceil(thu.getDate() / 7);

  return {
    weekKey: thuDateStr,
    startDateStr,
    thuDateStr,
    monthKey,
    weekOfMonth,
    labelBn: `সপ্তাহ ${toBnDigits(weekOfMonth)} (বৃহস্পতিবার ${thuDateStr})`,
  };
}

export function isoToBdDate(isoOrDate?: string): string {
  if (!isoOrDate) return todayBdDate();
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate.trim())) {
    return isoOrDate.trim();
  }
  const dt = new Date(isoOrDate);
  if (Number.isNaN(dt.getTime())) {
    return isoOrDate.slice(0, 10) || todayBdDate();
  }
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(dt);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // fallback below
  }
  const bdMs = dt.getTime() + 6 * 60 * 60 * 1000;
  return new Date(bdMs).toISOString().slice(0, 10);
}

export function todayBdDate(): string {
  return isoToBdDate(new Date().toISOString());
}

export function currentBdMonth(): string {
  return todayBdDate().slice(0, 7);
}

export function currentBdYear(): string {
  return todayBdDate().slice(0, 4);
}

export function todayIsoDate(): string {
  return todayBdDate();
}

export function getActiveMonthsCountForStaff(
  entries: { date: string }[],
  selectedYear: string,
  joinedAt?: string
): number {
  const bdNow = todayBdDate();
  const curYear = bdNow.slice(0, 4);
  const curMonth = Number(bdNow.slice(5, 7));
  const selY = Number(selectedYear);
  const joinValid = joinedAt && /^\d{4}-\d{2}/.test(joinedAt);
  const joinY = joinValid ? Number(joinedAt!.slice(0, 4)) : 0;
  const joinM = joinValid ? Number(joinedAt!.slice(5, 7)) : 1;

  let startMonth = 1;
  if (joinValid && joinY > selY && entries.length === 0) {
    return 0;
  }
  if (joinValid && joinY === selY) {
    startMonth = joinM;
  }

  const entryMonths = entries
    .filter((e) => e.date.startsWith(selectedYear))
    .map((e) => Number(e.date.slice(5, 7)))
    .filter((m) => Number.isFinite(m) && m >= 1 && m <= 12);

  if (entryMonths.length > 0) {
    startMonth = Math.min(startMonth, ...entryMonths);
  }

  if (selectedYear === curYear) {
    return Math.max(0, curMonth - startMonth + 1);
  }
  if (selY > Number(curYear)) {
    return entries.length > 0 ? new Set(entries.map((e) => e.date.slice(0, 7))).size : 0;
  }
  return Math.max(1, 12 - startMonth + 1);
}

export function formatWhatsAppHref(rawPhone: string, text?: string): string {
  let digits = toEnDigits(rawPhone || '').replace(/\D/g, '');
  if (!digits) digits = '8801732749302';
  if (digits.startsWith('01')) digits = `88${digits}`;
  else if (!digits.startsWith('88')) digits = `88${digits}`;
  return text
    ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${digits}`;
}

export function compressPhoto(file: File, size = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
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
}
