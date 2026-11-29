import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Boxes,
  Cog,
  ExternalLink,
  Eye,
  EyeOff,
  Factory,
  FileSpreadsheet,
  HelpCircle,
  LogOut,
  Menu,
  NotebookPen,
  Settings,
  ShoppingCart,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { LOGO_HORIZONTAL } from '../../data/seedData';
import type { UserPermissions, UserRole } from '../../types';
import { AccountingCrmTab } from './AccountingCrmTab';
import { BakiKhataTab } from './BakiKhataTab';
import { DailyKhataTab } from './DailyKhataTab';
import { ErpOverviewTab } from './ErpOverviewTab';
import { FactoryExpensesTab } from './FactoryExpensesTab';
import { InventoryTab } from './InventoryTab';
import { PosOrdersTab } from './PosOrdersTab';
import { ProductionMakingTab } from './ProductionMakingTab';
import { ReadMeGuideTab } from './ReadMeGuideTab';
import { SettingsDiagnosticsTab } from './SettingsDiagnosticsTab';
import { StaffPayrollTab } from './StaffPayrollTab';

interface ErpAdminPortalProps {
  onNavigateStorefront: () => void;
}

type ErpTab =
  | 'overview'
  | 'pos'
  | 'daily_khata'
  | 'production'
  | 'inventory'
  | 'baki'
  | 'staff'
  | 'factory'
  | 'accounting'
  | 'readme'
  | 'settings';

export const ErpAdminPortal: React.FC<ErpAdminPortalProps> = ({ onNavigateStorefront }) => {
  const { authToken, authUser, setSession, logout, settings, staffMembers } = useStore();

  // Clean empty email + password login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<ErpTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
      const rawText = await res.text();
      let data: {
        token?: string;
        user?: {
          email: string;
          role: UserRole;
          name: string;
          permissions?: UserPermissions;
        };
        error?: string;
      } = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        setAuthError(
          res.ok
            ? 'সার্ভার রেসপন্স সঠিক নয়।'
            : `লগইন সার্ভার ত্রুটি (${res.status})। অনুগ্রহ করে আবার চেষ্টা করুন।`
        );
        return;
      }
      if (!res.ok || !data.token || !data.user) {
        setAuthError(data.error ?? 'লগইন ব্যর্থ হয়েছে।');
      } else {
        setLoginPass('');
        setSession(data.token, data.user);
      }
    } catch {
      setAuthError('সার্ভারের সাথে সংযোগ পাওয়া যায়নি। ইন্টারনেট বা সার্ভার চালু আছে কিনা দেখুন।');
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!authToken || !authUser) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <img
              src={LOGO_HORIZONTAL}
              alt="Megal Accessories"
              className="h-12 w-auto mx-auto object-contain"
            />
            <p className="text-xs text-slate-500">
              All Kinds of Auto Parts Manufacturing · Business ERP Portal
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium text-center">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="erp-login-email"
                className="text-sm font-medium text-slate-700 block mb-1.5"
              >
                ইমেইল বা ইউজার নাম
              </label>
              <input
                id="erp-login-email"
                type="text"
                required
                autoComplete="username"
                placeholder="boss বা example@gmail.com"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full h-11 px-3.5 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="erp-login-password"
                className="text-sm font-medium text-slate-700 block mb-1.5"
              >
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <input
                  id="erp-login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  className="w-full h-11 px-3.5 pr-10 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখুন'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full h-11 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {authSubmitting ? 'যাচাই হচ্ছে...' : 'ERP ড্যাশবোর্ডে লগইন'}
            </button>
          </form>

          <div className="pt-5 border-t border-slate-200 flex justify-center">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="text-blue-600 hover:text-blue-700 text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Store className="w-4 h-4" />
              ← পাবলিক স্টোরফ্রন্ট দেখুন
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = authUser.role === 'super_admin';
  const canAccessSettings =
    isSuperAdmin ||
    Boolean(authUser.permissions?.canManageSettings) ||
    Boolean(authUser.permissions?.canManageUsers);

  const navItems: Array<{
    id: ErpTab;
    label: string;
    icon: React.ReactNode;
    settingsOnly?: boolean;
  }> = [
    { id: 'overview', label: 'ড্যাশবোর্ড', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'daily_khata', label: 'প্রতিদিন খাতা (দৈনিক এন্ট্রি)', icon: <NotebookPen className="w-4 h-4" /> },
    { id: 'pos', label: 'অর্ডার ও ডেলিভারি চালান', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'production', label: 'প্রোডাকশন, মেকিং ও রিটার্ন', icon: <Cog className="w-4 h-4" /> },
    { id: 'inventory', label: 'ইনভেন্টরি ও স্টক', icon: <Boxes className="w-4 h-4" /> },
    { id: 'baki', label: 'বাকি খাতা', icon: <BookOpen className="w-4 h-4" /> },
    {
      id: 'staff',
      label: `স্টাফ ও বেতন (${staffMembers.length} জন)`,
      icon: <Users className="w-4 h-4" />,
    },
    { id: 'factory', label: 'কারখানা, ভ্যান ও ব্যয়', icon: <Factory className="w-4 h-4" /> },
    {
      id: 'accounting',
      label: 'বিস্তারিত রিপোর্ট ও রিকভারি',
      icon: <FileSpreadsheet className="w-4 h-4" />,
    },
    {
      id: 'readme',
      label: 'রিড মি (ব্যবহার গাইড)',
      icon: <HelpCircle className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'সেটিংস, এক্সেস ও ফ্যাক্টরি রিসেট',
      icon: <Settings className="w-4 h-4" />,
      settingsOnly: true,
    },
  ];

  const visibleNav = navItems.filter((item) => !item.settingsOnly || canAccessSettings);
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
          <a
            href="/staff"
            className="w-full h-9 px-3 bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5"
          >
            <Users className="w-3.5 h-3.5" />
            স্টাফ ও ড্রাইভার পোর্টাল (/staff)
          </a>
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
        <header className="h-16 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-label="মেনু"
              className="lg:hidden w-10 h-10 shrink-0 flex items-center justify-center rounded-lg border border-slate-200 text-slate-700"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="text-xs sm:text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">{settings.shopNameBn}</span>
              <span className="hidden sm:inline mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('readme')}
              className={`h-9 px-2.5 sm:px-3 border text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'readme'
                  ? 'bg-blue-950 text-white border-blue-950'
                  : 'bg-blue-50 hover:bg-blue-100 text-blue-900 border-blue-200'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>রিড মি</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('daily_khata')}
              className="hidden md:inline-flex h-9 px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg items-center whitespace-nowrap"
            >
              + প্রতিদিন খাতা
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('production')}
              className="hidden lg:inline-flex h-9 px-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg items-center whitespace-nowrap"
            >
              + দৈনিক প্রোডাকশন
            </button>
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
              className="h-9 sm:h-9 px-3 sm:px-3.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
            >
              + অর্ডার / চালান
            </button>
          </div>
        </header>

        {/* Sticky Horizontal Quick-Tab Strip for Mobile & Tablet */}
        <nav
          aria-label="মোবাইল কুইক নেভিগেশন"
          className="lg:hidden sticky top-16 z-20 bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1.5 overflow-x-auto"
        >
          {visibleNav.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-blue-950 text-white border-blue-950'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1.5 shadow-sm">
            <div className="pb-2 mb-1 border-b border-slate-100 flex items-center justify-between text-xs">
              <div>
                <span className="font-bold text-slate-900 block">{authUser.name}</span>
                <span className="font-mono text-[11px] text-slate-500">{authUser.email}</span>
              </div>
              <span className="px-2 py-1 rounded bg-blue-50 text-blue-900 font-semibold text-[11px]">
                {isSuperAdmin ? 'সুপার অ্যাডমিন' : authUser.role === 'manager' ? 'ম্যানেজার' : 'স্টাফ'}
              </span>
            </div>
            {visibleNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full h-11 px-3 rounded-lg text-xs font-semibold flex items-center gap-2.5 ${
                  activeTab === item.id ? 'bg-blue-950 text-white' : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <a
                href="/staff"
                className="flex-1 h-10 border border-blue-200 bg-blue-50 text-blue-900 rounded-lg text-xs font-medium flex items-center justify-center"
              >
                স্টাফ পোর্টাল
              </a>
              <button
                type="button"
                onClick={onNavigateStorefront}
                className="flex-1 h-10 border border-slate-300 rounded-lg text-xs font-medium"
              >
                স্টোরফ্রন্ট
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex-1 h-10 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium"
              >
                লগআউট
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <ErpOverviewTab
              role={authUser.role}
              onNavigateTab={(t) => setActiveTab(t as ErpTab)}
            />
          )}
          {activeTab === 'pos' && <PosOrdersTab />}
          {activeTab === 'daily_khata' && <DailyKhataTab />}
          {activeTab === 'production' && <ProductionMakingTab />}
          {activeTab === 'inventory' && <InventoryTab role={authUser.role} />}
          {activeTab === 'baki' && <BakiKhataTab />}
          {activeTab === 'staff' && <StaffPayrollTab />}
          {activeTab === 'factory' && <FactoryExpensesTab />}
          {activeTab === 'accounting' && <AccountingCrmTab role={authUser.role} />}
          {activeTab === 'readme' && (
            <ReadMeGuideTab
              role={authUser.role}
              canAccessSettings={canAccessSettings}
              onNavigateTab={(t) => setActiveTab(t)}
            />
          )}
          {activeTab === 'settings' && canAccessSettings && <SettingsDiagnosticsTab />}
        </main>
      </div>
    </div>
  );
};
