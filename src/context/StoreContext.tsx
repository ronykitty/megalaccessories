import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_CUSTOM_SUGGESTIONS,
  DEFAULT_SETTINGS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BAKI_TXNS,
  INITIAL_BANK_LOANS,
  INITIAL_COUPONS,
  INITIAL_CUSTOMERS,
  INITIAL_EXPENSES,
  INITIAL_LOAD_UNLOAD,
  INITIAL_MAKING_ORDERS,
  INITIAL_MOVEMENTS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTION_LOGS,
  INITIAL_PRODUCTS,
  INITIAL_RAW_MATERIALS,
  INITIAL_RETURN_DAMAGES,
  INITIAL_REVIEWS,
  INITIAL_STAFF,
  INITIAL_STAFF_LEDGER,
  INITIAL_SUPPLIERS,
  INITIAL_VAN_DRIVERS,
  INITIAL_VAN_LOGS,
} from '../data/seedData';
import { getSupabaseClient } from '../lib/supabase';
import type {
  AuditLogEntry,
  BakiTransaction,
  BankLoan,
  Coupon,
  Customer,
  CustomSuggestionBucket,
  DailyCashInEntry,
  DeletedEntityType,
  DeletedRecord,
  DeliveryZone,
  Expense,
  KhataProfile,
  KhataProfileGroup,
  LoadUnloadEntry,
  MakingOrder,
  MakingOrderPayment,
  Order,
  OrderItem,
  OrderPlatform,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductReview,
  ProductionEntry,
  RawMaterialPurchase,
  ReturnDamageEntry,
  StaffLedgerEntry,
  StaffLedgerType,
  StaffMember,
  StockMovement,
  StoreSettings,
  Supplier,
  UserPermissions,
  UserRole,
  VanDeliveryLog,
  VanDriver,
} from '../types';
import { getDaysInMonth, todayBdDate } from '../utils/format';

export interface CartLine {
  productId: string;
  color: string;
  qty: number;
}

export interface AuthUser {
  email: string;
  role: UserRole;
  name: string;
  permissions?: UserPermissions;
}

export interface PersistedState {
  products: Product[];
  orders: Order[];
  suppliers: Supplier[];
  movements: StockMovement[];
  expenses: Expense[];
  customers: Customer[];
  coupons: Coupon[];
  reviews: ProductReview[];
  auditLogs: AuditLogEntry[];
  staffMembers: StaffMember[];
  staffLedger: StaffLedgerEntry[];
  bakiTransactions: BakiTransaction[];
  rawMaterials: RawMaterialPurchase[];
  vanDrivers: VanDriver[];
  vanLogs: VanDeliveryLog[];
  bankLoans: BankLoan[];
  loadUnloadLogs: LoadUnloadEntry[];
  productionLogs: ProductionEntry[];
  returnDamages: ReturnDamageEntry[];
  makingOrders: MakingOrder[];
  dailyCashIns: DailyCashInEntry[];
  deletedItems: DeletedRecord[];
  customSuggestions: Record<CustomSuggestionBucket, string[]>;
  khataProfiles: KhataProfile[];
  factoryResetAt?: string;
  settings: StoreSettings;
}

const STORAGE_KEY = 'megal_accessories_erp_v3';
const CART_STORAGE_KEY = 'megal_accessories_cart_v3';
const WISHLIST_STORAGE_KEY = 'megal_accessories_wishlist_v3';
const ADMIN_SESSION_STORAGE_KEY = 'megal_admin_session_v1';
const LAST_LOCAL_WRITE_KEY = 'megal_last_local_write_v1';
const SYNC_CHANNEL_NAME = 'megal_erp_sync_v1';

function normalizeLoadedSettings(raw: Partial<StoreSettings> | undefined, base: StoreSettings): StoreSettings {
  const mergedSettings: StoreSettings = { ...base, ...(raw ?? {}) };
  if (mergedSettings.phone === '01711-004820' || !mergedSettings.phone) {
    mergedSettings.phone = DEFAULT_SETTINGS.phone;
    mergedSettings.whatsapp = DEFAULT_SETTINGS.whatsapp;
    mergedSettings.bkashNumber = DEFAULT_SETTINGS.bkashNumber;
    mergedSettings.nagadNumber = DEFAULT_SETTINGS.nagadNumber;
    mergedSettings.rocketNumber = DEFAULT_SETTINGS.rocketNumber;
  }
  if (!mergedSettings.managerPhone) {
    mergedSettings.managerPhone = DEFAULT_SETTINGS.managerPhone;
  }
  // Auto-migrate legacy WhatsApp number to official manager WhatsApp 01732749302
  if (!mergedSettings.whatsapp || mergedSettings.whatsapp.replace(/\D/g, '').endsWith('1971949486')) {
    mergedSettings.whatsapp = DEFAULT_SETTINGS.whatsapp;
  }
  if (
    mergedSettings.insideDhakaFee === 100 &&
    mergedSettings.outsideDhakaFee === 200 &&
    mergedSettings.transportBookingFee === 300
  ) {
    mergedSettings.insideDhakaFee = 0;
    mergedSettings.outsideDhakaFee = 0;
    mergedSettings.transportBookingFee = 0;
  }
  if (
    mergedSettings.chawkAddress.includes('চকবাজার প্লাস্টিক মার্কেট') ||
    mergedSettings.address.includes('কামরাঙ্গীরচর')
  ) {
    mergedSettings.chawkAddress = DEFAULT_SETTINGS.chawkAddress;
    mergedSettings.address = DEFAULT_SETTINGS.address;
  }
  return mergedSettings;
}

function loadAdminSession(): { token: string | null; user: AuthUser | null } {
  try {
    if (typeof sessionStorage === 'undefined') return { token: null, user: null };
    const raw = sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return { token: null, user: null };
    const parsed = JSON.parse(raw) as { token?: string; user?: AuthUser };
    if (parsed.token && parsed.user?.email) {
      return { token: parsed.token, user: parsed.user };
    }
  } catch {
    // ignore storage errors
  }
  return { token: null, user: null };
}

function normalizeCustomSuggestions(
  raw?: Partial<Record<CustomSuggestionBucket, string[]>>
): Record<CustomSuggestionBucket, string[]> {
  const buckets = Object.keys(DEFAULT_CUSTOM_SUGGESTIONS) as CustomSuggestionBucket[];
  const out = {} as Record<CustomSuggestionBucket, string[]>;
  for (const b of buckets) {
    const merged = [...(raw?.[b] ?? []), ...DEFAULT_CUSTOM_SUGGESTIONS[b]];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of merged) {
      const trimmed = typeof item === 'string' ? item.trim() : '';
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(trimmed);
      }
    }
    out[b] = list.slice(0, 40);
  }
  return out;
}

function advanceOneMonthYmd(ymd: string): string {
  const clean = (ymd || todayBdDate()).slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return todayBdDate();
  const [y, m, d] = parts;
  let nextM = m + 1;
  let nextY = y;
  if (nextM > 12) {
    nextM = 1;
    nextY += 1;
  }
  const maxDay = getDaysInMonth(`${nextY}-${String(nextM).padStart(2, '0')}`);
  const safeDay = Math.min(d, maxDay);
  return `${nextY}-${String(nextM).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function reconcileSuppliersWithRawMaterials(
  existingSuppliers: Supplier[],
  rawMaterials: RawMaterialPurchase[]
): Supplier[] {
  const list: Supplier[] = [...existingSuppliers];
  const byId = new Map<string, Supplier>();
  const byName = new Map<string, Supplier>();
  for (const s of list) {
    byId.set(s.id, s);
    byName.set(s.name.trim().toLowerCase(), s);
  }

  const missingByName = new Map<
    string,
    { displayName: string; specialty: string; billed: number; paid: number }
  >();

  for (const rm of rawMaterials) {
    const cleanName = (rm.supplierName || '').trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase();
    if ((rm.supplierId && byId.has(rm.supplierId)) || byName.has(key)) {
      continue;
    }
    const prev = missingByName.get(key) ?? {
      displayName: cleanName,
      specialty: rm.materialName || 'কাঁচামাল / পাউডার',
      billed: 0,
      paid: 0,
    };
    const isPayment = rm.entryType === 'payment';
    prev.billed += isPayment ? 0 : Math.max(0, rm.totalCost || 0);
    prev.paid += Math.max(0, rm.paidAmount || 0);
    missingByName.set(key, prev);
  }

  let idx = 0;
  for (const [, info] of missingByName.entries()) {
    idx += 1;
    list.push({
      id: `sup-auto-${idx}-${info.displayName.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'rm'}`,
      name: info.displayName,
      contactPerson: '',
      phone: '',
      address: '',
      materialSpecialty: info.specialty,
      active: true,
      totalBilled: info.billed,
      totalPaid: info.paid,
      balanceDue: Math.max(0, info.billed - info.paid),
    });
  }
  return list;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const mergedSettings = normalizeLoadedSettings(parsed.settings, DEFAULT_SETTINGS);
      const loadedRaw = parsed.rawMaterials ?? INITIAL_RAW_MATERIALS;
      const loadedSuppliers = reconcileSuppliersWithRawMaterials(
        parsed.suppliers ?? INITIAL_SUPPLIERS,
        loadedRaw
      );
      return {
        products: parsed.products ?? INITIAL_PRODUCTS,
        orders: parsed.orders ?? INITIAL_ORDERS,
        suppliers: loadedSuppliers,
        movements: parsed.movements ?? INITIAL_MOVEMENTS,
        expenses: parsed.expenses ?? INITIAL_EXPENSES,
        customers: parsed.customers ?? INITIAL_CUSTOMERS,
        coupons: parsed.coupons ?? INITIAL_COUPONS,
        reviews: parsed.reviews ?? INITIAL_REVIEWS,
        auditLogs: parsed.auditLogs ?? INITIAL_AUDIT_LOGS,
        staffMembers: parsed.staffMembers ?? INITIAL_STAFF,
        staffLedger: parsed.staffLedger ?? INITIAL_STAFF_LEDGER,
        bakiTransactions: parsed.bakiTransactions ?? INITIAL_BAKI_TXNS,
        rawMaterials: loadedRaw,
        vanDrivers: parsed.vanDrivers ?? INITIAL_VAN_DRIVERS,
        vanLogs: parsed.vanLogs ?? INITIAL_VAN_LOGS,
        bankLoans:
          Array.isArray(parsed.bankLoans) && parsed.bankLoans.length > 0
            ? parsed.bankLoans
            : INITIAL_BANK_LOANS,
        loadUnloadLogs: parsed.loadUnloadLogs ?? INITIAL_LOAD_UNLOAD,
        productionLogs: parsed.productionLogs ?? INITIAL_PRODUCTION_LOGS,
        returnDamages: parsed.returnDamages ?? INITIAL_RETURN_DAMAGES,
        makingOrders: parsed.makingOrders ?? INITIAL_MAKING_ORDERS,
        dailyCashIns: parsed.dailyCashIns ?? [],
        deletedItems: parsed.deletedItems ?? [],
        customSuggestions: normalizeCustomSuggestions(parsed.customSuggestions),
        khataProfiles: Array.isArray(parsed.khataProfiles) ? parsed.khataProfiles : [],
        factoryResetAt: parsed.factoryResetAt,
        settings: mergedSettings,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    suppliers: INITIAL_SUPPLIERS,
    movements: INITIAL_MOVEMENTS,
    expenses: INITIAL_EXPENSES,
    customers: INITIAL_CUSTOMERS,
    coupons: INITIAL_COUPONS,
    reviews: INITIAL_REVIEWS,
    auditLogs: INITIAL_AUDIT_LOGS,
    staffMembers: INITIAL_STAFF,
    staffLedger: INITIAL_STAFF_LEDGER,
    bakiTransactions: INITIAL_BAKI_TXNS,
    rawMaterials: INITIAL_RAW_MATERIALS,
    vanDrivers: INITIAL_VAN_DRIVERS,
    vanLogs: INITIAL_VAN_LOGS,
    bankLoans: INITIAL_BANK_LOANS,
    loadUnloadLogs: INITIAL_LOAD_UNLOAD,
    productionLogs: INITIAL_PRODUCTION_LOGS,
    returnDamages: INITIAL_RETURN_DAMAGES,
    makingOrders: INITIAL_MAKING_ORDERS,
    dailyCashIns: [],
    deletedItems: [],
    customSuggestions: normalizeCustomSuggestions(),
    khataProfiles: [],
    settings: DEFAULT_SETTINGS,
  };
}

export interface PlaceOrderInput {
  customerName: string;
  factoryName?: string;
  district?: string;
  upazila?: string;
  customerPhone: string;
  customerAddress: string;
  deliveryZone: DeliveryZone;
  transportName?: string;
  platform: OrderPlatform;
  paymentMethod: PaymentMethod;
  paymentStatus?: 'Paid' | 'Partial' | 'Due';
  paidAmount?: number;
  bankName?: string;
  senderNumber?: string;
  trxId?: string;
  couponCode?: string;
  deliveryFee: number;
  discountTotal: number;
  notes?: string;
  items: OrderItem[];
  createdBy: string;
}

interface StoreContextValue extends PersistedState {
  cart: CartLine[];
  wishlist: string[];
  addToCart: (productId: string, color: string, qty?: number) => void;
  updateCartQty: (productId: string, color: string, qty: number) => void;
  removeFromCart: (productId: string, color: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;

  authToken: string | null;
  authUser: AuthUser | null;
  setSession: (token: string | null, user: AuthUser | null) => void;
  logout: () => void;

  placeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingNo?: string) => void;
  updateOrderPayment: (orderId: string, paidAmount: number, paymentStatus: 'Paid' | 'Partial' | 'Due') => void;
  addProduct: (product: Omit<Product, 'id' | 'createdAt'>) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  recordStockMovement: (input: {
    productId: string;
    type: 'in' | 'out' | 'damage' | 'return';
    qty: number;
    unitCost: number;
    supplierId?: string;
    invoiceNo?: string;
    paidAmount?: number;
    note: string;
  }) => { ok: boolean; error?: string };
  recordOpeningStockBatch: (
    entries: Array<{ productId: string; mode: 'set' | 'add'; qty: number; note?: string }>
  ) => { ok: boolean; count: number; error?: string };

  // Staff & Payroll
  addStaffMember: (staff: Omit<StaffMember, 'id'>) => void;
  updateStaffMember: (id: string, patch: Partial<StaffMember>) => void;
  recordStaffLedgerEntry: (input: {
    staffId: string;
    type: StaffLedgerType;
    units: number;
    amount: number;
    date: string;
    note: string;
  }) => void;
  generateDailyTiffinForAll: (date: string) => number;
  generateMonthlyTiffinForAll: (yearMonth: string) => number;

  // Baki Khata
  addBakiEntry: (input: {
    customerId?: string;
    customerName: string;
    customerPhone: string;
    customerAddress?: string;
    description: string;
    qty: number;
    rate: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    bankName?: string;
    senderNumber?: string;
    trxId?: string;
    note: string;
    date: string;
  }) => void;
  recordBakiPayment: (input: {
    customerId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    bankName?: string;
    senderNumber?: string;
    trxId?: string;
    note: string;
    date: string;
  }) => void;

  // Raw Material, Van Drivers & Bank Loans
  addRawMaterialPurchase: (input: Omit<RawMaterialPurchase, 'id' | 'recordedBy' | 'createdAt'>) => void;
  addVanDriver: (driver: Omit<VanDriver, 'id'>) => void;
  updateVanDriver: (id: string, patch: Partial<VanDriver>) => void;
  recordVanDelivery: (input: Omit<VanDeliveryLog, 'id' | 'recordedBy' | 'createdAt'>) => void;
  updateVanDeliveryLog: (
    id: string,
    patch: Partial<Pick<VanDeliveryLog, 'paidAmount' | 'date' | 'courierLocation' | 'note'>>
  ) => void;
  addBankLoan: (loan: Omit<BankLoan, 'id'>) => void;
  updateBankLoan: (id: string, patch: Partial<BankLoan>) => void;
  recordLoanPayment: (
    loanId: string,
    amount: number,
    date: string,
    note: string,
    paymentMethod?: PaymentMethod,
    bankName?: string
  ) => void;

  // Custom Suggestions Auto-Save Memory & Individual Khata Profiles
  addCustomSuggestion: (bucket: CustomSuggestionBucket, value: string) => void;
  removeCustomSuggestion: (bucket: CustomSuggestionBucket, value: string) => void;
  addKhataProfile: (
    profile: Omit<KhataProfile, 'id' | 'createdAt'>
  ) => KhataProfile;
  updateKhataProfile: (id: string, patch: Partial<KhataProfile>) => void;
  deleteKhataProfile: (id: string) => void;

  // Load/Unload, Production, Return/Damage & Making Orders
  addLoadUnloadEntry: (input: Omit<LoadUnloadEntry, 'id' | 'recordedBy' | 'createdAt'>) => void;
  addProductionEntry: (
    input: Omit<ProductionEntry, 'id' | 'recordedBy' | 'createdAt' | 'netGoodQty'> & {
      syncToStock?: boolean;
      addOvertimeToOperators?: boolean;
    }
  ) => void;
  addReturnDamageEntry: (input: Omit<ReturnDamageEntry, 'id' | 'recordedBy' | 'createdAt'>) => { ok: boolean; error?: string };
  addMakingOrder: (input: {
    companyName: string;
    address: string;
    phone: string;
    productDescription: string;
    qty: number;
    rate: number;
    initialPaidAmount: number;
    paymentMethod: PaymentMethod;
    bankName?: string;
    senderNumber?: string;
    trxId?: string;
    date: string;
    note?: string;
  }) => void;
  recordMakingPayment: (input: {
    orderId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    bankName?: string;
    senderNumber?: string;
    trxId?: string;
    date: string;
    note?: string;
  }) => void;
  updateMakingOrderStatus: (orderId: string, status: MakingOrder['status']) => void;

  // Archive Delete & Super Admin Restore
  archiveAndDeleteRecord: (entityType: DeletedEntityType, id: string) => boolean;
  restoreDeletedRecord: (deletedId: string) => boolean;

  addSupplier: (supplier: Omit<Supplier, 'id'>) => Supplier;
  updateSupplier: (id: string, patch: Partial<Supplier>) => void;
  recordSupplierPayment: (
    supplierId: string,
    amount: number,
    note?: string,
    paymentMethod?: PaymentMethod,
    bankName?: string,
    date?: string,
    materialNote?: string
  ) => void;
  addExpense: (expense: Omit<Expense, 'id' | 'recordedBy'>) => void;
  addDailyCashIn: (entry: Omit<DailyCashInEntry, 'id' | 'recordedBy' | 'createdAt'>) => void;
  addCoupon: (coupon: Omit<Coupon, 'id'>) => void;
  toggleCoupon: (id: string) => void;
  addReview: (review: Omit<ProductReview, 'id' | 'createdAt'>) => void;
  customerSignInOrRegister: (phone: string, name?: string, address?: string, pin?: string) => Customer | null;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  importFullBackup: (json: PersistedState) => boolean;
  factoryResetAllData: () => Promise<{ ok: boolean; message: string }>;
  clearSampleDemoData: () => void;
  resetAllData: () => void;
  supabaseStatus: 'checking' | 'connected' | 'tables_missing' | 'not_configured';
  pushCatalogToSupabase: () => Promise<{ ok: boolean; message: string }>;
  syncAllDataToSupabase: () => Promise<{ ok: boolean; message: string }>;
  pullAllDataFromSupabase: () => Promise<{ ok: boolean; message: string }>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [cart, setCart] = useState<CartLine[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartLine[]) : [];
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const hadLocalStorageOnBoot = useRef<boolean>(Boolean(localStorage.getItem(STORAGE_KEY)));
  const cloudHydratedRef = useRef<boolean>(false);
  const suppressNextLocalPersistRef = useRef<boolean>(false);
  const suppressNextCloudPushRef = useRef<boolean>(false);
  const initialRenderDoneRef = useRef<boolean>(false);
  const lastCloudPushMsRef = useRef<number>(0);
  const latestStateRef = useRef<PersistedState>(state);
  latestStateRef.current = state;

  const [initialAdminSession] = useState(loadAdminSession);
  const [authToken, setAuthToken] = useState<string | null>(initialAdminSession.token);
  const [authUser, setAuthUser] = useState<AuthUser | null>(initialAdminSession.user);
  const [supabaseStatus, setSupabaseStatus] = useState<
    'checking' | 'connected' | 'tables_missing' | 'not_configured'
  >('checking');

  useEffect(() => {
    if (!initialAdminSession.token) return;
    let cancelled = false;
    fetch('/api/auth/session', {
      headers: { Authorization: `Bearer ${initialAdminSession.token}` },
    })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          setAuthToken(null);
          setAuthUser(null);
          try {
            sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
          } catch {
            // ignore
          }
          return;
        }
        const data = (await res.json()) as { user?: AuthUser };
        if (data.user) {
          setAuthUser(data.user);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialAdminSession.token]);

  useEffect(() => {
    const hasEnv = Boolean(
      (import.meta.env.VITE_SUPABASE_URL ?? '').trim() &&
        (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()
    );
    if (hasEnv || (state.settings.supabaseUrl.trim() && state.settings.supabaseAnonKey.trim())) {
      return;
    }
    let cancelled = false;
    fetch('/api/public-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { supabaseUrl?: string; supabaseAnonKey?: string } | null) => {
        if (cancelled || !data?.supabaseUrl || !data?.supabaseAnonKey) return;
        setState((prev) => {
          if (prev.settings.supabaseUrl.trim() && prev.settings.supabaseAnonKey.trim()) {
            return prev;
          }
          return {
            ...prev,
            settings: {
              ...prev.settings,
              supabaseUrl: prev.settings.supabaseUrl.trim() || data.supabaseUrl || '',
              supabaseAnonKey: prev.settings.supabaseAnonKey.trim() || data.supabaseAnonKey || '',
            },
          };
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const client = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
    if (!client) {
      setSupabaseStatus('not_configured');
      return;
    }
    let cancelled = false;
    let realtimeChannel: ReturnType<typeof client.channel> | null = null;

    const applyCloudSnapshot = (cfg: Partial<PersistedState>, updatedAt?: string) => {
      if (!Array.isArray(cfg.products) || !Array.isArray(cfg.orders)) return;
      const cloudMs = updatedAt ? Date.parse(String(updatedAt)) : 0;
      const localWriteMs = Number(localStorage.getItem(LAST_LOCAL_WRITE_KEY) || '0') || 0;
      if (cloudMs > 0 && cloudMs <= Math.max(lastCloudPushMsRef.current + 1000, localWriteMs)) {
        return;
      }
      // Prevent stale pre-reset cloud snapshots from resurrecting deleted/reset records
      const localResetAt = latestStateRef.current.factoryResetAt;
      if (localResetAt) {
        const localResetMs = Date.parse(localResetAt);
        const cloudResetMs = cfg.factoryResetAt ? Date.parse(String(cfg.factoryResetAt)) : 0;
        if (!cloudResetMs || (Number.isFinite(localResetMs) && cloudResetMs < localResetMs)) {
          return;
        }
      }
      suppressNextCloudPushRef.current = true;
      try {
        if (cloudMs > 0) {
          localStorage.setItem(LAST_LOCAL_WRITE_KEY, String(cloudMs));
        }
      } catch {
        // ignore
      }
      setState((prev) => {
        const nextRaw = cfg.rawMaterials ?? prev.rawMaterials;
        const nextSuppliers = reconcileSuppliersWithRawMaterials(
          cfg.suppliers ?? prev.suppliers,
          nextRaw
        );
        return {
          ...prev,
          ...cfg,
          rawMaterials: nextRaw,
          suppliers: nextSuppliers,
          khataProfiles: Array.isArray(cfg.khataProfiles) ? cfg.khataProfiles : prev.khataProfiles,
          customSuggestions: normalizeCustomSuggestions(cfg.customSuggestions ?? prev.customSuggestions),
          settings: normalizeLoadedSettings(cfg.settings, prev.settings),
        };
      });
    };

    (async () => {
      try {
        const { error } = await client.from('products').select('id').limit(1);
        if (cancelled) return;
        if (!error) {
          setSupabaseStatus('connected');
          if (!cloudHydratedRef.current) {
            cloudHydratedRef.current = true;
            const { data: snap } = await client
              .from('app_settings')
              .select('config, updated_at')
              .eq('id', 'erp_cloud_snapshot_v1')
              .maybeSingle();
            if (!cancelled && snap?.config && typeof snap.config === 'object') {
              const cfg = snap.config as Partial<PersistedState>;
              if (Array.isArray(cfg.products) && Array.isArray(cfg.orders)) {
                const cloudMs = snap.updated_at ? Date.parse(String(snap.updated_at)) : 0;
                const localMs = Number(localStorage.getItem(LAST_LOCAL_WRITE_KEY) || '0') || 0;
                const shouldHydrate =
                  !authToken || !hadLocalStorageOnBoot.current || (cloudMs > 0 && cloudMs > localMs);
                if (shouldHydrate) {
                  applyCloudSnapshot(cfg, snap.updated_at ? String(snap.updated_at) : undefined);
                }
              }
            }
          }

          // Real-time Supabase listener so updates from manager phone reach /staff or another phone immediately
          realtimeChannel = client
            .channel('erp-cloud-snapshot-sync')
            .on(
              'postgres_changes',
              {
                event: '*',
                schema: 'public',
                table: 'app_settings',
                filter: 'id=eq.erp_cloud_snapshot_v1',
              },
              (payload) => {
                const row = (payload.new ?? {}) as { config?: Partial<PersistedState>; updated_at?: string };
                if (row.config && typeof row.config === 'object') {
                  applyCloudSnapshot(row.config, row.updated_at);
                }
              }
            )
            .subscribe();
        } else if (error.code === 'PGRST205' || error.message.includes('schema cache')) {
          setSupabaseStatus('tables_missing');
        } else {
          setSupabaseStatus('not_configured');
        }
      } catch {
        if (!cancelled) setSupabaseStatus('not_configured');
      }
    })();
    return () => {
      cancelled = true;
      if (realtimeChannel) {
        void client.removeChannel(realtimeChannel);
      }
    };
  }, [authToken, state.settings.supabaseUrl, state.settings.supabaseAnonKey]);

  // Real-time same-browser cross-tab sync (storage event + BroadcastChannel)
  useEffect(() => {
    const applyExternalPayload = (parsed: Partial<PersistedState>) => {
      if (!Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) return;
      suppressNextLocalPersistRef.current = true;
      suppressNextCloudPushRef.current = true;
      setState((prev) => ({
        ...prev,
        ...parsed,
        settings: normalizeLoadedSettings(parsed.settings, prev.settings),
      }));
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        applyExternalPayload(JSON.parse(e.newValue) as Partial<PersistedState>);
      } catch {
        // ignore malformed storage event
      }
    };
    window.addEventListener('storage', onStorage);

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
      bc.onmessage = (ev: MessageEvent<Partial<PersistedState>>) => {
        if (ev.data && typeof ev.data === 'object') {
          applyExternalPayload(ev.data);
        }
      };
    }

    return () => {
      window.removeEventListener('storage', onStorage);
      if (bc) bc.close();
    };
  }, []);

  useEffect(() => {
    if (suppressNextLocalPersistRef.current) {
      suppressNextLocalPersistRef.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (initialRenderDoneRef.current) {
        localStorage.setItem(LAST_LOCAL_WRITE_KEY, String(Date.now()));
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
          bc.postMessage(state);
          bc.close();
        }
      } else {
        initialRenderDoneRef.current = true;
      }
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Fast auto-sync of ERP snapshot to Supabase when connected & authenticated (plus flush on pagehide)
  useEffect(() => {
    if (supabaseStatus !== 'connected' || !authToken) return;
    if (suppressNextCloudPushRef.current) {
      suppressNextCloudPushRef.current = false;
      return;
    }
    const client = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
    if (!client) return;

    let pushed = false;
    const pushSnapshot = () => {
      if (pushed) return;
      pushed = true;
      const snapState = latestStateRef.current;
      const { supabaseUrl: _u, supabaseAnonKey: _k, ...safeSettings } = snapState.settings;
      const snapshot = { ...snapState, settings: safeSettings };
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      lastCloudPushMsRef.current = nowMs;
      void client
        .from('app_settings')
        .upsert(
          {
            id: 'erp_cloud_snapshot_v1',
            config: snapshot,
            updated_at: nowIso,
          },
          { onConflict: 'id' }
        )
        .then(({ error }) => {
          if (!error) {
            try {
              localStorage.setItem(LAST_LOCAL_WRITE_KEY, String(nowMs));
            } catch {
              // ignore
            }
          }
        });
    };

    const timer = setTimeout(pushSnapshot, 150);
    const onHide = () => {
      if (document.visibilityState === 'hidden') pushSnapshot();
    };
    window.addEventListener('pagehide', pushSnapshot);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pagehide', pushSnapshot);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [authToken, state, supabaseStatus]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  const setSession = useCallback((token: string | null, user: AuthUser | null) => {
    setAuthToken(token);
    setAuthUser(user);
    try {
      if (typeof sessionStorage !== 'undefined') {
        if (token && user) {
          sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify({ token, user }));
        } else {
          sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setAuthUser(null);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const appendAudit = (
    logs: AuditLogEntry[],
    action: string,
    detail: string,
    actorRole: UserRole | 'Customer' = authUser?.role ?? 'Customer',
    actorName: string = authUser?.name ?? 'Public Customer'
  ): AuditLogEntry[] => {
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorRole,
      actorName,
      action,
      detail,
      createdAt: new Date().toISOString(),
    };
    return [entry, ...logs].slice(0, 300);
  };

  const addToCart = useCallback((productId: string, color: string, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === productId && c.color === color);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { productId, color, qty }];
    });
  }, []);

  const updateCartQty = useCallback((productId: string, color: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) {
        return prev.filter((c) => !(c.productId === productId && c.color === color));
      }
      return prev.map((c) => (c.productId === productId && c.color === color ? { ...c, qty } : c));
    });
  }, []);

  const removeFromCart = useCallback((productId: string, color: string) => {
    setCart((prev) => prev.filter((c) => !(c.productId === productId && c.color === color)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<{ ok: boolean; order?: Order; error?: string }> => {
      if (!input.items.length) {
        return { ok: false, error: 'অর্ডার কার্ট খালি।' };
      }

      for (const item of input.items) {
        if (item.productId.startsWith('custom-')) continue;
        const prod = state.products.find((p) => p.id === item.productId);
        if (!prod) {
          return { ok: false, error: `${item.name} পাওয়া যায়নি।` };
        }
        if (prod.stockQty < item.qty) {
          return {
            ok: false,
            error: `${prod.name}-এর পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${prod.stockQty})।`,
          };
        }
      }

      const subtotal = input.items.reduce((acc, i) => acc + i.lineTotal, 0);
      const netTotal = Math.max(0, subtotal - input.discountTotal + input.deliveryFee);
      const nowIso = new Date().toISOString();
      const todayStr = todayBdDate();
      const ym = `${todayStr.slice(2, 4)}${todayStr.slice(5, 7)}`;
      const orderCode = `MGL-${ym}-${Math.floor(1000 + Math.random() * 9000)}`;
      const rawPaid =
        input.paidAmount !== undefined
          ? Math.max(0, input.paidAmount)
          : input.paymentStatus === 'Paid'
            ? netTotal
            : 0;
      const paidAmount = Math.min(netTotal, rawPaid);
      const dueAmount = Math.max(0, netTotal - paidAmount);
      const paymentStatus: 'Paid' | 'Partial' | 'Due' =
        paidAmount >= netTotal && netTotal > 0
          ? 'Paid'
          : paidAmount > 0
            ? 'Partial'
            : 'Due';

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderCode,
        customerName: input.customerName.trim(),
        factoryName: input.factoryName?.trim() || undefined,
        district: input.district?.trim() || undefined,
        upazila: input.upazila?.trim() || undefined,
        customerPhone: input.customerPhone.trim(),
        customerAddress: input.customerAddress.trim(),
        deliveryZone: input.deliveryZone,
        transportName: input.transportName,
        platform: input.platform,
        status: input.platform === 'POS' ? 'Confirmed' : 'Pending',
        paymentMethod: input.paymentMethod,
        paymentStatus,
        paidAmount,
        bankName: input.bankName?.trim() || undefined,
        senderNumber: input.senderNumber?.trim() || undefined,
        trxId: input.trxId?.trim() || undefined,
        couponCode: input.couponCode?.trim(),
        subtotal,
        discountTotal: input.discountTotal,
        deliveryFee: input.deliveryFee,
        netTotal,
        notes: input.notes?.trim(),
        items: input.items,
        createdBy: input.createdBy,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const supabase = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
      if (supabase) {
        try {
          await supabase.rpc('place_order_atomic', {
            p_customer_name: newOrder.customerName,
            p_customer_phone: newOrder.customerPhone,
            p_customer_address: newOrder.customerAddress,
            p_delivery_zone: newOrder.deliveryZone,
            p_payment_method: newOrder.paymentMethod,
            p_trx_id: newOrder.trxId ?? '',
            p_coupon_code: newOrder.couponCode ?? '',
            p_delivery_fee: newOrder.deliveryFee,
            p_discount_total: newOrder.discountTotal,
            p_platform: newOrder.platform,
            p_items: newOrder.items,
          });
        } catch {
          // fallback cleanly to local state
        }
      }

      setState((prev) => {
        const nextProducts = prev.products.map((p) => {
          const orderedQty = input.items
            .filter((i) => i.productId === p.id)
            .reduce((s, i) => s + i.qty, 0);
          return orderedQty > 0 ? { ...p, stockQty: Math.max(0, p.stockQty - orderedQty) } : p;
        });

        const nextMovements: StockMovement[] = input.items
          .filter((item) => !item.productId.startsWith('custom-'))
          .map((item, idx) => ({
            id: `mov-${Date.now()}-${idx}`,
            productId: item.productId,
            productName: item.name,
            sku: item.sku,
            type: 'sale',
            qtyDelta: -item.qty,
            unitCost: item.unitCost,
            note: `অর্ডার ${orderCode} (${input.platform})`,
            performedBy: input.createdBy,
            createdAt: nowIso,
          }));

        const cleanPhone = input.customerPhone.replace(/\s+/g, '');
        const existingCust = prev.customers.find(
          (c) => c.phone.replace(/\s+/g, '') === cleanPhone
        );
        const custId = existingCust?.id ?? `cust-${Date.now()}`;
        let nextCustomers: Customer[];
        if (existingCust) {
          nextCustomers = prev.customers.map((c) =>
            c.id === existingCust.id
              ? {
                  ...c,
                  name: input.customerName.trim(),
                  factoryName: input.factoryName?.trim() || c.factoryName,
                  district: input.district?.trim() || c.district,
                  upazila: input.upazila?.trim() || c.upazila,
                  address: input.customerAddress.trim(),
                  defaultZone: input.deliveryZone,
                  totalOrders: c.totalOrders + 1,
                  totalSpent: c.totalSpent + netTotal,
                  bakiBalance: c.bakiBalance + dueAmount,
                  lastOrderAt: nowIso,
                }
              : c
          );
        } else {
          nextCustomers = [
            {
              id: custId,
              name: input.customerName.trim(),
              factoryName: input.factoryName?.trim() || undefined,
              district: input.district?.trim() || undefined,
              upazila: input.upazila?.trim() || undefined,
              phone: input.customerPhone.trim(),
              address: input.customerAddress.trim(),
              defaultZone: input.deliveryZone,
              totalOrders: 1,
              totalSpent: netTotal,
              bakiBalance: dueAmount,
              lastOrderAt: nowIso,
            },
            ...prev.customers,
          ];
        }

        // Sync unpaid order balance directly into Baki Khata
        let nextBaki = prev.bakiTransactions;
        if (dueAmount > 0) {
          const totalQty = input.items.reduce((s, i) => s + i.qty, 0);
          const avgRate = totalQty > 0 ? Math.round((netTotal / totalQty) * 100) / 100 : netTotal;
          const bakiEntry: BakiTransaction = {
            id: `bk-ord-${Date.now()}`,
            customerId: custId,
            customerName: newOrder.customerName,
            customerPhone: newOrder.customerPhone,
            type: 'sale_due',
            description: input.items.map((i) => `${i.name} × ${i.qty}`).join(', '),
            qty: totalQty,
            rate: avgRate,
            totalAmount: netTotal,
            paidAmount,
            paymentMethod: input.paymentMethod,
            bankName: newOrder.bankName,
            senderNumber: newOrder.senderNumber,
            trxId: newOrder.trxId,
            note: `চালান ${orderCode} থেকে বাকি`,
            date: todayStr,
            recordedBy: input.createdBy,
            createdAt: nowIso,
          };
          nextBaki = [bakiEntry, ...prev.bakiTransactions];
        }

        return {
          ...prev,
          products: nextProducts,
          orders: [newOrder, ...prev.orders],
          movements: [...nextMovements, ...prev.movements],
          customers: nextCustomers,
          bakiTransactions: nextBaki,
          auditLogs: appendAudit(
            prev.auditLogs,
            `${input.platform} অর্ডার তৈরি`,
            `চালান ${orderCode} · ${input.customerName} (মোট ৳${Math.round(netTotal)}, জমা ৳${Math.round(paidAmount)})`,
            authUser?.role ?? 'Customer',
            input.createdBy
          ),
        };
      });

      return { ok: true, order: newOrder };
    },
    [authUser, state.products, state.settings.supabaseAnonKey, state.settings.supabaseUrl]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, trackingNo?: string) => {
      setState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        if (!target) return prev;

        const wasRestored = target.status === 'Cancelled' || target.status === 'Returned';
        const willRestore = status === 'Cancelled' || status === 'Returned';
        const shouldRestoreStock = !wasRestored && willRestore;
        const shouldDeductAgain = wasRestored && !willRestore;

        let nextProducts = prev.products;
        let nextMovements = prev.movements;
        let nextCustomers = prev.customers;
        let nextBaki = prev.bakiTransactions;
        const nowIso = new Date().toISOString();
        const cleanPhone = target.customerPhone.replace(/\s+/g, '');
        const orderDue = Math.max(0, target.netTotal - target.paidAmount);

        if (shouldRestoreStock) {
          nextProducts = prev.products.map((p) => {
            const qty = target.items
              .filter((i) => i.productId === p.id)
              .reduce((s, i) => s + i.qty, 0);
            return qty > 0 ? { ...p, stockQty: p.stockQty + qty } : p;
          });
          const restockMovements: StockMovement[] = target.items
            .filter((item) => !item.productId.startsWith('custom-'))
            .map((item, idx) => ({
              id: `mov-ret-${Date.now()}-${idx}`,
              productId: item.productId,
              productName: item.name,
              sku: item.sku,
              type: 'return',
              qtyDelta: item.qty,
              unitCost: item.unitCost,
              note: `অর্ডার ${target.orderCode} (${status}) স্টক ফেরত`,
              performedBy: authUser?.name ?? 'System',
              createdAt: nowIso,
            }));
          nextMovements = [...restockMovements, ...prev.movements];
          // Reverse customer's spent & Baki balance for cancelled/returned order
          nextCustomers = prev.customers.map((c) =>
            c.phone.replace(/\s+/g, '') === cleanPhone
              ? {
                  ...c,
                  totalOrders: Math.max(0, c.totalOrders - 1),
                  totalSpent: Math.max(0, c.totalSpent - target.netTotal),
                  bakiBalance: Math.max(0, c.bakiBalance - orderDue),
                }
              : c
          );
          if (orderDue > 0) {
            nextBaki = prev.bakiTransactions.filter(
              (b) => !(b.id.startsWith('bk-ord-') && b.note.includes(target.orderCode))
            );
          }
        } else if (shouldDeductAgain) {
          nextProducts = prev.products.map((p) => {
            const qty = target.items
              .filter((i) => i.productId === p.id)
              .reduce((s, i) => s + i.qty, 0);
            return qty > 0 ? { ...p, stockQty: Math.max(0, p.stockQty - qty) } : p;
          });
          const matchedCust = prev.customers.find(
            (c) => c.phone.replace(/\s+/g, '') === cleanPhone
          );
          nextCustomers = prev.customers.map((c) =>
            c.phone.replace(/\s+/g, '') === cleanPhone
              ? {
                  ...c,
                  totalOrders: c.totalOrders + 1,
                  totalSpent: c.totalSpent + target.netTotal,
                  bakiBalance: c.bakiBalance + orderDue,
                }
              : c
          );
          if (
            orderDue > 0 &&
            !prev.bakiTransactions.some(
              (b) => b.id.startsWith('bk-ord-') && b.note.includes(target.orderCode)
            )
          ) {
            const totalQty = target.items.reduce((s, i) => s + i.qty, 0);
            const avgRate =
              totalQty > 0 ? Math.round((target.netTotal / totalQty) * 100) / 100 : target.netTotal;
            nextBaki = [
              {
                id: `bk-ord-${Date.now()}`,
                customerId: matchedCust?.id ?? target.customerId ?? `cust-${Date.now()}`,
                customerName: target.customerName,
                customerPhone: target.customerPhone,
                type: 'sale_due',
                description: target.items.map((i) => `${i.name} × ${i.qty}`).join(', '),
                qty: totalQty,
                rate: avgRate,
                totalAmount: target.netTotal,
                paidAmount: target.paidAmount,
                paymentMethod: target.paymentMethod,
                bankName: target.bankName,
                senderNumber: target.senderNumber,
                trxId: target.trxId,
                note: `চালান ${target.orderCode} থেকে বাকি`,
                date: todayBdDate(),
                recordedBy: authUser?.name ?? 'System',
                createdAt: nowIso,
              },
              ...prev.bakiTransactions,
            ];
          }
        }

        const nextOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                courierTrackingNo: trackingNo !== undefined ? trackingNo : o.courierTrackingNo,
                updatedAt: nowIso,
              }
            : o
        );

        return {
          ...prev,
          products: nextProducts,
          orders: nextOrders,
          movements: nextMovements,
          customers: nextCustomers,
          bakiTransactions: nextBaki,
          auditLogs: appendAudit(
            prev.auditLogs,
            'অর্ডার স্ট্যাটাস আপডেট',
            `${target.orderCode}: ${target.status} → ${status}`
          ),
        };
      });
    },
    [authUser]
  );

  const updateOrderPayment = useCallback(
    (orderId: string, paidAmount: number, paymentStatus: 'Paid' | 'Partial' | 'Due') => {
      setState((prev) => {
        const ord = prev.orders.find((o) => o.id === orderId);
        if (!ord) return prev;
        const extraPaid = Math.max(0, paidAmount - ord.paidAmount);
        const cleanPhone = ord.customerPhone.replace(/\s+/g, '');
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? { ...o, paidAmount, paymentStatus, updatedAt: new Date().toISOString() }
              : o
          ),
          customers:
            extraPaid > 0
              ? prev.customers.map((c) =>
                  c.phone.replace(/\s+/g, '') === cleanPhone
                    ? { ...c, bakiBalance: Math.max(0, c.bakiBalance - extraPaid) }
                    : c
                )
              : prev.customers,
          auditLogs: appendAudit(
            prev.auditLogs,
            'পেমেন্ট আপডেট',
            `চালান ${ord.orderCode} পেমেন্ট ${paymentStatus} (৳${paidAmount})`
          ),
        };
      });
    },
    [authUser]
  );

  const addProduct = useCallback(
    (prod: Omit<Product, 'id' | 'createdAt'>): Product => {
      const created: Product = {
        ...prod,
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        products: [created, ...prev.products],
        auditLogs: appendAudit(prev.auditLogs, 'নতুন প্রোডাক্ট যোগ', `${created.sku} — ${created.name}`),
      }));
      return created;
    },
    [authUser]
  );

  const updateProduct = useCallback(
    (id: string, patch: Partial<Product>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        auditLogs: appendAudit(
          prev.auditLogs,
          'প্রোডাক্ট আপডেট',
          `আপডেট: ${prev.products.find((p) => p.id === id)?.sku ?? id}`
        ),
      }));
    },
    [authUser]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.products.find((p) => p.id === id);
        if (!target) return prev;
        const snapshot: DeletedRecord = {
          id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          entityType: 'product',
          label: `${target.sku} — ${target.name}`,
          summary: `স্টক: ${target.stockQty} পিস · মূল্য ৳${target.retailPrice}`,
          data: target as unknown as Record<string, unknown>,
          deletedBy: authUser?.name ?? 'Manager',
          deletedRole: authUser?.role ?? 'manager',
          deletedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          products: prev.products.filter((p) => p.id !== id),
          deletedItems: [snapshot, ...prev.deletedItems],
          auditLogs: appendAudit(
            prev.auditLogs,
            'প্রোডাক্ট ডিলিট (রিস্টোরযোগ্য)',
            `ডিলিট: ${target.sku} — ${target.name}`
          ),
        };
      });
    },
    [authUser]
  );

  const recordStockMovement = useCallback(
    (input: {
      productId: string;
      type: 'in' | 'out' | 'damage' | 'return';
      qty: number;
      unitCost: number;
      supplierId?: string;
      invoiceNo?: string;
      paidAmount?: number;
      note: string;
    }): { ok: boolean; error?: string } => {
      if (input.qty <= 0) return { ok: false, error: 'পরিমাণ ০ এর বেশি হতে হবে।' };
      const prod = state.products.find((p) => p.id === input.productId);
      if (!prod) return { ok: false, error: 'প্রোডাক্ট পাওয়া যায়নি।' };

      const delta = input.type === 'in' || input.type === 'return' ? input.qty : -input.qty;
      if (delta < 0 && prod.stockQty < Math.abs(delta)) {
        return { ok: false, error: `পর্যাপ্ত স্টক নেই (বর্তমান: ${prod.stockQty})।` };
      }

      const supplier = state.suppliers.find((s) => s.id === input.supplierId);
      const totalCost = input.qty * input.unitCost;
      const paid = input.paidAmount ?? (input.type === 'in' ? totalCost : 0);
      const due = input.type === 'in' ? Math.max(0, totalCost - paid) : 0;

      const movement: StockMovement = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        type: input.type,
        qtyDelta: delta,
        unitCost: input.unitCost,
        supplierId: supplier?.id,
        supplierName: supplier?.name,
        invoiceNo: input.invoiceNo,
        paidAmount: input.type === 'in' ? paid : undefined,
        dueAmount: input.type === 'in' ? due : undefined,
        note: input.note,
        performedBy: authUser?.name ?? 'Manager',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === prod.id
            ? {
                ...p,
                stockQty: Math.max(0, p.stockQty + delta),
                purchaseCost: input.type === 'in' && input.unitCost > 0 ? input.unitCost : p.purchaseCost,
              }
            : p
        ),
        suppliers:
          input.type === 'in' && supplier
            ? prev.suppliers.map((s) =>
                s.id === supplier.id
                  ? {
                      ...s,
                      totalBilled: s.totalBilled + totalCost,
                      totalPaid: s.totalPaid + paid,
                      balanceDue: s.balanceDue + due,
                    }
                  : s
              )
            : prev.suppliers,
        movements: [movement, ...prev.movements],
        auditLogs: appendAudit(
          prev.auditLogs,
          `স্টক ${input.type.toUpperCase()}`,
          `${prod.sku}: ${delta > 0 ? '+' : ''}${delta} (${input.note})`
        ),
      }));

      return { ok: true };
    },
    [authUser, state.products, state.suppliers]
  );

  // Opening / Previous Warehouse Stock Entry (no supplier debt or cash outflow)
  const recordOpeningStockBatch = useCallback(
    (
      entries: Array<{ productId: string; mode: 'set' | 'add'; qty: number; note?: string }>
    ): { ok: boolean; count: number; error?: string } => {
      const valid = entries.filter((e) => Number.isFinite(e.qty) && e.qty >= 0);
      if (!valid.length) {
        return { ok: false, count: 0, error: 'সঠিক স্টক পরিমাণ দিন।' };
      }
      const nowIso = new Date().toISOString();
      const actor = authUser?.name ?? 'Manager';
      let appliedCount = 0;

      setState((prev) => {
        const nextProducts = [...prev.products];
        const newMovements: StockMovement[] = [];
        const details: string[] = [];

        valid.forEach((item, idx) => {
          const pIdx = nextProducts.findIndex((p) => p.id === item.productId);
          if (pIdx < 0) return;
          const prod = nextProducts[pIdx];
          const targetStock =
            item.mode === 'set' ? Math.max(0, Math.round(item.qty)) : Math.max(0, prod.stockQty + Math.round(item.qty));
          const delta = targetStock - prod.stockQty;
          if (delta === 0) return;
          appliedCount++;
          nextProducts[pIdx] = { ...prod, stockQty: targetStock };
          newMovements.push({
            id: `mov-op-${Date.now()}-${idx}`,
            productId: prod.id,
            productName: prod.name,
            sku: prod.sku,
            type: delta >= 0 ? 'in' : 'out',
            qtyDelta: delta,
            unitCost: prod.purchaseCost,
            note: item.note?.trim() || 'পূর্বের মজুদ / ওপেনিং স্টক',
            performedBy: actor,
            createdAt: nowIso,
          });
          details.push(`${prod.sku}: ${delta > 0 ? `+${delta}` : delta} (মোট ${targetStock})`);
        });

        if (newMovements.length === 0) return prev;
        return {
          ...prev,
          products: nextProducts,
          movements: [...newMovements, ...prev.movements],
          auditLogs: appendAudit(
            prev.auditLogs,
            'পূর্বের মজুদ / ওপেনিং স্টক',
            details.join(', ')
          ),
        };
      });

      return { ok: true, count: appliedCount };
    },
    [authUser]
  );

  // Staff & Payroll Actions
  const addStaffMember = useCallback(
    (staff: Omit<StaffMember, 'id'>) => {
      const created: StaffMember = { ...staff, id: `stf-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        staffMembers: [created, ...prev.staffMembers],
        auditLogs: appendAudit(
          prev.auditLogs,
          'নতুন স্টাফ যোগ',
          `${created.name} (${created.designation}) — মূল বেতন ৳${created.basicSalary}`
        ),
      }));
    },
    [authUser]
  );

  const updateStaffMember = useCallback(
    (id: string, patch: Partial<StaffMember>) => {
      setState((prev) => ({
        ...prev,
        staffMembers: prev.staffMembers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
    },
    []
  );

  const recordStaffLedgerEntry = useCallback(
    (input: {
      staffId: string;
      type: StaffLedgerType;
      units: number;
      amount: number;
      date: string;
      note: string;
    }) => {
      setState((prev) => {
        const staff = prev.staffMembers.find((s) => s.id === input.staffId);
        if (!staff) return prev;
        const entry: StaffLedgerEntry = {
          id: `sl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          staffId: staff.id,
          staffName: staff.name,
          type: input.type,
          units: input.units,
          amount: input.amount,
          date: input.date,
          note: input.note,
          recordedBy: authUser?.name ?? 'Manager',
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          staffLedger: [entry, ...prev.staffLedger],
          auditLogs: appendAudit(
            prev.auditLogs,
            `স্টাফ ${input.type}`,
            `${staff.name}: ৳${input.amount} (${input.note})`
          ),
        };
      });
    },
    [authUser]
  );

  const generateDailyTiffinForAll = useCallback(
    (date: string): number => {
      let addedCount = 0;
      setState((prev) => {
        const newEntries: StaffLedgerEntry[] = [];
        prev.staffMembers
          .filter((s) => s.active)
          .forEach((s) => {
            const alreadyGiven = prev.staffLedger.some(
              (l) => l.staffId === s.id && l.type === 'tiffin' && l.date === date
            );
            if (!alreadyGiven) {
              addedCount++;
              newEntries.push({
                id: `sl-tif-${date}-${s.id}`,
                staffId: s.id,
                staffName: s.name,
                type: 'tiffin',
                units: 1,
                amount: s.dailyTiffinRate || 10,
                date,
                note: `দৈনিক নাস্তা (${date})`,
                recordedBy: authUser?.name ?? 'Manager',
                createdAt: new Date().toISOString(),
              });
            }
          });
        if (!newEntries.length) return prev;
        return {
          ...prev,
          staffLedger: [...newEntries, ...prev.staffLedger],
          auditLogs: appendAudit(
            prev.auditLogs,
            'দৈনিক নাস্তা ভাতা অটো-জেনারেট',
            `${date} তারিখে ${newEntries.length} জন স্টাফের নাস্তা যোগ হয়েছে`
          ),
        };
      });
      return addedCount;
    },
    [authUser]
  );

  const generateMonthlyTiffinForAll = useCallback(
    (yearMonth: string): number => {
      const days = getDaysInMonth(yearMonth);
      let addedCount = 0;
      const nowIso = new Date().toISOString();
      const actor = authUser?.name ?? 'Manager';

      setState((prev) => {
        const existingKeys = new Set(
          prev.staffLedger
            .filter((l) => l.type === 'tiffin' && l.date.startsWith(yearMonth))
            .map((l) => `${l.staffId}::${l.date}`)
        );
        const newEntries: StaffLedgerEntry[] = [];
        const activeStaff = prev.staffMembers.filter((s) => s.active);

        for (let d = 1; d <= days; d++) {
          const dateStr = `${yearMonth}-${String(d).padStart(2, '0')}`;
          for (const s of activeStaff) {
            const key = `${s.id}::${dateStr}`;
            if (!existingKeys.has(key)) {
              existingKeys.add(key);
              addedCount++;
              newEntries.push({
                id: `sl-tif-${dateStr}-${s.id}`,
                staffId: s.id,
                staffName: s.name,
                type: 'tiffin',
                units: 1,
                amount: s.dailyTiffinRate || 10,
                date: dateStr,
                note: `মাসিক নাস্তা (${days} দিনের স্লট · ${dateStr})`,
                recordedBy: actor,
                createdAt: nowIso,
              });
            }
          }
        }
        if (!newEntries.length) return prev;
        return {
          ...prev,
          staffLedger: [...newEntries, ...prev.staffLedger],
          auditLogs: appendAudit(
            prev.auditLogs,
            'পুরো মাসের নাস্তা ভাতা অটো-জেনারেট',
            `${yearMonth} (${days} দিন) · ${activeStaff.length} জন সক্রিয় স্টাফের ${newEntries.length} দিন নাস্তা যোগ হয়েছে`
          ),
        };
      });

      return addedCount;
    },
    [authUser]
  );

  // Baki Khata Actions
  const addBakiEntry = useCallback(
    (input: {
      customerId?: string;
      customerName: string;
      customerPhone: string;
      customerAddress?: string;
      description: string;
      qty: number;
      rate: number;
      paidAmount: number;
      paymentMethod: PaymentMethod;
      bankName?: string;
      senderNumber?: string;
      trxId?: string;
      note: string;
      date: string;
    }) => {
      const totalAmount = Math.round(input.qty * input.rate);
      const due = Math.max(0, totalAmount - input.paidAmount);
      const nowIso = new Date().toISOString();
      const cleanPhone = input.customerPhone.replace(/\s+/g, '');

      setState((prev) => {
        const existing =
          (input.customerId ? prev.customers.find((c) => c.id === input.customerId) : undefined) ??
          (cleanPhone
            ? prev.customers.find((c) => c.phone.replace(/\s+/g, '') === cleanPhone)
            : undefined) ??
          prev.customers.find(
            (c) => c.name.trim().toLowerCase() === input.customerName.trim().toLowerCase()
          );
        const custId = existing?.id ?? `cust-${Date.now()}`;
        const nextCustomers = existing
          ? prev.customers.map((c) =>
              c.id === existing.id
                ? {
                    ...c,
                    name: input.customerName.trim() || c.name,
                    phone: input.customerPhone.trim() || c.phone,
                    address: input.customerAddress?.trim() || c.address,
                    totalOrders: c.totalOrders + 1,
                    totalSpent: c.totalSpent + totalAmount,
                    bakiBalance: c.bakiBalance + due,
                    lastOrderAt: nowIso,
                  }
                : c
            )
          : [
              {
                id: custId,
                name: input.customerName.trim(),
                phone: input.customerPhone.trim() || '01700000000',
                address: input.customerAddress?.trim() || '',
                defaultZone: 'inside_dhaka' as DeliveryZone,
                totalOrders: 1,
                totalSpent: totalAmount,
                bakiBalance: due,
                lastOrderAt: nowIso,
              },
              ...prev.customers,
            ];

        const txn: BakiTransaction = {
          id: `bk-${Date.now()}`,
          customerId: custId,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim() || existing?.phone || '',
          type: 'sale_due',
          description: input.description.trim(),
          qty: input.qty,
          rate: input.rate,
          totalAmount,
          paidAmount: input.paidAmount,
          paymentMethod: input.paymentMethod,
          bankName: input.bankName?.trim() || undefined,
          senderNumber: input.senderNumber?.trim() || undefined,
          trxId: input.trxId?.trim() || undefined,
          note: input.note.trim(),
          date: input.date,
          recordedBy: authUser?.name ?? 'Manager',
          createdAt: nowIso,
        };

        return {
          ...prev,
          customers: nextCustomers,
          bakiTransactions: [txn, ...prev.bakiTransactions],
          auditLogs: appendAudit(
            prev.auditLogs,
            'বাকি খাতা এন্ট্রি',
            `${txn.customerName} (${txn.customerPhone}): মোট ৳${totalAmount}, জমা ৳${input.paidAmount}, বাকি ৳${due}`
          ),
        };
      });
    },
    [authUser]
  );

  const recordBakiPayment = useCallback(
    (input: {
      customerId: string;
      amount: number;
      paymentMethod: PaymentMethod;
      bankName?: string;
      senderNumber?: string;
      trxId?: string;
      note: string;
      date: string;
    }) => {
      if (input.amount <= 0) return;
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const cust = prev.customers.find((c) => c.id === input.customerId);
        if (!cust) return prev;
        const txn: BakiTransaction = {
          id: `bk-pay-${Date.now()}`,
          customerId: cust.id,
          customerName: cust.name,
          customerPhone: cust.phone,
          type: 'payment_received',
          description: `বাকি আদায় (${input.paymentMethod}${input.bankName ? ` · ${input.bankName}` : ''})`,
          qty: 1,
          rate: input.amount,
          totalAmount: 0,
          paidAmount: input.amount,
          paymentMethod: input.paymentMethod,
          bankName: input.bankName?.trim() || undefined,
          senderNumber: input.senderNumber?.trim() || undefined,
          trxId: input.trxId?.trim() || undefined,
          note: input.note.trim() || `${input.paymentMethod} মাধ্যমে জমা`,
          date: input.date,
          recordedBy: authUser?.name ?? 'Manager',
          createdAt: nowIso,
        };
        return {
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === cust.id
              ? { ...c, bakiBalance: Math.max(0, c.bakiBalance - input.amount) }
              : c
          ),
          bakiTransactions: [txn, ...prev.bakiTransactions],
          auditLogs: appendAudit(
            prev.auditLogs,
            'বাকি টাকা আদায়',
            `${cust.name}: ৳${input.amount} (${input.paymentMethod})`
          ),
        };
      });
    },
    [authUser]
  );

  // Raw Material, Supplier Ledger Sync, Van Drivers & Bank Loans
  const addRawMaterialPurchase = useCallback(
    (input: Omit<RawMaterialPurchase, 'id' | 'recordedBy' | 'createdAt'>) => {
      const nowIso = new Date().toISOString();
      const actor = authUser?.name ?? 'Manager';
      const isPayment = input.entryType === 'payment';
      const cleanSupName = (input.supplierName || '').trim() || 'স্থানীয় সাপ্লায়ার';

      setState((prev) => {
        const existingSup =
          (input.supplierId ? prev.suppliers.find((s) => s.id === input.supplierId) : undefined) ??
          prev.suppliers.find((s) => s.name.trim().toLowerCase() === cleanSupName.toLowerCase());

        const supId = existingSup?.id ?? `sup-${Date.now()}`;
        const billedDelta = isPayment ? 0 : Math.max(0, input.totalCost);
        const paidDelta = Math.max(0, input.paidAmount);

        const nextSuppliers: Supplier[] = existingSup
          ? prev.suppliers.map((s) => {
              if (s.id !== existingSup.id) return s;
              const nextBilled = s.totalBilled + billedDelta;
              const nextPaid = s.totalPaid + paidDelta;
              return {
                ...s,
                materialSpecialty: s.materialSpecialty || input.materialName,
                totalBilled: nextBilled,
                totalPaid: nextPaid,
                balanceDue: Math.max(0, nextBilled - nextPaid),
              };
            })
          : [
              {
                id: supId,
                name: cleanSupName,
                contactPerson: '',
                phone: '',
                address: '',
                materialSpecialty: input.materialName,
                active: true,
                totalBilled: billedDelta,
                totalPaid: paidDelta,
                balanceDue: Math.max(0, billedDelta - paidDelta),
              },
              ...prev.suppliers,
            ];

        const entry: RawMaterialPurchase = {
          ...input,
          entryType: isPayment ? 'payment' : 'purchase',
          supplierId: supId,
          supplierName: existingSup?.name ?? cleanSupName,
          totalCost: billedDelta,
          paidAmount: paidDelta,
          dueAmount: isPayment ? 0 : Math.max(0, billedDelta - paidDelta),
          id: `${isPayment ? 'rm-pay' : 'rm'}-${Date.now()}`,
          recordedBy: actor,
          createdAt: nowIso,
        };

        return {
          ...prev,
          suppliers: nextSuppliers,
          rawMaterials: [entry, ...prev.rawMaterials],
          auditLogs: appendAudit(
            prev.auditLogs,
            isPayment ? 'সাপ্লায়ার / কাঁচামাল জমা' : 'কাঁচামাল/পাউডার ক্রয়',
            isPayment
              ? `${entry.supplierName} — জমা ৳${entry.paidAmount}`
              : `${entry.materialName} (${entry.qtyKg} কেজি, ${entry.supplierName}) = ৳${entry.totalCost}, জমা ৳${entry.paidAmount}`
          ),
        };
      });
    },
    [authUser]
  );

  const addVanDriver = useCallback(
    (driver: Omit<VanDriver, 'id'>) => {
      const created: VanDriver = { ...driver, id: `van-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        vanDrivers: [...prev.vanDrivers, created],
        auditLogs: appendAudit(prev.auditLogs, 'নতুন ভ্যান চালক যোগ', created.name),
      }));
    },
    [authUser]
  );

  const updateVanDriver = useCallback(
    (id: string, patch: Partial<VanDriver>) => {
      setState((prev) => ({
        ...prev,
        vanDrivers: prev.vanDrivers.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
    },
    []
  );

  const recordVanDelivery = useCallback(
    (input: Omit<VanDeliveryLog, 'id' | 'recordedBy' | 'createdAt'>) => {
      const entry: VanDeliveryLog = {
        ...input,
        id: `vlog-${Date.now()}`,
        recordedBy: authUser?.name ?? 'Manager',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        vanLogs: [entry, ...prev.vanLogs],
        auditLogs: appendAudit(
          prev.auditLogs,
          entry.entryType === 'advance'
            ? 'ভ্যান চালক অগ্রিম'
            : entry.entryType === 'weekly_clear'
            ? 'ভ্যান চালক সাপ্তাহিক বিল ক্লিয়ার'
            : 'ভ্যানগাড়ি ডেলিভারি হিসাব',
          `${entry.driverName}: ${entry.piecesDelivered} পিস · বিল ৳${entry.totalWage} · পরিশোধ ৳${entry.paidAmount}`
        ),
      }));
    },
    [authUser]
  );

  const updateVanDeliveryLog = useCallback(
    (
      id: string,
      patch: Partial<Pick<VanDeliveryLog, 'paidAmount' | 'date' | 'courierLocation' | 'note'>>
    ) => {
      setState((prev) => {
        const target = prev.vanLogs.find((v) => v.id === id);
        if (!target) return prev;
        const nextPaid =
          patch.paidAmount !== undefined ? Math.max(0, patch.paidAmount) : target.paidAmount;
        return {
          ...prev,
          vanLogs: prev.vanLogs.map((v) =>
            v.id === id
              ? {
                  ...v,
                  ...patch,
                  paidAmount: nextPaid,
                }
              : v
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            'ভ্যান হিসাব সংশোধন',
            `${target.driverName}: পরিশোধ ৳${target.paidAmount} → ৳${nextPaid}`
          ),
        };
      });
    },
    []
  );

  // Load/Unload Labor Entry (evenly credits selected staff ledger)
  const addLoadUnloadEntry = useCallback(
    (input: Omit<LoadUnloadEntry, 'id' | 'recordedBy' | 'createdAt'>) => {
      const nowIso = new Date().toISOString();
      const actor = authUser?.name ?? 'Manager';
      const entry: LoadUnloadEntry = {
        ...input,
        id: `lu-${Date.now()}`,
        recordedBy: actor,
        createdAt: nowIso,
      };
      setState((prev) => {
        const count = input.staffIds.length;
        const perStaff = count > 0 ? Math.round(input.totalWage / count) : 0;
        const staffLedgers: StaffLedgerEntry[] =
          count > 0 && perStaff > 0
            ? input.staffIds
                .map((sid) => {
                  const st = prev.staffMembers.find((s) => s.id === sid);
                  if (!st) return null;
                  return {
                    id: `sl-lu-${Date.now()}-${sid}`,
                    staffId: st.id,
                    staffName: st.name,
                    type: 'load_unload' as StaffLedgerType,
                    units: input.qty,
                    amount: perStaff,
                    date: input.date,
                    note: `${input.mode === 'load' ? 'গাড়ি লোড' : 'গাড়ি আনলোড'}: ${input.partyName} (${input.materialType} × ${input.qty})`,
                    recordedBy: actor,
                    createdAt: nowIso,
                  };
                })
                .filter((x): x is StaffLedgerEntry => Boolean(x))
            : [];

        return {
          ...prev,
          loadUnloadLogs: [entry, ...prev.loadUnloadLogs],
          staffLedger: [...staffLedgers, ...prev.staffLedger],
          auditLogs: appendAudit(
            prev.auditLogs,
            input.mode === 'load' ? 'গাড়ি লোড হিসাব' : 'গাড়ি আনলোড হিসাব',
            `${input.partyName} · ${input.materialType} × ${input.qty} = ৳${input.totalWage} (${count} জন স্টাফ)`
          ),
        };
      });
    },
    [authUser]
  );

  // Daily Machine Production Entry
  const addProductionEntry = useCallback(
    (
      input: Omit<ProductionEntry, 'id' | 'recordedBy' | 'createdAt' | 'netGoodQty'> & {
        syncToStock?: boolean;
        addOvertimeToOperators?: boolean;
      }
    ) => {
      const nowIso = new Date().toISOString();
      const actor = authUser?.name ?? 'Manager';
      const netGoodQty = Math.max(0, input.goodQty - input.badQty);
      const { syncToStock, addOvertimeToOperators, ...rest } = input;
      const shiftLabel =
        input.shift === 'day'
          ? 'দিন'
          : input.shift === 'night'
            ? 'রাত'
            : input.shift === 'both'
              ? 'দিন + রাত'
              : input.shift === 'sick_leave'
                ? 'অসুস্থ / ছুটি'
                : input.customShiftLabel?.trim() || 'কাস্টম শিফট';

      const entry: ProductionEntry = {
        ...rest,
        netGoodQty,
        syncedToStock: Boolean(syncToStock && input.linkedProductId && netGoodQty > 0),
        id: `prd-${Date.now()}`,
        recordedBy: actor,
        createdAt: nowIso,
      };
      setState((prev) => {
        let nextProducts = prev.products;
        let nextMovements = prev.movements;
        let nextStaffLedger = prev.staffLedger;

        if (syncToStock && input.linkedProductId && netGoodQty > 0) {
          const prod = prev.products.find((p) => p.id === input.linkedProductId);
          if (prod) {
            nextProducts = prev.products.map((p) =>
              p.id === prod.id ? { ...p, stockQty: p.stockQty + netGoodQty } : p
            );
            nextMovements = [
              {
                id: `mov-prd-${Date.now()}`,
                productId: prod.id,
                productName: prod.name,
                sku: prod.sku,
                type: 'in',
                qtyDelta: netGoodQty,
                unitCost: prod.purchaseCost,
                note: `প্রোডাকশন (${input.machineName} · ${shiftLabel})`,
                performedBy: actor,
                createdAt: nowIso,
              },
              ...prev.movements,
            ];
          }
        }

        if (
          addOvertimeToOperators &&
          input.overtimeMode &&
          input.overtimeMode !== 'none'
        ) {
          const opNames = [input.operator1, input.operator2]
            .map((n) => (n ?? '').trim().toLowerCase())
            .filter(Boolean);
          const matchedStaff = prev.staffMembers.filter((s) =>
            opNames.some((n) => s.name.trim().toLowerCase() === n)
          );
          const otLedgers: StaffLedgerEntry[] = [];
          matchedStaff.forEach((st) => {
            const amount =
              input.overtimeMode === 'standard'
                ? Math.round((st.basicSalary / 30) * 2)
                : Math.max(0, Math.round(input.overtimeAmount || 0));
            if (amount > 0) {
              otLedgers.push({
                id: `sl-ot-prd-${Date.now()}-${st.id}`,
                staffId: st.id,
                staffName: st.name,
                type: input.overtimeMode === 'standard' ? 'overtime' : 'extra_ot',
                units: input.overtimeMode === 'standard' ? 1 : 0,
                amount,
                date: input.date,
                note: `মেশিন ওভারটাইম (${input.machineName} · ${shiftLabel})${input.overtimeNote ? ` · ${input.overtimeNote}` : ''}`,
                recordedBy: actor,
                createdAt: nowIso,
              });
            }
          });
          if (otLedgers.length > 0) {
            nextStaffLedger = [...otLedgers, ...prev.staffLedger];
          }
        }

        return {
          ...prev,
          products: nextProducts,
          movements: nextMovements,
          staffLedger: nextStaffLedger,
          productionLogs: [entry, ...prev.productionLogs],
          auditLogs: appendAudit(
            prev.auditLogs,
            'দৈনিক প্রোডাকশন এন্ট্রি',
            `${input.machineName} (${shiftLabel}) · ${input.dieName}: ভালো ${input.goodQty}, কাটা ${input.badQty}, নিট ${netGoodQty}`
          ),
        };
      });
    },
    [authUser]
  );

  // Return Casing / Damage / Money Less Entry
  const addReturnDamageEntry = useCallback(
    (input: Omit<ReturnDamageEntry, 'id' | 'recordedBy' | 'createdAt'>): { ok: boolean; error?: string } => {
      if (input.mode === 'replacement' && input.productId) {
        const prod = state.products.find((p) => p.id === input.productId);
        if (!prod || prod.stockQty < input.qty) {
          return {
            ok: false,
            error: `রিপ্লেসমেন্টের জন্য পর্যাপ্ত ভালো স্টক নেই (বর্তমান: ${prod?.stockQty ?? 0})।`,
          };
        }
      }
      const nowIso = new Date().toISOString();
      const actor = authUser?.name ?? 'Manager';
      const entry: ReturnDamageEntry = {
        ...input,
        id: `rd-${Date.now()}`,
        recordedBy: actor,
        createdAt: nowIso,
      };
      setState((prev) => {
        let nextCustomers = prev.customers;
        let nextBaki = prev.bakiTransactions;
        let nextProducts = prev.products;
        let nextMovements = prev.movements;

        if (input.mode === 'money_less' && input.totalAmount > 0) {
          const cleanPhone = input.partyPhone.replace(/\s+/g, '');
          const matched = prev.customers.find(
            (c) => (input.customerId && c.id === input.customerId) || c.phone.replace(/\s+/g, '') === cleanPhone
          );
          if (matched) {
            nextCustomers = prev.customers.map((c) =>
              c.id === matched.id
                ? { ...c, bakiBalance: Math.max(0, c.bakiBalance - input.totalAmount) }
                : c
            );
            nextBaki = [
              {
                id: `bk-less-${Date.now()}`,
                customerId: matched.id,
                customerName: matched.name,
                customerPhone: matched.phone,
                type: 'payment_received',
                description: `রিটার্ন/ড্যামেজ টাকা লেস (${input.productDescription} × ${input.qty})`,
                qty: input.qty,
                rate: input.rate,
                totalAmount: 0,
                paidAmount: input.totalAmount,
                paymentMethod: 'Cash',
                note: input.orderCode ? `চালান ${input.orderCode} থেকে লেস` : input.note || 'ড্যামেজ লেস',
                date: input.date,
                recordedBy: actor,
                createdAt: nowIso,
              },
              ...prev.bakiTransactions,
            ];
          }
        } else if (input.mode === 'replacement' && input.productId && input.qty > 0) {
          const prod = prev.products.find((p) => p.id === input.productId);
          if (prod) {
            nextProducts = prev.products.map((p) =>
              p.id === prod.id ? { ...p, stockQty: Math.max(0, p.stockQty - input.qty) } : p
            );
            nextMovements = [
              {
                id: `mov-rep-${Date.now()}`,
                productId: prod.id,
                productName: prod.name,
                sku: prod.sku,
                type: 'damage',
                qtyDelta: -input.qty,
                unitCost: prod.purchaseCost,
                note: `রিটার্ন রিপ্লেসমেন্ট (${input.partyName})`,
                performedBy: actor,
                createdAt: nowIso,
              },
              ...prev.movements,
            ];
          }
        }

        return {
          ...prev,
          customers: nextCustomers,
          bakiTransactions: nextBaki,
          products: nextProducts,
          movements: nextMovements,
          returnDamages: [entry, ...prev.returnDamages],
          auditLogs: appendAudit(
            prev.auditLogs,
            input.mode === 'money_less' ? 'রিটার্ন/ড্যামেজ টাকা লেস' : 'রিটার্ন রিপ্লেসমেন্ট',
            `${input.partyName} · ${input.productDescription} (${input.qty} পিস, ৳${input.totalAmount})`
          ),
        };
      });
      return { ok: true };
    },
    [authUser, state.products]
  );

  // Making Orders
  const addMakingOrder = useCallback(
    (input: {
      companyName: string;
      address: string;
      phone: string;
      productDescription: string;
      qty: number;
      rate: number;
      initialPaidAmount: number;
      paymentMethod: PaymentMethod;
      bankName?: string;
      senderNumber?: string;
      trxId?: string;
      date: string;
      note?: string;
    }) => {
      const nowIso = new Date().toISOString();
      const actor = authUser?.name ?? 'Manager';
      const totalAmount = Math.round(input.qty * input.rate);
      const paidAmount = Math.max(0, Math.min(totalAmount, input.initialPaidAmount));
      const dueAmount = Math.max(0, totalAmount - paidAmount);
      const payments: MakingOrderPayment[] =
        paidAmount > 0
          ? [
              {
                id: `mkp-${Date.now()}`,
                amount: paidAmount,
                paymentMethod: input.paymentMethod,
                bankName: input.bankName,
                senderNumber: input.senderNumber,
                trxId: input.trxId,
                date: input.date,
                note: 'প্রাথমিক অ্যাডভান্স পেমেন্ট',
                recordedBy: actor,
              },
            ]
          : [];
      const order: MakingOrder = {
        id: `mk-${Date.now()}`,
        companyName: input.companyName.trim(),
        address: input.address.trim(),
        phone: input.phone.trim(),
        productDescription: input.productDescription.trim(),
        qty: input.qty,
        rate: input.rate,
        totalAmount,
        paidAmount,
        dueAmount,
        status: 'Pending',
        payments,
        date: input.date,
        note: input.note?.trim(),
        recordedBy: actor,
        createdAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        makingOrders: [order, ...prev.makingOrders],
        auditLogs: appendAudit(
          prev.auditLogs,
          'নতুন মেকিং অর্ডার',
          `${order.companyName} · ${order.productDescription} (মোট ৳${totalAmount}, জমা ৳${paidAmount})`
        ),
      }));
    },
    [authUser]
  );

  const recordMakingPayment = useCallback(
    (input: {
      orderId: string;
      amount: number;
      paymentMethod: PaymentMethod;
      bankName?: string;
      senderNumber?: string;
      trxId?: string;
      date: string;
      note?: string;
    }) => {
      if (input.amount <= 0) return;
      const actor = authUser?.name ?? 'Manager';
      setState((prev) => {
        const target = prev.makingOrders.find((m) => m.id === input.orderId);
        if (!target) return prev;
        const payment: MakingOrderPayment = {
          id: `mkp-${Date.now()}`,
          amount: input.amount,
          paymentMethod: input.paymentMethod,
          bankName: input.bankName,
          senderNumber: input.senderNumber,
          trxId: input.trxId,
          date: input.date,
          note: input.note,
          recordedBy: actor,
        };
        const nextPaid = target.paidAmount + input.amount;
        const nextDue = Math.max(0, target.totalAmount - nextPaid);
        return {
          ...prev,
          makingOrders: prev.makingOrders.map((m) =>
            m.id === input.orderId
              ? {
                  ...m,
                  paidAmount: nextPaid,
                  dueAmount: nextDue,
                  payments: [...m.payments, payment],
                }
              : m
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            'মেকিং অর্ডার পেমেন্ট জমা',
            `${target.companyName}: ৳${input.amount} (${input.paymentMethod})`
          ),
        };
      });
    },
    [authUser]
  );

  const updateMakingOrderStatus = useCallback(
    (orderId: string, status: MakingOrder['status']) => {
      setState((prev) => ({
        ...prev,
        makingOrders: prev.makingOrders.map((m) => (m.id === orderId ? { ...m, status } : m)),
      }));
    },
    []
  );

  // Archive Delete & Super Admin Restore
  const archiveAndDeleteRecord = useCallback(
    (entityType: DeletedEntityType, id: string): boolean => {
      let deleted = false;
      const actor = authUser?.name ?? 'Manager';
      const role: UserRole = authUser?.role ?? 'manager';
      const nowIso = new Date().toISOString();

      setState((prev) => {
        let label = id;
        let summary = '';
        let snapshotData: Record<string, unknown> | null = null;
        const patch: Partial<PersistedState> = {};

        if (entityType === 'order') {
          const item = prev.orders.find((o) => o.id === id);
          if (item) {
            label = `অর্ডার ${item.orderCode}`;
            summary = `${item.customerName} · মোট ৳${item.netTotal}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.orders = prev.orders.filter((o) => o.id !== id);
            if (item.status !== 'Cancelled' && item.status !== 'Returned') {
              patch.products = prev.products.map((p) => {
                const qty = item.items
                  .filter((i) => i.productId === p.id)
                  .reduce((s, i) => s + i.qty, 0);
                return qty > 0 ? { ...p, stockQty: p.stockQty + qty } : p;
              });
              const cleanPhone = item.customerPhone.replace(/\s+/g, '');
              const orderDue = Math.max(0, item.netTotal - item.paidAmount);
              patch.customers = prev.customers.map((c) =>
                c.phone.replace(/\s+/g, '') === cleanPhone
                  ? {
                      ...c,
                      totalOrders: Math.max(0, c.totalOrders - 1),
                      totalSpent: Math.max(0, c.totalSpent - item.netTotal),
                      bakiBalance: Math.max(0, c.bakiBalance - orderDue),
                    }
                  : c
              );
              if (orderDue > 0) {
                patch.bakiTransactions = prev.bakiTransactions.filter(
                  (b) => !(b.id.startsWith('bk-ord-') && b.note.includes(item.orderCode))
                );
              }
            }
          }
        } else if (entityType === 'expense') {
          const item = prev.expenses.find((e) => e.id === id);
          if (item) {
            label = `ব্যয়: ${item.title}`;
            summary = `${item.category} · ৳${item.amount}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.expenses = prev.expenses.filter((e) => e.id !== id);
          }
        } else if (entityType === 'raw_material') {
          const item = prev.rawMaterials.find((r) => r.id === id);
          if (item) {
            label =
              item.entryType === 'payment'
                ? `সাপ্লায়ার জমা: ${item.supplierName}`
                : `কাঁচামাল: ${item.materialName}`;
            summary =
              item.entryType === 'payment'
                ? `${item.supplierName} · জমা ৳${item.paidAmount}`
                : `${item.supplierName} · মোট ৳${item.totalCost} · জমা ৳${item.paidAmount}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.rawMaterials = prev.rawMaterials.filter((r) => r.id !== id);
            const itemBilled = item.entryType === 'payment' ? 0 : Math.max(0, item.totalCost);
            const itemPaid = Math.max(0, item.paidAmount);
            const cleanSup = (item.supplierName || '').trim().toLowerCase();
            patch.suppliers = prev.suppliers.map((s) => {
              if (s.id !== item.supplierId && s.name.trim().toLowerCase() !== cleanSup) return s;
              const nextBilled = Math.max(0, s.totalBilled - itemBilled);
              const nextPaid = Math.max(0, s.totalPaid - itemPaid);
              return {
                ...s,
                totalBilled: nextBilled,
                totalPaid: nextPaid,
                balanceDue: Math.max(0, nextBilled - nextPaid),
              };
            });
          }
        } else if (entityType === 'van_log') {
          const item = prev.vanLogs.find((v) => v.id === id);
          if (item) {
            label = `ভ্যান হিসাব: ${item.driverName}`;
            summary = `${item.piecesDelivered} পিস · ৳${item.totalWage}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.vanLogs = prev.vanLogs.filter((v) => v.id !== id);
          }
        } else if (entityType === 'load_unload') {
          const item = prev.loadUnloadLogs.find((l) => l.id === id);
          if (item) {
            label = `লোড/আনলোড: ${item.partyName}`;
            summary = `${item.materialType} × ${item.qty} · ৳${item.totalWage}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.loadUnloadLogs = prev.loadUnloadLogs.filter((l) => l.id !== id);
          }
        } else if (entityType === 'production') {
          const item = prev.productionLogs.find((p) => p.id === id);
          if (item) {
            label = `প্রোডাকশন: ${item.machineName}`;
            summary = `${item.dieName} · নিট ${item.netGoodQty} পিস`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.productionLogs = prev.productionLogs.filter((p) => p.id !== id);
          }
        } else if (entityType === 'return_damage') {
          const item = prev.returnDamages.find((r) => r.id === id);
          if (item) {
            label = `রিটার্ন/ড্যামেজ: ${item.partyName}`;
            summary = `${item.productDescription} · ৳${item.totalAmount}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.returnDamages = prev.returnDamages.filter((r) => r.id !== id);
          }
        } else if (entityType === 'making_order') {
          const item = prev.makingOrders.find((m) => m.id === id);
          if (item) {
            label = `মেকিং অর্ডার: ${item.companyName}`;
            summary = `${item.productDescription} · ৳${item.totalAmount}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.makingOrders = prev.makingOrders.filter((m) => m.id !== id);
          }
        } else if (entityType === 'product') {
          const item = prev.products.find((p) => p.id === id);
          if (item) {
            label = `প্রোডাক্ট: ${item.name}`;
            summary = `${item.sku} · ৳${item.retailPrice}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.products = prev.products.filter((p) => p.id !== id);
          }
        } else if (entityType === 'baki_txn') {
          const item = prev.bakiTransactions.find((b) => b.id === id);
          if (item) {
            label = `বাকি খাতা: ${item.customerName}`;
            summary = `${item.description} · মোট ৳${item.totalAmount}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.bakiTransactions = prev.bakiTransactions.filter((b) => b.id !== id);
            const cleanPhone = item.customerPhone.replace(/\s+/g, '');
            const deltaBaki =
              item.type === 'sale_due'
                ? -Math.max(0, item.totalAmount - item.paidAmount)
                : item.paidAmount;
            patch.customers = prev.customers.map((c) =>
              c.id === item.customerId || c.phone.replace(/\s+/g, '') === cleanPhone
                ? { ...c, bakiBalance: Math.max(0, c.bakiBalance + deltaBaki) }
                : c
            );
          }
        } else if (entityType === 'daily_cash_in') {
          const item = prev.dailyCashIns.find((d) => d.id === id);
          if (item) {
            label = `কালেকশন: ${item.partyName}`;
            summary = `হাওলাদ/নগদ ক্যাশ-ইন · ৳${item.amount}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.dailyCashIns = prev.dailyCashIns.filter((d) => d.id !== id);
          }
        } else if (entityType === 'staff_ledger') {
          const item = prev.staffLedger.find((s) => s.id === id);
          if (item) {
            label = `স্টাফ লেনদেন: ${item.staffName}`;
            summary = `${item.note} · ${item.date} · ৳${item.amount}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.staffLedger = prev.staffLedger.filter((s) => s.id !== id);
          }
        } else if (entityType === 'stock_movement') {
          const item = prev.movements.find((m) => m.id === id);
          if (item) {
            label = `স্টক মুভমেন্ট: ${item.productName}`;
            summary = `${item.qtyDelta > 0 ? `+${item.qtyDelta}` : item.qtyDelta} পিস · ${item.note}`;
            snapshotData = item as unknown as Record<string, unknown>;
            patch.movements = prev.movements.filter((m) => m.id !== id);
            patch.products = prev.products.map((p) =>
              p.id === item.productId
                ? { ...p, stockQty: Math.max(0, p.stockQty - item.qtyDelta) }
                : p
            );
            if (item.type === 'in' && item.supplierId) {
              const billed = Math.max(0, item.qtyDelta) * (item.unitCost || 0);
              const paid = item.paidAmount ?? 0;
              const due = item.dueAmount ?? 0;
              patch.suppliers = prev.suppliers.map((s) =>
                s.id === item.supplierId
                  ? {
                      ...s,
                      totalBilled: Math.max(0, s.totalBilled - billed),
                      totalPaid: Math.max(0, s.totalPaid - paid),
                      balanceDue: Math.max(0, s.balanceDue - due),
                    }
                  : s
              );
            }
          }
        }

        if (!snapshotData) return prev;
        deleted = true;
        const record: DeletedRecord = {
          id: `del-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          entityType,
          label,
          summary,
          data: snapshotData,
          deletedBy: actor,
          deletedRole: role,
          deletedAt: nowIso,
        };
        return {
          ...prev,
          ...patch,
          deletedItems: [record, ...prev.deletedItems],
          auditLogs: appendAudit(prev.auditLogs, 'ডাটা ডিলিট (রিস্টোরযোগ্য)', `${label} (${summary})`),
        };
      });

      return deleted;
    },
    [authUser]
  );

  const restoreDeletedRecord = useCallback(
    (deletedId: string): boolean => {
      if (authUser?.role !== 'super_admin' && !authUser?.permissions?.canRestoreDeleted) {
        return false;
      }
      let restored = false;
      setState((prev) => {
        const target = prev.deletedItems.find((d) => d.id === deletedId);
        if (!target) return prev;
        restored = true;
        const data = target.data;
        const patch: Partial<PersistedState> = {};

        if (target.entityType === 'order') {
          const obj = data as unknown as Order;
          if (!prev.orders.some((o) => o.id === obj.id)) {
            patch.orders = [obj, ...prev.orders];
            if (obj.status !== 'Cancelled' && obj.status !== 'Returned') {
              patch.products = prev.products.map((p) => {
                const qty = obj.items
                  .filter((i) => i.productId === p.id)
                  .reduce((s, i) => s + i.qty, 0);
                return qty > 0 ? { ...p, stockQty: Math.max(0, p.stockQty - qty) } : p;
              });
              const cleanPhone = obj.customerPhone.replace(/\s+/g, '');
              const orderDue = Math.max(0, obj.netTotal - obj.paidAmount);
              patch.customers = prev.customers.map((c) =>
                c.phone.replace(/\s+/g, '') === cleanPhone
                  ? {
                      ...c,
                      totalOrders: c.totalOrders + 1,
                      totalSpent: c.totalSpent + obj.netTotal,
                      bakiBalance: c.bakiBalance + orderDue,
                    }
                  : c
              );
            }
          }
        } else if (target.entityType === 'expense') {
          const obj = data as unknown as Expense;
          if (!prev.expenses.some((e) => e.id === obj.id)) patch.expenses = [obj, ...prev.expenses];
        } else if (target.entityType === 'raw_material') {
          const obj = data as unknown as RawMaterialPurchase;
          if (!prev.rawMaterials.some((r) => r.id === obj.id)) {
            patch.rawMaterials = [obj, ...prev.rawMaterials];
            const itemBilled = obj.entryType === 'payment' ? 0 : Math.max(0, obj.totalCost);
            const itemPaid = Math.max(0, obj.paidAmount);
            const cleanSup = (obj.supplierName || '').trim().toLowerCase();
            patch.suppliers = prev.suppliers.map((s) => {
              if (s.id !== obj.supplierId && s.name.trim().toLowerCase() !== cleanSup) return s;
              const nextBilled = s.totalBilled + itemBilled;
              const nextPaid = s.totalPaid + itemPaid;
              return {
                ...s,
                totalBilled: nextBilled,
                totalPaid: nextPaid,
                balanceDue: Math.max(0, nextBilled - nextPaid),
              };
            });
          }
        } else if (target.entityType === 'van_log') {
          const obj = data as unknown as VanDeliveryLog;
          if (!prev.vanLogs.some((v) => v.id === obj.id)) patch.vanLogs = [obj, ...prev.vanLogs];
        } else if (target.entityType === 'load_unload') {
          const obj = data as unknown as LoadUnloadEntry;
          if (!prev.loadUnloadLogs.some((l) => l.id === obj.id))
            patch.loadUnloadLogs = [obj, ...prev.loadUnloadLogs];
        } else if (target.entityType === 'production') {
          const obj = data as unknown as ProductionEntry;
          if (!prev.productionLogs.some((p) => p.id === obj.id))
            patch.productionLogs = [obj, ...prev.productionLogs];
        } else if (target.entityType === 'return_damage') {
          const obj = data as unknown as ReturnDamageEntry;
          if (!prev.returnDamages.some((r) => r.id === obj.id))
            patch.returnDamages = [obj, ...prev.returnDamages];
        } else if (target.entityType === 'making_order') {
          const obj = data as unknown as MakingOrder;
          if (!prev.makingOrders.some((m) => m.id === obj.id))
            patch.makingOrders = [obj, ...prev.makingOrders];
        } else if (target.entityType === 'product') {
          const obj = data as unknown as Product;
          if (!prev.products.some((p) => p.id === obj.id)) patch.products = [obj, ...prev.products];
        } else if (target.entityType === 'baki_txn') {
          const obj = data as unknown as BakiTransaction;
          if (!prev.bakiTransactions.some((b) => b.id === obj.id)) {
            patch.bakiTransactions = [obj, ...prev.bakiTransactions];
            const cleanPhone = obj.customerPhone.replace(/\s+/g, '');
            const deltaBaki =
              obj.type === 'sale_due'
                ? Math.max(0, obj.totalAmount - obj.paidAmount)
                : -obj.paidAmount;
            patch.customers = prev.customers.map((c) =>
              c.id === obj.customerId || c.phone.replace(/\s+/g, '') === cleanPhone
                ? { ...c, bakiBalance: Math.max(0, c.bakiBalance + deltaBaki) }
                : c
            );
          }
        } else if (target.entityType === 'daily_cash_in') {
          const obj = data as unknown as DailyCashInEntry;
          if (!prev.dailyCashIns.some((d) => d.id === obj.id)) {
            patch.dailyCashIns = [obj, ...prev.dailyCashIns];
          }
        } else if (target.entityType === 'staff_ledger') {
          const obj = data as unknown as StaffLedgerEntry;
          if (!prev.staffLedger.some((s) => s.id === obj.id)) {
            patch.staffLedger = [obj, ...prev.staffLedger];
          }
        } else if (target.entityType === 'stock_movement') {
          const obj = data as unknown as StockMovement;
          if (!prev.movements.some((m) => m.id === obj.id)) {
            patch.movements = [obj, ...prev.movements];
            patch.products = prev.products.map((p) =>
              p.id === obj.productId
                ? { ...p, stockQty: Math.max(0, p.stockQty + obj.qtyDelta) }
                : p
            );
            if (obj.type === 'in' && obj.supplierId) {
              const billed = Math.max(0, obj.qtyDelta) * (obj.unitCost || 0);
              const paid = obj.paidAmount ?? 0;
              const due = obj.dueAmount ?? 0;
              patch.suppliers = prev.suppliers.map((s) =>
                s.id === obj.supplierId
                  ? {
                      ...s,
                      totalBilled: s.totalBilled + billed,
                      totalPaid: s.totalPaid + paid,
                      balanceDue: s.balanceDue + due,
                    }
                  : s
              );
            }
          }
        }

        return {
          ...prev,
          ...patch,
          deletedItems: prev.deletedItems.filter((d) => d.id !== deletedId),
          auditLogs: appendAudit(
            prev.auditLogs,
            'ডিলিট রিকভারি (রিস্টোর)',
            `সুপার এডমিন রিস্টোর করেছেন: ${target.label}`
          ),
        };
      });
      return restored;
    },
    [authUser]
  );

  const addCustomSuggestion = useCallback(
    (bucket: CustomSuggestionBucket, value: string) => {
      const cleaned = value.trim();
      if (!cleaned) return;
      setState((prev) => {
        const list = prev.customSuggestions?.[bucket] ?? [];
        const exists = list.some((item) => item.trim().toLowerCase() === cleaned.toLowerCase());
        if (exists) return prev;
        return {
          ...prev,
          customSuggestions: {
            ...normalizeCustomSuggestions(prev.customSuggestions),
            [bucket]: [cleaned, ...list].slice(0, 40),
          },
        };
      });
    },
    []
  );

  const removeCustomSuggestion = useCallback(
    (bucket: CustomSuggestionBucket, value: string) => {
      setState((prev) => {
        const list = prev.customSuggestions?.[bucket] ?? [];
        return {
          ...prev,
          customSuggestions: {
            ...normalizeCustomSuggestions(prev.customSuggestions),
            [bucket]: list.filter((item) => item.trim().toLowerCase() !== value.trim().toLowerCase()),
          },
        };
      });
    },
    []
  );

  const addBankLoan = useCallback(
    (loan: Omit<BankLoan, 'id'>) => {
      setState((prev) => ({
        ...prev,
        bankLoans: [{ ...loan, id: `loan-${Date.now()}` }, ...prev.bankLoans],
      }));
    },
    []
  );

  const updateBankLoan = useCallback(
    (id: string, patch: Partial<BankLoan>) => {
      setState((prev) => ({
        ...prev,
        bankLoans: prev.bankLoans.map((l) => (l.id === id ? { ...l, ...patch } : l)),
        auditLogs: appendAudit(prev.auditLogs, 'ব্যাংক লোন তথ্য আপডেট', `${patch.bankName || id}`),
      }));
    },
    [authUser]
  );

  const recordLoanPayment = useCallback(
    (
      loanId: string,
      amount: number,
      date: string,
      note: string,
      paymentMethod: PaymentMethod = 'Bank',
      bankName?: string
    ) => {
      if (amount <= 0) return;
      setState((prev) => {
        const loan = prev.bankLoans.find((l) => l.id === loanId);
        if (!loan) return prev;
        const nextPaidCount = (loan.paidInstallments ?? 0) + 1;
        const nextRemainingCount = Math.max(0, (loan.remainingInstallments ?? 0) - 1);
        const nextDueDate = advanceOneMonthYmd(loan.nextInstallmentDate || date);
        const exp: Expense = {
          id: `exp-loan-${Date.now()}`,
          category: 'ব্যাংক লোন কিস্তি',
          title: `${loan.bankName} কিস্তি পরিশোধ (#${nextPaidCount})`,
          amount,
          paymentMethod,
          bankName: paymentMethod === 'Bank' ? bankName || loan.bankName : undefined,
          date,
          note: note?.trim() || `${nextPaidCount} নং কিস্তি পরিশোধ`,
          recordedBy: authUser?.name ?? 'Owner',
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          bankLoans: prev.bankLoans.map((l) =>
            l.id === loanId
              ? {
                  ...l,
                  totalPaid: l.totalPaid + amount,
                  paidInstallments: nextPaidCount,
                  remainingInstallments: nextRemainingCount,
                  lastPaidDate: date,
                  nextInstallmentDate: nextDueDate,
                }
              : l
          ),
          expenses: [exp, ...prev.expenses],
          auditLogs: appendAudit(
            prev.auditLogs,
            'ব্যাংক লোন কিস্তি পরিশোধ',
            `${loan.bankName}: ৳${amount} (${paymentMethod}) · কিস্তি #${nextPaidCount}`
          ),
        };
      });
    },
    [authUser]
  );

  const addKhataProfile = useCallback(
    (profile: Omit<KhataProfile, 'id' | 'createdAt'>): KhataProfile => {
      const created: KhataProfile = {
        ...profile,
        id: `kp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        khataProfiles: [created, ...prev.khataProfiles],
        auditLogs: appendAudit(
          prev.auditLogs,
          'নতুন প্রোফাইল সেভ',
          `${created.name} (${created.group})`
        ),
      }));
      return created;
    },
    [authUser]
  );

  const updateKhataProfile = useCallback((id: string, patch: Partial<KhataProfile>) => {
    setState((prev) => ({
      ...prev,
      khataProfiles: prev.khataProfiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const deleteKhataProfile = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.khataProfiles.find((p) => p.id === id);
        return {
          ...prev,
          khataProfiles: prev.khataProfiles.filter((p) => p.id !== id),
          auditLogs: target
            ? appendAudit(prev.auditLogs, 'প্রোফাইল ডিলিট', `${target.name} (${target.group})`)
            : prev.auditLogs,
        };
      });
    },
    [authUser]
  );

  const addSupplier = useCallback(
    (supplier: Omit<Supplier, 'id'>): Supplier => {
      const created: Supplier = {
        ...supplier,
        active: supplier.active ?? true,
        openingDue: supplier.openingDue ?? supplier.totalBilled,
        balanceDue: Math.max(0, supplier.totalBilled - supplier.totalPaid),
        id: `sup-${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        suppliers: [created, ...prev.suppliers],
        auditLogs: appendAudit(prev.auditLogs, 'সাপ্লায়ার প্রোফাইল যোগ', created.name),
      }));
      return created;
    },
    [authUser]
  );

  const updateSupplier = useCallback((id: string, patch: Partial<Supplier>) => {
    setState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...patch };
        const nextBilled = Math.max(0, next.totalBilled);
        const nextPaid = Math.max(0, next.totalPaid);
        return {
          ...next,
          totalBilled: nextBilled,
          totalPaid: nextPaid,
          balanceDue: Math.max(0, nextBilled - nextPaid),
        };
      }),
    }));
  }, []);

  const recordSupplierPayment = useCallback(
    (
      supplierId: string,
      amount: number,
      note?: string,
      paymentMethod: PaymentMethod = 'Cash',
      bankName?: string,
      date?: string,
      materialNote?: string
    ) => {
      if (amount <= 0) return;
      const nowIso = new Date().toISOString();
      const targetDate = date || todayBdDate();
      const actor = authUser?.name ?? 'Manager';

      setState((prev) => {
        const sup = prev.suppliers.find((s) => s.id === supplierId);
        if (!sup) return prev;
        const payEntry: RawMaterialPurchase = {
          id: `rm-pay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          entryType: 'payment',
          supplierId: sup.id,
          materialName:
            materialNote?.trim() || sup.materialSpecialty || 'সাপ্লায়ার বকেয়া / তাগাদা জমা',
          supplierName: sup.name,
          qtyKg: 0,
          ratePerKg: 0,
          previousDue: 0,
          totalCost: 0,
          paidAmount: amount,
          dueAmount: 0,
          paymentMethod,
          bankName: paymentMethod === 'Bank' ? bankName : undefined,
          date: targetDate,
          note: note?.trim() || 'সাপ্লায়ার / পাওনাদার তাগাদা জমা',
          recordedBy: actor,
          createdAt: nowIso,
        };
        return {
          ...prev,
          suppliers: prev.suppliers.map((s) => {
            if (s.id !== supplierId) return s;
            const nextPaid = s.totalPaid + amount;
            return {
              ...s,
              totalPaid: nextPaid,
              balanceDue: Math.max(0, s.totalBilled - nextPaid),
            };
          }),
          rawMaterials: [payEntry, ...prev.rawMaterials],
          auditLogs: appendAudit(
            prev.auditLogs,
            'সাপ্লায়ার পেমেন্ট (জমা)',
            `${sup.name}-কে ৳${amount} জমা (${paymentMethod})${note ? ` · ${note}` : ''}`
          ),
        };
      });
    },
    [authUser]
  );

  const addExpense = useCallback(
    (expense: Omit<Expense, 'id' | 'recordedBy'>) => {
      const created: Expense = {
        ...expense,
        id: `exp-${Date.now()}`,
        createdAt: expense.createdAt ?? new Date().toISOString(),
        recordedBy: authUser?.name ?? 'Manager',
      };
      setState((prev) => ({
        ...prev,
        expenses: [created, ...prev.expenses],
        auditLogs: appendAudit(
          prev.auditLogs,
          'ব্যয় এন্ট্রি',
          `${created.category}${created.subType ? ` (${created.subType})` : ''}: ${created.title} (৳${created.amount})`
        ),
      }));
    },
    [authUser]
  );

  const addDailyCashIn = useCallback(
    (entry: Omit<DailyCashInEntry, 'id' | 'recordedBy' | 'createdAt'>) => {
      const created: DailyCashInEntry = {
        ...entry,
        id: `dcin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        recordedBy: authUser?.name ?? 'Manager',
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        dailyCashIns: [created, ...prev.dailyCashIns],
        auditLogs: appendAudit(
          prev.auditLogs,
          'হাওলাদ / নগদ ক্যাশ ইন',
          `${created.partyName}: ৳${created.amount} (${created.paymentMethod})`
        ),
      }));
    },
    [authUser]
  );

  const addCoupon = useCallback(
    (coupon: Omit<Coupon, 'id'>) => {
      setState((prev) => ({
        ...prev,
        coupons: [{ ...coupon, code: coupon.code.toUpperCase(), id: `cpn-${Date.now()}` }, ...prev.coupons],
      }));
    },
    []
  );

  const toggleCoupon = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    }));
  }, []);

  const addReview = useCallback((review: Omit<ProductReview, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      reviews: [{ ...review, id: `rev-${Date.now()}`, createdAt: new Date().toISOString() }, ...prev.reviews],
    }));
  }, []);

  const customerSignInOrRegister = useCallback(
    (phone: string, name?: string, address?: string, pin?: string): Customer | null => {
      const clean = phone.replace(/\s+/g, '');
      const existing = state.customers.find((c) => c.phone.replace(/\s+/g, '') === clean);
      if (existing) {
        if (existing.pin && pin && existing.pin !== pin) return null;
        return existing;
      }
      if (!name) return null;
      const created: Customer = {
        id: `cust-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        pin: pin?.trim() || undefined,
        address: address?.trim() || '',
        defaultZone: 'inside_dhaka',
        totalOrders: 0,
        totalSpent: 0,
        bakiBalance: 0,
        lastOrderAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, customers: [created, ...prev.customers] }));
      return created;
    },
    [state.customers]
  );

  const updateSettings = useCallback(
    (patch: Partial<StoreSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLogs: appendAudit(prev.auditLogs, 'সেটিংস আপডেট', Object.keys(patch).join(', ')),
      }));
    },
    [authUser]
  );

  const importFullBackup = useCallback((json: PersistedState): boolean => {
    if (!json || !Array.isArray(json.products) || !Array.isArray(json.orders)) {
      return false;
    }
    setState((prev) => ({
      ...prev,
      ...json,
      loadUnloadLogs: json.loadUnloadLogs ?? prev.loadUnloadLogs,
      productionLogs: json.productionLogs ?? prev.productionLogs,
      returnDamages: json.returnDamages ?? prev.returnDamages,
      makingOrders: json.makingOrders ?? prev.makingOrders,
      dailyCashIns: json.dailyCashIns ?? prev.dailyCashIns,
      deletedItems: json.deletedItems ?? prev.deletedItems,
      customSuggestions: normalizeCustomSuggestions(json.customSuggestions ?? prev.customSuggestions),
      settings: normalizeLoadedSettings(json.settings, DEFAULT_SETTINGS),
    }));
    return true;
  }, []);

  // Super Admin EXCLUSIVE: Factory Reset — permanently clears all test/previous transactions locally & in Supabase
  const factoryResetAllData = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (authUser?.role !== 'super_admin') {
      return {
        ok: false,
        message: 'শুধুমাত্র সুপার অ্যাডমিন (Burhan Uddin Rony) ফ্যাক্টরি রিসেট করতে পারবেন।',
      };
    }
    const nowMs = Date.now();
    const resetIso = new Date(nowMs).toISOString();
    const current = latestStateRef.current;

    const zeroedProducts = (current.products.length > 0 ? current.products : INITIAL_PRODUCTS).map(
      (p) => ({
        ...p,
        stockQty: 0,
      })
    );

    const freshSettings: StoreSettings = {
      ...current.settings,
      openingCashBalance: 0,
      openingBankBalance: 0,
      openingPreviousBaki: 0,
      openingPreviousSupplierDue: 0,
    };

    const freshState: PersistedState = {
      products: zeroedProducts,
      orders: [],
      suppliers: [],
      movements: [],
      expenses: [],
      customers: [],
      coupons: current.coupons.length > 0 ? current.coupons : INITIAL_COUPONS,
      reviews: [],
      auditLogs: [
        {
          id: `aud-freset-${nowMs}`,
          actorRole: 'super_admin',
          actorName: authUser?.name ?? 'Burhan Uddin Rony',
          action: 'সুপার অ্যাডমিন ফ্যাক্টরি রিসেট',
          detail: 'লাইভ হিসাব শুরু করার জন্য সকল পূর্ববর্তী লেনদেন ও টেস্ট ডাটা স্থায়ীভাবে পরিষ্কার করা হয়েছে',
          createdAt: resetIso,
        },
      ],
      staffMembers: current.staffMembers.length > 0 ? current.staffMembers : INITIAL_STAFF,
      staffLedger: [],
      bakiTransactions: [],
      rawMaterials: [],
      vanDrivers: current.vanDrivers.length > 0 ? current.vanDrivers : INITIAL_VAN_DRIVERS,
      vanLogs: [],
      bankLoans: INITIAL_BANK_LOANS,
      loadUnloadLogs: [],
      productionLogs: [],
      returnDamages: [],
      makingOrders: [],
      dailyCashIns: [],
      deletedItems: [],
      customSuggestions: normalizeCustomSuggestions(current.customSuggestions),
      khataProfiles: (current.khataProfiles ?? []).map((p) => ({ ...p, openingBalance: 0 })),
      factoryResetAt: resetIso,
      settings: freshSettings,
    };

    // Update refs & storage synchronously so no stale debounce/realtime snapshot can revive deleted data
    lastCloudPushMsRef.current = nowMs;
    suppressNextCloudPushRef.current = true;
    suppressNextLocalPersistRef.current = true;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(freshState));
      localStorage.setItem(LAST_LOCAL_WRITE_KEY, String(nowMs));
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel(SYNC_CHANNEL_NAME);
        bc.postMessage(freshState);
        bc.close();
      }
    } catch {
      // ignore storage errors
    }
    setState(freshState);

    const client = getSupabaseClient(current.settings.supabaseUrl, current.settings.supabaseAnonKey);
    if (!client) {
      return {
        ok: true,
        message: 'লোকাল স্টোরেজের সকল ডাটা স্থায়ীভাবে ক্লিয়ার হয়েছে (ক্লাউড সংযোগ কনফিগার করা নেই)।',
      };
    }

    try {
      const tablesToWipe = [
        'order_items',
        'orders',
        'baki_transactions',
        'customers',
        'staff_ledger',
        'raw_materials',
        'van_delivery_logs',
        'suppliers',
        'stock_movements',
        'expenses',
        'reviews',
        'audit_logs',
        'load_unload_logs',
        'production_logs',
        'return_damages',
        'making_orders',
        'deleted_records',
        'bank_loans',
      ];
      for (const tbl of tablesToWipe) {
        await client.from(tbl).delete().neq('id', '');
      }

      if (zeroedProducts.length > 0) {
        await client.from('products').upsert(
          zeroedProducts.map((p) => ({
            sku: p.sku,
            name: p.name,
            name_bn: p.nameBn,
            category: p.category,
            sub_category: p.subCategory,
            brand: p.brand,
            grade: p.grade,
            capacity_size: p.capacitySize,
            colors: p.colors,
            unit_type: p.unitType,
            pack_conversion_qty: p.packConversionQty,
            retail_price: p.retailPrice,
            wholesale_price: p.wholesalePrice,
            min_wholesale_qty: p.minWholesaleQty,
            purchase_cost: p.purchaseCost,
            stock_qty: 0,
            stock_alert_threshold: p.stockAlertThreshold,
            image_url: p.imageUrl,
            description: p.description,
            featured: Boolean(p.featured),
            active: p.active,
          })),
          { onConflict: 'sku' }
        );
      }

      const { supabaseUrl: _u, supabaseAnonKey: _k, ...safeSettings } = freshSettings;
      const cloudSnapshot = { ...freshState, settings: safeSettings };
      const { error: snapErr } = await client.from('app_settings').upsert(
        {
          id: 'erp_cloud_snapshot_v1',
          config: cloudSnapshot,
          updated_at: resetIso,
        },
        { onConflict: 'id' }
      );
      if (snapErr) {
        return {
          ok: true,
          message: `লোকাল ডাটা ক্লিয়ার হয়েছে, তবে ক্লাউড সিঙ্ক সতর্কতা: ${snapErr.message}`,
        };
      }
      return {
        ok: true,
        message: 'ফ্যাক্টরি রিসেট সম্পন্ন! লোকাল ও Supabase ক্লাউডের সকল পুরোনো ও টেস্ট ডাটা স্থায়ীভাবে মুছে গেছে।',
      };
    } catch (err) {
      return {
        ok: true,
        message: `লোকাল ডাটা ক্লিয়ার হয়েছে (ক্লাউড সতর্কতা: ${err instanceof Error ? err.message : 'sync error'})।`,
      };
    }
  }, [authUser]);

  const clearSampleDemoData = useCallback(() => {
    void factoryResetAllData();
  }, [factoryResetAllData]);

  const resetAllData = useCallback(() => {
    void factoryResetAllData();
  }, [factoryResetAllData]);

  const pushCatalogToSupabase = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const client = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
    if (!client) {
      return { ok: false, message: 'প্রথমে Supabase URL এবং Anon Key সেট করুন।' };
    }
    try {
      const payload = state.products.map((p) => ({
        sku: p.sku,
        name: p.name,
        name_bn: p.nameBn,
        category: p.category,
        sub_category: p.subCategory,
        brand: p.brand,
        grade: p.grade,
        capacity_size: p.capacitySize,
        colors: p.colors,
        unit_type: p.unitType,
        pack_conversion_qty: p.packConversionQty,
        retail_price: p.retailPrice,
        wholesale_price: p.wholesalePrice,
        min_wholesale_qty: p.minWholesaleQty,
        purchase_cost: p.purchaseCost,
        stock_qty: p.stockQty,
        stock_alert_threshold: p.stockAlertThreshold,
        image_url: p.imageUrl,
        description: p.description,
        featured: Boolean(p.featured),
        active: p.active,
      }));
      const { error } = await client.from('products').upsert(payload, { onConflict: 'sku' });
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: `${payload.length}টি প্রোডাক্ট Supabase-এ সিঙ্ক হয়েছে।` };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Sync failed' };
    }
  }, [state.products, state.settings.supabaseAnonKey, state.settings.supabaseUrl]);

  const syncAllDataToSupabase = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const client = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
    if (!client) {
      return { ok: false, message: 'প্রথমে Supabase URL এবং Anon Key সেট করুন।' };
    }
    try {
      const { supabaseUrl: _u, supabaseAnonKey: _k, ...safeSettings } = state.settings;
      const snapshot = { ...state, settings: safeSettings };
      const { error } = await client.from('app_settings').upsert(
        {
          id: 'erp_cloud_snapshot_v1',
          config: snapshot,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: 'সকল ERP ডাটা ও হিসাব Supabase ক্লাউডে ব্যাকআপ/সিঙ্ক হয়েছে।' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloud sync failed' };
    }
  }, [state]);

  const pullAllDataFromSupabase = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const client = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
    if (!client) {
      return { ok: false, message: 'প্রথমে Supabase URL এবং Anon Key সেট করুন।' };
    }
    try {
      const { data, error } = await client
        .from('app_settings')
        .select('config, updated_at')
        .eq('id', 'erp_cloud_snapshot_v1')
        .maybeSingle();
      if (error) return { ok: false, message: error.message };
      if (!data?.config || typeof data.config !== 'object') {
        return { ok: false, message: 'Supabase ক্লাউডে এখনো কোনো সেভ করা ডাটা পাওয়া যায়নি।' };
      }
      const cfg = data.config as Partial<PersistedState>;
      if (!Array.isArray(cfg.products) || !Array.isArray(cfg.orders)) {
        return { ok: false, message: 'ক্লাউড ডাটা ফরম্যাট সঠিক নয়।' };
      }
      suppressNextCloudPushRef.current = true;
      try {
        const cloudMs = data.updated_at ? Date.parse(String(data.updated_at)) : Date.now();
        localStorage.setItem(LAST_LOCAL_WRITE_KEY, String(cloudMs || Date.now()));
      } catch {
        // ignore
      }
      setState((prev) => ({
        ...prev,
        ...cfg,
        settings: normalizeLoadedSettings(cfg.settings, prev.settings),
      }));
      return { ok: true, message: 'Supabase ক্লাউড থেকে সকল ERP ডাটা সফলভাবে লোড হয়েছে।' };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Cloud load failed' };
    }
  }, [state.settings.supabaseAnonKey, state.settings.supabaseUrl]);

  return (
    <StoreContext.Provider
      value={{
        ...state,
        cart,
        wishlist,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        authToken,
        authUser,
        setSession,
        logout,
        placeOrder,
        updateOrderStatus,
        updateOrderPayment,
        addProduct,
        updateProduct,
        deleteProduct,
        recordStockMovement,
        recordOpeningStockBatch,
        addStaffMember,
        updateStaffMember,
        recordStaffLedgerEntry,
        generateDailyTiffinForAll,
        generateMonthlyTiffinForAll,
        addBakiEntry,
        recordBakiPayment,
        addRawMaterialPurchase,
        addVanDriver,
        updateVanDriver,
        recordVanDelivery,
        updateVanDeliveryLog,
        addBankLoan,
        updateBankLoan,
        recordLoanPayment,
        addCustomSuggestion,
        removeCustomSuggestion,
        addKhataProfile,
        updateKhataProfile,
        deleteKhataProfile,
        addLoadUnloadEntry,
        addProductionEntry,
        addReturnDamageEntry,
        addMakingOrder,
        recordMakingPayment,
        updateMakingOrderStatus,
        archiveAndDeleteRecord,
        restoreDeletedRecord,
        addSupplier,
        updateSupplier,
        recordSupplierPayment,
        addExpense,
        addDailyCashIn,
        addCoupon,
        toggleCoupon,
        addReview,
        customerSignInOrRegister,
        updateSettings,
        importFullBackup,
        factoryResetAllData,
        clearSampleDemoData,
        resetAllData,
        supabaseStatus,
        pushCatalogToSupabase,
        syncAllDataToSupabase,
        pullAllDataFromSupabase,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
