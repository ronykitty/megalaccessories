import type {
  AuditLogEntry,
  BakiTransaction,
  BankLoan,
  Coupon,
  Customer,
  CustomSuggestionBucket,
  Expense,
  LoadUnloadEntry,
  MakingOrder,
  Order,
  Product,
  ProductReview,
  ProductionEntry,
  RawMaterialPurchase,
  ReturnDamageEntry,
  StaffLedgerEntry,
  StaffMember,
  StockMovement,
  StoreSettings,
  Supplier,
  VanDeliveryLog,
  VanDriver,
} from '../types';

export const LOGO_HORIZONTAL = '/assets/aistudio/3-logo-horizontal-website_0c72f283.png';
export const LOGO_FULL_TRANSPARENT = '/assets/aistudio/1-logo-full-transparent_a44c5f98.png';
export const LOGO_ORIGINAL = '/assets/aistudio/0-logo-original-edited-1092px_d0497e96.png';
export const LOGO_ICON_512 = '/assets/aistudio/2-icon-512_dad9cc11.png';
export const LOGO_THERMAL_80MM = '/assets/aistudio/4-thermal-80mm-576px_eafc7a0f.png';
export const LOGO_THERMAL_58MM = '/assets/aistudio/4-thermal-58mm-384px_d7daef9f.png';
export const HERO_BANNER_IMAGE = '/src/assets/images/hero_plastic_houseware_1795793559823.jpg';

export const BD_BANKS: string[] = [
  'ইসলামী ব্যাংক বাংলাদেশ (IBBL)',
  'ডাচ-বাংলা ব্যাংক (DBBL)',
  'ব্র্যাক ব্যাংক (BRAC Bank)',
  'সিটি ব্যাংক (The City Bank)',
  'সোনালী ব্যাংক (Sonali Bank)',
  'জনতা ব্যাংক (Janata Bank)',
  'অগ্রণী ব্যাংক (Agrani Bank)',
  'রূপালী ব্যাংক (Rupali Bank)',
  'পূবালী ব্যাংক (Pubali Bank)',
  'ইস্টার্ন ব্যাংক (EBL)',
  'ব্যাংক এশিয়া (Bank Asia)',
  'প্রাইম ব্যাংক (Prime Bank)',
  'ইউনাইটেড কমার্শিয়াল ব্যাংক (UCB)',
  'এক্সিম ব্যাংক (EXIM Bank)',
  'শাহজালাল ইসলামী ব্যাংক (SJIBL)',
  'আল-আরাফাহ ইসলামী ব্যাংক (AIBL)',
  'মার্কেন্টাইল ব্যাংক (Mercantile Bank)',
  'যমুনা ব্যাংক (Jamuna Bank)',
  'এনসিসি ব্যাংক (NCC Bank)',
  'ঢাকা ব্যাংক (Dhaka Bank)',
  'ওয়ান ব্যাংক (ONE Bank)',
  'প্রিমিয়ার ব্যাংক (Premier Bank)',
  'স্ট্যান্ডার্ড ব্যাংক (Standard Bank)',
  'মিউচুয়াল ট্রাস্ট ব্যাংক (MTB)',
  'সোস্যাল ইসলামী ব্যাংক (SIBL)',
  'এনআরবিসি ব্যাংক (NRBC Bank)',
  'এনআরবি ব্যাংক (NRB Bank)',
  'ফার্স্ট সিকিউরিটি ইসলামী ব্যাংক (FSIBL)',
  'ট্রাস্ট ব্যাংক (Trust Bank)',
  'এবি ব্যাংক (AB Bank)',
  'সাউথইস্ট ব্যাংক (Southeast Bank)',
  'উত্তরা ব্যাংক (Uttara Bank)',
  'ন্যাশনাল ব্যাংক (National Bank)',
  'আইএফআইসি ব্যাংক (IFIC Bank)',
  'মিডল্যান্ড ব্যাংক (Midland Bank)',
  'মধুমতি ব্যাংক (Modhumoti Bank)',
  'মেঘনা ব্যাংক (Meghna Bank)',
  'সাউথ বাংলা এগ্রিকালচার অ্যান্ড কমার্স ব্যাংক (SBAC)',
  'গ্লোবাল ইসলামী ব্যাংক (Global Islami Bank)',
  'ইউনিয়ন ব্যাংক (Union Bank)',
  'বাংলাদেশ কমার্স ব্যাংক (BCBL)',
  'সীমান্ত ব্যাংক (Shimanto Bank)',
  'কমিউনিটি ব্যাংক বাংলাদেশ (Community Bank)',
  'বেঙ্গল কমার্শিয়াল ব্যাংক (Bengal Commercial Bank)',
  'সিটিজেনস ব্যাংক (Citizens Bank)',
  'পদ্মা ব্যাংক (Padma Bank)',
  'আইসিবি ইসলামী ব্যাংক (ICB Islamic Bank)',
  'বাংলাদেশ ডেভেলপমেন্ট ব্যাংক (BDBL)',
  'বেসিক ব্যাংক (BASIC Bank)',
  'বাংলাদেশ কৃষি ব্যাংক (BKB)',
  'রাজশাহী কৃষি উন্নয়ন ব্যাংক (RAKUB)',
  'প্রবাসী কল্যাণ ব্যাংক (Probashi Kallyan Bank)',
  'কর্মসংস্থান ব্যাংক (Karmasangsthan Bank)',
  'আনসার ভিডিপি উন্নয়ন ব্যাংক (Ansar-VDP Bank)',
  'স্ট্যান্ডার্ড চার্টার্ড ব্যাংক (Standard Chartered)',
  'এইচএসবিসি ব্যাংক (HSBC Bangladesh)',
  'সিটিব্যাংক এনএ (Citibank N.A.)',
  'কমার্শিয়াল ব্যাংক অফ সিলন (Commercial Bank of Ceylon)',
  'ব্যাংক আল-ফালাহ (Bank Alfalah)',
  'হাবিব ব্যাংক (Habib Bank)',
  'উরি ব্যাংক (Woori Bank)',
  'স্টেট ব্যাংক অফ ইন্ডিয়া (SBI)',
  'ন্যাশনাল ব্যাংক অফ পাকিস্তান (NBP)',
];

export const BD_DISTRICTS: string[] = [
  'ঢাকা',
  'গাজীপুর',
  'নারায়ণগঞ্জ',
  'নরসিংদী',
  'মুন্সীগঞ্জ',
  'মানিকগঞ্জ',
  'টাঙ্গাইল',
  'কিশোরগঞ্জ',
  'ফরিদপুর',
  'মাদারীপুর',
  'গোপালগঞ্জ',
  'রাজবাড়ী',
  'শরীয়তপুর',
  'চট্টগ্রাম',
  'কক্সবাজার',
  'কুমিল্লা',
  'ব্রাহ্মণবাড়িয়া',
  'চাঁদপুর',
  'নোয়াখালী',
  'ফেনী',
  'লক্ষ্মীপুর',
  'রাঙ্গামাটি',
  'বান্দরবান',
  'খাগড়াছড়ি',
  'রাজশাহী',
  'বগুড়া',
  'পাবনা',
  'সিরাজগঞ্জ',
  'নাটোর',
  'নওগাঁ',
  'চাঁপাইনবাবগঞ্জ',
  'জয়পুরহাট',
  'খুলনা',
  'যশোর',
  'সাতক্ষীরা',
  'বাগেরহাট',
  'কুষ্টিয়া',
  'চুয়াডাঙ্গা',
  'মেহেরপুর',
  'ঝিনাইদহ',
  'মাগুরা',
  'নড়াইল',
  'সিলেট',
  'মৌলভীবাজার',
  'হবিগঞ্জ',
  'সুনামগঞ্জ',
  'রংপুর',
  'দিনাজপুর',
  'নীলফামারী',
  'গাইবান্ধা',
  'কুড়িগ্রাম',
  'লালমনিরহাট',
  'ঠাকুরগাঁও',
  'পঞ্চগড়',
  'বরিশাল',
  'পটুয়াখালী',
  'ভোলা',
  'পিরোজপুর',
  'ঝালকাঠি',
  'বরগুনা',
  'ময়মনসিংহ',
  'জামালপুর',
  'শেরপুর',
  'নেত্রকোণা',
];

export const MACHINE_LIST = [
  '৭০ আউন্স মেশিন (70oz)',
  '৪০ আউন্স মেশিন (40oz)',
  '২৫ আউন্স মেশিন (25oz)',
] as const;

export const DIE_TYPES = [
  'ডাবল ক্যাসিং ডাইশ',
  'সিঙ্গেল ক্যাসিং ডাইশ',
  '৭ ইঞ্চি ৩ কোয়ার্টার ডাইশ',
  '৪ ইঞ্চি ট্রে ডাইশ',
] as const;

export const DICE_MACHINE_TYPES = [
  'নতুন ডাইশ বানানো',
  'ডাইশ রিপেয়ারিং করা',
  'মোল্ডিং মেশিন',
  'কাস্টম / আদার্স খাত',
] as const;

export const WORKSHOP_WORK_TYPES = [
  'লেদ ও গ্রাইন্ডিং কাজ',
  'মোটর ও হিটার কয়েল মেরামত',
  'ওয়েল্ডিং ও ফিটিং কাজ',
  'যন্ত্রাংশ ও নাট-বোল্ট ক্রয়',
  'কারখানা মেইনটেন্যান্স ও অন্যান্য',
] as const;

export const LICENSE_VAT_PRESETS = [
  'ট্রেড লাইসেন্স ইয়ারলি রিনিউ ফি',
  'ইয়ারলি টিন (TIN) রিটার্ন',
  'মাসিক ভ্যাট (VAT)',
  'ফায়ার ও কলকারখানা লাইসেন্স ফি',
] as const;

export const DEFAULT_CUSTOM_SUGGESTIONS: Record<CustomSuggestionBucket, string[]> = {
  workshop: [
    'লেদ ও গ্রাইন্ডিং কাজ',
    'ওয়েল্ডিং ও ফিটিং',
    'মোটর / হিটার কয়েল মেরামত',
  ],
  cnc: ['ডাইশ CNC কাটিং', 'হিট চেম্বার CNC কাজ'],
  shaper: ['মেশিন শেপায়ার্ড কাজ', 'ডাই প্লেনিং (শেপায়ার্ড)'],
  dice_machine: ['নতুন ডাইশ বানানো', 'ডাইশ রিপেয়ারিং', 'মোল্ডিং মেশিন সার্ভিস'],
  raw_material: [
    'ভার্জিন পিপি দানা (PP Granules)',
    'ক্যাসিং পাউডার',
    'কাটা পাউডার / গুঁড়া',
    'কালো মাস্টারব্যাচ',
  ],
  license_vat: [
    'ট্রেড লাইসেন্স ইয়ারলি রিনিউ ফি',
    'ইয়ারলি টিন (TIN) রিটার্ন',
    'মাসিক ভ্যাট (VAT)',
    'ফায়ার ও কলকারখানা লাইসেন্স ফি',
  ],
  general_expense: [
    'ওয়াশা পানি ও গ্যাস বিল',
    'অফিস ডেন ও কারেন্ট',
    'যাতায়াত / রিক্সা ভাড়া',
    'চা-নাস্তা ও আপ্যায়ন',
    'কারখানা খুচরা খরচ',
  ],
};

export const LOAD_UNLOAD_MATERIALS = [
  'ববিন (Bobbin)',
  'চাপ্টি (Chapti)',
  'টিস্যু (Tissue)',
  'কুচা (Kucha)',
  'পাউডার বস্তা (Powder Bag)',
  'রেডি ক্যাসিং বস্তা',
] as const;

const now = Date.now();
const dayMs = 24 * 60 * 60 * 1000;
const bdOffsetMs = 6 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(now - n * dayMs).toISOString();
const dateStrAgo = (n: number) => new Date(now + bdOffsetMs - n * dayMs).toISOString().slice(0, 10);

export const DEFAULT_SETTINGS: StoreSettings = {
  shopName: 'Megal Accessories',
  shopNameBn: 'মেগাল এক্সেসরিজ',
  motto: 'All Kinds of Auto Parts Manufacturing',
  tagline: 'অল কাইন্ড অফ অটো পার্টস ম্যানুফ্যাকচারিং · অটো ব্যাটারি ক্যাসিং ও ইন্ডাস্ট্রিয়াল প্লাস্টিক',
  phone: '01971949486',
  managerPhone: '01732749302',
  whatsapp: '8801732749302',
  address: '৮/২ বকশিবাজার লেন, চকবাজার, ঢাকা',
  chawkAddress: '৮/২ বকশিবাজার লেন, চকবাজার',
  globalDiscountPercent: 0,
  freeDeliveryThreshold: 0,
  insideDhakaFee: 0,
  outsideDhakaFee: 0,
  transportBookingFee: 0,
  openingCashBalance: 0,
  openingBankBalance: 0,
  openingPreviousBaki: 0,
  openingPreviousSupplierDue: 0,
  bkashNumber: '01971949486',
  nagadNumber: '01971949486',
  rocketNumber: '01971949486',
  facebookUrl: 'https://facebook.com',
  instagramUrl: 'https://instagram.com',
  gtmId: '',
  metaPixelId: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
};

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'prod-1',
    sku: 'MGL-DBL-90',
    name: 'ডাবল ক্যাসিং (Double Casing)',
    nameBn: 'ডাবল ক্যাসিং · হেভি ডিউটি অটো ব্যাটারি ক্যাসিং',
    category: 'Auto Battery Casings',
    subCategory: 'ব্যাটারি ক্যাসিং',
    brand: 'Megal Accessories',
    grade: 'Acid-Resistant ABS',
    capacitySize: 'ডাবল সাইজ (Double)',
    colors: ['কালো (Black)', 'নীল (Blue)', 'গ্রে (Grey)'],
    unitType: 'Piece',
    packConversionQty: 1,
    retailPrice: 90,
    wholesalePrice: 90,
    minWholesaleQty: 50,
    purchaseCost: 62,
    stockQty: 0,
    stockAlertThreshold: 150,
    imageUrl: LOGO_ICON_512,
    description:
      'মেগাল এক্সেসরিজ-এর নিজস্ব ফ্যাক্টরিতে তৈরি অ্যাসিড-প্রতিরোধী হাই-ইমপ্যাক্ট ডাবল ব্যাটারি ক্যাসিং। সারাদেশে হোলসেল ও ডিলার সাপ্লাই।',
    featured: true,
    active: true,
    createdAt: daysAgo(60),
  },
  {
    id: 'prod-2',
    sku: 'MGL-SGL-46',
    name: 'সিঙ্গেল ক্যাসিং (Single Casing)',
    nameBn: 'সিঙ্গেল ক্যাসিং · স্ট্যান্ডার্ড অটো পার্টস ক্যাসিং',
    category: 'Auto Battery Casings',
    subCategory: 'ব্যাটারি ক্যাসিং',
    brand: 'Megal Accessories',
    grade: 'Virgin PP Copolymer',
    capacitySize: 'সিঙ্গেল সাইজ (Single)',
    colors: ['কালো (Black)', 'নীল (Blue)'],
    unitType: 'Piece',
    packConversionQty: 1,
    retailPrice: 46,
    wholesalePrice: 46,
    minWholesaleQty: 50,
    purchaseCost: 31,
    stockQty: 0,
    stockAlertThreshold: 200,
    imageUrl: LOGO_ICON_512,
    description:
      'মজবুত ভার্জিন পিপি কপোলিমার দিয়ে তৈরি সিঙ্গেল ব্যাটারি ক্যাসিং। তাপ ও চাপ সহনশীল, লিক-প্রুফ ফিনিশিং।',
    featured: true,
    active: true,
    createdAt: daysAgo(55),
  },
  {
    id: 'prod-3',
    sku: 'MGL-7IN-35',
    name: '৭ ইঞ্চি ৩ কোয়ার্টার (7 Inch 3 Quarter)',
    nameBn: '৭ ইঞ্চি ৩ কোয়ার্টার ইন্ডাস্ট্রিয়াল ক্যাসিং',
    category: 'Industrial Plastics',
    subCategory: 'ইন্ডাস্ট্রিয়াল পার্টস',
    brand: 'Megal Accessories',
    grade: 'Heavy Duty HDPE',
    capacitySize: '৭ ইঞ্চি × ৩ কোয়ার্টার',
    colors: ['কালো (Black)', 'নীল (Blue)', 'সাদা (White)'],
    unitType: 'Piece',
    packConversionQty: 1,
    retailPrice: 35,
    wholesalePrice: 35,
    minWholesaleQty: 100,
    purchaseCost: 23,
    stockQty: 0,
    stockAlertThreshold: 150,
    imageUrl: '/src/assets/images/prod_storage_crate_1795793560535.jpg',
    description:
      '৭ ইঞ্চি ৩ কোয়ার্টার নিখুঁত ডাই-মোল্ডেড প্লাস্টিক পার্টস। অটো পার্টস ও ব্যাটারি অ্যাসেম্বলির জন্য উপযোগী।',
    featured: true,
    active: true,
    createdAt: daysAgo(45),
  },
  {
    id: 'prod-4',
    sku: 'MGL-4TR-18',
    name: '৪ ইঞ্চি ট্রে (4 Inch Tray)',
    nameBn: '৪ ইঞ্চি মাল্টি-পারপাস অটো ও ইন্ডাস্ট্রিয়াল ট্রে',
    category: 'Trays & Covers',
    subCategory: 'ট্রে ও কভার',
    brand: 'Megal Accessories',
    grade: 'Industrial Polymer',
    capacitySize: '৪ ইঞ্চি (4 Inch)',
    colors: ['কালো (Black)', 'গ্রে (Grey)', 'নীল (Blue)'],
    unitType: 'Piece',
    packConversionQty: 1,
    retailPrice: 18,
    wholesalePrice: 18,
    minWholesaleQty: 100,
    purchaseCost: 11,
    stockQty: 0,
    stockAlertThreshold: 250,
    imageUrl: '/src/assets/images/prod_kitchen_containers_1795793560688.jpg',
    description:
      '৪ ইঞ্চি টেকসই ইন্ডাস্ট্রিয়াল ট্রে। ব্যাটারি সেল, স্ক্রু, নাট-বোল্ট ও অটো পার্টস সাজিয়ে রাখার জন্য আদর্শ।',
    featured: true,
    active: true,
    createdAt: daysAgo(40),
  },
];

// ১৫ জন কারখানা ও গোডাউন স্টাফ
const STAFF_NAMES: Array<[string, string, number]> = [
  ['মোঃ রফিকুল ইসলাম', 'সিনিয়র মোল্ডিং অপারেটর', 18000],
  ['মোঃ সোহেল রানা', 'ইনজেকশন মেশিন অপারেটর', 16500],
  ['মোঃ কামাল হোসেন', 'ইনজেকশন মেশিন অপারেটর', 16000],
  ['মোঃ জসিম উদ্দিন', 'ডাই ও সেটিং টেকনিশিয়ান', 19500],
  ['মোঃ আল-আমিন', 'মোল্ডিং হেল্পার', 12000],
  ['মোঃ শরিফুল ইসলাম', 'মোল্ডিং হেল্পার', 12000],
  ['মোঃ নাজমুল হক', 'পাউডার মিক্সিং অপারেটর', 14500],
  ['মোঃ রাসেল মিয়া', 'ফিনিশিং ও ট্রিমার', 13000],
  ['মোঃ হৃদয় খান', 'ফিনিশিং ও কোয়ালিটি চেক', 13500],
  ['মোঃ সাইফুল ইসলাম', 'প্যাকিং সুপারভাইজার', 15000],
  ['মোঃ সুমন আহমেদ', 'প্যাকিং ও লোডিং স্টাফ', 11500],
  ['মোঃ তারেক আজিজ', 'প্যাকিং ও লোডিং স্টাফ', 11500],
  ['মোঃ মামুনুর রশিদ', 'গোডাউন কিপার', 15500],
  ['মোঃ ইব্রাহিম খলিল', 'নাইট গার্ড ও সহায়ক', 11000],
  ['মোঃ সজীব হাসান', 'হিসাব ও অফিস সহকারী', 14000],
];

export const INITIAL_STAFF: StaffMember[] = STAFF_NAMES.map(([name, designation, salary], idx) => ({
  id: `stf-${idx + 1}`,
  name,
  designation,
  phone: `017${String(11000000 + idx * 123456).slice(0, 8)}`,
  address: 'কামরাঙ্গীরচর / চকবাজার, ঢাকা',
  basicSalary: salary,
  dailyTiffinRate: 10,
  photoUrl: LOGO_ICON_512,
  active: true,
  joinedAt: dateStrAgo(90 - idx * 3),
}));

export const INITIAL_STAFF_LEDGER: StaffLedgerEntry[] = [];

// ৩ জন ভ্যান চালক (প্রতি পণ্যের পিস রেট সহ)
export const INITIAL_VAN_DRIVERS: VanDriver[] = [
  {
    id: 'van-1',
    name: 'মোঃ হানিফ মিয়া (ভ্যান চালক ১)',
    phone: '01718-334455',
    address: 'লালবাগ, ঢাকা',
    ratePerPiece: 2.5,
    rateDouble: 3.0,
    rateSingle: 2.5,
    rate7Inch: 2.0,
    rate4Inch: 1.5,
    photoUrl: LOGO_ICON_512,
    active: true,
  },
  {
    id: 'van-2',
    name: 'মোঃ করিম শেখ (ভ্যান চালক ২)',
    phone: '01819-556677',
    address: 'কামরাঙ্গীরচর, ঢাকা',
    ratePerPiece: 2.5,
    rateDouble: 3.0,
    rateSingle: 2.5,
    rate7Inch: 2.0,
    rate4Inch: 1.5,
    photoUrl: LOGO_ICON_512,
    active: true,
  },
  {
    id: 'van-3',
    name: 'মোঃ বাবুল হোসেন (ভ্যান চালক ৩)',
    phone: '01912-778899',
    address: 'মিটফোর্ড, ঢাকা',
    ratePerPiece: 3.0,
    rateDouble: 3.5,
    rateSingle: 2.5,
    rate7Inch: 2.0,
    rate4Inch: 1.5,
    photoUrl: LOGO_ICON_512,
    active: true,
  },
];

export const INITIAL_VAN_LOGS: VanDeliveryLog[] = [];

export const INITIAL_LOAD_UNLOAD: LoadUnloadEntry[] = [];

export const INITIAL_PRODUCTION_LOGS: ProductionEntry[] = [];

export const INITIAL_RETURN_DAMAGES: ReturnDamageEntry[] = [];

export const INITIAL_MAKING_ORDERS: MakingOrder[] = [];

export const INITIAL_CUSTOMERS: Customer[] = [];

export const INITIAL_BAKI_TXNS: BakiTransaction[] = [];

export const INITIAL_RAW_MATERIALS: RawMaterialPurchase[] = [];

export const INITIAL_BANK_LOANS: BankLoan[] = [
  {
    id: 'loan-idlc',
    bankName: 'আইডিএলসি ফাইন্যান্স (IDLC)',
    accountNo: 'IDLC-LOAN',
    totalLoanAmount: 0,
    totalPaid: 0,
    monthlyInstallment: 0,
    paidInstallments: 0,
    remainingInstallments: 0,
    nextInstallmentDate: '',
    lastPaidDate: '',
    note: 'আইডিএলসি বিজনেস কিস্তি লোন',
  },
  {
    id: 'loan-brac',
    bankName: 'ব্র্যাক ব্যাংক (BRAC Bank)',
    accountNo: 'BRAC-LOAN',
    totalLoanAmount: 0,
    totalPaid: 0,
    monthlyInstallment: 0,
    paidInstallments: 0,
    remainingInstallments: 0,
    nextInstallmentDate: '',
    lastPaidDate: '',
    note: 'ব্র্যাক ব্যাংক এসএমই কিস্তি লোন',
  },
];

export const INITIAL_SUPPLIERS: Supplier[] = [];

export const INITIAL_ORDERS: Order[] = [];

export const INITIAL_EXPENSES: Expense[] = [];

export const INITIAL_COUPONS: Coupon[] = [
  { id: 'cpn-1', code: 'MEGAL5', type: 'percent', value: 5, minOrderAmount: 5000, active: true },
  { id: 'cpn-2', code: 'BULK500', type: 'flat', value: 500, minOrderAmount: 15000, active: true },
];

export const INITIAL_REVIEWS: ProductReview[] = [];

export const INITIAL_MOVEMENTS: StockMovement[] = [];

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [];
