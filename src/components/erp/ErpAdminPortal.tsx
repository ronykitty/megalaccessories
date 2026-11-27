import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Boxes,
  ExternalLink,
  Factory,
  FileSpreadsheet,
  Lock,
  LogOut,
  Menu,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_FULL_TRANSPARENT, LOGO_HORIZONTAL } from '../../data/seedData';
import { AccountingCrmTab } from './AccountingCrmTab';
import { BakiKhataTab } from './BakiKhataTab';
import { ErpOverviewTab } from './ErpOverviewTab';
import { FactoryExpensesTab } from './FactoryExpensesTab';
import { InventoryTab } from './InventoryTab';
import { PosOrdersTab } from './PosOrdersTab';
import { SettingsDiagnosticsTab } from './SettingsDiagnosticsTab';
import { StaffPayrollTab } from './StaffPayrollTab';

interface ErpAdminPortalProps {
  onNavigateStorefront: () => void;
}

type ErpTab =
  | 'overview'
  | 'pos'
  | 'inventory'
  | 'baki'
  | 'staff'
  | 'factory'
  | 'accounting'
  | 'settings';

export const ErpAdminPortal: React.FC<ErpAdminPortalProps> = ({ onNavigateStorefront }) => {
  const { authToken, authUser, setSession, logout, settings } = useStore();

  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [superAdminEmail, setSuperAdminEmail] = useState('burhanuddinrony@gmail.com');
  const [managerEmail, setManagerEmail] = useState('atiqurrahman1913@gmail.com');
  const [hasManagerPasscode, setHasManagerPasscode] = useState(false);

  // First-run setup form
  const [setupOwnerName, setSetupOwnerName] = useState('Burhan Uddin Rony (Owner)');
  const [setupOwnerPass, setSetupOwnerPass] = useState('');
  const [setupManagerPass, setSetupManagerPass] = useState('');

  // Login form
  const [loginEmail, setLoginEmail] = useState('burhanuddinrony@gmail.com');
  const [loginPass, setLoginPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<ErpTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((data) => {
        setConfigured(Boolean(data.configured));
        if (data.superAdminEmail) setSuperAdminEmail(data.superAdminEmail);
        if (data.managerEmail) setManagerEmail(data.managerEmail);
        setHasManagerPasscode(Boolean(data.hasManagerPasscode));
      })
      .catch(() => {
        setConfigured(false);
      })
      .finally(() => setAuthStatusLoading(false));
  }, []);

  const handleFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerName: setupOwnerName.trim(),
          ownerPasscode: setupOwnerPass.trim(),
          managerPasscode: setupManagerPass.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error ?? 'সেটআপ ব্যর্থ হয়েছে।');
      } else {
        setConfigured(true);
        setHasManagerPasscode(Boolean(setupManagerPass.trim()));
        setSession(data.token, data.user);
      }
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ পাওয়া যায়নি।');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          passcode: loginPass.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error ?? 'লগইন ব্যর্থ হয়েছে।');
      } else {
        setLoginPass('');
        setSession(data.token, data.user);
      }
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ পাওয়া যায়নি।');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!authToken || !authUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <img
                src={LOGO_FULL_TRANSPARENT}
                alt="Megal Accessories"
                className="h-14 w-auto object-contain mb-2"
              />
              <h1 className="text-xl font-bold text-slate-900">
                {authStatusLoading
                  ? 'পোর্টাল স্ট্যাটাস যাচাই হচ্ছে...'
                  : configured
                    ? 'মেগাল এক্সেসরিজ ERP লগইন'
                    : 'সুপার অ্যাডমিন অ্যাকাউন্ট সেটআপ'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {configured
                  ? 'আপনার অনুমোদিত ইমেইল ও পাসকোড দিয়ে প্রবেশ করুন'
                  : `প্রথমবার সেটআপ: ${superAdminEmail} এর পাসকোড দিন এবং চাইলে ম্যানেজার (${managerEmail}) এর পাসকোড সেট করুন।`}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-900 shrink-0">
              <Lock className="w-5 h-5" />
            </div>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
              {authError}
            </div>
          )}

          {!authStatusLoading && !configured ? (
            <form onSubmit={handleFirstRunSetup} className="space-y-3.5 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  মূল অ্যাডমিন ইমেইল (Super Admin)
                </label>
                <input
                  type="email"
                  disabled
                  value={superAdminEmail}
                  className="w-full h-10 px-3 border border-slate-200 bg-slate-50 rounded-lg font-mono text-slate-700"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">অ্যাডমিনের নাম</label>
                <input
                  type="text"
                  required
                  value={setupOwnerName}
                  onChange={(e) => setSetupOwnerName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  মূল অ্যাডমিন পাসকোড (কমপক্ষে ৪ অক্ষর)
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  placeholder="নতুন পাসকোড তৈরি করুন"
                  value={setupOwnerPass}
                  onChange={(e) => setSetupOwnerPass(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">
                  ম্যানেজার ({managerEmail}) পাসকোড (ঐচ্ছিক)
                </label>
                <input
                  type="password"
                  placeholder="ম্যানেজারের পাসকোড দিন (পরে সেটিংস থেকেও দেয়া যাবে)"
                  value={setupManagerPass}
                  onChange={(e) => setSetupManagerPass(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full h-11 bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold rounded-lg"
              >
                {authSubmitting ? 'সেটআপ হচ্ছে...' : 'অ্যাকাউন্ট সক্রিয় করে প্রবেশ করুন'}
              </button>
            </form>
          ) : !authStatusLoading ? (
            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1.5">দ্রুত ইমেইল সিলেক্ট</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLoginEmail(superAdminEmail)}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      loginEmail.toLowerCase() === superAdminEmail
                        ? 'border-blue-900 bg-blue-50 text-blue-950'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="font-bold block">Super Admin (Owner)</span>
                    <span className="font-mono text-[10px] truncate block">{superAdminEmail}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLoginEmail(managerEmail)}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      loginEmail.toLowerCase() === managerEmail
                        ? 'border-blue-900 bg-blue-50 text-blue-950'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="font-bold block">Manager</span>
                    <span className="font-mono text-[10px] truncate block">{managerEmail}</span>
                  </button>
                </div>
                {loginEmail.toLowerCase() === managerEmail && !hasManagerPasscode && (
                  <p className="text-[11px] text-amber-700 mt-1.5">
                    বিঃদ্রঃ সুপার অ্যাডমিন সেটিংস থেকে ম্যানেজার পাসকোড সেট করলে তবেই ম্যানেজার লগইন করতে পারবেন।
                  </p>
                )}
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">ইমেইল</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">পাসকোড</label>
                <input
                  type="password"
                  required
                  placeholder="আপনার পাসকোড দিন"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-300 rounded-lg font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg"
              >
                {authSubmitting ? 'যাচাই হচ্ছে...' : 'ERP পোর্টালে লগইন করুন'}
              </button>
            </form>
          ) : null}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="text-slate-600 hover:text-slate-900 font-medium inline-flex items-center gap-1"
            >
              ← মূল ওয়েবসাইটে ফিরে যান
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = authUser.role === 'super_admin';

  const navItems: Array<{
    id: ErpTab;
    label: string;
    icon: React.ReactNode;
    superAdminOnly?: boolean;
  }> = [
    { id: 'overview', label: 'ড্যাশবোর্ড', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'pos', label: 'অর্ডার ও ডেলিভারি চালান', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'inventory', label: 'ইনভেন্টরি ও স্টক', icon: <Boxes className="w-4 h-4" /> },
    { id: 'baki', label: 'বাকি খাতা', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'staff', label: 'স্টাফ ও বেতন (১৫ জন)', icon: <Users className="w-4 h-4" /> },
    { id: 'factory', label: 'কারখানা, ভ্যান ও ব্যয়', icon: <Factory className="w-4 h-4" /> },
    {
      id: 'accounting',
      label: 'বিস্তারিত রিপোর্ট ও CRM',
      icon: <FileSpreadsheet className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'সেটিংস, এক্সেস ও ডেমো ক্লিয়ার',
      icon: <Settings className="w-4 h-4" />,
      superAdminOnly: true,
    },
  ];

  const visibleNav = navItems.filter((item) => !item.superAdminOnly || isSuperAdmin);
  const currentTitle = visibleNav.find((n) => n.id === activeTab)?.label ?? 'ড্যাশবোর্ড';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 flex-col justify-between shrink-0">
        <div>
          <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <img
              src={LOGO_HORIZONTAL}
              alt="Megal Accessories"
              className="h-9 w-auto object-contain"
            />
          </div>

          <nav className="p-3 space-y-1">
            {visibleNav.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full h-10 px-3 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors text-left ${
                    active
                      ? 'bg-blue-950 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div className="text-xs">
            <span className="font-semibold text-slate-900 block truncate">{authUser.name}</span>
            <span className="text-[11px] font-mono text-slate-500 block truncate">
              {authUser.email}
            </span>
            <span className="text-[11px] font-semibold text-blue-900 block mt-0.5">
              {isSuperAdmin
                ? 'সুপার অ্যাডমিন (পূর্ণ ক্ষমতা)'
                : authUser.role === 'manager'
                  ? 'ম্যানেজার (রিপোর্ট ও অপারেশন)'
                  : 'স্টাফ (অর্ডার ও স্টক)'}
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateStorefront}
            className="w-full h-9 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            পাবলিক স্টোরফ্রন্ট দেখুন
          </button>
          <button
            type="button"
            onClick={logout}
            className="w-full h-9 px-3 border border-slate-200 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            লগআউট
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="মেনু"
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-700"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="text-xs sm:text-sm text-slate-500 truncate">
              <span>{settings.shopNameBn}</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('baki')}
              className="hidden sm:inline-flex h-9 px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg items-center whitespace-nowrap"
            >
              + বাকি খাতা
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pos')}
              className="h-9 px-3.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              + নতুন অর্ডার / চালান
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1">
            {visibleNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full h-10 px-3 rounded-lg text-xs font-semibold flex items-center gap-2.5 ${
                  activeTab === item.id ? 'bg-blue-950 text-white' : 'text-slate-700'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 flex gap-2">
              <button
                type="button"
                onClick={onNavigateStorefront}
                className="flex-1 h-9 border border-slate-300 rounded-lg text-xs font-medium"
              >
                স্টোরফ্রন্ট
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex-1 h-9 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium"
              >
                লগআউট
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <ErpOverviewTab
              role={authUser.role}
              onNavigateTab={(t) => setActiveTab(t as ErpTab)}
            />
          )}
          {activeTab === 'pos' && <PosOrdersTab />}
          {activeTab === 'inventory' && <InventoryTab role={authUser.role} />}
          {activeTab === 'baki' && <BakiKhataTab />}
          {activeTab === 'staff' && <StaffPayrollTab />}
          {activeTab === 'factory' && <FactoryExpensesTab />}
          {activeTab === 'accounting' && <AccountingCrmTab role={authUser.role} />}
          {activeTab === 'settings' && isSuperAdmin && <SettingsDiagnosticsTab />}
        </main>
      </div>
    </div>
  );
};
