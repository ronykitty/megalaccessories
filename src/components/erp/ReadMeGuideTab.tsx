import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cog,
  Factory,
  FileSpreadsheet,
  HelpCircle,
  Landmark,
  NotebookPen,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Users,
} from 'lucide-react';
import type { UserRole } from '../../types';

export type GuideTargetTab =
  | 'overview'
  | 'daily_khata'
  | 'pos'
  | 'production'
  | 'inventory'
  | 'baki'
  | 'staff'
  | 'factory'
  | 'accounting'
  | 'settings';

interface ReadMeGuideTabProps {
  role: UserRole;
  canAccessSettings: boolean;
  onNavigateTab: (tab: GuideTargetTab) => void;
}

type GuideCategory = 'all' | 'daily' | 'operations' | 'people' | 'finance' | 'security';

interface GuideSection {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  category: Exclude<GuideCategory, 'all'>;
  targetTab?: GuideTargetTab;
  targetLabel?: string;
  staffPortalLink?: string;
  audience: string;
  icon: React.ReactNode;
  steps: string[];
  tip: string;
  keywords: string[];
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'overview',
    number: '০১',
    title: 'ড্যাশবোর্ড (সার্বিক ব্যবসার চিত্র)',
    subtitle: 'আজকের ও মাসিক নগদ ক্যাশ, ব্যাংক ব্যালেন্স, বিক্রি, বাকি আদায় এবং খরচের সারসংক্ষেপ।',
    category: 'daily',
    targetTab: 'overview',
    targetLabel: 'ড্যাশবোর্ডে যান',
    audience: 'সুপার অ্যাডমিন, বস ও ম্যানেজার',
    icon: <BarChart3 className="w-4 h-4 text-blue-900" />,
    steps: [
      'অ্যাপে লগইন করলেই প্রথমে ড্যাশবোর্ড ওপেন হয়। এখান থেকে আজকের মোট কালেকশন, মোট খরচ, রেডি স্টক এবং মার্কেট বাকি এক নজরে দেখা যায়।',
      'ব্যাংক ও ক্যাশ ব্যালেন্স হিসাবের ক্ষেত্রে ওপেনিং ব্যালেন্স + নগদ বিক্রি + বাকি আদায় − সকল খরচ ও বেতন স্বয়ংক্রিয়ভাবে হিসাব হয়।',
      'নিচের দ্রুত অ্যাকশন বাটনগুলোতে ক্লিক করে সরাসরি প্রতিদিন খাতা, অর্ডার চালান বা প্রোডাকশন পেজে যাওয়া যায়।',
    ],
    tip: 'ড্যাশবোর্ডের কোনো সংখ্যা ভুল মনে হলে প্রথমে "প্রতিদিন খাতা" ও "সেটিংস > পূর্বের হিসাব (Opening Balance)" যাচাই করুন।',
    keywords: ['ড্যাশবোর্ড', 'dashboard', 'ক্যাশ', 'ব্যাংক', 'লাভ', 'হিসাব'],
  },
  {
    id: 'daily_khata',
    number: '০২',
    title: 'প্রতিদিন খাতা (এক পেজেই দৈনিক জমা ও খরচ)',
    subtitle: 'ড্যাশবোর্ডের ঠিক পরের ট্যাব — মোবাইল ও পিসি থেকে দৈনিক সব লেনদেন এন্ট্রির মূল জায়গা।',
    category: 'daily',
    targetTab: 'daily_khata',
    targetLabel: 'প্রতিদিন খাতা খুলুন',
    audience: 'সকল অনুমোদিত এডমিন ও ম্যানেজার',
    icon: <NotebookPen className="w-4 h-4 text-emerald-700" />,
    steps: [
      'ওপরের তারিখ সিলেক্ট করে বাম পাশে "কালেকশন (জমা)" এবং ডান পাশে "দৈনিক খরচ" আলাদাভাবে এন্ট্রি করুন।',
      'কালেকশন ৪ ধরনের: (১) মার্কেট বাকি আদায় — কাস্টমার সিলেক্ট করলে তার পূর্বের ও আদায়-পরবর্তী নতুন বকেয়া তাৎক্ষণিক দেখাবে; (২) নতুন বাকি বিল/বকেয়া; (৩) মেকিং পার্টি জমা; (৪) হাওলাদ / নগদ জমা।',
      'ডান পাশে খরচ খাতে ওয়ার্কশপ, CNC কাজ, শেপায়ার্ড, ডাইশ/মেশিন, লাইসেন্স/টিন/ভ্যাট, IDLC/BRAC ব্যাংক কিস্তি, ভ্যান ড্রাইভার অগ্রিম/বিল, স্টাফ বেতন/অগ্রিম, কাঁচামাল, পাওনাদার তাগাদা, লোড/আনলোড ও অন্যান্য সব খাত এক পেজেই পাওয়া যাবে।',
      'কাস্টম অটো-সেভ মেমোরি: ওয়ার্কশপ, CNC, শেপায়ার্ড, কাঁচামাল বা লাইসেন্স খাতে একবার নতুন নাম লিখে সেভ করলে সেটি বাটন হিসেবে স্থায়ীভাবে সেভ হয়ে যায়। পরের বার এক ট্যাপেই নাম সিলেক্ট করা যাবে; ভুল হলে নামের পাশের (×) চেপে মুছে ফেলতে পারবেন।',
    ],
    tip: 'প্রতিদিন খাতা থেকে ভ্যান ড্রাইভারের অগ্রিম বা বিল এন্ট্রি করলে তা স্বয়ংক্রিয়ভাবে ভ্যান চালকের প্রোফাইল ও স্টাফ পোর্টালেও চলে যায়।',
    keywords: ['প্রতিদিন খাতা', 'daily', 'কালেকশন', 'খরচ', 'বাকি আদায়', 'হাওলাদ', 'অটো সেভ', 'কাস্টম'],
  },
  {
    id: 'pos',
    number: '০৩',
    title: 'অর্ডার, ডেলিভারি চালান ও অনলাইন স্টোরফ্রন্ট',
    subtitle: 'পাইকারি ও খুচরা চালান কাটা, আংশিক/বাকি পেমেন্ট এবং অনলাইন অর্ডার ম্যানেজমেন্ট।',
    category: 'operations',
    targetTab: 'pos',
    targetLabel: 'অর্ডার ও চালান দেখুন',
    audience: 'অ্যাডমিন, ম্যানেজার ও স্টাফ',
    icon: <ShoppingCart className="w-4 h-4 text-blue-800" />,
    steps: [
      'নতুন চালান তৈরি করতে কাস্টমারের নাম/মোবাইল লিখুন (পুরোনো কাস্টমার হলে তালিকা থেকে সিলেক্ট করুন) এবং প্রোডাক্ট ও পরিমাণ যোগ করুন।',
      'মোট বিল থেকে ক্যাশ/ব্যাংক/bKash/Nagad-এ যত টাকা জমা হয়েছে তা লিখলে বাকি টাকা স্বয়ংক্রিয়ভাবে কাস্টমারের বাকি খাতায় যোগ হবে।',
      'যেকোনো চালান সেভ করার পর সাথে সাথে প্রিন্ট বা PDF ভাউচার বের করে হোয়াটসঅ্যাপে পাঠানো যায়।',
      'পাবলিক স্টোরফ্রন্ট থেকে কাস্টমাররা অর্ডার করলে সেগুলো এখানে পেন্ডিং তালিকায় আসে — যাচাই করে কনফার্ম বা ডেলিভারি স্ট্যাটাস আপডেট করুন।',
    ],
    tip: 'হোয়াটসঅ্যাপ কমিউনিকেশনের জন্য অফিসিয়াল ম্যানেজার নম্বর (01732749302) সেট করা আছে; সেটিংস থেকে প্রয়োজনে পরিবর্তন করা যায়।',
    keywords: ['অর্ডার', 'চালান', 'pos', 'বিক্রি', 'invoice', 'স্টোরফ্রন্ট', 'ভাউচার'],
  },
  {
    id: 'production',
    number: '০৪',
    title: 'প্রোডাকশন (৩ মেশিন), মেকিং অর্ডার ও রিটার্ন/ড্যামেজ',
    subtitle: 'কারখানায় প্রতিদিনের উৎপাদন এন্ট্রি, বাইরের মেকিং কাজ এবং ফেরত আসা মালের হিসাব।',
    category: 'operations',
    targetTab: 'production',
    targetLabel: 'প্রোডাকশন ট্যাবে যান',
    audience: 'সুপার অ্যাডমিন, বস ও ম্যানেজার',
    icon: <Cog className="w-4 h-4 text-indigo-700" />,
    steps: [
      'দৈনিক প্রোডাকশন: ৩টি মেশিনের প্রতিটিতে কোন প্রোডাক্ট কত পিস তৈরি হলো এবং অপারেটর কে ছিলেন তা এন্ট্রি করলে ইনভেন্টরি স্টক অটোমেটিক বেড়ে যাবে।',
      'মেকিং অর্ডার: বাইরে বা পার্টিকে দিয়ে ডাইস/মেশিনের কাজ বা অর্ডার করালে মোট বিল, জমা ও বকেয়া আলাদাভাবে ট্র্যাক করা যাবে।',
      'রিটার্ন ও ড্যামেজ: মার্কেট থেকে ড্যামেজ বা ফেরত আসা মাল এন্ট্রি করলে হিসাব ও স্টকের ওপর সঠিক প্রভাব পড়বে।',
    ],
    tip: 'মাস শেষে উৎপাদন রিপোর্ট দেখতে চাইলে বিস্তারিত রিপোর্ট ট্যাবে মেশিন-ভিত্তিক ও পণ্য-ভিত্তিক হিসাব পাবেন।',
    keywords: ['প্রোডাকশন', 'মেশিন', 'মেকিং', 'রিটার্ন', 'ড্যামেজ', 'উৎপাদন'],
  },
  {
    id: 'inventory',
    number: '০৫',
    title: 'ইনভেন্টরি ও রেডি স্টক ম্যানেজমেন্ট',
    subtitle: 'সকল প্রোডাক্টের বর্তমান মজুদ (পিস), পাইকারি/খুচরা রেট, ফটো ও লো-স্টক অ্যালার্ট।',
    category: 'operations',
    targetTab: 'inventory',
    targetLabel: 'ইনভেন্টরি দেখুন',
    audience: 'সকল ERP ইউজার',
    icon: <Boxes className="w-4 h-4 text-amber-700" />,
    steps: [
      'প্রতিটি আইটেমের বর্তমান স্টক পিস, ক্রয়/উৎপাদন খরচ এবং বিক্রয় মূল্য এখান থেকে দেখা ও আপডেট করা যায়।',
      'নতুন প্রোডাক্ট যোগ করতে "+ নতুন প্রোডাক্ট" বাটনে ক্লিক করে নাম, ক্যাটাগরি, দাম এবং ছবি যুক্ত করুন।',
      'প্রোডাকশন এন্ট্রি হলে স্টক বাড়ে এবং অর্ডার ডেলিভারি/বিক্রি হলে স্টক স্বয়ংক্রিয়ভাবে কমে যায়।',
    ],
    tip: '১ ডিসেম্বরের আগে ফ্যাক্টরি রিসেট দিলে সব পণ্যের স্টক 0 পিস হয়ে যাবে; এরপর বাস্তব ফিজিক্যাল স্টক অনুযায়ী প্রোডাকশন বা স্টক অ্যাডজাস্টমেন্ট দিয়ে শুরু করুন।',
    keywords: ['ইনভেন্টরি', 'স্টক', 'প্রোডাক্ট', 'মজুদ', 'দাম', 'inventory'],
  },
  {
    id: 'baki',
    number: '০৬',
    title: 'মার্কেট বাকি খাতা (কাস্টমার বকেয়া ও আদায়)',
    subtitle: 'কোন পার্টির কাছে কত টাকা পাওনা, আগের বাকি বনাম নতুন বিল ও আদায়ের পূর্ণাঙ্গ লেজার।',
    category: 'finance',
    targetTab: 'baki',
    targetLabel: 'বাকি খাতা খুলুন',
    audience: 'সুপার অ্যাডমিন, বস ও ম্যানেজার',
    icon: <BookOpen className="w-4 h-4 text-rose-700" />,
    steps: [
      'নতুন কাস্টমার বা পুরোনো কাস্টমারের নামে বাকি বিল যোগ করা এবং আদায়কৃত টাকা (ক্যাশ/ব্যাংক/MFS) রেকর্ড করা যায়।',
      '"প্রতিদিন খাতা" থেকে যেকোনো কাস্টমারের নাম সিলেক্ট করে বাকি আদায় বা নতুন বাকি এন্ট্রি করলেও তা এই বাকি খাতায় সরাসরি যুক্ত হয়।',
      'প্রতিটি কাস্টমারের কার্ডে তার মোট বিক্রি, মোট আদায় এবং বর্তমান নিট বকেয়া দেখা যায়।',
    ],
    tip: 'কাস্টমারের সাথে হিসাব মিলিয়ে নেওয়ার জন্য প্রতিটি কাস্টমারের লেজার PDF বা প্রিন্ট করে দেওয়া যায়।',
    keywords: ['বাকি খাতা', 'বকেয়া', 'কাস্টমার', 'আদায়', 'পাওনা', 'baki'],
  },
  {
    id: 'staff',
    number: '০৭',
    title: 'স্টাফ বেতন, নাস্তা বিল, ভাউচার ও স্টাফ পোর্টাল (/staff)',
    subtitle: 'বেতন, ওভারটাইম, অগ্রিম, মাসিক নাস্তা ও কাস্টম/ব্ল্যাংক ভাউচার + কর্মচারীদের নিজস্ব মোবাইল লগইন।',
    category: 'people',
    targetTab: 'staff',
    targetLabel: 'স্টাফ ও বেতন ট্যাব',
    staffPortalLink: '/staff',
    audience: 'ম্যানেজার/সুপার অ্যাডমিন + স্টাফ ও ভ্যান চালক',
    icon: <Users className="w-4 h-4 text-teal-700" />,
    steps: [
      'প্রতিটি স্টাফের মাসিক বেতন, ওভারটাইম (ঘণ্টা/টাকা), অগ্রিম (Advance), বোনাস এবং মাসিক নাস্তার বিল এখানে এন্ট্রি করা যায়। কোনো এন্ট্রিতে ভুল হলে সরাসরি ডিলিট/রিমুভ করার বাটনও রয়েছে।',
      'প্রতিটি স্টাফ বা ভ্যান ড্রাইভারের নামের পাশে "লগইন সেট করুন (চাবি আইকন)" দিয়ে একটি সহজ User ID ও Password বানিয়ে দিন।',
      'কর্মচারীরা নিজের মোবাইল ব্রাউজারে "/staff" (অথবা "/স্টাফ") ঠিকানায় গিয়ে সেই আইডি-পাসওয়ার্ড দিয়ে লগইন করলে নিজেদের মাস ও বছর ভিত্তিক বেতন, ভাতা, বোনাস, অগ্রিম ও ডেলিভারি হিসাব দেখতে পারবে।',
      'PDF রিপোর্ট বা প্রিন্ট ভাউচারে কোম্পানির লোগো এবং স্টাফের ছবি সুন্দরভাবে প্রদর্শিত হয়। এছাড়া খালি/কাস্টম ব্ল্যাংক ভাউচারও প্রিন্ট করা যায়।',
    ],
    tip: 'সপ্তাহ বা মাসের মাঝে স্টাফ/ভ্যান চালক অগ্রিম নিলে মোট পাওনা থেকে অগ্রিম মাইনাস করে আসল দেয় টাকা হিসাব হয়।',
    keywords: ['স্টাফ', 'বেতন', 'নাস্তা', 'বোনাস', 'ওভারটাইম', 'ভাউচার', 'লগইন', 'staff', 'ছবি', 'pdf'],
  },
  {
    id: 'factory',
    number: '০৮',
    title: 'কারখানা ব্যয়, ওয়ার্কশপ, CNC, শেপায়ার্ড, ভ্যান ও ব্যাংক লোন',
    subtitle: 'ভ্যান ড্রাইভারের আইটেম রেট ও অগ্রিম সমন্বয়, আলাদা ওয়ার্কশপ/CNC/শেপায়ার্ড, IDLC/BRAC কিস্তি এবং লাইসেন্স/TIN/VAT।',
    category: 'finance',
    targetTab: 'factory',
    targetLabel: 'কারখানা ও ব্যয় ট্যাব',
    audience: 'সুপার অ্যাডমিন, বস ও ম্যানেজার',
    icon: <Factory className="w-4 h-4 text-slate-800" />,
    steps: [
      'ওয়ার্কশপ (কাস্টম): একাধিক ওয়ার্কশপের কাজ সরাসরি কাস্টম নামে এন্ট্রি করা যায়; একবার টাইপ করলে নাম অটো-সেভ হয়ে যায়।',
      'ডাইশ, CNC ও শেপায়ার্ড আলাদা: এখানে ৩টি আলাদা বাটন রয়েছে — "CNC কাস্টম", "শেপায়ার্ড আলাদা" এবং "ডাইশ ও মেশিন"। প্রতিটির নিজস্ব অটো-সেভ নাম সংরক্ষিত থাকে।',
      'ভ্যান ড্রাইভার হিসাব: ডাবল, সিঙ্গেল, ৭" এবং ৪" ট্রে-এর আলাদা রেট অনুযায়ী পিস এন্ট্রি করলে মোট আয় হিসাব হয়। সপ্তাহের মাঝে অগ্রিম (যেমন: ৳৫০০) নিলে মোট আয় (যেমন: ৳৬৭৫) থেকে অগ্রিম বাদ দিয়ে নিট প্রাপ্য (৳১৭৫) দেখায় এবং পেমেন্ট ক্লিয়ার করলে ব্যালেন্স ৳০ হয়ে যায়। ভ্যান চালক নিজের পোর্টালেও সাথে সাথে আপডেট দেখতে পায়।',
      'ব্যাংক কিস্তি লোন (IDLC ও BRAC): অফিসিয়াল দুটি লোনের জন্য মোট কয়টি কিস্তি গেছে, কয়টা কিস্তি বাকি (সরাসরি এডিটযোগ্য) এবং কিস্তি জমার তারিখ ট্র্যাক ও পেমেন্ট করা যায়।',
      'লাইসেন্স, ইয়ারলি টিন (TIN) রিটার্ন ও মাসিক ভ্যাট: ট্রেড লাইসেন্সের বাৎসরিক রিনিউ ফি, ইয়ারলি TIN রিটার্ন এবং প্রতি মাসের কাস্টম ভ্যাট তারিখসহ রেকর্ড রাখা যায়।',
    ],
    tip: 'সব ভ্যান ডেলিভারি ও লোন কিস্তি পেমেন্ট সাথে সাথেই দৈনিক ক্যাশ/ব্যাংক ব্যালেন্সের সাথে সমন্বয় হয়।',
    keywords: ['ওয়ার্কশপ', 'cnc', 'শেপায়ার্ড', 'ডাইশ', 'ভ্যান', 'ড্রাইভার', 'অগ্রিম', 'লোন', 'idlc', 'brac', 'কিস্তি', 'লাইসেন্স', 'টিন', 'ভ্যাট'],
  },
  {
    id: 'accounting',
    number: '০৯',
    title: 'বিস্তারিত রিপোর্ট, ক্যাশ/ব্যাংক খাতা ও ডিলিট রিকভারি',
    subtitle: 'মাসিক/দৈনিক লাভ-ক্ষতি, আয়-ব্যয় স্টেটমেন্ট এবং ভুলবশত ডিলিট হওয়া ডাটা পুনরুদ্ধার (Recycle Bin)।',
    category: 'finance',
    targetTab: 'accounting',
    targetLabel: 'রিপোর্ট ও রিকভারি দেখুন',
    audience: 'সুপার অ্যাডমিন, বস ও অনুমোদিত ম্যানেজার',
    icon: <FileSpreadsheet className="w-4 h-4 text-blue-900" />,
    steps: [
      'এখান থেকে নির্দিষ্ট তারিখ বা মাসের মোট বিক্রি, বাকি আদায়, মেকিং ও হাওলাদ জমা বনাম কারখানা খরচ, কাঁচামাল, স্টাফ বেতন ও ব্যাংক কিস্তির বিস্তারিত রিপোর্ট প্রিন্ট/এক্সপোর্ট করা যায়।',
      'ম্যানেজার বা অ্যাডমিন কোনো এন্ট্রি ডিলিট করলে তা সাথে সাথে মুছে না গিয়ে "ডিলিট রিকভারি / অডিট লগ"-এ জমা থাকে, যাতে সুপার অ্যাডমিন বা অনুমতিপ্রাপ্ত ইউজার তা যাচাই করে রিস্টোর করতে পারেন।',
    ],
    tip: 'রিপোর্ট সেকশনে এখন আর কোনো "রনি / মালিক জমা" হিসাব রাখা হয়নি — শুধুমাত্র প্রকৃত ব্যবসা, কালেকশন ও হাওলাদ লেনদেন দেখানো হয়।',
    keywords: ['রিপোর্ট', 'লাভ ক্ষতি', 'রিকভারি', 'ডিলিট', 'অডিট', 'রিসাইকেল', 'accounting'],
  },
  {
    id: 'settings',
    number: '১০',
    title: 'ইউজার এক্সেস, পূর্বের হিসাব, Supabase সিঙ্ক ও ফ্যাক্টরি রিসেট',
    subtitle: 'নতুন ইউজার তৈরি/বাতিল, ১ ডিসেম্বর লাইভ শুরুর ফ্যাক্টরি রিসেট এবং ক্লাউড ডাটাবেজ হেলথ চেক।',
    category: 'security',
    targetTab: 'settings',
    targetLabel: 'সেটিংস ও ফ্যাক্টরি রিসেটে যান',
    audience: 'সুপার অ্যাডমিন (burhanuddinrony@gmail.com)',
    icon: <Settings className="w-4 h-4 text-rose-700" />,
    steps: [
      'টিম এক্সেস ও পারমিশন: নতুন ম্যানেজার, বস বা স্টাফ ইউজার তৈরি করা, পাসওয়ার্ড পরিবর্তন করা, কোন ইউজার কী দেখতে পারবে তা ঠিক করা বা প্রয়োজনে এক্সেস বন্ধ/ডিলিট করা যায়।',
      'পূর্বের হিসাব (Opening Balance): "প্রতিষ্ঠান, পূর্বের হিসাব ও কুপন" ট্যাব থেকে সফটওয়্যার শুরুর দিনের পূর্বের ক্যাশ, ব্যাংক ব্যালেন্স, পূর্বের মার্কেট বাকি ও সাপ্লায়ার দেনা সেট করা যায়।',
      'হাই-সিকিউরিটি ফ্যাক্টরি রিসেট (সুপার অ্যাডমিন এক্সক্লুসিভ): ১ ডিসেম্বর অফিসিয়াল হিসাব শুরু করার আগে সব পুরোনো ও টেস্ট ডাটা মুছতে টিম ট্যাবের ডান পাশের লাল বক্সে ক্লিক করে "RESET" লিখে কনফার্ম করুন। এতে ব্রাউজার ও Supabase থেকে সব টেস্ট ডাটা চিরতরে শূন্য (০) হবে এবং অটোমেটিক আর ফিরে আসবে না।',
      'ফ্যাক্টরি রিসেট করলেও প্রোডাক্ট ক্যাটালগ, স্টাফ ও ৩ জন ভ্যান ড্রাইভারের লগইন/প্রোফাইল, IDLC ও BRAC লোন অ্যাকাউন্ট এবং অটো-সেভ কাস্টম নাম নিরাপদ থাকবে।',
    ],
    tip: 'ম্যানেজার বা স্টাফ অ্যাকাউন্ট দিয়ে কখনোই ফ্যাক্টরি রিসেট করা যায় না — নিরাপত্তার জন্য এটি শুধুমাত্র সুপার অ্যাডমিনের জন্য সংরক্ষিত।',
    keywords: ['সেটিংস', 'ফ্যাক্টরি রিসেট', 'reset', 'রিসেট', 'এক্সেস', 'পারমিশন', 'supabase', 'opening', 'ডিসেম্বর'],
  },
];

const CATEGORY_OPTIONS: Array<{ id: GuideCategory; label: string }> = [
  { id: 'all', label: 'সব বিষয়' },
  { id: 'daily', label: 'দৈনিক খাতা ও ড্যাশবোর্ড' },
  { id: 'operations', label: 'অর্ডার, প্রোডাকশন ও স্টক' },
  { id: 'people', label: 'স্টাফ ও ভ্যান পোর্টাল' },
  { id: 'finance', label: 'ব্যয়, লোন, বাকি ও রিপোর্ট' },
  { id: 'security', label: 'ফ্যাক্টরি রিসেট ও সেটিংস' },
];

export const ReadMeGuideTab: React.FC<ReadMeGuideTabProps> = ({
  role,
  canAccessSettings,
  onNavigateTab,
}) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<GuideCategory>('all');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    overview: true,
    daily_khata: true,
    factory: true,
    settings: true,
  });

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GUIDE_SECTIONS.filter((sec) => {
      if (category !== 'all' && sec.category !== category) return false;
      if (!q) return true;
      const haystack = [
        sec.number,
        sec.title,
        sec.subtitle,
        sec.audience,
        sec.tip,
        ...sec.steps,
        ...sec.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [search, category]);

  const toggleSection = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    for (const s of GUIDE_SECTIONS) next[s.id] = true;
    setOpenIds(next);
  };

  const collapseAll = () => {
    setOpenIds({});
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-900 text-[11px] font-bold">
              <HelpCircle className="w-3.5 h-3.5" />
              মেগাল এক্সেসরিজ ERP — রিড মি ও পূর্ণাঙ্গ ব্যবহার গাইড
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              সফটওয়্যার পরিচালনার সহজ নির্দেশিকা (Read Me)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              ড্যাশবোর্ড, প্রতিদিন খাতা, কাস্টম ওয়ার্কশপ/CNC/শেপায়ার্ড, ব্যাংক কিস্তি, ভ্যান ড্রাইভারের হিসাব, স্টাফ পোর্টাল এবং ১ ডিসেম্বর লাইভ শুরুর ফ্যাক্টরি রিসেট — সব নিয়ম এখানে ধাপে ধাপে গুছিয়ে দেওয়া আছে।
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={expandAll}
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              সব খুলুন
            </button>
            <button
              type="button"
              onClick={collapseAll}
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              সব গুটিয়ে রাখুন
            </button>
          </div>
        </div>

        {/* Search & Category Filter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="বিষয় খুঁজুন (যেমন: প্রতিদিন খাতা, ভ্যান, কিস্তি, CNC, রিসেট)..."
              className="w-full h-10 pl-9 pr-3 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>
          <div className="lg:col-span-7 flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {CATEGORY_OPTIONS.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`h-9 px-3 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                    active
                      ? 'bg-blue-950 text-white border-blue-950'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dec 1 Go-Live Quick 4-Step Checklist & Role Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <h2 className="text-sm font-bold text-slate-900">
              ১ ডিসেম্বর অফিসিয়াল হিসাব শুরুর ৪ ধাপের চেকলিস্ট
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <span className="font-bold text-rose-800 block">ধাপ ১ · ফ্যাক্টরি রিসেট (সুপার অ্যাডমিন)</span>
              <p className="text-slate-600 leading-relaxed">
                পুরোনো/টেস্ট ডাটা থাকলে <span className="font-semibold">সেটিংস &gt; ফ্যাক্টরি রিসেট</span> থেকে <span className="font-mono font-bold">RESET</span> লিখে সব শূন্য (০) করে নিন।
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <span className="font-bold text-blue-900 block">ধাপ ২ · পূর্বের হিসাব (Opening)</span>
              <p className="text-slate-600 leading-relaxed">
                সেটিংস থেকে ১ ডিসেম্বরের শুরুর ক্যাশ, ব্যাংক ব্যালেন্স, পূর্বের মার্কেট বাকি ও সাপ্লায়ার দেনা সেভ করুন।
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <span className="font-bold text-indigo-900 block">ধাপ ৩ · IDLC/BRAC লোন ও রেডি স্টক</span>
              <p className="text-slate-600 leading-relaxed">
                কারখানা ট্যাবে IDLC ও BRAC লোনের বাকি কিস্তির সংখ্যা এবং ইনভেন্টরিতে বর্তমান রেডি স্টক বসিয়ে নিন।
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <span className="font-bold text-emerald-800 block">ধাপ ৪ · প্রতিদিন খাতায় দৈনিক এন্ট্রি</span>
              <p className="text-slate-600 leading-relaxed">
                ১ ডিসেম্বর থেকে প্রতিদিন সকাল-সন্ধ্যা <span className="font-semibold">প্রতিদিন খাতা</span> ট্যাবে সব জমা ও খরচ লিখুন।
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-900" />
            <h2 className="text-sm font-bold text-slate-900">
              পোর্টাল এক্সেস ও মোবাইল ব্যবহার নিয়ম
            </h2>
          </div>
          <div className="space-y-2 text-xs text-slate-600">
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
              <span className="font-bold text-slate-900 block">১. সুপার অ্যাডমিন (Owner)</span>
              <p className="mt-0.5">
                সব মডিউল, ইউজার তৈরি/বাতিল, ফ্যাক্টরি রিসেট, ডিলিট রিকভারি এবং লাভ-ক্ষতির পূর্ণ নিয়ন্ত্রণ।
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70">
              <span className="font-bold text-slate-900 block">২. বস (Boss) ও ম্যানেজার (Manager)</span>
              <p className="mt-0.5">
                দৈনিক খাতা, চালান, প্রোডাকশন, বাকি খাতা, স্টাফ বেতন, ভ্যান হিসাব, ব্যয় ও পূর্ণ রিপোর্ট পরিচালনা। (আপনার বর্তমান রোল:{' '}
                <span className="font-bold text-blue-900">
                  {role === 'super_admin' ? 'সুপার অ্যাডমিন' : role === 'manager' ? 'ম্যানেজার/বস' : 'স্টাফ'}
                </span>
                )
              </p>
            </div>
            <div className="p-2.5 rounded-lg border border-blue-200 bg-blue-50/60 flex items-start gap-2">
              <Smartphone className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-blue-950 block">৩. স্টাফ ও ভ্যান চালক পোর্টাল (/staff)</span>
                <p className="mt-0.5 text-slate-700">
                  স্টাফ ও ভ্যান ড্রাইভাররা মোবাইলে <span className="font-mono font-semibold">/staff</span> বা <span className="font-mono font-semibold">/স্টাফ</span> লিংকে গিয়ে নিজেদের মাসিক/বাৎসরিক বেতন, অগ্রিম, বোনাস ও ডেলিভারি আয় দেখতে পারবে।
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Accordion Guide Modules */}
      <div className="space-y-3">
        {filteredSections.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
            আপনার খোঁজা শব্দটির সাথে মিলে এমন কোনো গাইড পাওয়া যায়নি। সার্চ বক্স খালি করে আবার দেখুন।
          </div>
        ) : (
          filteredSections.map((sec) => {
            const isOpen = search.trim().length > 0 ? true : Boolean(openIds[sec.id]);
            const canOpenTarget =
              sec.targetTab && (sec.targetTab !== 'settings' || canAccessSettings);

            return (
              <div
                key={sec.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(sec.id)}
                  className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 mt-0.5">
                      {sec.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                          {sec.number}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">{sec.title}</h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{sec.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="hidden md:inline-block text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded">
                      {sec.audience}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 sm:px-5 pb-5 pt-2 border-t border-slate-100 space-y-3 text-xs">
                    <div className="md:hidden text-[11px] font-medium text-slate-600">
                      ব্যবহারকারী: {sec.audience}
                    </div>
                    <ul className="space-y-2 text-slate-700 leading-relaxed">
                      {sec.steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono font-bold text-blue-900 shrink-0 mt-0.5">
                            •
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-amber-950 leading-relaxed">
                      <span className="font-bold">টিপস: </span>
                      {sec.tip}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {canOpenTarget && sec.targetTab && (
                        <button
                          type="button"
                          onClick={() => onNavigateTab(sec.targetTab!)}
                          className="h-9 px-3.5 rounded-lg bg-blue-950 hover:bg-blue-900 text-white font-semibold inline-flex items-center gap-1.5"
                        >
                          <span>{sec.targetLabel ?? 'এই সেকশনে যান'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {sec.staffPortalLink && (
                        <a
                          href={sec.staffPortalLink}
                          className="h-9 px-3.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 font-semibold inline-flex items-center gap-1.5"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>স্টাফ ও ড্রাইভার পোর্টাল (/staff)</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer Note */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <Landmark className="w-4 h-4 text-slate-700 shrink-0" />
          <span>
            সকল ডাটা স্বয়ংক্রিয়ভাবে ব্রাউজার ও Supabase ক্লাউডে সংরক্ষিত হয় — মোবাইল ও কম্পিউটার উভয় জায়গায় একই হিসাব দেখাবে।
          </span>
        </div>
        <span className="font-semibold text-slate-800">Megal Accessories ERP Guide</span>
      </div>
    </div>
  );
};
