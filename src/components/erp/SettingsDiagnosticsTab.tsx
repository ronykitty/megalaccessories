import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Database,
  Lock,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { SUPABASE_COMPLETE_SQL } from '../../data/supabaseSql';
import {
  hasEnvSupabaseConfig,
  runSupabaseDiagnostics,
  type TableHealthResult,
} from '../../lib/supabase';
import type { TeamAccessMember, UserPermissions, UserRole } from '../../types';
import { toEnDigits } from '../../utils/format';
import { ConfirmModal } from './ConfirmModal';

const DEFAULT_PERMS_BY_ROLE: Record<UserRole, UserPermissions> = {
  super_admin: {
    canDelete: true,
    canViewReports: true,
    canManageSettings: true,
    canRestoreDeleted: true,
    canManageUsers: true,
  },
  manager: {
    canDelete: true,
    canViewReports: true,
    canManageSettings: false,
    canRestoreDeleted: false,
    canManageUsers: false,
  },
  staff: {
    canDelete: false,
    canViewReports: false,
    canManageSettings: false,
    canRestoreDeleted: false,
    canManageUsers: false,
  },
};

export const SettingsDiagnosticsTab: React.FC = () => {
  const {
    settings,
    coupons,
    authUser,
    authToken,
    supabaseStatus,
    updateSettings,
    addCoupon,
    toggleCoupon,
    pushCatalogToSupabase,
    syncAllDataToSupabase,
    pullAllDataFromSupabase,
    factoryResetAllData,
  } = useStore();

  const isSuperAdmin = authUser?.role === 'super_admin';

  const [subTab, setSubTab] = useState<'team' | 'general' | 'supabase'>('team');
  const [form, setForm] = useState(settings);
  const [savedMsg, setSavedMsg] = useState('');

  // Confirmation Modal & High-Security Factory Reset
  const [confirmAction, setConfirmAction] = useState<{
    kind: 'delete_account';
    email: string;
    name: string;
  } | null>(null);
  const [factoryResetModalOpen, setFactoryResetModalOpen] = useState(false);
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Coupon form
  const [cpnCode, setCpnCode] = useState('');
  const [cpnType, setCpnType] = useState<'percent' | 'flat'>('percent');
  const [cpnVal, setCpnVal] = useState('5');
  const [cpnMin, setCpnMin] = useState('2000');

  // Team Access Management (burhanuddinrony@gmail.com only)
  const [accounts, setAccounts] = useState<Array<TeamAccessMember & { hasPasscode?: boolean }>>([]);
  const [accEmail, setAccEmail] = useState('atiqurrahman1913@gmail.com');
  const [accName, setAccName] = useState('Atiqur Rahman');
  const [accRole, setAccRole] = useState<UserRole>('manager');
  const [accPass, setAccPass] = useState('');
  const [accActive, setAccActive] = useState(true);
  const [accPerms, setAccPerms] = useState<UserPermissions>(DEFAULT_PERMS_BY_ROLE.manager);
  const [accMsg, setAccMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Supabase Setup & Diagnostics
  const [sqlCopied, setSqlCopied] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [healthResults, setHealthResults] = useState<TableHealthResult[] | null>(null);
  const [healthStatusMsg, setHealthStatusMsg] = useState('');
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    if (!authToken) return;
    fetch('/api/auth/accounts', {
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
    })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.accounts)) setAccounts(d.accounts);
      })
      .catch(() => {});
  }, [authToken]);

  const handleSaveGeneral = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    setSavedMsg('কোম্পানি, যোগাযোগ ও পূর্বের হিসাব সেটিংস সেভ করা হয়েছে।');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const resetNewUserForm = () => {
    setAccEmail('');
    setAccName('');
    setAccRole('staff');
    setAccPass('');
    setAccActive(true);
    setAccPerms(DEFAULT_PERMS_BY_ROLE.staff);
    setAccMsg(null);
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccMsg(null);
    try {
      const res = await fetch('/api/auth/manage-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken ?? ''}`,
        },
        body: JSON.stringify({
          email: accEmail.trim(),
          name: accName.trim(),
          role: accRole,
          passcode: accPass.trim() || undefined,
          active: accActive,
          permissions: accPerms,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (Array.isArray(data.accounts)) setAccounts(data.accounts);
        setAccPass('');
        setAccMsg({
          ok: true,
          text: `${accEmail.trim()} অ্যাকাউন্ট ও পারমিশন সফলভাবে সেভ/আপডেট হয়েছে।`,
        });
      } else {
        setAccMsg({ ok: false, text: data.error ?? 'আপডেট করা যায়নি।' });
      }
    } catch {
      setAccMsg({ ok: false, text: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি।' });
    }
  };

  const handleToggleAccountActive = async (target: TeamAccessMember) => {
    setAccMsg(null);
    const nextActive = !target.active;
    try {
      const res = await fetch('/api/auth/manage-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken ?? ''}`,
        },
        body: JSON.stringify({
          email: target.email,
          name: target.name,
          role: target.role,
          active: nextActive,
          permissions: target.permissions,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (Array.isArray(data.accounts)) setAccounts(data.accounts);
        setAccMsg({
          ok: true,
          text: nextActive
            ? `${target.email}-এর এক্সেস পুনরায় চালু করা হয়েছে।`
            : `${target.email}-এর এক্সেস বাতিল/বন্ধ করা হয়েছে।`,
        });
      } else {
        setAccMsg({ ok: false, text: data.error ?? 'পরিবর্তন করা যায়নি।' });
      }
    } catch {
      setAccMsg({ ok: false, text: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি।' });
    }
  };

  const handleDeleteAccount = async (email: string) => {
    setAccMsg(null);
    try {
      const res = await fetch('/api/auth/manage-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken ?? ''}`,
        },
        body: JSON.stringify({
          action: 'delete',
          email,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (Array.isArray(data.accounts)) setAccounts(data.accounts);
        if (accEmail.trim().toLowerCase() === email.toLowerCase()) {
          resetNewUserForm();
        }
        setAccMsg({ ok: true, text: `${email}-এর এক্সেস তালিকা থেকে স্থায়ীভাবে বাতিল করা হয়েছে।` });
      } else {
        setAccMsg({ ok: false, text: data.error ?? 'মুছে ফেলা যায়নি।' });
      }
    } catch {
      setAccMsg({ ok: false, text: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি।' });
    }
  };

  const handleRunDiagnostics = async () => {
    updateSettings({
      supabaseUrl: form.supabaseUrl.trim(),
      supabaseAnonKey: form.supabaseAnonKey.trim(),
    });
    setCheckingHealth(true);
    setHealthStatusMsg('');
    const result = await runSupabaseDiagnostics(
      form.supabaseUrl.trim(),
      form.supabaseAnonKey.trim()
    );
    setHealthResults(result.tables);
    setHealthStatusMsg(
      result.connected
        ? 'Supabase ডাটাবেজ সংযুক্ত এবং টেবিলসমূহ সক্রিয় রয়েছে!'
        : result.error ?? 'Supabase টেবিলে সংযোগ পাওয়া যায়নি।'
    );
    setCheckingHealth(false);
  };

  const handleSyncCatalog = async () => {
    updateSettings({
      supabaseUrl: form.supabaseUrl.trim(),
      supabaseAnonKey: form.supabaseAnonKey.trim(),
    });
    setSyncingCatalog(true);
    const res = await pushCatalogToSupabase();
    setHealthStatusMsg(res.message);
    setSyncingCatalog(false);
  };

  const handlePushCloudSnapshot = async () => {
    setSyncingCloud(true);
    const res = await syncAllDataToSupabase();
    setHealthStatusMsg(res.message);
    setSyncingCloud(false);
  };

  const handlePullCloudSnapshot = async () => {
    setSyncingCloud(true);
    const res = await pullAllDataFromSupabase();
    setHealthStatusMsg(res.message);
    setSyncingCloud(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          সুপার অ্যাডমিন সেটিংস, ইউজার এক্সেস ও ফ্যাক্টরি রিসেট
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          মূল অ্যাডমিন (burhanuddinrony@gmail.com): ইউজার রোল ও পারমিশন, পূর্বের হিসাব, ফ্যাক্টরি রিসেট এবং Supabase সেটআপ
        </p>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit overflow-x-auto max-w-full">
        <button
          type="button"
          onClick={() => setSubTab('team')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'team' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Shield className="w-3.5 h-3.5 text-blue-900" />
          টিম এক্সেস, পারমিশন ও ফ্যাক্টরি রিসেট
        </button>
        <button
          type="button"
          onClick={() => setSubTab('general')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'general' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          প্রতিষ্ঠান, পূর্বের হিসাব ও কুপন
        </button>
        <button
          type="button"
          onClick={() => setSubTab('supabase')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 whitespace-nowrap ${
            subTab === 'supabase' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
          }`}
        >
          <Database className="w-3.5 h-3.5 text-teal-700" />
          Supabase SQL ও ডায়াগনস্টিকস
        </button>
      </div>

      {subTab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Team User Access & Granular Permissions Management */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
            <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-blue-900" />
                  ইউজার রোল, পাসকোড ও এক্সেস ম্যানেজমেন্ট
                </h2>
                <p className="text-slate-500 mt-0.5">
                  নতুন যেকোনো ইউজার নাম বা ইমেইলে এক্সেস দিন অথবা বিদ্যমান অ্যাকাউন্টের এক্সেস বাতিল/আপডেট করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={resetNewUserForm}
                className="h-8 px-3 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 rounded-lg font-semibold"
              >
                + নতুন ইউজার যোগ করুন
              </button>
            </div>

            {accMsg && (
              <div
                className={`p-3 rounded-lg font-medium border ${
                  accMsg.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {accMsg.text}
              </div>
            )}

            <form onSubmit={handleSaveAccount} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">ইউজার নাম বা ইমেইল</label>
                  <input
                    type="text"
                    required
                    placeholder="boss বা example@gmail.com"
                    value={accEmail}
                    onChange={(e) => setAccEmail(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">নাম</label>
                  <input
                    type="text"
                    required
                    placeholder="ইউজারের পুরো নাম"
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">রোল (Role)</label>
                  <select
                    value={accRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      setAccRole(nextRole);
                      setAccPerms(DEFAULT_PERMS_BY_ROLE[nextRole]);
                    }}
                    className="w-full h-9 px-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="manager">Manager (রিপোর্ট ও অপারেশন)</option>
                    <option value="staff">Staff (POS ও স্টক)</option>
                    <option value="super_admin">Full Admin (সব ক্ষমতা)</option>
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">
                    পাসকোড (কমপক্ষে ৪ অক্ষর)
                  </label>
                  <input
                    type="password"
                    placeholder="নতুন বা পরিবর্তন করলে লিখুন"
                    value={accPass}
                    onChange={(e) => setAccPass(e.target.value)}
                    className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 h-9 px-3 border border-slate-200 rounded-lg w-full cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accActive}
                      onChange={(e) => setAccActive(e.target.checked)}
                    />
                    <span>অ্যাকাউন্ট সক্রিয়</span>
                  </label>
                </div>
              </div>

              {/* Granular Permissions */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <span className="font-bold text-slate-800 block">
                  কাস্টম পারমিশন সেটিংস:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accPerms.canViewReports}
                      onChange={(e) =>
                        setAccPerms({ ...accPerms, canViewReports: e.target.checked })
                      }
                    />
                    <span>রিপোর্ট ও আর্থিক লাভ-ক্ষতি দেখতে পারবে</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accPerms.canDelete}
                      onChange={(e) => setAccPerms({ ...accPerms, canDelete: e.target.checked })}
                    />
                    <span>ডাটা ডিলিট করতে পারবে (আর্কাইভে যাবে)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accPerms.canRestoreDeleted}
                      onChange={(e) =>
                        setAccPerms({ ...accPerms, canRestoreDeleted: e.target.checked })
                      }
                    />
                    <span>ডিলিট হওয়া ডাটা রিস্টোর করতে পারবে</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={accPerms.canManageSettings}
                      onChange={(e) =>
                        setAccPerms({ ...accPerms, canManageSettings: e.target.checked })
                      }
                    />
                    <span>সেটিংস ও পূর্বের হিসাব পরিবর্তন</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={accPerms.canManageUsers}
                      onChange={(e) =>
                        setAccPerms({ ...accPerms, canManageUsers: e.target.checked })
                      }
                    />
                    <span>নতুন ইউজার/স্টাফ পোর্টাল এক্সেস দিতে ও বাতিল করতে পারবে</span>
                  </label>
                </div>
              </div>

              <button
                type="submit"
                className="h-10 px-5 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
              >
                ইউজার সেভ / আপডেট করুন
              </button>
            </form>

            <div className="pt-4 border-t border-slate-200 space-y-2">
              <h3 className="font-bold text-slate-800">বর্তমান অনুমোদিত ইউজার/ইমেইল তালিকা</h3>
              {accounts.map((a) => {
                const isOwner = a.email.toLowerCase() === 'burhanuddinrony@gmail.com';
                return (
                  <div
                    key={a.email}
                    className={`p-3 border rounded-lg flex flex-wrap items-center justify-between gap-2 ${
                      a.active ? 'border-slate-200 bg-white' : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900">{a.name}</span>
                        <span
                          className={`text-[10px] font-bold ${
                            a.active ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {a.active ? '● সক্রিয়' : '● এক্সেস বাতিল'}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">{a.email}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] font-semibold">
                        {a.role}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setAccEmail(a.email);
                          setAccName(a.name);
                          setAccRole(a.role);
                          setAccActive(a.active);
                          setAccPass('');
                          setAccPerms(a.permissions ?? DEFAULT_PERMS_BY_ROLE[a.role]);
                        }}
                        className="px-2.5 py-1 border border-slate-300 rounded-md text-blue-900 hover:bg-slate-50 font-semibold"
                      >
                        এডিট
                      </button>
                      {!isOwner && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleAccountActive(a)}
                            className={`px-2.5 py-1 border rounded-md font-semibold ${
                              a.active
                                ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                                : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                            }`}
                          >
                            {a.active ? 'এক্সেস বন্ধ করুন' : 'চালু করুন'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmAction({
                                kind: 'delete_account',
                                email: a.email,
                                name: a.name,
                              })
                            }
                            className="px-2.5 py-1 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-md font-semibold"
                          >
                            বাতিল/মুছুন
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* High-Security Super-Admin-Only Factory Reset Card */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-white border border-rose-200 rounded-xl p-5 space-y-4 text-xs">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700 shrink-0">
                  {isSuperAdmin ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <Lock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-[10px] font-bold text-rose-800 mb-1.5">
                    SUPER ADMIN EXCLUSIVE
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">
                    ফ্যাক্টরি রিসেট — ১ ডিসেম্বর লাইভ শুরু (Fresh Start)
                  </h2>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    ১ ডিসেম্বর অফিসিয়াল হিসাব শুরু করার আগে সব পুরাতন ও টেস্ট ডাটা স্থায়ীভাবে মুছে সিস্টেমকে একদম শূন্য (0) অবস্থায় আনুন। এটি করলে ব্রাউজার ও Supabase ডাটাবেজ থেকে সব টেস্ট এন্ট্রি চিরতরে মুছে যাবে এবং অটোমেটিক আর ফিরে আসবে না।
                  </p>
                </div>
              </div>

              {isSuperAdmin ? (
                <>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-[11px] text-slate-700">
                    <p className="font-bold text-rose-800">যা স্থায়ীভাবে মুছে শূন্য (০) হবে:</p>
                    <p>
                      • সব অর্ডার, বাকি খাতা, কাস্টমার বকেয়া, মেকিং অর্ডার, প্রোডাকশন, লোড/আনলোড, রিটার্ন, খরচ, ভ্যান ডেলিভারি, স্টাফ বেতন/অগ্রিম লগ, রিসাইকেল বিন ও অডিট লগ।
                    </p>
                    <p>
                      • সব প্রোডাক্টের স্টক (0 পিস) ও ওপেনিং ক্যাশ/ব্যাংক/পূর্বের বাকি (৳0)।
                    </p>
                    <p className="font-bold text-emerald-800 pt-1">যা অক্ষুণ্ণ ও সংরক্ষিত থাকবে:</p>
                    <p>
                      • প্রোডাক্ট ক্যাটালগ, স্টাফ ও ৩ জন ভ্যান ড্রাইভারের প্রোফাইল/লগইন, IDLC ও BRAC লোন অ্যাকাউন্ট এবং অটো-সেভ কাস্টম নাম।
                    </p>
                  </div>

                  {resetFeedback && (
                    <div
                      className={`p-3 border rounded-lg font-semibold ${
                        resetFeedback.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-rose-50 border-rose-200 text-rose-900'
                      }`}
                    >
                      {resetFeedback.text}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={isResetting}
                    onClick={() => {
                      setResetConfirmInput('');
                      setFactoryResetModalOpen(true);
                    }}
                    className="w-full h-10 px-4 bg-rose-700 hover:bg-rose-800 disabled:opacity-60 text-white font-semibold rounded-lg inline-flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    ফ্যাক্টরি রিসেট (সব টেস্ট ডাটা স্থায়ীভাবে মুছুন)
                  </button>
                </>
              ) : (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-950 font-medium leading-relaxed">
                  নিরাপত্তার জন্য ফ্যাক্টরি রিসেট শুধুমাত্র সুপার অ্যাডমিন (
                  <span className="font-mono font-bold">burhanuddinrony@gmail.com</span>)-এর জন্য সংরক্ষিত। ম্যানেজার বা স্টাফ অ্যাকাউন্ট থেকে এটি চালানো যাবে না।
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'general' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveGeneral}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900">
              প্রতিষ্ঠান, যোগাযোগ, পূর্বের হিসাব ও পেমেন্ট সেটিংস
            </h2>
            {savedMsg && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900 font-medium">
                {savedMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-700 block mb-1">কোম্পানির নাম</label>
                <input
                  value={form.shopName}
                  onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">কোম্পানির নাম (বাংলা)</label>
                <input
                  value={form.shopNameBn}
                  onChange={(e) => setForm({ ...form, shopNameBn: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-medium text-slate-700 block mb-1">মোটো (Motto)</label>
                <input
                  value={form.motto}
                  onChange={(e) => setForm({ ...form, motto: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">অফিস / মালিক ফোন</label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  ম্যানেজার ফোন (স্টোরফ্রন্ট অর্ডার ও হেল্পলাইন)
                </label>
                <input
                  value={form.managerPhone}
                  onChange={(e) => setForm({ ...form, managerPhone: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">WhatsApp (880 সহ)</label>
                <input
                  placeholder="8801732749302"
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">গ্লোবাল ছাড় (%)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={form.globalDiscountPercent}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      globalDiscountPercent: Number(toEnDigits(e.target.value)) || 0,
                    })
                  }
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-medium text-slate-700 block mb-1">
                  অফিস ও কারখানার ঠিকানা (চালান ও রিপোর্টে প্রিন্ট হবে)
                </label>
                <input
                  value={form.chawkAddress}
                  onChange={(e) =>
                    setForm({ ...form, chawkAddress: e.target.value, address: e.target.value })
                  }
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* Opening Balances Section */}
            <div className="p-3.5 bg-blue-50/50 border border-blue-200 rounded-xl space-y-2.5">
              <h3 className="font-bold text-blue-950">
                সফটওয়্যার শুরুর পূর্বের হিসাব (Opening Balances)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">পূর্বের ক্যাশ (৳)</label>
                  <input
                    type="number"
                    value={form.openingCashBalance}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        openingCashBalance: Number(toEnDigits(e.target.value)) || 0,
                      })
                    }
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">পূর্বের ব্যাংক (৳)</label>
                  <input
                    type="number"
                    value={form.openingBankBalance}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        openingBankBalance: Number(toEnDigits(e.target.value)) || 0,
                      })
                    }
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">পূর্বের মার্কেট বাকি (৳)</label>
                  <input
                    type="number"
                    value={form.openingPreviousBaki}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        openingPreviousBaki: Number(toEnDigits(e.target.value)) || 0,
                      })
                    }
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-600 block mb-1">পূর্বের সাপ্লায়ার দেনা</label>
                  <input
                    type="number"
                    value={form.openingPreviousSupplierDue}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        openingPreviousSupplierDue: Number(toEnDigits(e.target.value)) || 0,
                      })
                    }
                    className="w-full h-9 px-2.5 border border-slate-300 rounded-lg bg-white font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-medium text-slate-700 block mb-1">bKash নাম্বার</label>
                <input
                  value={form.bkashNumber}
                  onChange={(e) => setForm({ ...form, bkashNumber: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">Nagad নাম্বার</label>
                <input
                  value={form.nagadNumber}
                  onChange={(e) => setForm({ ...form, nagadNumber: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">Rocket নাম্বার</label>
                <input
                  value={form.rocketNumber}
                  onChange={(e) => setForm({ ...form, rocketNumber: e.target.value })}
                  className="w-full h-9 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="h-10 px-5 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg"
            >
              সেটিংস সেভ করুন
            </button>
          </form>

          {/* Coupons */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs h-fit">
            <h2 className="text-sm font-bold text-slate-900">স্টোরফ্রন্ট ও POS কুপন কোড</h2>
            <div className="space-y-2">
              {coupons.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-2.5 border border-slate-200 rounded-lg"
                >
                  <div>
                    <span className="font-mono font-bold text-slate-900">{c.code}</span>
                    <span className="text-slate-500 ml-2">
                      {c.type === 'percent' ? `${c.value}%` : `৳${c.value}`} ছাড় (মিনিমাম ৳
                      {c.minOrderAmount})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCoupon(c.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                      c.active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.active ? 'চালু' : 'বন্ধ'}
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-slate-200">
              <input
                placeholder="CODE"
                value={cpnCode}
                onChange={(e) => setCpnCode(e.target.value)}
                className="h-9 px-2 border border-slate-300 rounded font-mono uppercase"
              />
              <select
                value={cpnType}
                onChange={(e) => setCpnType(e.target.value as 'percent' | 'flat')}
                className="h-9 px-1 border border-slate-300 rounded bg-white"
              >
                <option value="percent">%</option>
                <option value="flat">৳</option>
              </select>
              <input
                type="number"
                value={cpnVal}
                onChange={(e) => setCpnVal(e.target.value)}
                className="h-9 px-2 border border-slate-300 rounded font-mono"
              />
              <button
                type="button"
                onClick={() => {
                  if (!cpnCode.trim()) return;
                  addCoupon({
                    code: cpnCode.trim(),
                    type: cpnType,
                    value: Number(toEnDigits(cpnVal)) || 0,
                    minOrderAmount: Number(toEnDigits(cpnMin)) || 0,
                    active: true,
                  });
                  setCpnCode('');
                }}
                className="h-9 bg-slate-900 text-white rounded font-semibold"
              >
                যোগ
              </button>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>মিনিমাম অর্ডার (৳):</span>
              <input
                type="number"
                value={cpnMin}
                onChange={(e) => setCpnMin(e.target.value)}
                className="w-24 h-7 px-2 border border-slate-200 rounded font-mono"
              />
            </div>
          </div>
        </div>
      )}

      {subTab === 'supabase' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Supabase ডাটাবেজ কানেকশন ও টেবিল হেলথ চেক
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {hasEnvSupabaseConfig()
                    ? 'সিস্টেম এনভায়রনমেন্ট (Secrets) থেকে Supabase URL ও Key স্বয়ংক্রিয়ভাবে যুক্ত রয়েছে।'
                    : 'আপনার Supabase Project URL ও Anon Key দিন এবং SQL Editor-এ নিচের স্কিমা রান করুন।'}
                </p>
                <div className="mt-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                      supabaseStatus === 'connected'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : supabaseStatus === 'tables_missing'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {supabaseStatus === 'connected'
                      ? 'স্ট্যাটাস: Supabase ডাটাবেজ কানেক্টেড'
                      : supabaseStatus === 'tables_missing'
                        ? 'স্ট্যাটাস: প্রজেক্ট কানেক্টেড, তবে নিচের SQL রান করে টেবিল তৈরি করতে হবে'
                        : 'স্ট্যাটাস: কনফিগার চেক করা হচ্ছে'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={checkingHealth}
                  onClick={handleRunDiagnostics}
                  className="h-9 px-3.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingHealth ? 'animate-spin' : ''}`} />
                  টেবিল হেলথ চেক
                </button>
                <button
                  type="button"
                  disabled={syncingCatalog}
                  onClick={handleSyncCatalog}
                  className="h-9 px-3.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg"
                >
                  {syncingCatalog ? 'সিঙ্ক হচ্ছে...' : 'ক্যাটালগ Supabase-এ পাঠান'}
                </button>
                <button
                  type="button"
                  disabled={syncingCloud}
                  onClick={handlePushCloudSnapshot}
                  className="h-9 px-3.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg"
                >
                  {syncingCloud ? 'সিঙ্ক হচ্ছে...' : 'ক্লাউডে ব্যাকআপ সিঙ্ক'}
                </button>
                <button
                  type="button"
                  disabled={syncingCloud}
                  onClick={handlePullCloudSnapshot}
                  className="h-9 px-3.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg"
                >
                  ক্লাউড থেকে লোড
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Supabase Project URL {hasEnvSupabaseConfig() ? '(Secrets-এ সেট করা আছে)' : ''}
                </label>
                <input
                  type="url"
                  placeholder={
                    hasEnvSupabaseConfig()
                      ? 'এনভায়রনমেন্ট Secrets থেকে অটো-কানেক্টেড (পরিবর্তন করতে চাইলে লিখুন)'
                      : 'https://your-project.supabase.co'
                  }
                  value={form.supabaseUrl}
                  onChange={(e) => setForm({ ...form, supabaseUrl: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  Supabase Publishable / Anon Key{' '}
                  {hasEnvSupabaseConfig() ? '(Secrets-এ সেট করা আছে)' : ''}
                </label>
                <input
                  type="text"
                  placeholder={
                    hasEnvSupabaseConfig()
                      ? 'এনভায়রনমেন্ট Secrets থেকে অটো-কানেক্টেড'
                      : 'sb_publishable_... অথবা eyJhbGci...'
                  }
                  value={form.supabaseAnonKey}
                  onChange={(e) => setForm({ ...form, supabaseAnonKey: e.target.value })}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            {healthStatusMsg && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 font-medium">
                {healthStatusMsg}
              </div>
            )}

            {healthResults && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {healthResults.map((t) => (
                  <div
                    key={t.table}
                    className={`p-3 rounded-lg border text-xs ${
                      t.ok
                        ? 'border-emerald-200 bg-emerald-50/40 text-slate-900'
                        : 'border-rose-200 bg-rose-50/40 text-rose-900'
                    }`}
                  >
                    <div className="font-mono font-bold">{t.table}</div>
                    <div className="text-[11px] mt-1">
                      {t.ok ? `সক্রিয় · ${t.count} সারি` : t.error}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Complete Supabase SQL (23 Tables + Idempotent RLS Policies + Grants)
                </h3>
                <p className="text-xs text-slate-500">
                  কপি করে Supabase SQL Editor-এ পেস্ট করে Run করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(SUPABASE_COMPLETE_SQL);
                  setSqlCopied(true);
                  setTimeout(() => setSqlCopied(false), 2500);
                }}
                className="h-9 px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
              >
                {sqlCopied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {sqlCopied ? 'কপি সম্পন্ন' : 'সম্পূর্ণ SQL কপি করুন'}
              </button>
            </div>
            <pre className="p-4 text-[11px] font-mono text-slate-800 bg-slate-50/50 overflow-x-auto max-h-96 leading-relaxed">
              {SUPABASE_COMPLETE_SQL}
            </pre>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmAction)}
        title="ইউজার এক্সেস স্থায়ীভাবে মুছবেন?"
        message={
          confirmAction
            ? `${confirmAction.name} (${confirmAction.email}) এর লগইন এক্সেস তালিকা থেকে স্থায়ীভাবে মুছে যাবে।`
            : ''
        }
        confirmLabel="হ্যাঁ, মুছে ফেলুন"
        tone="danger"
        onConfirm={() => {
          if (confirmAction?.kind === 'delete_account') {
            void handleDeleteAccount(confirmAction.email);
          }
          setConfirmAction(null);
        }}
        onCancel={() => setConfirmAction(null)}
      />

      {factoryResetModalOpen && isSuperAdmin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-md bg-white border border-rose-200 rounded-xl shadow-2xl overflow-hidden">
            <div className="p-5 flex items-start gap-3.5 border-b border-rose-100 bg-rose-50/50">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                  High-Security Super Admin Action
                </span>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                  স্থায়ী ফ্যাক্টরি রিসেট নিশ্চিত করুন
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  সব অর্ডার, বাকি খাতা, খরচ, স্টাফ লগ, ভ্যান ডেলিভারি, স্টক এবং Supabase ডাটাবেজের সব পুরাতন লেনদেন স্থায়ীভাবে মুছে যাবে। এটি আর ফিরিয়ে আনা যাবে না।
                </p>
              </div>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <label className="block font-semibold text-slate-800">
                নিশ্চিত করতে নিচের বক্সে <span className="font-mono px-1.5 py-0.5 bg-rose-50 border border-rose-200 rounded text-rose-800">RESET</span> অথবা{' '}
                <span className="px-1.5 py-0.5 bg-rose-50 border border-rose-200 rounded text-rose-800">ক্লিয়ার</span> লিখুন:
              </label>
              <input
                type="text"
                autoFocus
                placeholder="RESET লিখুন..."
                value={resetConfirmInput}
                onChange={(e) => setResetConfirmInput(e.target.value)}
                disabled={isResetting}
                className="w-full h-10 px-3 border border-slate-300 focus:border-rose-600 focus:outline-none rounded-lg font-mono text-sm"
              />
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isResetting}
                onClick={() => {
                  setFactoryResetModalOpen(false);
                  setResetConfirmInput('');
                }}
                className="h-9 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={
                  isResetting ||
                  (resetConfirmInput.trim().toUpperCase() !== 'RESET' &&
                    resetConfirmInput.trim() !== 'ক্লিয়ার')
                }
                onClick={async () => {
                  setIsResetting(true);
                  const res = await factoryResetAllData();
                  setIsResetting(false);
                  setFactoryResetModalOpen(false);
                  setResetConfirmInput('');
                  setResetFeedback({ ok: res.ok, text: res.message });
                }}
                className="h-9 px-4 rounded-lg bg-rose-700 hover:bg-rose-800 disabled:bg-rose-300 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {isResetting ? 'ডাটা মুছে ফেলা হচ্ছে...' : 'হ্যাঁ, স্থায়ী ফ্যাক্টরি রিসেট করুন'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
